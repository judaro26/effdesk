// scripts/test-custom-domains.js: Cloudflare custom-hostname lifecycle and safe workspace-facing DNS instructions.
import { check, done } from './lib/check.js';
import { normalizeCustomHostname, addCustomDomain, listCustomDomains, refreshCustomDomain, removeCustomDomain } from '../src/custom-domains.js';

check('custom hostnames are normalized and EffDesk-owned or malformed hosts are rejected',
  normalizeCustomHostname(' Help.Example.com. ') === 'help.example.com'
  && normalizeCustomHostname('effdesk.com') === ''
  && normalizeCustomHostname('mdv.effdesk.com') === ''
  && normalizeCustomHostname('https://help.example.com') === ''
  && normalizeCustomHostname('127.0.0.1') === ''
  && normalizeCustomHostname('-bad.example.com') === '');

const rows = new Map();
const pool = {
  async connect() {
    return {
      escapeLiteral: value => "'" + String(value).replace(/'/g, "''") + "'",
      async query(sql, params = []) {
        if (/^(?:begin\b|commit\b|rollback\b)/i.test(sql.trim())) return { rows: [] };
        if (sql.includes('select id,status from help_custom_domains')) {
          const row = [...rows.values()].find(x => x.hostname.toLowerCase() === String(params[0]).toLowerCase());
          return { rows: row ? [{ id: row.id, status: row.status }] : [] };
        }
        if (sql.includes('insert into help_custom_domains')) {
          const row = { id: params[0], org_id: params[1], hostname: params[2], status: 'pending', ssl_status: 'pending', cloudflare_status: 'pending', cloudflare_ssl_status: 'pending', ownership_verification: {}, ssl_validation_records: [], verification_errors: [], created_at: '2026-12-02T00:00:00Z', updated_at: '2026-12-02T00:00:00Z' };
          rows.set(row.id, row); return { rows: [] };
        }
        if (sql.includes('update help_custom_domains set status=\'pending\',ssl_status=\'pending\'')) {
          const row = rows.get(params[1]); Object.assign(row, { status: 'pending', ssl_status: 'pending', cloudflare_status: 'pending', cloudflare_ssl_status: 'pending', cloudflare_hostname_id: null, ownership_verification: {}, ssl_validation_records: [], verification_errors: [], verified_at: null, last_checked_at: null }); return { rows: [] };
        }
        if (sql.includes('where org_id=$1 and status <>')) {
          return { rows: [...rows.values()].filter(x => x.org_id === params[0] && x.status !== 'disabled').map(x => ({ ...x })) };
        }
        if (sql.includes('select * from help_custom_domains')) {
          const row = rows.get(params[1]); return { rows: row && row.org_id === params[0] ? [{ ...row }] : [] };
        }
        if (sql.includes('update help_custom_domains set cloudflare_hostname_id')) {
          const row = rows.get(params[1]); Object.assign(row, { cloudflare_hostname_id: params[2], status: params[3], ssl_status: params[4], cloudflare_status: params[5], cloudflare_ssl_status: params[6], ownership_verification: JSON.parse(params[7]), ssl_validation_records: JSON.parse(params[8]), verification_errors: JSON.parse(params[9]), last_checked_at: '2026-12-02T00:01:00Z' }); return { rows: [] };
        }
        if (sql.includes('update help_custom_domains set status=$3')) {
          const row = rows.get(params[1]); Object.assign(row, { status: params[2], ssl_status: params[3], cloudflare_status: params[4], cloudflare_ssl_status: params[5], ownership_verification: JSON.parse(params[6]), ssl_validation_records: JSON.parse(params[7]), verification_errors: JSON.parse(params[8]), last_checked_at: '2026-12-02T00:02:00Z' }); return { rows: [] };
        }
        if (sql.includes('update help_custom_domains set status=\'disabled\'')) {
          const row = rows.get(params[1]); Object.assign(row, { status: 'disabled', ssl_status: 'failed', cloudflare_status: 'deleted', cloudflare_ssl_status: 'deleted' }); return { rows: [] };
        }
        throw new Error('Unexpected test SQL: ' + sql);
      },
      release() {}
    };
  },
  async query(sql) {
    if (sql.includes('select slug from "organization"')) return { rows: [{ slug: 'acme' }] };
    throw new Error('Unexpected pool SQL: ' + sql);
  }
};
const env = { CLOUDFLARE_API_TOKEN: 'legacy-token-must-not-be-used', CLOUDFLARE_CUSTOM_HOSTNAME_API_TOKEN: 'test-secret-not-for-client', CLOUDFLARE_ZONE_ID: 'zone-test', PORTAL_CUSTOM_HOSTNAME_TARGET: 'customers.effdesk.com' };
let calls = [];
const pendingFetch = async (url, init) => {
  calls.push({ url, init });
  return Response.json({ success: true, result: {
    id: 'cf-host-123', hostname: 'help.example.com', status: 'pending',
    ownership_verification: { name: '_cf-custom-hostname.help.example.com', type: 'txt', value: 'owner-token' },
    ssl: { status: 'pending_validation', validation_records: [{ txt_name: '_acme-challenge.help.example.com', txt_value: 'certificate-token', status: 'pending' }] }
  } });
};
const added = await addCustomDomain(pool, 'org-1', 'Help.Example.com', { env, fetchFn: pendingFetch });
check('a valid hostname is provisioned with Cloudflare TXT validation without requiring custom metadata entitlement',
  added.ok && added.domain.hostname === 'help.example.com'
  && added.domain.ownershipVerification.value === 'owner-token'
  && added.domain.sslValidationRecords[0].txt_value === 'certificate-token'
  && calls[0].init.headers.Authorization === 'Bearer test-secret-not-for-client' && calls[0].init.headers.Authorization !== 'Bearer legacy-token-must-not-be-used'
  && JSON.parse(calls[0].init.body).ssl.method === 'txt'
  && !Object.hasOwn(JSON.parse(calls[0].init.body), 'custom_metadata'));

rows.get(added.domain.id).status = 'failed';
const retried = await addCustomDomain(pool, 'org-1', 'help.example.com', { env, fetchFn: pendingFetch });
check('a failed Cloudflare registration can be retried without deleting the workspace record', retried.ok && retried.domain.id === added.domain.id);

check('the workspace-facing response never contains the Cloudflare API token',
  !JSON.stringify(added).includes('test-secret-not-for-client') && !JSON.stringify(added).includes('legacy-token-must-not-be-used'));

let invalidCalls = 0;
const invalid = await addCustomDomain(pool, 'org-1', 'https://bad.example.com', { env, fetchFn: async () => { invalidCalls++; } });
check('invalid hostnames are rejected before any Cloudflare request', !invalid.ok && invalidCalls === 0);

const legacyOnly = await listCustomDomains(pool, 'org-1', { CLOUDFLARE_API_TOKEN: 'legacy-token', CLOUDFLARE_ZONE_ID: 'zone-test', PORTAL_CUSTOM_HOSTNAME_TARGET: 'customers.effdesk.com' });
check('legacy shared Cloudflare token alone does not enable custom-hostname provisioning', !legacyOnly.configured);

const list = await listCustomDomains(pool, 'org-1', env);
check('the domain list includes the configured CNAME target and registered hostnames',
  list.ok && list.dnsTarget === 'customers.effdesk.com' && list.domains.length === 1);

let refreshedUrl = '';
const refreshed = await refreshCustomDomain(pool, 'org-1', added.domain.id, {
  env, fetchFn: async (url, init) => { refreshedUrl = url; return Response.json({ success: true, result: {
    id: 'cf-host-123', hostname: 'help.example.com', status: 'active',
    ownership_verification: { name: '_cf-custom-hostname.help.example.com', type: 'txt', value: 'owner-token' },
    ssl: { status: 'active', validation_records: [] }
  } }); }
});
check('refresh reads the Cloudflare source of truth and activates only when hostname and TLS are active',
  refreshed.ok && refreshed.ready && refreshed.domain.status === 'active' && refreshed.domain.sslStatus === 'active'
  && refreshedUrl.endsWith('/custom_hostnames/cf-host-123'));

let deleted = false;
const removed = await removeCustomDomain(pool, 'org-1', added.domain.id, {
  env, fetchFn: async (url, init) => { deleted = init.method === 'DELETE' && url.endsWith('/cf-host-123'); return Response.json({ success: true, result: { id: 'cf-host-123' } }); }
});
const after = await listCustomDomains(pool, 'org-1', env);
check('removal deletes the Cloudflare hostname and disables local routing without deleting the workspace record',
  removed.ok && deleted && after.domains.length === 0);

done();
