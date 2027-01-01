// src/admin-actions.js: EVERYTHING THE PLATFORM OWNER CAN DO from the admin console, behind one door (POST /api/admin/do { action, ... }, platform owners only; see handlers.js). Every change is written to the platform audit log with who did it.
import { dropEntitlements } from './billing.js';
import { withOrg } from './db.js';
import crypto from 'node:crypto';
import { listErrors, setResolved, deleteError, openCount, recordError } from './errors.js';
import * as status from './status.js';
import { settings, saveSetting } from './platform-settings.js';
import { ALL_FEATURES, PLANS } from './plans.js';
import { getEntitlements } from './billing.js';
import { shipReport, info as logInfo, error as logError } from './log.js';
import { performanceOverview } from './performance.js';
import { grafanaConfig, testGrafanaConnection, exportGrafanaSnapshot } from './grafana-otlp.js';
import { submitProductFeedback } from './product-feedback.js';

const clean = (v, n) => String(v == null ? '' : v).replace(/\u0000/g, '').trim().slice(0, n);
const fail = (error, st = 400) => ({ ok: false, status: st, error });
export async function audit(pool, actor, action, target, detail = {}) { try { await pool.query('insert into platform_audit (actor, action, target, detail) values ($1,$2,$3,$4)', [actor, action, target == null ? null : String(target).slice(0, 120), JSON.stringify(detail)]); } catch (e) { console.warn('platform audit not written:', e.message); } }
const orgBySlug = async (pool, slug) => (await pool.query('select id, name, slug from "organization" where slug = $1', [clean(slug, 60).toLowerCase()])).rows[0] || null;
const intOrNull = (v, lo, hi) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : undefined; };
const feats = v => [...new Set((Array.isArray(v) ? v : []).map(String).filter(f => ALL_FEATURES.includes(f)))];

export const MUTATING = new Set(['error-resolve', 'error-delete', 'error-test', 'logging-test', 'status-component-save', 'status-component-delete', 'status-incident-create', 'status-incident-update', 'status-incident-edit', 'status-incident-delete', 'settings-save', 'customer-save', 'customer-suspend', 'customer-sandbox-create', 'user-signout', 'user-verify']);

