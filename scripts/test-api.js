// scripts/test-api.js: API TOKENS AND THE REST API ON A REAL POSTGRES.
import crypto from 'crypto';
import { check, done } from './lib/check.js';
import { freshDb } from './lib/pg-temp.js';
import { migrate } from './migrate.js';
import { makePool } from '../src/db.js';
import { makeAuth } from '../src/auth.js';
import { makeMailer } from '../src/email.js';
import { tickets, inboundEmail, me } from '../src/handlers.js';
import { grantLicense } from '../src/license.js';
import { ticketToken } from '../src/ticket-mail.js';
import { deliverTicketEmailJob } from '../src/ticket-mail-jobs.js';
import { apiV1 } from '../src/handlers.js';
import { withOrg } from '../src/db.js';
import { requesterEmailBlocked } from '../src/blocklist.js';

const SECRET = crypto.randomBytes(32).toString('base64'), PW = 'correct horse battery', WH = 'whsec_' + crypto.randomBytes(24).toString('base64');
const ENV = { INBOUND_DOMAIN: 'in.effdesk.test', BETTER_AUTH_SECRET: SECRET, RESEND_WEBHOOK_SECRET: WH, RESEND_API_KEY: 're_test' };
const { url } = await freshDb('apiv1'); await migrate(url);
const pool = makePool(url), outbox = [];
const mailer = makeMailer({ transport: async m => { outbox.push(m); } });
const auth = makeAuth({ pool, mailer, secret: SECRET, baseURL: 'http://localhost:8888', requireVerified: false });
const signUp = async (email, name) => { await auth.api.signUpEmail({ body: { email, password: PW, name } }); const r = await auth.api.signInEmail({ body: { email, password: PW }, returnHeaders: true }); const cookie = r.headers.get('set-cookie').split(/,(?=[^;]+=)/).map(c => c.split(';')[0]).join('; '); return { cookie, headers: new Headers({ cookie }), user: r.response.user }; };
const olivia = await signUp('olivia@acme.test', 'Olivia'), ann = await signUp('ann@acme.test', 'Ann'), otto = await signUp('otto@beta.test', 'Otto');
const acme = await auth.api.createOrganization({ body: { name: 'Acme', slug: 'acme' }, headers: olivia.headers });
const beta = await auth.api.createOrganization({ body: { name: 'Beta', slug: 'beta' }, headers: otto.headers });
await auth.api.addMember({ body: { userId: ann.user.id, role: 'member', organizationId: acme.id } });
await grantLicense(pool, { orgId: acme.id, actorEmail: 'owner@effdesk.test', note: 'test' });
const call = async (who, body) => { const r = await tickets(new Request('http://x/api/tickets', { method: 'POST', headers: { 'content-type': 'application/json', cookie: who.cookie }, body: JSON.stringify(body) }), { pool, auth, mailer, env: ENV }); return { status: r.status, body: await r.json(), retryAfter: r.headers.get('retry-after') }; };
const A = (who, action, extra = {}) => call(who, { orgId: acme.id, action, ...extra }), B = (who, action, extra = {}) => call(who, { orgId: beta.id, action, ...extra });
// Customer self-service sandbox provisioning is restricted to Pro owners/admins.
const beforeSandbox = await A(olivia, 'sandbox-get');
check('sandbox settings report production with no sandbox before provisioning', beforeSandbox.status === 200 && beforeSandbox.body.environment === 'production' && beforeSandbox.body.sandbox === null);
check('only a workspace owner or admin can provision a sandbox', (await A(ann, 'sandbox-create')).status === 403);
const createdSandbox = await A(olivia, 'sandbox-create'), sandboxOrg = createdSandbox.body.sandbox;
check('a Pro customer can self-serve an isolated sandbox', createdSandbox.status === 200 && sandboxOrg.slug === 'acme-sandbox' && sandboxOrg.name === 'Acme — Sandbox' && createdSandbox.body.members === 2);
check('the sandbox copies workspace memberships and roles, not production ticket data', (await pool.query('select count(*)::int n from member where "organizationId"=$1', [sandboxOrg.id])).rows[0].n === 2 && (await pool.query('select count(*)::int n from tickets where org_id=$1', [sandboxOrg.id])).rows[0].n === 0);
check('sandbox creation is idempotent and visible in the workspace list', (await A(olivia, 'sandbox-create')).body.existing === true && (await me(new Request('http://x/api/me', { headers: { cookie: olivia.cookie } }), { pool, auth, env: ENV }).then(r => r.json())).organizations.some(o => o.id === sandboxOrg.id));
check('a free-plan customer cannot provision a sandbox', (await B(otto, 'sandbox-create')).status === 402);
check('the environment page identifies the linked sandbox', (await A(olivia, 'sandbox-get')).body.sandbox.id === sandboxOrg.id);
check('the sandbox inherits the production feature entitlements', (await call(olivia, { orgId: sandboxOrg.id, action: 'sandbox-get' })).body.environment === 'sandbox' && (await call(olivia, { orgId: sandboxOrg.id, action: 'init' })).body.features.includes('sandbox'));
check('a sandbox cannot provision a nested sandbox', (await call(olivia, { orgId: sandboxOrg.id, action: 'sandbox-create' })).status === 409);
await A(olivia, 'mail-save', { inbox: 'acme', replyMode: 'ticket' });
const api = async (token, method, path, body) => { const r = await apiV1(new Request('https://x.test/api/v1' + path, { method, headers: { ...(token ? { authorization: 'Bearer ' + token } : {}), 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), { pool, mailer, env: ENV }); return { status: r.status, body: await r.json(), retryAfter: r.headers.get('retry-after') }; };
check('only an admin on a plan with the API can make tokens', (await A(ann, 'token-create', { name: 'x' })).status === 403 && (await B(otto, 'token-create', { name: 'x' })).status === 402 && (await A(olivia, 'token-create', { name: '' })).status === 400);
const tk = await A(olivia, 'token-create', { name: 'Zapier' });
check('a token is shown once, looks right, and the list shows only its start', tk.status === 200 && /^effk\.[^.]+\.[\w-]{40}$/.test(tk.body.token) && !JSON.stringify((await A(olivia, 'tokens-list')).body).includes(tk.body.token) && (await A(olivia, 'tokens-list')).body.tokens[0].prefix.length === 6);
const T = tk.body.token;
check('no token, a wrong token and a token for another secret are all refused', (await api(null, 'GET', '/tickets')).status === 401 && (await api('effk.' + acme.id + '.' + 'A'.repeat(40), 'GET', '/tickets')).status === 401 && (await api('Bearer x', 'GET', '/tickets')).status === 401);
const c1 = await api(T, 'POST', '/tickets', { subject: 'From the API', body: 'hello', requesterEmail: 'tina@example.com', requesterName: 'Tina' });
check('a ticket can be created through the API, and it says it came from the API', c1.status === 201 && c1.body.ticket.number === 1 && c1.body.ticket.channel === 'api');
check('bad input is a 400 with a reason', (await api(T, 'POST', '/tickets', { subject: '', body: 'x', requesterEmail: 'a@b.co' })).status === 400);
const l = await api(T, 'GET', '/tickets?status=open'); check('tickets can be listed', l.status === 200 && l.body.tickets.length === 1 && l.body.counts.open === 1);
const g = await api(T, 'GET', '/tickets/1'); check('one ticket comes back with its public messages', g.status === 200 && g.body.messages.length === 1 && g.body.messages[0].body === 'hello' && (await api(T, 'GET', '/tickets/99')).status === 404);
outbox.length = 0;
const cm = await api(T, 'POST', '/tickets/1/comments', { body: 'Fixed!', status: 'solved' });
check('a public comment queues customer email and can solve the ticket', cm.status === 201 && cm.body.email === 'queued' && (await api(T, 'GET', '/tickets/1')).body.ticket.status === 'solved');
const apiMessage = await withOrg(pool, acme.id, async c => (await c.query(
  "select id from ticket_messages where org_id=$1 and ticket_id=(select id from tickets where org_id=$1 and number=1) and kind='agent' and body='Fixed!' order by id desc limit 1",
  [acme.id]
)).rows[0]);
const apiJob = apiMessage && await withOrg(pool, acme.id, async c => (await c.query(
  "select payload,attempts,max_attempts from background_jobs where org_id=$1 and job_type='ticket.email.deliver' and idempotency_key=$2",
  [acme.id, 'ticket-message:' + apiMessage.id]
)).rows[0]);
check('the API comment creates its durable delivery job', !!apiMessage && !!apiJob);
if (apiMessage && apiJob) await deliverTicketEmailJob(pool, mailer, null, ENV, acme.id, apiJob.payload, apiJob);
check('the API public comment is sent to the customer by the background worker', outbox.some(m => /Fixed!/.test(m.text || '')));
await api(T, 'POST', '/tickets/1/comments', { body: 'private', public: false });
check('a private note is not shown in the API listing of messages', !(await api(T, 'GET', '/tickets/1')).body.messages.some(m => m.body === 'private'));
const p = await api(T, 'PATCH', '/tickets/1', { priority: 'high', tags: ['vip'], status: 'open' });
check('a ticket can be updated', p.status === 200 && p.body.ticket.priority === 'high' && p.body.ticket.tags[0] === 'vip' && (await api(T, 'PATCH', '/tickets/1', { priority: 'huge' })).status === 400);
const d = (await A(olivia, 'get', { number: 1 })).body; check('the desk shows the API as the author', d.messages.some(m => /API: Zapier/.test(m.author_name)));
check('another organization\'s ticket numbers are not reachable with this token', (await api(T, 'GET', '/tickets/2')).status === 404 && (await api(T, 'DELETE', '/tickets/1')).status === 405 && (await api(T, 'GET', '/users')).status === 404);
const tk2 = await A(olivia, 'token-create', { name: 'Rate limit test' });
const realDateNow = Date.now;
let burst, retry;
try {
  // Keep every request in one fixed-window bucket; otherwise a burst that
  // straddles a minute boundary can legitimately be split across two windows.
  Date.now = () => 1_800_000_000_000;
  burst = [];
  for (let i = 0; i < 301; i++) burst.push(await api(tk2.body.token, 'GET', '/tickets/99'));
  retry = await api(tk2.body.token, 'GET', '/tickets/99');
} finally {
  Date.now = realDateNow;
}
check('REST API tokens are limited to 300 requests per minute', burst.slice(0, 300).every(x => x.status === 404) && burst[300].status === 429);
check('rate-limit response tells integrations when to retry', retry.status === 429 && retry.retryAfter === '60');
const tk3 = await A(olivia, 'token-create', { name: 'Blocklist test' });
check('exact requester email blocks are enforced by the shared blocklist', await (async () => {
  await pool.query("insert into platform_request_blocks(kind,value,reason,created_by) values('email','blocked@example.com','abuse','owner')");
  return await requesterEmailBlocked(pool,'BLOCKED@example.com') && !(await requesterEmailBlocked(pool,'other@example.com'));
})());
check('domain blocks match every address at that domain', await (async () => {
  await pool.query("insert into platform_request_blocks(kind,value,reason,created_by) values('domain','blocked.test','abuse','owner')");
  return await requesterEmailBlocked(pool,'person@blocked.test') && !(await requesterEmailBlocked(pool,'person@other.test'));
})());
check('blocked requester emails cannot create API tickets', (await api(tk3.body.token,'POST','/tickets',{subject:'Blocked',body:'no',requesterEmail:'blocked@example.com'})).status===403);
check('a blocked API credential is rejected before API access', await (async () => {
  await pool.query("insert into platform_request_blocks(kind,value,org_id,token_id,reason,created_by) values('api_token',$1,$2,$3,'abuse','owner')",['acme:'+tk3.body.id,acme.id,tk3.body.id]);
  return (await api(tk3.body.token,'GET','/tickets')).status===401;
})());
check('a revoked token stops working at once', (await A(olivia, 'token-delete', { id: tk.body.id })).status === 200 && (await api(T, 'GET', '/tickets')).status === 401);
done();
