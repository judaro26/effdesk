// src/db.js: THE DATABASE (Neon Postgres). One pool per function instance; use the POOLED connection string (host with -pooler) in production.
import pg from 'pg';
import { performance } from 'node:perf_hooks';
import { recordSqlQuery } from './performance.js';
import { currentRequest, info, recordRequestDbActivity } from './log.js';
import { shouldSampleDbTransaction, dbTransactionTiming } from './db-timing.js';
let pool = null;
// pg treats sslmode=require/prefer/verify-ca as verify-full and prints a security warning about it; say verify-full so the behaviour is explicit and the warning goes away
export const explicitSsl = url => String(url).replace(/([?&]sslmode=)(require|prefer|verify-ca)(?=&|$)/, '$1verify-full');

const instrumentedClients = new WeakSet();
function instrumentPool(p) {
  const connect = p.connect.bind(p);
  p.connect = function (...args) {
    if (typeof args[0] === 'function') {
      const cb = args[0];
      args[0] = (err, client, release) => { if (!err && client) instrumentClient(client, p); return cb(err, client, release); };
      return connect(...args);
    }
    return connect(...args).then(client => { instrumentClient(client, p); return client; });
  };
}
function instrumentClient(client, pool) {
  if (instrumentedClients.has(client)) return;
  instrumentedClients.add(client);
  const query = client.query.bind(client);
  client.query = function (...args) {
    const sql = typeof args[0] === 'string' ? args[0] : args[0] && args[0].text;
    if (!sql || /performance_(?:minute|query_minute|vitals_minute)/i.test(sql)) return query(...args);
    const started = Date.now(), ctx = currentRequest() || {};
    const callbackIndex = args.findIndex(x => typeof x === 'function');
    const finish = error => {
      const ms = Date.now() - started;
      recordRequestDbActivity('sql', { ms });
      void recordSqlQuery(pool, { sql, ms, error: !!error, fn: ctx.fn, org: ctx.org, at: Date.now() }).catch(() => null);
    };
    if (callbackIndex >= 0) {
      const cb = args[callbackIndex];
      args[callbackIndex] = function (err, result) { finish(err); return cb(err, result); };
      return query(...args);
    }
    const result = query(...args);
    return result && typeof result.then === 'function'
      ? result.then(value => { finish(null); return value; }, error => { finish(error); throw error; })
      : result;
  };
}

// Keep the default at 10. A bounded override lets staging load tests measure
// pool contention without changing production configuration or allowing
// unbounded per-function connection growth.
export function configuredDatabasePoolMax(env = process.env) {
  const raw = env.DATABASE_POOL_MAX;
  if (raw == null || String(raw).trim() === '') return 10;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 15) {
    throw new Error('DATABASE_POOL_MAX must be an integer between 1 and 15');
  }
  return value;
}

// Bound time spent waiting for a pool connection so saturation fails promptly
// instead of allowing requests to hang until the function/runtime deadline.
export const databasePoolOptions = (url, max = configuredDatabasePoolMax()) => ({
  connectionString: explicitSsl(url),
  max,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 5000,
  ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: true }
});

export function getPool(url = process.env.DATABASE_URL) {
  if (pool) return pool;
  if (!url) throw new Error('DATABASE_URL is not set');
  pool = new pg.Pool(databasePoolOptions(url));
  instrumentPool(pool);
  return pool;
}
export const makePool = url => new pg.Pool(databasePoolOptions(url, 5));
// Sampled stage timings separate pool wait, tenant setup, application SQL/work, commit and release.
// Request-level logs provide the end-to-end duration for comparison; SQL fingerprints provide query execution detail.
function recordTransactionTiming(sample) {
  if (!shouldSampleDbTransaction()) return;
  info('db_transaction_timing', dbTransactionTiming(sample));
}

// run fn(client) in one transaction scoped to one organization: row level security then shows that organization's rows only
async function withOrgClient(c, orgId, fn, totalStarted, acquireMs) {
  if (!orgId || typeof orgId !== 'string') throw new Error('An organization id is required');
  let setupMs = 0, workMs = 0, commitMs = 0, releaseMs = 0;
  let transactionStarted = false, destroyConnection = null, outcome = 'success';
  try {
    const setupStarted = performance.now();
    await c.query("begin; select set_config('app.org_id', " + c.escapeLiteral(orgId) + ", true)");
    setupMs = performance.now() - setupStarted;
    transactionStarted = true;
    const workStarted = performance.now();
    let result;
    try { result = await fn(c); } finally { workMs = performance.now() - workStarted; }
    try {
      const commitStarted = performance.now();
      try { await c.query('commit'); } finally { commitMs = performance.now() - commitStarted; }
    } catch (error) { destroyConnection = error; throw error; }
    return result;
  } catch (error) {
    outcome = 'error';
    if (!transactionStarted) destroyConnection = error;
    else if (!destroyConnection) { try { await c.query('rollback'); } catch (rollbackError) { destroyConnection = rollbackError; } }
    throw error;
  } finally {
    const releaseStarted = performance.now();
    c.release(destroyConnection || undefined);
    releaseMs = performance.now() - releaseStarted;
    recordTransactionTiming({ acquire_ms: Math.round(acquireMs * 100) / 100, tenant_setup_ms: Math.round(setupMs * 100) / 100, application_work_ms: Math.round(workMs * 100) / 100, commit_ms: Math.round(commitMs * 100) / 100, release_ms: Math.round(releaseMs * 100) / 100, total_ms: Math.round((performance.now() - totalStarted) * 100) / 100, outcome });
    recordRequestDbActivity('transaction', { ms: performance.now() - totalStarted, acquire_ms: acquireMs });
  }
}

// Resolve a public workspace key before setting tenant context, then reuse the same connection.
export async function withOrgLookup(pool, lookupSql, lookupParams, fn) {
  if (typeof lookupSql !== 'string' || !lookupSql.trim() || typeof fn !== 'function') throw new Error('A lookup query and callback are required');
  const totalStarted = performance.now();
  const acquireStarted = performance.now();
  const c = await pool.connect();
  const acquireMs = performance.now() - acquireStarted;
  let handedOff = false;
  try {
    const lookupStarted = performance.now();
    const row = (await c.query(lookupSql, lookupParams)).rows[0] || null;
    const lookupMs = performance.now() - lookupStarted;
    if (!row) { c.release(); return { row: null, value: null, lookup_ms: lookupMs }; }
    if (typeof row.id !== 'string' || !row.id) throw new Error('Workspace lookup did not return a valid organization id');
    handedOff = true;
    const value = await withOrgClient(c, row.id, client => fn(client, row), totalStarted, acquireMs);
    return { row, value, lookup_ms: lookupMs };
  } catch (error) {
    if (!handedOff) c.release(error);
    throw error;
  }
}

export async function withOrg(pool, orgId, fn) {
  if (!orgId || typeof orgId !== 'string') throw new Error('An organization id is required');
  const totalStarted = performance.now();
  const acquireStarted = performance.now();
  const c = await pool.connect();
  const acquireMs = performance.now() - acquireStarted;
  return withOrgClient(c, orgId, fn, totalStarted, acquireMs);
}