export async function run(action, b, { pool, mailer, env = process.env, actor }) {
  switch (action) {
    // ----- the whole picture on the Overview page
    case 'system': {
      const [errs, st] = await Promise.all([openCount(pool), status.overview(pool)]);
      return { ok: true, openErrors: errs, status: st.overall, openIncidents: st.open.length, maintenance: st.maintenance.length, logging: loggingInfo(env), deploy: String(env.DEPLOY_ID || env.COMMIT_REF || '').slice(0, 12) || null, context: env.CONTEXT || null, alerts: { emailTo: (env.PLATFORM_ADMIN_EMAILS || '').split(',').map(s => s.trim()).filter(Boolean).length }, settings: await settings(pool) };
    }
    // ----- sampled API and database-pool performance
    case 'performance': {
      try { return { ...(await performanceOverview(pool, b.range, env)), grafana: grafanaConfig(env) }; }
      catch (e) {
        logError('performance_dashboard_load_failed', { name: e && e.name || 'Error', code: e && e.code || null });
        return fail('Performance data is temporarily unavailable. The server recorded the failure in Platform Admin → Errors; check the latest admin-do function log entry.', 503);
      }
    }
    case 'performance-grafana-test': { const r = await testGrafanaConnection(env); return r.ok ? { ok: true, ...r } : fail(r.error || 'Grafana Cloud connection test failed.', r.status || 400); }
    case 'performance-grafana-export': { const r = await exportGrafanaSnapshot(pool, env); return r.ok ? { ok: true, ...r } : fail(r.error || 'Grafana Cloud export failed.', r.status || 502); }
    // ----- errors
    case 'errors': return listErrors(pool, { state: b.state, limit: b.limit });
    case 'error-resolve': return setResolved(pool, b.id, b.resolved !== false);
    case 'error-delete': return deleteError(pool, b.id);
    case 'error-test': { const r = await recordError(pool, mailer, env, { fn: 'admin-test', name: 'TestError', message: 'This is a test error from the admin console at ' + new Date().toISOString().slice(11, 19), stack: 'at adminTest (src/admin-actions.js)', path: '/api/admin/do', status: 500, request_id: crypto.randomUUID().slice(0, 12) }); return { ok: true, alerted: r.alerted, id: r.id }; }
    // ----- logging
    case 'logging': return { ok: true, logging: loggingInfo(env) };
    case 'logging-test': {
      const line = { _time: new Date().toISOString(), level: 'info', event: 'logging_test', service: 'effdesk', by: 'admin-console' };
      const res = await shipReport([line], env); logInfo('logging_test', { sinks: res.length });
      return { ok: true, results: res, configured: res.length > 0 };
    }
    // ----- status page
    case 'status-list': return status.adminList(pool);
    case 'status-incident-get': { const i = await status.getIncident(pool, b.id); return i ? { ok: true, incident: i } : fail('No such incident.', 404); }
    case 'status-component-save': return status.saveComponent(pool, b);
    case 'status-component-delete': return status.deleteComponent(pool, b.id);
    case 'status-incident-create': return status.createIncident(pool, actor, b);
    case 'status-incident-update': return status.postUpdate(pool, actor, b.id, b);
    case 'status-incident-edit': return status.editIncident(pool, b.id, b);
    case 'status-incident-delete': return status.deleteIncident(pool, b.id);
    // ----- EffDesk product feedback (separate from tenant CSAT)
    case 'product-feedback-submit': return submitProductFeedback(pool, b, { env, actor });
    // ----- site-wide settings
    case 'settings-get': return { ok: true, settings: await settings(pool, 0) };
    case 'settings-save': { const keys = ['announcement', 'signups'].filter(k => b[k] !== undefined); if (!keys.length) return fail('Nothing to save.'); let last; for (const k of keys) { last = await saveSetting(pool, k, b[k], actor); if (!last.ok) return last; } return { ok: true, settings: await settings(pool, 0) }; }
    // ----- one customer's settings
    case 'customer-get': {
      const o = await orgBySlug(pool, b.slug); if (!o) return fail('No such customer.', 404);
      const ov = (await pool.query('select seat_limit, mail_per_day, storage_mb, ai_monthly, features_on, features_off, suspended, suspended_reason, note, updated_at, updated_by from org_overrides where org_id = $1', [o.id])).rows[0] || { seat_limit: null, mail_per_day: null, storage_mb: null, ai_monthly: null, features_on: [], features_off: [], suspended: false, suspended_reason: '', note: '' };
      const ent = await getEntitlements(pool, o.id);
      return { ok: true, org: o, overrides: ov, effective: { plan: ent.plan, license: ent.license, seats: ent.seats === Infinity ? null : ent.seats, features: [...ent.features].sort() }, allFeatures: ALL_FEATURES, planFeatures: Object.fromEntries(Object.entries(PLANS).map(([k, p]) => [k, p.features])) };
    }
    case 'customer-save': {
      const o = await orgBySlug(pool, b.slug); if (!o) return fail('No such customer.', 404);
      const seat = intOrNull(b.seatLimit, 1, 100000), mail = intOrNull(b.mailPerDay, 1, 1000000), mb = intOrNull(b.storageMb, 1, 10000000), ai = intOrNull(b.aiMonthly, 0, 10000000);
      if ([seat, mail, mb, ai].includes(undefined)) return fail('Limits are whole numbers, or empty to use the plan\'s.');
      const on = feats(b.featuresOn), off = feats(b.featuresOff).filter(f => !on.includes(f));
      await pool.query(`insert into org_overrides (org_id, seat_limit, mail_per_day, storage_mb, ai_monthly, features_on, features_off, note, updated_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        on conflict (org_id) do update set seat_limit = $2, mail_per_day = $3, storage_mb = $4, ai_monthly = $5, features_on = $6, features_off = $7, note = $8, updated_at = now(), updated_by = $9`, [o.id, seat, mail, mb, ai, on, off, clean(b.note, 2000), actor]);
      dropEntitlements(o.id);
      await audit(pool, actor, 'customer.settings', o.slug, { seat, mail, mb, ai, on, off }); return { ok: true };
    }
    case 'customer-suspend': {
      const o = await orgBySlug(pool, b.slug); if (!o) return fail('No such customer.', 404); const on = b.suspended === true, why = clean(b.reason, 200);
      if (on && !why) return fail('Say why, so the customer is told.');
      await pool.query(`insert into org_overrides (org_id, suspended, suspended_reason, updated_by) values ($1,$2,$3,$4) on conflict (org_id) do update set suspended = $2, suspended_reason = $3, updated_at = now(), updated_by = $4`, [o.id, on, on ? why : '', actor]);
      dropEntitlements(o.id);
      await audit(pool, actor, on ? 'customer.suspend' : 'customer.restore', o.slug, { why }); return { ok: true };
    }
    // ----- isolated customer sandbox workspace
    case 'customer-sandbox-create': {
      const source = await orgBySlug(pool, b.slug);
      if (!source) return fail('No such customer.', 404);
      const sourceEntitlements = await getEntitlements(pool, source.id);
      const client = await pool.connect();
      try {
        await client.query('begin');
        const current = (await client.query('select id, name, slug, metadata from "organization" where id=$1 for update', [source.id])).rows[0];
        if (!current) { await client.query('rollback'); return fail('No such customer.', 404); }
        const slug = (current.slug.slice(0, 52).replace(/-+$/,'') + '-sandbox').slice(0, 60);
        const existing = (await client.query('select id, name, slug, metadata from "organization" where slug=$1 for update', [slug])).rows[0];
        if (existing) {
          let meta = {}; try { meta = JSON.parse(existing.metadata || '{}'); } catch { }
          if (meta.environment === 'sandbox' && meta.sandboxOf === current.id) {
            await client.query('commit');
            const memberCount = (await pool.query('select count(*)::int n from member where "organizationId"=$1',[existing.id])).rows[0].n;
            await pool.query(`insert into org_overrides(org_id,seat_limit,features_on,note,updated_by) values($1,$2,$3,$4,$5) on conflict(org_id) do update set seat_limit=excluded.seat_limit,features_on=excluded.features_on,note=excluded.note,updated_at=now(),updated_by=excluded.updated_by`, [existing.id, Math.max(2,memberCount), [...sourceEntitlements.features], 'Customer sandbox; isolated from production. No separate subscription.', actor]);
            dropEntitlements(existing.id);
            return { ok: true, existing: true, sandbox: { id: existing.id, name: existing.name, slug: existing.slug }, members: memberCount };
          }
          await client.query('rollback'); return fail('The proposed sandbox address is already in use. Rename the customer workspace first or contact support.', 409);
        }
        const id = crypto.randomUUID();
        const metadata = JSON.stringify({ environment: 'sandbox', sandboxOf: current.id, createdBy: actor, createdAt: new Date().toISOString() });
        await client.query('insert into "organization"(id,name,slug,logo,"createdAt",metadata) values($1,$2,$3,null,now(),$4)', [id, current.name + ' — Sandbox', slug, metadata]);
        const members = await client.query('insert into member(id,"organizationId","userId",role,"createdAt") select gen_random_uuid()::text,$1,"userId",role,now() from member where "organizationId"=$2 returning id', [id, current.id]);
        await client.query(`insert into org_overrides(org_id,seat_limit,features_on,note,updated_by) values($1,$2,$3,$4,$5)
          on conflict(org_id) do update set seat_limit=excluded.seat_limit,features_on=excluded.features_on,note=excluded.note,updated_at=now(),updated_by=excluded.updated_by`,
          [id, Math.max(2, members.rowCount), [...sourceEntitlements.features], 'Customer sandbox; isolated from production. No separate subscription.', actor]);
        await client.query('commit');
        await audit(pool, actor, 'customer.sandbox.create', slug, { source: current.slug, members: members.rowCount });
        return { ok: true, existing: false, sandbox: { id, name: current.name + ' — Sandbox', slug }, members: members.rowCount };
      } catch (e) {
        try { await client.query('rollback'); } catch { }
        if (e.code === '23505') return fail('A sandbox with that address already exists.', 409);
        throw e;
      } finally { client.release(); }
    }
    // ----- global requester and API credential blocks
    case 'blocks-list': {
      const [emails, tokens] = await Promise.all([
        pool.query("select id,kind,value,reason,created_by,created_at,expires_at from platform_request_blocks where revoked_at is null and (expires_at is null or expires_at > now()) and kind <> 'api_token' order by created_at desc limit 500"),
        pool.query("select id,value,reason,created_by,created_at,expires_at from platform_request_blocks where revoked_at is null and (expires_at is null or expires_at > now()) and kind='api_token' order by created_at desc limit 500")
      ]);
      return { ok:true, blocks:emails.rows, tokens:tokens.rows };
    }
    case 'blocks-token-options': {
      const orgs=(await pool.query('select id,slug from "organization" order by slug')).rows;
      const groups=await Promise.all(orgs.map(o=>withOrg(pool,o.id,async c=>{
        const rows=(await c.query('select id,name,prefix from api_tokens where org_id=$1 order by name',[o.id])).rows;
        return rows.map(t=>({...t,org_slug:o.slug}));
      })));
      return {ok:true,tokens:groups.flat().slice(0,1000)};
    }
    case 'blocks-add': {
      const kind=clean(b.kind,20), reason=clean(b.reason,500);
      if(!reason) return fail('Add a reason for this block.');
      let value='', orgId=null, tokenId=null;
      if(kind==='email') { value=clean(b.value,254).toLowerCase(); if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return fail('Enter a valid email address.'); }
      else if(kind==='domain') { value=clean(b.value,253).toLowerCase().replace(/^@/,''); if(!/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(value)) return fail('Enter a valid email domain.'); }
      else if(kind==='api_token') {
        tokenId=Number(b.tokenId); const slug=clean(b.orgSlug,60).toLowerCase();
        if(!Number.isSafeInteger(tokenId)||tokenId<1||!slug) return fail('Choose an API credential.');
        const org=(await pool.query('select id from "organization" where slug=$1',[slug])).rows[0];
        const t=org && await withOrg(pool,org.id,async c=>(await c.query('select id,name,prefix from api_tokens where org_id=$1 and id=$2',[org.id,tokenId])).rows[0]);
        if(!t) return fail('That API credential could not be found.',404);
        orgId=org.id; value=slug+' · '+t.name+' · …'+t.prefix;
      } else return fail('Choose email, domain, or API credential.');
      const expires=b.expiresAt?new Date(b.expiresAt):null;
      if(expires&&(!Number.isFinite(expires.getTime())||expires<=new Date())) return fail('Expiration must be in the future.');
      const existing=kind==='api_token'
        ? await pool.query("select id,expires_at from platform_request_blocks where kind='api_token' and org_id=$1 and token_id=$2 and revoked_at is null",[orgId,tokenId])
        : await pool.query('select id,expires_at from platform_request_blocks where kind=$1 and value=$2 and revoked_at is null',[kind,value]);
      if(existing.rowCount && (!existing.rows[0].expires_at || new Date(existing.rows[0].expires_at) > new Date())) return fail('That item is already blocked.',409);
      if(existing.rowCount) {
        const prior=existing.rows[0];
        const refreshed=await pool.query('update platform_request_blocks set reason=$2,created_by=$3,created_at=now(),expires_at=$4 where id=$1 returning id',[prior.id,reason,actor,expires]);
        await audit(pool,actor,'request-block.renew',value,{kind,reason,expiresAt:expires});
        return {ok:true,id:refreshed.rows[0].id,renewed:true};
      }
      const ins=await pool.query('insert into platform_request_blocks(kind,value,org_id,token_id,reason,created_by,expires_at) values($1,$2,$3,$4,$5,$6,$7) returning id',[kind,value,orgId,tokenId,reason,actor,expires]);
      await audit(pool,actor,'request-block.create',value,{kind,reason,expiresAt:expires});
      return {ok:true,id:ins.rows[0].id};
    }
    case 'blocks-remove': {
      const id=Number(b.id); if(!Number.isSafeInteger(id)||id<1) return fail('Choose a block to remove.');
      const r=await pool.query('update platform_request_blocks set revoked_at=now() where id=$1 and revoked_at is null returning id,kind,value',[id]);
      if(!r.rowCount) return fail('That active block was not found.',404);
      await audit(pool,actor,'request-block.remove',r.rows[0].value,{kind:r.rows[0].kind});
      return {ok:true};
    }
    // ----- people
    case 'user-search': {
      const q = clean(b.q, 100).toLowerCase(); if (q.length < 2) return fail('Type at least two characters of a name or email.');
      const users = (await pool.query(`select u.id, u.name, u.email, u."emailVerified" as verified, u."twoFactorEnabled" as two_factor_enabled, u."createdAt" as created_at, (select max(s."updatedAt") from session s where s."userId" = u.id) as last_active, (select count(*)::int from session s where s."userId" = u.id and s."expiresAt" > now()) as sessions from "user" u where lower(u.email) like $1 or lower(u.name) like $1 order by u."createdAt" desc limit 20`, ['%' + q.replace(/[%_]/g, '') + '%'])).rows;
      for (const u of users) {
        u.orgs = (await pool.query('select o.name, o.slug, m.role from member m join "organization" o on o.id = m."organizationId" where m."userId" = $1 order by o.name', [u.id])).rows;
        u.active_sessions = (await pool.query(`select id, "createdAt" as created_at, "updatedAt" as last_active, "expiresAt" as expires_at, "ipAddress" as ip_address, left(coalesce("userAgent", ''), 240) as user_agent from session where "userId" = $1 and "expiresAt" > now() order by "updatedAt" desc limit 25`, [u.id])).rows;
      }
      return { ok: true, users };
    }
    case 'user-session-revoke': {
      const userId = clean(b.userId, 80), sessionId = clean(b.sessionId, 128), reason = clean(b.reason, 300);
      if (!userId || !sessionId) return fail('Choose a session to revoke.');
      if (!reason) return fail('Add a reason for revoking this session.');
      const r = await pool.query('delete from session where id = $1 and "userId" = $2 returning id', [sessionId, userId]);
      if (!r.rowCount) return fail('That session is no longer active. Refresh the person record.', 404);
      await audit(pool, actor, 'user.session.revoke', userId, { sessionId, reason });
      return { ok: true, revoked: true };
    }
    case 'user-signout': { const r = await pool.query('delete from session where "userId" = $1', [clean(b.userId, 80)]); await audit(pool, actor, 'user.signout', b.userId, { sessions: r.rowCount }); return { ok: true, signedOut: r.rowCount }; }
    case 'user-verify': { const r = await pool.query('update "user" set "emailVerified" = true where id = $1 and "emailVerified" = false', [clean(b.userId, 80)]); await audit(pool, actor, 'user.verify', b.userId, {}); return { ok: true, changed: r.rowCount }; }
    // ----- what the owner did
    case 'audit-list': return { ok: true, entries: (await pool.query('select id, at, actor, action, target, detail from platform_audit order by at desc, id desc limit $1', [Math.min(500, Number(b.limit) || 100)])).rows };
    default: return fail('Unknown action.');
  }
}
export function loggingInfo(env) {
  return { axiom: { configured: !!(env.AXIOM_TOKEN && env.AXIOM_DATASET), dataset: env.AXIOM_DATASET || null, domain: env.AXIOM_DOMAIN || 'api.axiom.co' }, drain: { configured: !!env.LOG_DRAIN_URL }, functionLog: true, errorTracking: true };
}
