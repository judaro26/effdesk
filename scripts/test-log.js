// scripts/test-log.js: LOGGING: one line per request, nothing private in it, sent to Axiom (and any other drain) without ever slowing or breaking a request.
import { check, done } from './lib/check.js';
import { logged, log, annotate, scrub, ship, sinks, captureConsole, recordRequestDbActivity, requestLifecycleTiming } from '../src/log.js';
const sent = []; let fail = false, ENV = {}; const realLog = console.log, realWarn = console.warn, realErr = console.error; let printed = [];
console.log = (...a) => { printed.push(a.join(' ')); }; console.warn = (...a) => { printed.push(a.join(' ')); }; console.error = (...a) => { printed.push(a.join(' ')); };
sinks.fetch = async (url, init) => { if (fail) throw new Error('down'); sent.push({ url, init, lines: JSON.parse(init.body) }); return { ok: true }; };
sinks.env = () => ENV; captureConsole();
const req = (path = '/api/tickets?token=SECRET123&q=a@b.co', method = 'POST') => new Request('https://app.effdesk.com' + path, { method, headers: { referer: 'https://shop.test/page', 'x-country': 'US' } });
// scrubbing
const sc = scrub({ password: 'pw', token: 't', email: 'a@b.co', body: 'hello there', subject: 'Hi', ok: true, nested: { cookie: 'c', n: 3 }, messages: 4, error: new Error('boom') });
check('passwords, tokens, emails, subjects and text never go into a line', sc.password === '[removed]' && sc.token === '[removed]' && sc.email === '[removed]' && sc.body === '[removed]' && sc.subject === '[removed]' && sc.nested.cookie === '[removed]');
check('counts, flags and safe error diagnostics stay', sc.ok === true && sc.nested.n === 3 && sc.messages === 4 && sc.error.message === 'boom' && /Error: boom/.test(sc.error.stack));
const privateError = new Error('failed to process customer a.person@example.com token=super-secret-value query="private customer note content"');
privateError.code = 'E_PRIVATE';
const privateScrubbed = scrub({ error: privateError });
check('error messages and stacks redact emails, credentials and quoted user content', !/a\.person@example\.com|super-secret-value|private customer note content/.test(JSON.stringify(privateScrubbed)) && /failed to process customer/.test(privateScrubbed.error.message) && privateScrubbed.error.code === 'E_PRIVATE');
check('free-form log strings redact common PII and credentials', !/a\.person@example\.com|Bearer abc-secret|token=raw-secret/.test(JSON.stringify(scrub({ diagnostic: 'request from a.person@example.com Bearer abc-secret https://example.test/?token=raw-secret' }))));
// with no drain configured the line only goes to the function log
ENV = {}; let res = await logged('tickets', async () => { annotate({ org: 'o1', user: 'u1', action: 'list', email: 'x@y.co' }); return new Response('{}', { status: 200 }); })(req());
const line = JSON.parse(printed.find(l => /"event":"request"/.test(l)));
check('every call writes one request line with method, path, status, time, workspace, person and action', line.event === 'request' && line.fn === 'tickets' && line.method === 'POST' && line.path === '/api/tickets' && line.status === 200 && typeof line.ms === 'number' && line.org === 'o1' && line.user === 'u1' && line.action === 'list' && line.level === 'info');
check('the query string (it can hold tokens) and annotated emails are not logged', !/SECRET123/.test(JSON.stringify(line)) && !/a@b\.co|x@y\.co/.test(JSON.stringify(line)) && line.email === '[removed]');
check('the answer carries a request id that matches the line', res.headers.get('x-request-id') === line.request_id && sent.length === 0);
// Axiom
ENV = { AXIOM_TOKEN: 'xaat-1', AXIOM_DATASET: 'effdesk', DEPLOY_ID: 'abc123def456789' };
res = await logged('tickets', async () => new Response('x', { status: 403 }))(req());
const ax = sent[0];
check('with Axiom set, the lines are posted to the dataset with the token', ax && ax.url === 'https://api.axiom.co/v1/datasets/effdesk/ingest' && ax.init.headers.Authorization === 'Bearer xaat-1' && Array.isArray(ax.lines) && ax.lines[0]._time && ax.lines[0].deploy === 'abc123def456');
check('a refused call is logged as a warning, a server error as an error', ax.lines[0].level === 'warn' && ax.lines[0].status === 403);
ENV = { AXIOM_TOKEN: 'x', AXIOM_DATASET: 'd', AXIOM_DOMAIN: 'https://api.eu.axiom.co/' }; await logged('a', async () => new Response('x'))(req('/a')); check('the EU address can be used', /^https:\/\/api\.eu\.axiom\.co\/v1\/datasets\/d\/ingest$/.test(sent[sent.length - 1].url));
ENV = { LOG_DRAIN_URL: 'https://in.logs.example.com', LOG_DRAIN_TOKEN: 'tok' }; await logged('a', async () => new Response('x'))(req('/b')); const dr = sent[sent.length - 1];
check('any other service can be a drain', dr.url === 'https://in.logs.example.com' && dr.init.headers.Authorization === 'Bearer tok');
// errors
ENV = { AXIOM_TOKEN: 'x', AXIOM_DATASET: 'd' }; sent.length = 0; printed = [];
res = await logged('tickets', async () => { throw new Error('database is down for user a@b.co'); })(req('/api/tickets'));
const body = await res.json();
check('an exception becomes a clean 500 with a request id, and the page never sees the error text', res.status === 500 && /Something went wrong/.test(body.error) && body.requestId === res.headers.get('x-request-id') && !/database/.test(JSON.stringify(body)));
check('the exception is logged with its stack, plus the request line as an error', sent[0].lines.some(l => l.event === 'exception' && /Error/.test(l.error.stack)) && sent[0].lines.some(l => l.event === 'request' && l.level === 'error' && l.status === 500));
check('transient pool acquisition timeouts return 503 with Retry-After and no driver details', (await logged('tickets', async () => { const e = new Error('timeout exceeded when trying to connect'); throw e; })(req('/api/tickets'))).status === 503);
res = await logged('tickets', async () => { const e = new Error('too many connections'); e.code = '53300'; throw e; })(req('/api/tickets'));
const retryBody = await res.json();
check('retryable database responses include a short retry hint and safe message', res.status === 503 && res.headers.get('Retry-After') === '2' && /retry shortly/i.test(retryBody.error) && retryBody.requestId === res.headers.get('x-request-id') && !/53300|connections/.test(JSON.stringify(retryBody)));
{ const alerts = []; sinks.onError = e => alerts.push(e); await logged('tickets', async () => { const e = new Error('timeout exceeded when trying to connect'); throw e; })(req('/api/tickets')); check('retryable database 503 responses do not create error-tracker incidents', alerts.length === 0); await logged('tickets', async () => new Response('busy', { status: 503 }))(req('/api/tickets')); check('unmarked service-unavailable responses remain visible to error tracking', alerts.length === 1 && alerts[0].status === 503); sinks.onError = null; }
res = await logged('tickets', async () => { const e = new Error('duplicate key value violates unique constraint'); e.code = '23505'; throw e; })(req('/api/tickets'));
check('ordinary database constraint errors remain server errors, not retryable overload responses', res.status === 500 && !res.headers.has('Retry-After'));
// console.warn from existing code, and extra events
sent.length = 0; await logged('x', async () => { console.warn('csat error: boom'); log('info', 'email', { ok: true, to_domain: 'example.com' }); return new Response('ok'); })(req('/c'));
check('console warnings and extra events join the same request', sent[0].lines.some(l => l.event === 'console' && /csat error/.test(l.message_text)) && sent[0].lines.some(l => l.event === 'email' && l.to_domain === 'example.com') && new Set(sent[0].lines.map(l => l.request_id)).size === 1);
sent.length = 0; await logged('x', async () => { console.error('failed customer lookup a.person@example.com token=raw-console-secret "private ticket body contents"'); return new Response('ok'); })(req('/private'));
check('captured console errors redact PII, credentials and quoted customer text', !/a\.person@example\.com|raw-console-secret|private ticket body contents/.test(JSON.stringify(sent[0].lines)) && sent[0].lines.some(l => l.event === 'console' && /failed customer lookup/.test(l.message_text)));
// a broken drain never breaks the request
fail = true; res = await logged('x', async () => new Response('fine', { status: 200 }))(req('/d')); check('a log service that is down changes nothing for the visitor', res.status === 200 && await res.text() === 'fine'); fail = false;
let waited = null; await logged('x', async () => new Response('ok'))(req('/e'), { waitUntil: p => { waited = p; } }); check('on Netlify the sending happens after the answer (waitUntil)', waited && typeof waited.then === 'function'); await waited;
res = await logged('cron', async () => undefined)(req('/cron', 'GET')); check('a scheduled function that returns nothing is fine', res.status === 200);

