// scripts/test-csat.js: CUSTOMER SATISFACTION ON A REAL POSTGRES: the queued survey email, signed link, rating page, switch, and reports.
import crypto from 'crypto';
import { check, done } from './lib/check.js';
import { freshDb } from './lib/pg-temp.js';
import { migrate } from './migrate.js';
import { makePool } from '../src/db.js';
import { makeAuth } from '../src/auth.js';
import { makeMailer } from '../src/email.js';
import { tickets, inboundEmail } from '../src/handlers.js';
import { grantLicense } from '../src/license.js';
import { ticketToken } from '../src/ticket-mail.js';
import { helpCenter } from '../src/handlers.js';
import { csatToken } from '../src/csat.js';
import { withOrg } from '../src/db.js';
import { runJobs } from '../src/jobs.js';
import { deliverAgentNoticeJob, deliverCsatSurveyJob } from '../src/notification-jobs.js';
import { notifyTicket } from '../src/notify.js';

const SECRET = crypto.randomBytes(32).toString('base64'), PW = 'correct horse battery', WH = 'whsec_' + crypto.randomBytes(24).toString('base64');
const ENV = { INBOUND_DOMAIN: 'in.effdesk.test', BETTER_AUTH_SECRET: SECRET, RESEND_WEBHOOK_SECRET: WH, RESEND_API_KEY: 're_test' };
const { url } = await freshDb('csat'); await migrate(url);
const pool = makePool(url), outbox = [];
const mailer = makeMailer({ transport: async m => { outbox.push(m); } });
const auth = makeAuth({ pool, mailer, secret: SECRET, baseURL: 'http://localhost:8888', requireVerified: false });
const signUp = async (email, name) => { await auth.api.signUpEmail({ body: { email, password: PW, name } }); const r = await auth.api.signInEmail({ body: { email, password: PW }, returnHeaders: true }); const cookie = r.headers.get('set-cookie').split(/,(?=[^;]+=)/).map(c => c.split(';')[0]).join('; '); return { cookie, headers: new Headers({ cookie }), user: r.response.user }; };
const olivia = await signUp('olivia@acme.test', 'Olivia'), ann = await signUp('ann@acme.test', 'Ann'), otto = await signUp('otto@beta.test', 'Otto');
const acme = await auth.api.createOrganization({ body: { name: 'Acme', slug: 'acme' }, headers: olivia.headers });
const beta = await auth.api.createOrganization({ body: { name: 'Beta', slug: 'beta' }, headers: otto.headers });
await auth.api.addMember({ body: { userId: ann.user.id, role: 'member', organizationId: acme.id } });
await grantLicense(pool, { orgId: acme.id, actorEmail: 'owner@effdesk.test', note: 'test' });
const flushJobs = () => runJobs(pool, { 'email.agent_notice': (orgId, payload, job) => deliverAgentNoticeJob(pool, mailer, orgId, payload, job), 'email.csat_survey': (orgId, payload, job) => deliverCsatSurveyJob(pool, mailer, ENV, orgId, payload, job) }, { batchSize: 50 });
const call = async (who, body) => { const r = await tickets(new Request('http://x/api/tickets', { method: 'POST', headers: { 'content-type': 'application/json', cookie: who.cookie }, body: JSON.stringify(body) }), { pool, auth, mailer, env: ENV }); const result = { status: r.status, body: await r.json() }; await flushJobs(); return result; };
const A = (who, action, extra = {}) => call(who, { orgId: acme.id, action, ...extra }), B = (who, action, extra = {}) => call(who, { orgId: beta.id, action, ...extra });
await A(olivia, 'mail-save', { inbox: 'acme', replyMode: 'ticket' });
const web = async (method, path, body) => { const r = await helpCenter(new Request('https://app.effdesk.test' + path, { method, headers: body ? { 'content-type': 'application/x-www-form-urlencoded', origin: 'https://app.effdesk.test' } : {}, body }), { pool, mailer, env: ENV }); return { status: r.status, text: await r.text() }; };
const t1 = (await A(olivia, 'create', { subject: 'Heater', body: 'cold', requesterEmail: 'tina@example.com', requesterName: 'Tina Smith' })).body.ticket;
await withOrg(pool, acme.id, c => c.query('update tickets set assignee_id=$3 where org_id=$1 and number=$2', [acme.id, t1.number, ann.user.id]));
outbox.length = 0;
const noticeQueued = await notifyTicket(pool, mailer, acme.id, t1.number, { kind: 'assigned', onlyUserId: ann.user.id, summary: 'Please take a look.' });
check('agent ticket notices are queued without blocking the ticket request', noticeQueued.queued === 1 && outbox.length === 0);
await flushJobs();
const agentNotice = outbox.find(m => /A ticket was assigned to you/.test(m.subject));
check('the notification worker sends agent notices with a stable provider idempotency key', agentNotice && agentNotice.to === 'ann@acme.test' && agentNotice.idempotencyKey && agentNotice.idempotencyKey.startsWith('agent-notice-job:'));
const beforeCrossTenant = outbox.length;
const crossTenantNotice = await deliverAgentNoticeJob(pool, mailer, acme.id, { userId: otto.user.id, number: t1.number, kind: 'assigned' }, { id: 'cross-tenant-test' });
check('agent notice jobs cannot deliver to a user outside the workspace', crossTenantNotice.skipped === true && outbox.length === beforeCrossTenant);
outbox.length = 0; await A(olivia, 'update', { number: t1.number, patch: { status: 'pending' } });
check('nothing is asked before a ticket is solved', outbox.filter(m => /How did we do/.test(m.subject)).length === 0);
await A(olivia, 'reply', { number: t1.number, body: 'Fixed it.', status: 'solved' });
const sv = outbox.filter(m => /How did we do/.test(m.subject));
check('solving a ticket sends one survey link for the five-point scale with provider idempotency', sv.length === 1 && sv[0].to === 'tina@example.com' && /\/help\/acme\/csat\/1\?t=[\w-]{22}/.test(sv[0].html) && !/r=bad|r=good/.test(sv[0].html) && /Tina, how did we do/.test(sv[0].html) && sv[0].idempotencyKey && sv[0].idempotencyKey.startsWith('csat-survey-job:'));
await A(olivia, 'update', { number: t1.number, patch: { status: 'open' } }); outbox.length = 0; await A(olivia, 'update', { number: t1.number, patch: { status: 'solved' } });
check('solving it again does not ask again', outbox.filter(m => /How did we do/.test(m.subject)).length === 0);
const tok = csatToken(ENV, acme.id, 1);
const open1 = await web('GET', `/help/acme/csat/1?t=${tok}&r=bad`);
check('opening the link shows the page with the choice picked, and records nothing', open1.status === 200 && /value="1" checked/.test(open1.text) && (await A(olivia, 'get', { number: 1 })).body.ticket.csat === null);
check('a wrong or missing signature is a plain not-found', (await web('GET', '/help/acme/csat/1?t=nope&r=good')).status === 404 && (await web('GET', '/help/acme/csat/1')).status === 404 && (await web('POST', '/help/acme/csat/1', 't=nope&r=good')).status === 404);
await withOrg(pool, acme.id, c => c.query("insert into webhooks (org_id,url,secret,events,kind,active) values ($1,'https://hooks.example.com/csat','test-secret',ARRAY['csat.submitted'],'json',true)", [acme.id]));
const post1 = await web('POST', '/help/acme/csat/1', `t=${tok}&r=bad&comment=${encodeURIComponent('Took too long <b>')}`);
const csatHookDiagnostics = await withOrg(pool, acme.id, async c => ({
  hooks: (await c.query("select id,events,active from webhooks where org_id=$1", [acme.id])).rows,
  ticket: (await c.query("select number from tickets where org_id=$1 and number=1", [acme.id])).rows,
  jobs: (await c.query("select id,job_type,payload from background_jobs where org_id=$1 and job_type='webhook.deliver' order by created_at desc limit 5", [acme.id])).rows
}));
const csatPayload = csatHookDiagnostics.jobs[0]?.payload;
console.log('[csat-webhook-test]', JSON.stringify({
  postStatus: post1.status,
  hooks: csatHookDiagnostics.hooks.map(h => ({ id: h.id, events: h.events, active: h.active })),
  ticketFound: csatHookDiagnostics.ticket.length === 1,
  recentWebhookJobs: csatHookDiagnostics.jobs.map(j => ({
    id: j.id,
    event: j.payload?.event,
    hasRating: typeof j.payload?.body === 'string' && j.payload.body.includes('"rating":1'),
    containsFreeText: typeof j.payload?.body === 'string' && j.payload.body.includes('Took too long')
  }))
}));
check('CSAT submissions enqueue a tenant-scoped webhook with the five-point rating but no free-text comment', !!csatPayload && csatPayload.event === 'csat.submitted' && csatPayload.body.includes('"rating":1') && !csatPayload.body.includes('Took too long'));
const g1 = (await A(olivia, 'get', { number: 1 })).body.ticket;
check('pressing the button records the rating and comment, and the agent sees it', post1.status === 200 && /Thank you/.test(post1.text) && g1.csat.good === false && g1.csat.rating === 1 && g1.csat.comment === 'Took too long <b>');
await web('POST', '/help/acme/csat/1', `t=${tok}&r=good&comment=`);
check('the customer can change their mind', (await A(olivia, 'get', { number: 1 })).body.ticket.csat.good === true && (await A(olivia, 'get', { number: 1 })).body.ticket.csat.rating === 5);
check('a signature for one ticket does not work for another', (await web('POST', '/help/acme/csat/2', `t=${tok}&r=good`)).status === 404);
const rep = (await A(olivia, 'report', { days: 30 })).body;
check('reports count asked, rated and the share that was good', rep.csat.sent === 1 && rep.csat.rated === 1 && rep.csat.good === 1 && rep.csat.rate === 100 && rep.csat.average === 5 && rep.csat.scale === 5);
check('only an admin can switch surveys off, and it shows in the email settings', (await A(ann, 'csat-set', { on: false })).status === 403 && (await A(olivia, 'csat-set', { on: false })).status === 200 && (await A(olivia, 'mail-get')).body.csatOn === false);
const t2 = (await A(olivia, 'create', { subject: 'Door', body: 'x', requesterEmail: 'tom@example.com' })).body.ticket; outbox.length = 0;
await A(olivia, 'update', { number: t2.number, patch: { status: 'solved' } });
check('with surveys off nothing is sent', outbox.filter(m => /How did we do/.test(m.subject)).length === 0);
check('only workspace admins can change CSAT timing and invitation copy', (await A(ann, 'csat-settings-save', { delayHours: 24, message: 'We appreciate your feedback.' })).status === 403);
const savedCsat = await A(olivia, 'csat-settings-save', { delayHours: 24, message: 'We appreciate your feedback.' });
check('CSAT settings validate and persist a supported delay and bounded custom message', savedCsat.status === 200 && savedCsat.body.settings.delayHours === 24 && savedCsat.body.settings.message === 'We appreciate your feedback.');
const invalidCsatDelay = await A(olivia, 'csat-settings-save', { delayHours: 12, message: 'Nope' });
check('unsupported CSAT delay values are rejected with a client error', invalidCsatDelay.status === 400 && /allowed survey delay/i.test(invalidCsatDelay.body.error || ''));
await A(olivia, 'csat-set', { on: true });
const t3 = (await A(olivia, 'create', { subject: 'Window', body: 'draft', requesterEmail: 'w@example.com' })).body.ticket; outbox.length = 0;
await A(olivia, 'update', { number: t3.number, patch: { status: 'solved' } });
const delayed = await withOrg(pool, acme.id, c => c.query("select run_at from background_jobs where org_id=$1 and job_type='email.csat_survey' and idempotency_key=$2", [acme.id, 'csat-ticket:' + t3.id]));
check('configured CSAT delay schedules delivery without sending immediately', delayed.rows.length === 1 && new Date(delayed.rows[0].run_at).getTime() > Date.now() + 23 * 60 * 60 * 1000 && outbox.filter(m => /How did we do/.test(m.subject)).length === 0);
await deliverCsatSurveyJob(pool, mailer, ENV, acme.id, { number: t3.number }, { id: 'manual-csat-copy-test' });
check('custom CSAT invitation copy is included in the survey email', outbox.some(m => m.html.includes('We appreciate your feedback.')));
done();
