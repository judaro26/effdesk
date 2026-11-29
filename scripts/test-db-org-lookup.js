import assert from 'node:assert/strict';
import { withOrgLookup } from '../src/db.js';

function fakePool({ found = true, failWork = false } = {}) {
  const events = [];
  let connects = 0, releases = 0;
  const client = {
    escapeLiteral(value) { return "'" + String(value).replace(/'/g, "''") + "'"; },
    async query(sql, params) {
      events.push({ sql, params });
      if (sql.includes('from "organization"')) return { rows: found ? [{ id: 'org-123', name: 'Example', slug: 'example' }] : [] };
      if (sql === 'select settings') { if (failWork) throw new Error('expected work failure'); return { rows: [{ ok: true }] }; }
      return { rows: [] };
    },
    release(error) { releases++; events.push({ releaseError: !!error }); }
  };
  return {
    events,
    get connects() { return connects; },
    get releases() { return releases; },
    async connect() { connects++; return client; }
  };
}

{
  const pool = fakePool();
  const result = await withOrgLookup(pool, 'select id, name, slug from "organization" where slug = $1', ['example'], async (client, org) => {
    assert.equal(org.id, 'org-123');
    const settings = await client.query('select settings');
    return settings.rows[0];
  });
  assert.equal(result.row.slug, 'example');
  assert.deepEqual(result.value, { ok: true });
  assert.equal(pool.connects, 1, 'lookup and tenant transaction must share one connection');
  assert.equal(pool.releases, 1, 'connection must be released exactly once');
  assert.ok(pool.events.findIndex(x => x.sql.includes('from "organization"')) < pool.events.findIndex(x => x.sql.startsWith('begin;')));
  assert.ok(pool.events.some(x => x.sql === 'commit'));
}

{
  const pool = fakePool({ found: false });
  const result = await withOrgLookup(pool, 'select id, name, slug from "organization" where slug = $1', ['missing'], async () => { throw new Error('must not run'); });
  assert.equal(result.row, null);
  assert.equal(result.value, null);
  assert.equal(pool.connects, 1);
  assert.equal(pool.releases, 1);
  assert.ok(!pool.events.some(x => x.sql.startsWith('begin;')), 'missing workspace must not start a tenant transaction');
}

{
  const pool = fakePool({ failWork: true });
  await assert.rejects(() => withOrgLookup(pool, 'select id, name, slug from "organization" where slug = $1', ['example'], client => client.query('select settings')), /expected work failure/);
  assert.equal(pool.connects, 1);
  assert.equal(pool.releases, 1, 'failed tenant work must release exactly once');
  assert.ok(pool.events.some(x => x.sql === 'rollback'));
}

console.log('✓ tenant lookup and scoped transaction reuse one connection');
console.log('✓ missing workspace releases without starting a transaction');
console.log('✓ failed tenant work rolls back and releases once');