const lifecycle = requestLifecycleTiming({ path: '/api/chat/poll', handler_ms: 125, status: 200, db: { transactions: 2, transaction_ms: 80, acquire_ms: 12, sql_queries: 5, sql_ms: 34 } });
check('request lifecycle timing separates handler, transaction, acquisition, SQL and outside-transaction time', lifecycle.path === '/api/chat/poll' && lifecycle.handler_ms === 125 && lifecycle.db_transactions === 2 && lifecycle.db_transaction_ms === 80 && lifecycle.db_acquire_ms === 12 && lifecycle.db_sql_queries === 5 && lifecycle.db_sql_ms === 34 && lifecycle.outside_db_ms === 45 && lifecycle.status === 200);
check('request lifecycle timing exposes only aggregate fields', Object.keys(lifecycle).sort().join(',') === 'db_acquire_ms,db_sql_ms,db_sql_queries,db_transaction_ms,db_transactions,handler_ms,outside_db_ms,path,status');
ENV = { AXIOM_TOKEN: 'x', AXIOM_DATASET: 'd', PERFORMANCE_REQUEST_LIFECYCLE_SAMPLE_RATE: '1' }; sent.length = 0;
await logged('chat', async () => {
  recordRequestDbActivity('transaction', { ms: 40, acquire_ms: 8 });
  recordRequestDbActivity('sql', { ms: 15 });
  return new Response('ok');
})(req('/api/chat/poll'));
const lifecycleLines = sent[0] && sent[0].lines || [];
const lifecycleLine = lifecycleLines.find(l => l.event === 'request_lifecycle_timing');
check('sampled request lifecycle log includes aggregate DB activity without identifiers or SQL text', lifecycleLine && lifecycleLine.fn === 'chat' && lifecycleLine.handler_ms >= 0 && lifecycleLine.db_transactions === 1 && lifecycleLine.db_transaction_ms === 40 && lifecycleLine.db_acquire_ms === 8 && lifecycleLine.db_sql_queries === 1 && lifecycleLine.db_sql_ms === 15 && lifecycleLine.outside_db_ms >= 0 && !/org|user|sql_text|query_text|email|message/i.test(Object.keys(lifecycleLine).join(' ')));

