// netlify/functions/portal-domain.mjs
// Private lookup used by the Cloudflare portal Worker. Never expose pending,
// failed, disabled, or TLS-inactive hostnames to the public routing layer.
import crypto from 'node:crypto';
import { logged, captureConsole } from '../../src/log.js';
captureConsole();
import { context } from '../../src/context.js';

const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
});
const equalSecret = (a, b) => {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
};
const normalizeHost = value => {
  const host = String(value || '').trim().toLowerCase().replace(/\\.$/, '');
  if (host.length > 253 || host.includes(':') || !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,63}$/.test(host)) return '';
  return host;
};
export default logged('portal-domain', async req => {
  if (req.method !== 'GET') return json(405, { error: 'Method not allowed.' });
  const { env = process.env, pool } = context();
  if (!equalSecret(req.headers.get('x-effdesk-secret') || '', env.PORTAL_PROXY_SECRET || '')) return json(404, { error: 'Not found.' });
  const hostname = normalizeHost(new URL(req.url).searchParams.get('hostname'));
  if (!hostname) return json(400, { error: 'Invalid hostname.' });
  const result = await pool.query(
    `select o.slug from help_custom_domains d
       join "organization" o on o.id = d.org_id
      where lower(d.hostname) = $1 and d.status = 'active' and d.ssl_status = 'active'
      limit 1`,
    [hostname]
  );
  const slug = result.rows[0]?.slug;
  return slug ? json(200, { ok: true, slug }) : json(404, { error: 'Hostname is not active.' });
});
export const config = { path: '/api/portal-domain' };
