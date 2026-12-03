// src/custom-domains.js
// Cloudflare for SaaS custom-hostname lifecycle for Help Center domains.
// Credentials stay server-side; only DNS instructions and normalized states
// are returned to workspace administrators.
import crypto from 'node:crypto';
import { withOrg } from './db.js';

const fail = (error, status = 400) => ({ ok: false, status, error });
const clean = (v, n = 255) => String(v == null ? '' : v).replace(/\u0000/g, '').trim().slice(0, n);

export function normalizeCustomHostname(value) {
  const raw = clean(value).toLowerCase().replace(/\.$/, '');
  if (!raw || raw.length > 253 || raw.includes(':') || raw.includes('/') || raw.includes('@')) return '';
  if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(raw)) return '';
  if (raw === 'effdesk.com' || raw.endsWith('.effdesk.com')) return '';
  return raw;
}

const state = (value, activeValue = 'active') => {
  const v = String(value || '').toLowerCase();
  if (v === activeValue) return 'active';
  if (/failed|timed_out|expired|blocked|deleted|inactive|deactivating/.test(v)) return 'failed';
  return 'pending';
};
const safeRecord = v => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  return Object.fromEntries(['name', 'type', 'value', 'txt_name', 'txt_value', 'cname', 'cname_target', 'http_url', 'http_body', 'status'].filter(k => typeof v[k] === 'string' && v[k].length <= 2048).map(k => [k, v[k]]));
};
const safeRecords = v => Array.isArray(v) ? v.slice(0, 10).map(safeRecord) : [];
const publicRow = (row, target) => ({
  id: row.id, hostname: row.hostname, status: row.status, sslStatus: row.ssl_status,
  cloudflareStatus: row.cloudflare_status, cloudflareSslStatus: row.cloudflare_ssl_status,
  ownershipVerification: safeRecord(row.ownership_verification),
  sslValidationRecords: safeRecords(row.ssl_validation_records),
  verificationErrors: Array.isArray(row.verification_errors) ? row.verification_errors.slice(0, 10).map(x => clean(x, 500)) : [],
  dnsTarget: target || '', createdAt: row.created_at, updatedAt: row.updated_at,
  lastCheckedAt: row.last_checked_at
});
const configured = env => !!(String(env.CLOUDFLARE_CUSTOM_HOSTNAME_API_TOKEN || '').trim() && String(env.CLOUDFLARE_ZONE_ID || '').trim() && String(env.PORTAL_CUSTOM_HOSTNAME_TARGET || '').trim());
const api = async (env, path, options = {}, fetchFn = fetch) => {
  const response = await fetchFn('https://api.cloudflare.com/client/v4/zones/' + encodeURIComponent(env.CLOUDFLARE_ZONE_ID) + '/custom_hostnames' + path, {
    ...options, headers: { Authorization: 'Bearer ' + env.CLOUDFLARE_CUSTOM_HOSTNAME_API_TOKEN, 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success !== true) {
    const message = Array.isArray(body.errors) ? body.errors.map(x => clean(x.message, 240)).filter(Boolean).join('; ') : '';
    const error = message || 'Cloudflare could not complete the custom-domain request.';
    const e = new Error(error); e.status = response.status || 502; throw e;
  }
  return body.result;
};
const snapshot = result => ({
  cloudflareStatus: clean(result?.status, 80) || 'pending',
  cloudflareSslStatus: clean(result?.ssl?.status, 80) || 'pending',
  status: state(result?.status),
  sslStatus: state(result?.ssl?.status),
  ownershipVerification: safeRecord(result?.ownership_verification),
  sslValidationRecords: safeRecords(result?.ssl?.validation_records),
  verificationErrors: Array.isArray(result?.verification_errors) ? result.verification_errors.slice(0, 10).map(x => clean(x, 500)) : []
});
const byId = async (pool, orgId, id) => withOrg(pool, orgId, async c =>
  (await c.query('select * from help_custom_domains where org_id=$1 and id=$2', [orgId, id])).rows[0] || null
);
const saveSnapshot = async (pool, orgId, id, result) => {
  const s = snapshot(result);
  await withOrg(pool, orgId, async c => c.query(
    `update help_custom_domains set status=$3, ssl_status=$4, cloudflare_status=$5,
       cloudflare_ssl_status=$6, ownership_verification=$7::jsonb,
       ssl_validation_records=$8::jsonb, verification_errors=$9::jsonb,
       last_checked_at=now(), updated_at=now(),
       verified_at=case when $3='active' and $4='active' then coalesce(verified_at,now()) else null end
     where org_id=$1 and id=$2`,
    [orgId, id, s.status, s.sslStatus, s.cloudflareStatus, s.cloudflareSslStatus,
     JSON.stringify(s.ownershipVerification), JSON.stringify(s.sslValidationRecords), JSON.stringify(s.verificationErrors)]
  ));
  return s;
};

export async function listCustomDomains(pool, orgId, env = process.env) {
  const rows = await withOrg(pool, orgId, async c => (await c.query(
    'select * from help_custom_domains where org_id=$1 and status <> \'disabled\' order by created_at desc', [orgId]
  )).rows);
  return { ok: true, configured: configured(env), dnsTarget: clean(env.PORTAL_CUSTOM_HOSTNAME_TARGET, 253), domains: rows.map(r => publicRow(r, env.PORTAL_CUSTOM_HOSTNAME_TARGET)) };
}

export async function addCustomDomain(pool, orgId, hostname, { env = process.env, fetchFn = fetch } = {}) {
  const host = normalizeCustomHostname(hostname);
  if (!host) return fail('Enter a valid customer-owned hostname, such as help.example.com. Do not use an EffDesk domain or an IP address.');
  if (!configured(env)) return fail('Custom-domain provisioning is not configured yet. Contact EffDesk support.', 503);
  const reserved = String(env.PORTAL_CUSTOM_HOSTNAME_TARGET || '').toLowerCase();
  if (host === reserved || host.endsWith('.' + reserved)) return fail('That hostname conflicts with the EffDesk routing target.');
  const existing = await withOrg(pool, orgId, async c => (await c.query('select id,status from help_custom_domains where lower(hostname)=lower($1)', [host])).rows[0] || null);
  if (existing && existing.status !== 'disabled') return fail('That hostname is already registered to this workspace.');
  const id = existing?.id || crypto.randomUUID();
  try {
    await withOrg(pool, orgId, async c => existing
      ? c.query(`update help_custom_domains set status='pending',ssl_status='pending',cloudflare_status='pending',
          cloudflare_ssl_status='pending',cloudflare_hostname_id=null,ownership_verification='{}'::jsonb,
          ssl_validation_records='[]'::jsonb,verification_errors='[]'::jsonb,verified_at=null,
          last_checked_at=null,updated_at=now() where org_id=$1 and id=$2`, [orgId, id])
      : c.query(
          `insert into help_custom_domains (id,org_id,hostname,status,ssl_status,cloudflare_status,cloudflare_ssl_status)
           values ($1,$2,$3,'pending','pending','pending','pending')`, [id, orgId, host]
        ));
  } catch (e) {
    if (e.code === '23505') return fail('That hostname is already registered.'); throw e;
  }
  let cloudflareHostnameId = '';
  try {
    const org = (await pool.query('select slug from "organization" where id=$1', [orgId])).rows[0];
    const result = await api(env, '', { method: 'POST', body: JSON.stringify({
      hostname: host,
      custom_metadata: { effdesk_org_id: orgId, effdesk_workspace: String(org?.slug || '') },
      ssl: { method: 'txt', type: 'dv', bundle_method: 'ubiquitous', settings: { min_tls_version: '1.2', http2: 'on', tls_1_3: 'on' } }
    }) }, fetchFn);
    cloudflareHostnameId = clean(result?.id, 80);
    if (!cloudflareHostnameId) throw new Error('Cloudflare did not return a hostname ID.');
    const s = snapshot(result);
    await withOrg(pool, orgId, async c => c.query(
      `update help_custom_domains set cloudflare_hostname_id=$3,status=$4,ssl_status=$5,
       cloudflare_status=$6,cloudflare_ssl_status=$7,ownership_verification=$8::jsonb,
       ssl_validation_records=$9::jsonb,verification_errors=$10::jsonb,last_checked_at=now(),updated_at=now()
       where org_id=$1 and id=$2`,
      [orgId, id, result.id, s.status, s.sslStatus, s.cloudflareStatus, s.cloudflareSslStatus,
       JSON.stringify(s.ownershipVerification), JSON.stringify(s.sslValidationRecords), JSON.stringify(s.verificationErrors)]
    ));
    const row = await byId(pool, orgId, id);
    return { ok: true, domain: publicRow(row, env.PORTAL_CUSTOM_HOSTNAME_TARGET) };
  } catch (e) {
    if (cloudflareHostnameId) { try { await api(env, '/' + encodeURIComponent(cloudflareHostnameId), { method: 'DELETE' }, fetchFn); } catch { /* retain the local failure and surface the original provisioning error */ } }
    await withOrg(pool, orgId, async c => c.query(
      `update help_custom_domains set status='failed',cloudflare_status='failed',
       verification_errors=$3::jsonb,updated_at=now() where org_id=$1 and id=$2`,
      [orgId, id, JSON.stringify([clean(e.message, 500)])]
    ));
    return fail(e.message || 'Cloudflare could not create the hostname.', e.status || 502);
  }
}

export async function refreshCustomDomain(pool, orgId, id, { env = process.env, fetchFn = fetch } = {}) {
  if (!configured(env)) return fail('Custom-domain provisioning is not configured yet.', 503);
  const row = await byId(pool, orgId, clean(id, 80));
  if (!row || !row.cloudflare_hostname_id || row.status === 'disabled') return fail('No active Cloudflare hostname is registered.', 404);
  try {
    const result = await api(env, '/' + encodeURIComponent(row.cloudflare_hostname_id), { method: 'GET' }, fetchFn);
    const s = await saveSnapshot(pool, orgId, row.id, result);
    const updated = await byId(pool, orgId, row.id);
    return { ok: true, domain: publicRow(updated, env.PORTAL_CUSTOM_HOSTNAME_TARGET), ready: s.status === 'active' && s.sslStatus === 'active' };
  } catch (e) { return fail(e.message || 'Cloudflare status could not be refreshed.', e.status || 502); }
}

export async function removeCustomDomain(pool, orgId, id, { env = process.env, fetchFn = fetch } = {}) {
  const row = await byId(pool, orgId, clean(id, 80));
  if (!row || row.status === 'disabled') return fail('No such custom domain.', 404);
  if (row.cloudflare_hostname_id) {
    if (!configured(env)) return fail('Cloudflare is not configured; the hostname cannot be safely removed yet.', 503);
    try { await api(env, '/' + encodeURIComponent(row.cloudflare_hostname_id), { method: 'DELETE' }, fetchFn); }
    catch (e) { return fail(e.message || 'Cloudflare could not remove the hostname.', e.status || 502); }
  }
  await withOrg(pool, orgId, async c => c.query(
    `update help_custom_domains set status='disabled',ssl_status='failed',
      cloudflare_status='deleted',cloudflare_ssl_status='deleted',updated_at=now()
      where org_id=$1 and id=$2`, [orgId, row.id]
  ));
  return { ok: true };
}