// outside a request
sent.length = 0; log('info', 'startup', { n: 1 }); await new Promise(r => setTimeout(r, 20)); check('a line outside any request is still sent', sent.length === 1 && sent[0].lines[0].event === 'startup');
{ let got = []; sinks.onError = e => got.push(e); const w = logged('warnfn', async () => { console.error("(node:10) Warning: SECURITY WARNING: The SSL modes 'prefer', 'require'"); return new Response('ok'); }); await w(new Request('http://x/api/w'), {}); check('a Node warning printed to the error stream is logged but is not tracked as an error', got.length === 0); const e2 = logged('errfn', async () => { console.error('real trouble'); return new Response('ok'); }); await e2(new Request('http://x/api/e'), {}); check('a real console error still is', got.length === 1); sinks.onError = null; }
{ const { explicitSsl } = await import('../src/db.js'); check('sslmode=require is made explicit (verify-full), other settings stay', explicitSsl('postgres://u:p@h/db?sslmode=require&channel_binding=require') === 'postgres://u:p@h/db?sslmode=verify-full&channel_binding=require' && explicitSsl('postgres://h/db') === 'postgres://h/db' && explicitSsl('postgres://h/db?sslmode=disable') === 'postgres://h/db?sslmode=disable'); }
console.log = realLog; console.warn = realWarn; console.error = realErr;
done(); process.exit(0);
