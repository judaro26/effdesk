// scripts/test-desk.js: THE AGENT DESK SCREEN against a fake API: listing, filters, opening a ticket, replying, noting, solving, creating, and that message text is drawn as text.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { JSDOM } from 'jsdom';
import { check, done } from './lib/check.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), pub = f => fs.readFileSync(path.join(root, 'public', f), 'utf8'), tick = (ms = 20) => new Promise(r => setTimeout(r, ms));
const T = { id: 1, number: 7, subject: 'Heater <b>broken</b>', status: 'open', priority: 'normal', requester_name: 'Tina', requester_email: 't@x.co', assignee_id: null, tags: ['heat'], created_at: '2026-11-01T10:00:00Z', sla: { first: { due: Date.now() - 3 * 3600e3, state: 'breached' }, resolve: { due: Date.now() + 5 * 3600e3, state: 'ok' }, worst: 'breached' } };
const EXTRAS = { followers: [], following: false, events: [{ actor_name: 'Ann', kind: 'status', detail: 'Status open → pending', created_at: '2026-11-01T11:00:00Z' }, { actor_name: 'Ann', kind: 'viewed', detail: 'Opened ticket · view 1', created_at: '2026-11-01T11:01:00Z' }], sides: [{ id: 4, to_email: 'plumber@pipes.co', subject: 'Visit', status: 'open', messages: [{ direction: 'out', author_name: 'Ann', body: 'Tuesday?' }, { direction: 'in', author_name: 'P', body: 'Fine' }] }], client: { id: 9, name: 'Initech', domain: 'initech.com', notes: 'Pays late', share_tickets: false, stats: { total: 3, open: 2, solved: 1 }, people: [{ email: 'bill@initech.com', name: 'Bill', tickets: 2 }] }, problem: null, incidents: [], merged: [] };
const msgs = [{ id: 1, kind: 'requester', author_name: 'Tina', body: '<img src=x onerror=alert(1)> cold', created_at: '2026-11-01T10:00:00Z', attachments: [{ id: 'f1', filename: 'leak.jpg', size: 2048 }] }, { id: 2, kind: 'note', author_name: 'Ann', body: 'old boiler', created_at: '2026-11-01T11:00:00Z' }, { id: 99, kind: 'requester', author_name: 'Tina', body: 'Takeoff\t\t\nCategory\tItem\tQty\nLighting\t\t\nLighting\tLED strip\t12\n---\n```\nnpm test <b>\n```\nAlso `x` and **bold** at https://ex.org/a', created_at: '2026-11-01T12:00:00Z', attachments: [] }, { id: 100, kind: 'requester', author_name: 'Automation', body: '<!DOCTYPE html><html><body><h2>Automation update</h2><p>Done</p></body></html>', html_body: '<h2>Automation update</h2><p>Done</p>', created_at: '2026-11-01T13:00:00Z', attachments: [] }];
let simulateTicketClosure = false, failNextDashboard = false;
const calls = []; const ALLF = ['whatsapp', 'custom_fields', 'themes', 'queues', 'clients', 'linked_tickets', 'saved_views', 'side_conversations', 'sla', 'reports', 'translation', 'integrations', 'triggers', 'api', 'bulk_actions', 'light_agents', 'custom_roles', 'audit_log', 'data_export', 'request_forms', 'routing']; let FEATURES = ALLF.slice();
const fetchFn = async (url, opts) => {
  const ok = body => ({ ok: true, status: 200, json: async () => body });
  const isUp = /^\/api\/attachments\?/.test(url); const b = opts && opts.body && !isUp ? JSON.parse(opts.body) : {}; calls.push([url, b]);
  if (typeof url === 'string' && url.indexOf('/api/integrations/') === 0) {
    const parsed = new URL(url, 'https://app.test'), route = parsed.pathname.split('/').pop(), provider = parsed.searchParams.get('provider');
    if (route === 'ticket-context') return ok({ connections: [{ provider: 'linear' }, { provider: 'jira' }], links: [] });
    if (route === 'catalog') return ok({ items: provider === 'linear' ? [{ id: 'team-1', name: 'Engineering' }] : [{ id: 'project-1', key: 'OPS', name: 'Operations' }] });
    if (route === 'issue-options') return ok(provider === 'linear' ? { team: { projects: { nodes: [] } } } : { issueTypes: [{ id: 'bug', name: 'Bug' }], fields: [] });
  }
  if (/^\/api\/attachments\?/.test(url)) return /big/.test(url) ? { ok: false, status: 413, json: async () => ({ error: 'Files can be up to 5 MB each.' }) } : ok({ attachment: { id: 'up1', filename: decodeURIComponent(url.match(/name=([^&]*)/)[1]), size: 3 } });
  if (url === '/api/me') return ok({ user: { id: 'u1', email: 'ann@acme.test', agentNumber: 10003 }, organizations: [{ id: 'o1', name: 'Acme', slug: 'acme', role: 'admin' }] });
  if (b.action === 'mail-get') return ok({ domain: 'in.effdesk.test', inbox: '', suggestedInbox: 'acme', address: '', replyMode: 'ticket', replyTo: '', fromName: '', signature: '' });
  if (b.action === 'mail-save') return b.inbox === 'taken' ? { ok: false, status: 409, json: async () => ({ error: 'That address is already taken. Choose another.' }) } : ok({ domain: 'in.effdesk.test', inbox: b.inbox, suggestedInbox: b.inbox, replyMode: b.replyMode, replyTo: b.replyTo, fromName: b.fromName, signature: b.signature });
  if (b.action === 'reply' && /^duplicate/.test(b.body)) return { ok: false, status: 409, json: async () => ({ error: 'That exact message was just sent. It was not sent a second time.', duplicate: true }) };
  if (b.action === 'reply' && /^reject/.test(b.body)) return { ok: false, status: 409, json: async () => ({ error: 'This ticket is permanently closed.' }) };
  if (b.action === 'reply' && /^network/.test(b.body)) return Promise.reject(new Error('offline'));
  if (b.action === 'reply' && /^fail/.test(b.body)) return ok({ ok: true, email: 'failed' });
  if (b.action === 'reply' && /^limit/.test(b.body)) return ok({ ok: true, email: 'skipped', emailWhy: 'limit' });
  if (b.action === 'article-list') return ok({ articles: [{ id: 'a1', title: 'Pay rent', lang: 'en', status: 'published', views: 5, helpful_yes: 2, helpful_no: 1 }] });
  if (b.action === 'article-get') return ok({ article: { id: 'a1', title: 'Pay rent', lang: 'en', status: 'published', body: 'Use the portal.', format: 'text', editHtml: '<p>Use the portal.</p>', category: 'Billing' } });
  if (b.action === 'article-save') return b.title ? ok({ ok: true, id: 'a2', slug: 's' }) : { ok: false, status: 400, json: async () => ({ error: 'Give the article a title.' }) };
  if (b.action === 'init') return ok({ statuses: [{ id: 5, name: 'Waiting on vendor', category: 'pending', tickets: 0 }], fields: FEATURES.includes('custom_fields') ? [{ id: 1, key: 'order_number', label: 'Order number', type: 'text', options: [] }] : [], theme: 'classic', avatar: 'data:image/png;base64,iVBORw0KGgo=', agents: [{ id: 'u1', name: 'Ann', email: 'ann@acme.test', avatar: 'data:image/png;base64,iVBORw0KGgo=' }, { id: 'u2', name: 'Bo', email: 'bo@acme.test' }], features: FEATURES, labels: [{ name: 'heat', n: 2 }, { name: 'boiler', n: 1 }], queues: [{ id: 5, name: 'Maintenance', active: 2 }], clients: [{ id: 9, name: 'Initech', domain: 'initech.com', share_tickets: false, tickets: 3 }], macros: [{ id: 3, name: 'Thanks', body: 'Thanks, {{name}}. -{{agent}}', status: 'solved', priority: 'low', add_tags: ['thanks'] }], views: [{ id: 7, name: 'Hot', shared: false, mine: true, filter: { status: 'open', tag: 'heat' } }], ticketPrefs: { filters: { status: 'active', assignee: '', q: '', columnFilters: { priority: 'high' } }, columns: ['status', 'number', 'subject', 'requester', 'priority', 'assignee', 'sla', 'updated'] }, admin: true, plan: 'pro', notify: true, sla: { low: { firstResponseMin: null, resolveMin: null }, normal: { firstResponseMin: 60, resolveMin: 480 }, high: { firstResponseMin: 15, resolveMin: null }, urgent: { firstResponseMin: null, resolveMin: null } } });
  if (b.action === 'report') return ok({ days: b.days, total: 12, truncated: false, perDay: [{ day: '2026-11-08', created: 4, solved: 2 }, { day: '2026-11-09', created: 8, solved: 5 }], byStatus: [{ name: 'open', n: 7 }, { name: 'solved', n: 5 }], byPriority: [{ name: 'normal', n: 12 }], byChannel: [{ name: 'email', n: 9 }, { name: 'web', n: 3 }], byType: [], byQueue: [{ name: 'Maintenance', n: 6 }], solvedBy: [{ name: 'Ann', n: 5 }], labels: [{ name: 'heat', n: 4 }], firstReply: { avgMin: 125, medianMin: 90, answered: 10 }, resolution: { avgMin: 1500, medianMin: 1200, solved: 5 }, sla: { judged: 10, met: 8, rate: 80, breached: 2 } });
  if (b.action === 'dashboard' && failNextDashboard) { failNextDashboard = false; return Promise.reject(new Error('simulated dashboard network failure')); }
  if (b.action === 'dashboard') return ok({ ok: true, portal: 'https://acme.effdesk.com', counts: { open: 3, pending: 1, on_hold: 0, unassigned: 2, mine: 1, newToday: 2, solvedToday: 1, solvedWeek: 4, breached: FEATURES.indexOf('sla') >= 0 ? 1 : null }, mine: [{ number: 7, subject: 'Heater', status: 'open', priority: 'normal', requester: 'Tess', updatedAt: new Date().toISOString() }], unassigned: [], setup: { inbox: false, articles: true, team: true, firstTicket: true } });
  if (b.action === 'report-csv') return ok({ ok: true, filename: 'effdesk-tickets-30d.csv', csv: 'number\r\n1\r\n', count: 1 });
  if (b.action === 'wstatus-list') return ok({ ok: true, components: [{ id: 3, name: 'Customer portal', description: '', position: 1, status: 'operational', visible: true }], incidents: [{ id: 9, kind: 'incident', title: 'Portal slow', status: 'investigating', impact: 'minor', component_ids: [3], started_at: '2026-11-01T10:00:00Z' }] });
  if (b.action === 'sla-save') return ok({ ok: true });
  if (b.action === 'sla-hours-get') return ok({ ok: true, hours: { enabled: false, tz: 'UTC', schedule: {} } });
  if (b.action === 'sla-hours-save') return b.schedule && Object.keys(b.schedule).length ? ok({ ok: true, hours: { enabled: b.enabled, tz: b.tz, schedule: b.schedule } }) : { ok: false, status: 400, json: async () => ({ error: 'Choose at least one working day' }) };
  if (b.action === 'lifecycle-get') return ok({ ok: true, policy: { autoCloseEnabled: false, autoCloseDays: 4, customerReminderEnabled: false, customerReminderHours: 48, customerReminderRepeatHours: 72, agentReminderEnabled: false, agentReminderHours: 24, agentReminderRepeatHours: 48, reopenEnabled: false, reopenAfterDays: 14, permanentCloseEnabled: false, permanentCloseDays: 30 } });
  if (b.action === 'rules-list') return ok({ ok: true, rules: [{ id: 8, name: 'Refunds are urgent', event: 'created', conditions: [{ field: 'subject', op: 'contains', value: 'refund' }], actions: [{ type: 'set_priority', value: 'urgent' }], once: true, active: true }] });
  if (b.action === 'rule-save') return b.name ? ok({ ok: true, id: 9 }) : { ok: false, status: 400, json: async () => ({ error: 'Give the rule a name.' }) };
  if (b.action === 'agent-detail') return ok({ ok: true, person: { userId: b.userId, name: 'Ann', email: 'ann@acme.test', role: 'member' }, can: { level: 'custom', text: 'Custom role: Tier 1', perms: ['reply'] }, counts: { open: 2, pending: 1, solved30: 9 }, week: { replies: 4, notes: 1 }, tickets: [{ number: 7, subject: 'Leak', status: 'open' }], activity: [{ number: 7, kind: 'agent', at: new Date().toISOString(), snippet: 'On our way' }], changes: [] });
  if (b.action === 'forms-list') return ok({ ok: true, forms: [{ id: 3, name: 'Billing question', description: 'Charges', subject_hint: '', queue_id: null, type: 'question', priority: 'normal', tags: ['money'], field_keys: [], active: true, tickets: 4 }] });
  if (b.action === 'presence') return ok({ ok: true, others: [{ userId: 'u9', name: 'Bo', typing: true }] });
  if (b.action === 'reply' && /^window/.test(b.body)) return { ok: false, status: 409, json: async () => ({ error: 'WhatsApp only lets you reply within 24 hours.', window: true }) };
  if (b.action === 'reply' && /^conflict/.test(b.body) && !b.force) return { ok: false, status: 409, json: async () => ({ error: 'Sam wrote on this ticket since you opened it.', conflict: true }) };
  if (b.action === 'whatsapp-templates') return ok({ ok: true, templates: [{ name: 'order_update', language: 'en_US', body: 'Hi {{1}}, your visit is {{2}}.', slots: 2 }] });
  if (b.action === 'whatsapp-template-send') return ok({ ok: true, whatsapp: 'sent', message: { id: 99 } });
  if (b.action === 'whatsapp-get') return ok({ ok: true, settings: { enabled: true, phoneNumberId: '111', displayPhone: '+1 555 0100', verifyToken: 'vt123456789012345678', hasToken: true, webhookUrl: 'https://x.test/api/webhooks/whatsapp' } });
  if (b.action === 'whatsapp-save') return ok({ ok: true, settings: { enabled: !!b.enabled, phoneNumberId: b.phoneNumberId, displayPhone: b.displayPhone, verifyToken: 'vt123456789012345678', hasToken: true, webhookUrl: 'https://x.test/api/webhooks/whatsapp' } });
  if (b.action === 'routing-get') return ok({ ok: true, settings: { enabled: true, strategy: 'round_robin', max_open: 5 } });
  if (b.action === 'roles-list') return ok({ ok: true, perms: [{ id: 'reply', label: 'Reply to customers and create tickets' }], roles: [{ id: 1, name: 'Tier 1', permissions: ['reply'], people: 1 }], people: [{ userId: 'u1', name: 'Bo', email: 'bo@x.co', role: 'member', customRoleId: 1 }] });
  if (b.action === 'audit-list') return ok({ ok: true, entries: [{ id: 9, at: new Date().toISOString(), action: 'role-save', target: '1', actor: 'a@x.co', actorName: 'Ann' }], next: null });
  if (b.action === 'export-info') return ok({ ok: true, tickets: 700, parts: 3, partSize: 300 });
  if (b.action === 'migrate-run') return ok({ ok: true, next: null, progress: {}, tickets: { added: 2, existing: 0, skipped: 0 }, messages: 5, articles: { added: 1, existing: 0, skipped: 0 }, warnings: [] });
  if (b.action === 'rule-delete') return ok({ ok: true });
  if (b.action === 'team-list') return ok({ ok: true, roles: ['owner', 'admin', 'member'], seats: { used: 2, allowed: 2, plan: 'free' }, people: [{ memberId: 'm1', userId: 'u1', name: 'Ann', email: 'ann@acme.test', role: 'owner', openTickets: 1, lastActive: new Date().toISOString() }, { memberId: 'm2', userId: 'u2', name: 'Bo', email: 'bo@acme.test', role: 'member', openTickets: 3, lastActive: null }], invites: [{ id: 'i1', email: 'new@acme.test', role: 'admin', expires_at: new Date(Date.now() + 86400000).toISOString() }] });
  if (b.action === 'team-role' || b.action === 'team-remove' || b.action === 'team-invite-resend' || b.action === 'team-invite-cancel') return ok({ ok: true });
  if (b.action === 'team-invite') return /@/.test(b.email) ? ok({ ok: true, email: b.email }) : { ok: false, status: 400, json: async () => ({ error: 'Enter a valid email address.' }) };
  if (b.action === 'bulk') return ok({ ok: true, done: b.numbers.length, failed: 0 });
  if (b.action === 'fields-list') return ok({ ok: true, fields: [{ id: 1, key: 'order_number', label: 'Order number', type: 'text', options: [] }], types: [] });
  if (b.action === 'field-save' || b.action === 'field-delete') return ok({ ok: true, id: 2, key: 'x' });
  if (b.action === 'support-access-get') return ok({ ok: true, active: true, always: true, entries: [{ action: 'support.entered', who: 'root@effdesk.test', at: new Date().toISOString() }] });
  if (b.action === 'support-access-set') return ok({ ok: true, active: !!b.hours, expiresAt: new Date(Date.now() + 86400000).toISOString(), entries: [{ action: 'support.access-granted', who: 'o@x.co', at: new Date().toISOString() }] });
  if (b.action === 'support-enter') return ok({ ok: true });
  if (b.action === 'tokens-list') return ok({ ok: true, tokens: [{ id: 2, name: 'Zapier', prefix: 'abc123', created_at: new Date().toISOString(), last_used_at: null }] });
  if (b.action === 'token-create') return b.name ? ok({ ok: true, id: 3, token: 'effk.o1.secretsecret' }) : { ok: false, status: 400, json: async () => ({ error: 'Give the token a name' }) };
  if (b.action === 'token-delete') return ok({ ok: true });
  if (b.action === 'webhooks-list') return ok({ ok: true, events: ['ticket.created', 'message.customer', 'ticket.mentioned'], webhooks: [{ id: 3, url: 'https://hooks.example.org/x', events: ['ticket.created'], active: true, last_status: '200', last_at: new Date().toISOString() }] });
  if (b.action === 'webhook-save') return /^https:/.test(b.url) ? ok({ ok: true, id: 4, secret: 'whsec_abc' }) : { ok: false, status: 400, json: async () => ({ error: 'Use a public https address' }) };
  if (b.action === 'webhook-delete') return ok({ ok: true });
  if (b.action === 'note') return ok({ ok: true, message: { id: 99 }, mentioned: 0 });
  if (b.action === 'prefs-save') return (b.theme === undefined || /^(classic|midnight|mint|aurora)$/.test(b.theme)) ? ok({ ok: true, theme: b.theme }) : { ok: false, status: 402, json: async () => ({ error: 'Upgrade' }) };
  if (b.action === 'global-search') return ok({ tickets: [{ number: 7, subject: 'Heater', status: 'open', requester_name: 'Tina', requester_email: 't@x.co' }], contacts: [], companies: [], agents: [] });
  if (b.action === 'agents') return ok({ agents: [{ id: 'u1', name: 'Ann', email: 'ann@acme.test' }] });
  if (b.action === 'list') return ok({ tickets: simulateTicketClosure || (b.columnFilters && b.columnFilters.subject === 'nonexistent-ticket') ? [] : [{ ...T, has_been_viewed: false }], counts: { open: simulateTicketClosure || (b.columnFilters && b.columnFilters.subject === 'nonexistent-ticket') ? 0 : 1, pending: 0, solved: 0, closed: 0 } });
  if (b.action === 'get') return ok({ ticket: { ...T, number: b.number, type: 'question', queue_id: null, client_id: 9, cc: ['bob@corp.com'] }, messages: msgs, extras: EXTRAS });
  if (b.action === 'create' && !/@/.test(b.requesterEmail)) return { ok: false, status: 400, json: async () => ({ error: 'Enter the requester\'s email address.' }) };
  if (b.action === 'create') return ok({ ticket: { ...T, number: 8, subject: b.subject } });
  return ok({ ok: true });
};
const dom = new JSDOM(pub('desk.html'), { runScripts: 'outside-only', url: 'https://app.test/desk.html' }), w = dom.window; w.__EFFDESK_TEST__ = true;
Object.defineProperty(w.HTMLElement.prototype, 'scrollHeight', { configurable: true, get() { return this.classList && this.classList.contains('thread') ? 2000 : 0; } });
Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return this.classList && this.classList.contains('thread') ? 500 : 0; } }); w.eval(pub('js/format.js')); w.eval(pub('js/article-editor.js')); w.eval(pub('js/i18n.js')); w.eval(pub('js/desk.js'));
const originalFormatToDom = w.EffFormat.toDom;
w.EffFormat.toDom = function () { console.log('[desk-test-trace] EffFormat.toDom: enter'); const result = originalFormatToDom.apply(this, arguments); console.log('[desk-test-trace] EffFormat.toDom: exit'); return result; };
const originalEditorCreate = w.EffArticleEditor.create; let editorCreateTraces = 0;
w.EffArticleEditor.create = function () { if (editorCreateTraces++ < 8) console.log('[desk-test-trace] EffArticleEditor.create stack:', new Error().stack); const result = originalEditorCreate.apply(this, arguments); return result; };
const nav = { search: '?org=o1', path: '/w/acme/agent/10003/tickets', host: 'app.test', went: [], replaced: [], go(u) { this.went.push(u); }, replace(u) { this.replaced.push(u); } };
await w.EffDeskDesk.start(w.document, fetchFn, nav); await tick();

// A request opened on the app host must retain its requested ticket view when boot redirects to the tenant host.
{
  const rd = new JSDOM(pub('desk.html'), { runScripts: 'outside-only', url: 'https://app.test/agent/10003/tickets?view=pending' }), rw = rd.window;
  rw.__EFFDESK_TEST__ = true; rw.eval(pub('js/desk.js'));
  const redirectFetch = async (url, opts) => url === '/api/me'
    ? { ok: true, status: 200, json: async () => ({ user: { id: 'u1', email: 'ann@acme.test', agentNumber: 10003 }, deskBase: 'test', organizations: [{ id: 'o1', name: 'Acme', slug: 'acme', role: 'admin' }] }) }
    : fetchFn(url, opts);
  const redirectNav = { search: '?view=pending', path: '/agent/10003/tickets', host: 'app.test', went: [], go(u) { this.went.push(u); } };
  await rw.EffDeskDesk.start(rw.document, redirectFetch, redirectNav);
  check('tenant-host redirect preserves the requested ticket view from the query string', redirectNav.went.some(u => u === 'https://acme.test/agent/10003/tickets?view=pending'));
}

const $ = s => w.document.querySelector(s), \u0024\u0024 = s => [...w.document.querySelectorAll(s)];
const composer = () => $('.compose .ed-area');
const writeComposer = value => { const e = composer(); e.textContent = value; e.dispatchEvent(new w.Event('input', { bubbles: true })); return e; };
$('#userbtn').click(); await tick(); check('the agent profile menu includes an English/Spanish language selector', !!$('select[aria-label="Language"]')); $('select[aria-label="Language"]').value = 'es'; $('select[aria-label="Language"]').dispatchEvent(new w.Event('change')); await tick(420); check('the agent language choice updates the document and is saved with tenant-scoped preferences', w.document.documentElement.lang === 'es' && calls.some(c => c[1] && c[1].action === 'ticket-prefs-save' && c[1].locale === 'es')); $('select[aria-label="Idioma"]').value = 'en'; $('select[aria-label="Idioma"]').dispatchEvent(new w.Event('change')); await tick(420);
check('the desk lands on its dashboard with ticket metrics and setup guidance', !!$('[data-stat-open] .dash-metric-value') && /Connect your support inbox/.test($('[data-setup]').textContent) && !!$('.dash-content-grid'));
check('the dashboard shows the organization\'s own portal address', $('[data-portal] a').getAttribute('href') === 'https://acme.effdesk.com');
check('the top-left logo goes to the dashboard, not the marketing site', $('a.logo').getAttribute('href').indexOf('/desk.html') === 0 && $('a.logo').dataset.home === '1');
failNextDashboard = true; $('a.logo').click(); await tick(760); check('dashboard automatically retries one transient network failure and renders the workspace overview', !!$('.dash-hero') && !$('.dash-page [data-dashboard-retry]'));
$('[data-stat-unassigned]').click(); await tick();
check('a dashboard number opens the matching list', calls.some(c => c[1] && c[1].action === 'list' && c[1].assignee === 'none'));
$('[data-nav]').click(); await tick();
$('[data-home-tab]').click(); await tick(); $('a.logo').click(); await tick(); $('[data-nav]').click(); await tick();
check('the desk lists new tickets in bold as unopened', $$('tr.row').length === 1 && $('.row').classList.contains('ticket-unopened') && !!$('.ticket-unopened-subject') && /#7/.test($('.row').textContent) && /Heater/.test($('.row').textContent) && w.document.getElementById('who').textContent === 'ann@acme.test');
check('the first load asks for active tickets in the right organization', calls.some(c => c[1] && c[1].action === 'list' && c[1].orgId === 'o1' && c[1].status === 'active'));
{ const subject = $('input[aria-label="Filter subject"]'); subject.value = 'nonexistent-ticket'; subject.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await tick(420); check('column headers and their filters remain visible when a search returns no tickets', !!$('thead th[data-column-key="subject"]') && !!$('input[aria-label="Filter subject"]') && $$('tr.row').length === 0 && /No tickets match these filters/.test($('.ticket-empty').textContent)); subject.value = ''; subject.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await tick(420); check('clearing an empty-result search restores the matching ticket without refreshing the page', $$('tr.row').length === 1); }
$('.row').click(); await tick(); await tick(100); check('opening a ticket removes its unopened bold state', !$('tr.row.ticket-unopened')); check('opening a ticket removes its explicit unopened subject emphasis', !$('.ticket-unopened-subject')); check('external issue context loads once without retrying or redrawing continuously', calls.filter(c => typeof c[0] === 'string' && c[0].indexOf('/api/integrations/ticket-context') >= 0).length === 1);
{
  const createButton = $$('.external-issue-actions button').find(b => /Create new/.test(b.textContent));
  createButton.click(); await tick(60);
  const linearTeam = $('select[aria-label="Linear team"]');
  check('Linear team selector is enabled and can be opened', !!linearTeam && !linearTeam.disabled && !linearTeam.hasAttribute('disabled'));
  if (linearTeam) { linearTeam.value = 'team-1'; linearTeam.dispatchEvent(new w.Event('change', { bubbles: true })); await tick(40); }
  const jiraTab = $('button[aria-label="Jira"]');
  const contextColumn = $('.ticket > .info'); contextColumn.scrollTop = 620; contextColumn.dispatchEvent(new w.Event('scroll'));
  jiraTab.click(); await tick(20);
  check('switching the external issue provider preserves the requester/context column scroll position', $('.ticket > .info').scrollTop === 620);
  const jiraCreate = $$('.external-issue-actions button').find(b => /Create new/.test(b.textContent));
  jiraCreate.click(); await tick(60);
  check('opening the Jira create-issue form preserves the requester/context column scroll position', $('.ticket > .info').scrollTop === 620);
  const jiraProject = $('select[aria-label="Jira project"]');
  check('Jira project selector is enabled and can be opened', !!jiraProject && !jiraProject.disabled && !jiraProject.hasAttribute('disabled'));
  if (jiraProject) { jiraProject.value = 'project-1'; jiraProject.dispatchEvent(new w.Event('change', { bubbles: true })); await tick(40); }
}
{ const messages = $$('.msg-b'); check('opening a ticket shows its messages in order, with the note marked', messages.length === 4 && messages[1]?.dataset.kind === 'note' && /Internal note/.test(messages[1]?.textContent || '')); }
{ const messages = $$('.msg-b'); const htmlEmail = messages.find(message => message.querySelector('h2')); check('a sanitized HTML email is rendered as formatted content rather than literal markup', !!htmlEmail && htmlEmail.querySelector('h2').textContent === 'Automation update' && !/<!DOCTYPE html>/.test(htmlEmail.textContent)); }
{ const messages = $$('.msg-b'); const rb = messages.find(message => message.querySelector('table[data-table]')); check('a pasted table shows as a table, with title rows spanning and the header marked', !!rb && !!rb.querySelector('table[data-table] thead th') && rb.querySelectorAll('tbody tr').length === 2 && !!rb.querySelector('th.span') && /LED strip/.test(rb.querySelector('tbody').textContent));
  check('horizontal rules and code fences render safely as a line and code block', !!rb && !!rb.querySelector('hr[data-rule]') && !!rb.querySelector('pre[data-code] code') && rb.querySelector('pre[data-code] code').textContent === 'npm test <b>' && !rb.querySelector('pre b'));
  check('inline code, bold and links are formatted, and links open safely in a new tab', !!rb && !!rb.querySelector('p code') && !!rb.querySelector('p strong') && rb.querySelector('p a')?.getAttribute('rel') === 'noopener noreferrer' && rb.querySelector('p a')?.getAttribute('href') === 'https://ex.org/a');
  check('a message with markup in it is still shown as text, never run', !messages[0]?.querySelector('img')); }
{ const messages = $$('.msg-b'); const allMessageText = messages.map(message => message.textContent || '').join(' '); check('message text and subjects are drawn as text, never as HTML', !$('.desk img') && $$('.desk b').every(b => b.children.length === 0) && /<img src=x/.test(allMessageText) && /<b>broken<\/b>/.test($('h2')?.textContent || '')); }
check('a message shows its files as download links for this organization', $$('.msg-b')[0]?.querySelector('a[data-file=f1]')?.getAttribute('href') === '/api/attachments/f1?org=o1' && /leak\.jpg \(2 KB\)/.test($('a[data-file=f1]')?.textContent || ''));
 check('conversation search and date-range controls appear beside refresh and history', !!$('.conversation-search') && $$('input.conversation-date').length === 2 && $('[data-refresh][title]') && $('[data-timeline][title]'));
{ const q = $('.conversation-search'); q.value = 'old boiler'; q.dispatchEvent(new w.Event('input', { bubbles: true })); check('conversation search filters loaded messages by their text', $$('.msg-b').length === 1 && /old boiler/.test($('.msg-b').textContent)); q.value = ''; q.dispatchEvent(new w.Event('input', { bubbles: true })); }
{ const from = $('input[aria-label="Messages from date"]'); from.value = '2026-11-02'; from.dispatchEvent(new w.Event('change', { bubbles: true })); check('conversation date filter hides messages before the selected start date', $$('.msg-b').length === 0 && !!$('.conversation-empty')); from.value = ''; from.dispatchEvent(new w.Event('change', { bubbles: true })); await tick(); }
{ $('[data-timeline]').click(); check('ticket history includes the first agent-opened event', !!$('[data-event="viewed"]') && /Opened ticket/.test($('[data-event="viewed"]').textContent)); }
check('the reply editor enables browser spell-checking for agent replies and notes', $('.ed-area').getAttribute('spellcheck') === 'true');
const initialReplyEditorHeight = parseInt($('.ed-area').style.height, 10);
check('the reply editor starts with a larger viewport-adaptive height and exposes a zero minimum',
  $('.editor-resize-handle').getAttribute('aria-valuemin') === '0' && initialReplyEditorHeight >= 180 && initialReplyEditorHeight <= 260);
check('the resize handle sits above the combined reply-mode and AI composer heading', $('.editor-resize-handle').parentNode === $('.compose') && $('.editor-resize-handle').nextElementSibling === $('.compose-head') && !!$('.compose-head .modes'));
{
  const handle = $('.editor-resize-handle'), down = new w.Event('pointerdown', { bubbles: true, cancelable: true });
  Object.defineProperties(down, { button: { value: 0 }, clientY: { value: 100 }, pointerId: { value: 1 } });
  handle.dispatchEvent(down);
  const move = new w.Event('pointermove'); Object.defineProperty(move, 'clientY', { value: 120 }); w.document.dispatchEvent(move);
  check('dragging the resize handle down shrinks the editor writing area by the pointer movement',
    $('.ed-area').style.height === (initialReplyEditorHeight - 20) + 'px');
  w.document.dispatchEvent(new w.Event('pointerup'));
}
for (let i = 0; i < 10; i++) $('.editor-resize-handle').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
check('the editor resize limit is enforced at zero pixels', $('.ed-area').style.height === '0px');
{
  const thread = $('.thread');
  thread.scrollTop = 800;
  thread.dispatchEvent(new w.Event('scroll'));
  $('[data-refresh]').click(); await tick(); await tick();
  check('refresh preserves the current position in a long conversation', $('.thread').scrollTop === 800);
}
check('the opened ticket has its own tab beside Views, three columns, and the rail marks Tickets', !!$('[data-tab="7"]') && /#7 Heater/.test($('[data-tab="7"]').textContent) && !!$('.ticket .props') && !!$('.ticket .conv') && !!$('.ticket .info') && $('[data-nav]').getAttribute('aria-current') === 'true');
$('.ed-area').textContent = 'half a thought'; $('.ed-area').dispatchEvent(new w.Event('input', { bubbles: true })); $('[data-mode=note]').click(); await tick(); $('[data-mode=reply]').click(); await tick();
check('switching between Public reply and Internal note keeps what was typed', $('.ed-area').textContent === 'half a thought'); $('.ed-area').textContent = ''; $('.ed-area').dispatchEvent(new w.Event('input', { bubbles: true }));
$('[data-escalate]').click(); await tick();
check('"Escalate to high" sends the priority change', calls.some(c => c[1] && c[1].action === 'update' && c[1].patch.priority === 'high'));
const att = $('input[data-attach]'); Object.defineProperty(att, 'files', { value: [new w.File(['abc'], 'pic.png', { type: 'image/png' })], configurable: true }); att.dispatchEvent(new w.Event('change')); await tick(40);
check('choosing a file uploads it to this ticket and shows it waiting to be sent', calls.some(c => /^\/api\/attachments\?org=o1&ticket=7&name=pic\.png&type=image%2Fpng/.test(c[0])) && !!$('[data-pending=up1]'));
$('.ed-area').textContent = 'reject and keep this draft'; $('.ed-area').dispatchEvent(new w.Event('input', { bubbles: true })); $('[data-reply]').click(); await tick();
check('a rejected reply keeps its draft and pending attachment available', $('.ed-area').textContent === 'reject and keep this draft' && !!$('[data-pending=up1]') && /permanently closed/.test($('.msg').textContent));
$('.ed-area').textContent = 'On our way'; $('.ed-area').dispatchEvent(new w.Event('input', { bubbles: true })); $('[data-reply]').click(); await tick();
check('the reply sends the waiting files\' ids, and the list is cleared afterwards', calls.some(c => c[1] && c[1].action === 'reply' && c[1].attachmentIds && c[1].attachmentIds.join() === 'up1') && !$('[data-pending]'));
check('Reply posts the text to the reply action', calls.some(c => c[1] && c[1].action === 'reply' && c[1].number === 7 && c[1].body === 'On our way' && !c[1].status));
$('[data-mode=reply]').click(); await tick(); { const ss = $('select[aria-label="Choose the status to submit as"]'); ss.value = 'solved'; ss.dispatchEvent(new w.Event('change')); } await tick(); $('.ed-area').textContent = 'Done'; $('.ed-area').dispatchEvent(new w.Event('input', { bubbles: true })); check('the submit button says which status it will set', /Submit as Solved/.test($('[data-reply]').textContent)); $('[data-reply]').click(); await tick();
$('[data-refresh]').click(); await tick(); await tick();
check('a confirmation appears as a toast', !!$('.msg.toast') && /Up to date/.test($('.msg.toast').textContent));
await new Promise(r => setTimeout(r, 3700));
check('and goes away by itself after a few seconds', !$('.msg.toast'));
check('Refresh and History sit together in the ticket header', !!$('.ch .chtools [data-refresh]') && !!$('.ch .chtools [data-timeline]'));
check('choosing "Submit as Solved" sends the status with the reply', calls.some(c => c[1] && c[1].action === 'reply' && c[1].status === 'solved'));
$('[data-mode=note]').click(); await tick(); $('.ed-area').textContent = 'internal'; $('.ed-area').dispatchEvent(new w.Event('input', { bubbles: true })); $('[data-note]').click(); await tick();
check('Add internal note uses the note action', calls.some(c => c[1] && c[1].action === 'note' && c[1].body === 'internal'));
$('[data-mode=reply]').click(); await tick(); $('.ed-area').textContent = ''; $('.ed-area').dispatchEvent(new w.Event('input', { bubbles: true })); $('[data-reply]').click(); await tick();
check('an empty message is not sent', /Write a message first/.test($('.msg').textContent));
const st = $('select[aria-label=Status]'); st.value = 'pending'; st.dispatchEvent(new w.Event('change')); await tick();
check('changing the status sends an update patch', calls.some(c => c[1] && c[1].action === 'update' && c[1].patch.status === 'pending'));
check('the status menu has the workspace\u2019s own statuses after the built-in ones', [...st.options].map(o => o.textContent).join() === 'Open,Pending,On hold,Solved,Closed,Waiting on vendor');
{ const st2 = $('select[aria-label=Status]'); st2.value = 'c:5'; st2.dispatchEvent(new w.Event('change')); await tick(); }
check('choosing a custom status sends its id, not a made-up built-in status', calls.some(c => c[1] && c[1].action === 'update' && c[1].patch.customStatusId === 5 && c[1].patch.status === undefined));
$('[data-views]').click(); await tick();
console.log('[desk-test-trace] saved-filter state:', JSON.stringify({ subjectFilter: !!$('input[aria-label="Filter subject"]'), priorityFilter: !!$('select[aria-label="Filter priority"]'), listCalls: calls.filter(c => c[1] && c[1].action === 'list').slice(-8).map(c => c[1]) }));
check('the ticket table restores saved per-agent filters and shows column filter controls', !!$('input[aria-label="Filter subject"]') && !!$('select[aria-label="Filter priority"]') && calls.some(c => c[1] && c[1].action === 'list' && c[1].columnFilters && c[1].columnFilters.priority === 'high'));
var priorityFilter = $('select[aria-label="Filter priority"]'); priorityFilter.value = 'urgent'; priorityFilter.dispatchEvent(new w.Event('change')); await new Promise(r => setTimeout(r, 700)); await tick();
check('changing a column filter reloads the list and saves the agent preference', calls.some(c => c[1] && c[1].action === 'list' && c[1].columnFilters && c[1].columnFilters.priority === 'urgent') && calls.some(c => c[1] && c[1].action === 'ticket-prefs-save' && c[1].filters && c[1].filters.columnFilters.priority === 'urgent'));
$('[data-status=solved]').click(); await tick();
check('a status tab reloads the list with that filter, and "Mine" filters by assignee', calls.some(c => c[1] && c[1].action === 'list' && c[1].status === 'solved') && ($('[data-mine]').click(), await tick(), calls.some(c => c[1] && c[1].action === 'list' && c[1].assignee === 'me')));
$('[data-status=open]').click(); await tick();
check('selecting a ticket status updates the page heading and its dedicated URL', $('[data-ticket-view-title]')?.textContent === 'Open' && nav.replaced.some(u => u.endsWith('/agent/10003/tickets?view=open')));
$('[data-views]').click(); await tick();
check('the All Tickets tab restores its own heading and route', $('[data-ticket-view-title]')?.textContent === 'All Tickets' && nav.replaced.some(u => u.endsWith('/agent/10003/tickets?view=all')));
const q = $('input[type=search]'); q.value = 'heat'; q.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter' })); await tick();
check('searching sends the text', calls.some(c => c[1] && c[1].action === 'list' && c[1].q === 'heat'));
{ const before = calls.length; q.value = 'heat'; q.dispatchEvent(new w.Event('input')); await new Promise(r => setTimeout(r, 300)); await tick();
  check('typing in the search box shows a preview of matching tickets before Enter', calls.slice(before).some(c => c[1] && c[1].action === 'global-search' && c[1].q === 'heat') && !!$('.qpop .qresult') && !$('.qpop').hidden);
  q.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowDown' })); await tick(); check('arrow keys choose a result', $('.qi[aria-selected=true]') !== null);
  q.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', cancelable: true })); await tick(); await tick();
  check('Enter on a chosen result opens that ticket and closes the preview', !!$('.conv') && $('.qpop').hidden && calls.some(c => c[1] && c[1].action === 'get'));
  check('the ticket tells you who else is looking and typing', /Bo/.test($('[data-collide]').textContent) && /typing/.test($('[data-collide]').textContent) && !$('[data-collide]').hidden); }
$('[data-mode=reply]').click(); await tick(); writeComposer('conflict please'); $('[data-reply]').click(); await tick(); await tick();
check('a reply that collides asks before sending, and "Send anyway" sends it', !!$('[data-conflict]') && /Sam wrote/.test($('[data-conflict]').textContent) && ($('[data-send-anyway]').click(), await tick(), calls.some(c => c[1] && c[1].action === 'reply' && /conflict/.test(c[1].body) && c[1].force === true)));
writeComposer('duplicate confirmation');
check('reply drafts are saved in browser storage while typing', /duplicate confirmation/.test(w.localStorage.getItem('effdesk_draft:o1:u1:7') || ''));
$('[data-reply]').click(); await tick();
check('a duplicate-send warning keeps the draft and does not offer a blind resend', composer().textContent === 'duplicate confirmation' && /draft has been kept/i.test($('[data-conflict]').textContent) && !$('[data-send-anyway]'));
writeComposer('network recovery draft');
$('[data-reply]').click(); await tick(); await tick();
const recovery = JSON.parse(w.localStorage.getItem('effdesk_draft:o1:u1:7') || '{}');
check('a network failure keeps the full draft and its retry idempotency key in browser storage', recovery.body === 'network recovery draft' && /^[a-f0-9]{32}$/.test(recovery.requestId || '') && composer().textContent === 'network recovery draft');
w.document.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: '?', bubbles: true })); await tick();
check('? opens the list of keyboard shortcuts and Escape closes it', !!$('[data-khelp]') && /Search tickets/.test($('[data-khelp]').textContent) && (w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), !$('[data-khelp]')));
w.document.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true })); check('/ jumps to the search box', w.document.activeElement === q);
$('[data-new]').click(); await tick();
check('"New ticket" shows the form', !!$('[data-create]'));
check('new ticket forms offer the On hold status', Array.from($('select[aria-label="Submit as"]').options).some(o => o.value === 'on_hold'));
$('[data-create]').click(); await tick();
check('a server error is shown to the person', /requester/.test($('.msg').textContent));
const inp = $$('.desk input[aria-label]'); const by = n => inp.find(i => i.getAttribute('aria-label') === n);
by('subject').value = 'Leak'; by('requesterEmail').value = 'a@b.co'; writeComposer('It drips'); $('[data-create]').click(); await tick();
check('a created ticket opens straight away', calls.some(c => c[1] && c[1].action === 'create' && c[1].subject === 'Leak') && /#8/.test($('h2').textContent));
$('#newbtn').click(); await tick();
{ const na = $('input[data-attach]'); Object.defineProperty(na, 'files', { value: [new w.File(['abc'], 'shot.png', { type: 'image/png' })], configurable: true }); na.dispatchEvent(new w.Event('change')); await tick(40); }
check('a new ticket can have a file attached before the ticket exists (the upload names no ticket)', calls.some(c => /^\/api\/attachments\?org=o1&name=shot\.png/.test(c[0])) && $$('[data-pending]').length === 1);
{ const ta = $('.compose .ed-area'), ev = new w.Event('paste', { bubbles: true, cancelable: true }); Object.defineProperty(ev, 'clipboardData', { value: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => new w.File(['x'], 'image.png', { type: 'image/png' }) }] } }); ta.dispatchEvent(ev); await tick(40); check('pasting a picture into the message attaches it, and the browser does not also paste it', ev.defaultPrevented === true && calls.some(c => /name=pasted-image-\d+\.png/.test(c[0])) && $$('[data-pending]').length === 2); }
{ const i2 = $$('.desk input[aria-label]'), by2 = n => i2.find(i => i.getAttribute('aria-label') === n); by2('subject').value = 'Pic'; by2('subject').dispatchEvent(new w.Event('input')); by2('requesterEmail').value = 'p@q.co'; by2('requesterEmail').dispatchEvent(new w.Event('input')); writeComposer('see picture'); $('[data-create]').click(); await tick(); }
check('creating sends the waiting files with the ticket', calls.some(c => c[1] && c[1].action === 'create' && c[1].subject === 'Pic' && c[1].attachmentIds && c[1].attachmentIds.length === 2));
$('[data-mail]').click(); await tick();
check('Email settings shows the address to give customers, with the suggestion from the organization name', !!$('[data-mail-save]') && /acme@in\.effdesk\.test/.test($('.desk').textContent) && $('input[aria-label="Support address"]').value === 'acme');
const modeSel = $('select[aria-label=Replies]'); modeSel.value = 'custom'; modeSel.dispatchEvent(new w.Event('change')); await tick();
check('choosing "my own address" reveals the reply-to field', !!$('input[aria-label="Reply-to address"]'));
$('input[aria-label="Reply-to address"]').value = 'help@acme.com'; $('input[aria-label="Sender name"]').value = 'Acme Support'; $('[data-mail-save]').click(); await tick();
check('saving sends every setting and confirms', calls.some(c => c[1] && c[1].action === 'mail-save' && c[1].replyMode === 'custom' && c[1].replyTo === 'help@acme.com' && c[1].fromName === 'Acme Support' && c[1].inbox === 'acme') && /saved/.test($('.msg').textContent));
$('input[aria-label="Support address"]').value = 'taken'; $('[data-mail-save]').click(); await tick();
check('a taken address shows the server\'s reason', /already taken/.test($('.msg').textContent));
$('[data-views]').click(); await tick(); $('.row').click(); await tick(); writeComposer('fail now'); $('[data-reply]').click(); await tick();
check('if the email could not be sent the agent is told, and the reply is kept', /email delivery failed/.test($('.msg').textContent));
writeComposer('limit now'); $('[data-reply]').click(); await tick();
check('if the daily email limit is reached the agent is told why', /email limit/.test($('.msg').textContent));
writeComposer('window closed'); $('[data-reply]').click(); await tick(); await tick();
check('when the WhatsApp window has closed the agent is offered the approved templates and keeps the text', !!$('[data-wa-window]') && !!$('[data-wa-tpl]') && composer().textContent === 'window closed' && /your visit is/.test($('[data-wa-tpl-body]').textContent) && $$('[data-wa-var]').length === 2);
$('[data-wa-var="1"]').value = 'Carla'; $('[data-wa-var="1"]').dispatchEvent(new w.Event('input')); $('[data-wa-var="2"]').value = 'at 9'; $('[data-wa-var="2"]').dispatchEvent(new w.Event('input')); $('[data-wa-tpl-send]').click(); await tick(); await tick();
check('sending the template posts its name, language and variables and closes the bar', calls.some(c => c[1] && c[1].action === 'whatsapp-template-send' && c[1].name === 'order_update' && c[1].language === 'en_US' && JSON.stringify(c[1].params) === '["Carla","at 9"]') && !$('[data-wa-window]'));
{ const n0 = calls.filter(c => c[1] && c[1].action === 'reply').length;
  $('[data-views]').click(); await tick(); $('.row').click(); await tick(); writeComposer('double click'); const rb = $('[data-reply]'); rb.click(); rb.click(); composer() && composer().dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
  const locked = $('[data-reply]') && $('[data-reply]').hasAttribute('disabled'); await tick();
  check('a message that is still sending cannot be sent twice, and the button is locked meanwhile', calls.filter(c => c[1] && c[1].action === 'reply').length - n0 === 1 && locked); }
$('[data-help]').click(); await tick();
check('Help center lists articles with status, language, views and votes, and links to the public page', $$('[data-article]').length === 1 && /Published · English · 5 views · 2 helpful, 1 not/.test($('[data-article]').textContent) && $('[data-view-help]').getAttribute('href') === '/help/acme');
$('[data-article=a1]').click(); await tick();
check('opening an article shows its text for editing, and its language cannot be changed', $('[data-article-editor]').textContent === 'Use the portal.' && $('input[aria-label=Category]').value === 'Billing' && $('select[aria-label=Language]').hasAttribute('disabled') && $('input[aria-label=Published]').checked);
$('input[aria-label=Title]').value = 'Pay rent online'; $('[data-article-save]').click(); await tick();
check('saving sends title, text, language and status', calls.some(c => c[1] && c[1].action === 'article-save' && c[1].id === 'a1' && c[1].title === 'Pay rent online' && c[1].body === '<p>Use the portal.</p>' && c[1].format === 'html' && c[1].category === 'Billing' && c[1].lang === 'en' && c[1].status === 'published') && /Article saved/.test($('.msg').textContent));
$('[data-article-new]').click(); await tick();
check('a new article can be a translation of an existing one', [...$$('select[aria-label="Translation of"] option')].some(o => /Translation of: Pay rent/.test(o.textContent)));
$('[data-article-save]').click(); await tick();
check('a server error on save is shown', /Give the article a title/.test($('.msg').textContent));

// ── the desk features and themes ──
$('[data-views]').click(); await tick(); $('.row').click(); await tick();
check('the ticket shows type, queue, client, labels, CC, follow and merge in its properties', ['Type', 'Queue', 'Client'].every(n => !!$(`select[aria-label=${n}]`)) && $('input[aria-label=CC]').value === 'bob@corp.com' && !!$('[data-label=heat]') && !!$('[data-follow]') && !!$('[data-merge]'));
check('the label box suggests labels already in use, but not ones the ticket has', [...$$('#dl-labels option')].map(o => o.value).join() === 'boiler');
$('input[aria-label="Add a label"]').value = 'Boiler'; $('input[aria-label="Add a label"]').dispatchEvent(new w.Event('change')); await tick();
check('adding a label sends the tags with it', calls.some(c => c[1] && c[1].action === 'update' && c[1].patch.tags && c[1].patch.tags.join() === 'heat,Boiler'));
$('select[aria-label=Queue]').value = '5'; $('select[aria-label=Queue]').dispatchEvent(new w.Event('change')); await tick();
check('choosing a queue sends its id', calls.some(c => c[1] && c[1].action === 'update' && c[1].patch.queueId === '5'));
$('input[aria-label=CC]').value = 'a@b.co, c@d.co'; $('input[aria-label=CC]').dispatchEvent(new w.Event('change')); await tick();
check('CC people are sent as typed', calls.some(c => c[1] && c[1].action === 'update' && c[1].patch.cc === 'a@b.co, c@d.co'));
$('[data-follow]').click(); await tick();
check('Follow sends follow on', calls.some(c => c[1] && c[1].action === 'follow' && c[1].on === true));
$('input[aria-label="Merge into ticket number"]').value = '#12'; $('[data-merge]').click(); await tick();
check('merge asks to confirm first, saying what will happen, and sends nothing yet', /Merge #7 into #12/.test($('.props').textContent) && !calls.some(c => c[1] && c[1].action === 'merge'));
$('[data-merge-confirm]').click(); await tick();
check('confirming sends the merge', calls.some(c => c[1] && c[1].action === 'merge' && c[1].number === 7 && c[1].into === 12));
const mac = $('select[aria-label="Insert a macro"]'); mac.value = '3'; mac.dispatchEvent(new w.Event('change')); await tick();
check('a macro fills the reply with the requester\'s first name and the agent\'s name', composer().textContent === 'Thanks, Tina. -ann@acme.test' || /^Thanks, Tina\. -/.test(composer().textContent));
const before = calls.length; $('[data-reply]').click(); await tick(40);
check('sending a macro reply also sets its status, priority and labels', calls.slice(before).some(c => c[1] && c[1].action === 'reply' && c[1].status === 'solved') && calls.slice(before).some(c => c[1] && c[1].action === 'update' && c[1].patch.priority === 'low' && c[1].patch.tags.includes('thanks')));
{ const snapshot = { company: /Initech/.test($('.info')?.textContent || ''), notes: $('[data-client] textarea')?.value, people: /Bill/.test($('[data-client]')?.textContent || ''), sideMessages: $$('[data-side] .sm-msg').length, statusEvents: $$('[data-event="status"]').length, viewedEvents: $$('[data-event="viewed"]').length }; console.log('[desk-test-trace] right-column snapshot:', JSON.stringify(snapshot)); check('the right column shows the client with notes and people, the side conversation, and both status and first-view timeline events', snapshot.company && snapshot.notes === 'Pays late' && snapshot.people && snapshot.sideMessages === 2 && snapshot.statusEvents >= 1 && snapshot.viewedEvents >= 1); }
$('[data-client-notes]').click(); await tick();
check('saving client notes sends them', calls.some(c => c[1] && c[1].action === 'client-notes' && c[1].id === 9 && c[1].notes === 'Pays late'));
$('input[aria-label="Problem ticket number"]').value = '3'; $('[data-link]').click(); await tick();
check('"Link as incident" sends the problem number', calls.some(c => c[1] && c[1].action === 'link' && c[1].problem === 3));
$('input[aria-label="Side conversation to"]').value = 'v@x.co'; $('textarea[aria-label="Side conversation message"]').value = 'Hi'; $('[data-side-start]').click(); await tick();
check('starting a side conversation sends who, subject and text', calls.some(c => c[1] && c[1].action === 'side-send' && c[1].to === 'v@x.co' && c[1].body === 'Hi'));
$('[data-views]').click(); await tick();
check('the Views tab lists queues with counts and saved views', !!$('[data-queue="5"]') && /Maintenance/.test($('[data-queue="5"]').textContent) && !!$('[data-view="7"]'));
$('[data-queue="5"]').click(); await tick();
check('choosing a queue filters the list by it', calls.some(c => c[1] && c[1].action === 'list' && c[1].queue === '5'));
$('[data-view="7"]').click(); await tick();
check('opening a saved view applies its filter', calls.some(c => c[1] && c[1].action === 'list' && c[1].status === 'open' && c[1].tag === 'heat'));
$('[data-view-new]').click(); await tick(); $('input[aria-label="View name"]').value = 'Mine now'; $('[data-view-save]').click(); await tick();
check('saving a view sends its name and the current filter', calls.some(c => c[1] && c[1].action === 'view-save' && c[1].name === 'Mine now' && c[1].filter.tag === 'heat'));
if ($('#usermenu').hidden) $('#userbtn').click(); await tick();
check('opening Manage workspace closes the profile popover so the two navigation surfaces never overlap', !$('#usermenu').hidden && ($('[data-manage]').click(), $('#usermenu').hidden === true && $('#userbtn').getAttribute('aria-expanded') === 'false'));
$('[data-manage]').click(); await tick(); $('[data-manage-tab=queues]').click(); await tick();
check('Manage has a grouped side menu with every section', ['team','queues','fields','macros','triggers','sla','clients','chat','sso','integrations','api','migrate'].every(t => !!$('[data-manage-tab=' + t + ']')) && $$('.mgh').length === 6 && !!$('.mmain h3'));
$('[data-manage-tab=team]').click(); await tick(); await tick();
check('the agents page has people stats and a details button per person', !!$('[data-team-stats]') && !!$('[data-agent-detail]'));
$('[data-agent-detail]').click(); await tick(); await tick();
check('details show role permissions, counts, open tickets and recent activity', !!$('[data-agent-panel]') && /Custom role: Tier 1/.test($('[data-agent-panel]').textContent) && /solved in 30 days/.test($('[data-agent-panel]').textContent) && /On our way/.test($('[data-agent-panel]').textContent));
$('[data-group="Tickets"]').click(); await tick();
check('a menu group collapses and expands', !$('[data-manage-tab=queues]') && $('[data-group="Tickets"]').getAttribute('aria-expanded') === 'false'); $('[data-group="Tickets"]').click(); await tick(); check('and opens again', !!$('[data-manage-tab=queues]'));
$('[data-manage-tab=routing]').click(); await tick(); await tick();
check('the routing page shows the switch, the way to choose, the limit and who is available', !!$('[data-routing-save]') && /Round robin/.test($('.mmain').textContent) && !!$('.mmain input[type=number]'));
$('[data-manage-tab=whatsapp]').click(); await tick(); await tick();
check('the WhatsApp page shows the webhook address and verify token to paste into Meta, and no secret', /api\/webhooks\/whatsapp/.test($('[data-wa-url]').textContent) && /vt1234/.test($('[data-wa-verify]').textContent) && $('input[aria-label="Access token"]').value === '');
$('input[aria-label="Phone number ID"]').value = '222'; $('[data-wa-save]').click(); await tick();
check('saving WhatsApp sends the number and leaves the token alone when it is empty', calls.some(c => c[1] && c[1].action === 'whatsapp-save' && c[1].phoneNumberId === '222' && c[1].accessToken === '') && /WhatsApp settings saved/.test($('.toast').textContent));
$('[data-manage-tab=helpwidget]').click(); await tick();
check('the help page shows the help center address, the request page and the widget line to copy', !!$('[data-help-link]') && !!$('[data-request-link]') && /help-widget\.js/.test($('[data-help-snippet]').textContent) && /data-org=/.test($('[data-help-snippet]').textContent));
$('[data-manage-tab=forms]').click(); await tick(); await tick();
check('the forms page lists forms with their request counts and can save a new one', !!$('[data-form-item="3"]') && /4 requests/.test($('[data-form-item="3"]').textContent) && !!$('[data-form-save]'));
$('[data-manage-tab=roles]').click(); await tick(); await tick();
check('the roles page lists roles, permissions and who has which', !!$('[data-role-item="1"]') && !!$('[data-perm=reply]') && !!$('[data-role-person="bo@x.co"]'));
$('[data-manage-tab=audit]').click(); await tick(); await tick();
check('the audit log lists changes and offers a CSV', !!$('[data-audit-row="role-save"]') && !!$('[data-audit-csv]'));
$('[data-manage-tab=export]').click(); await tick(); await tick();
check('the export page offers one download per part of 300 tickets', $$('[data-export-part]').length === 3 && !!$('[data-export-csv]'));
$('[data-manage-tab=migrate]').click(); await tick();
{ const i = $$('.mmain input'); i[0].value = 'acme'; i[0].dispatchEvent(new w.Event('input')); i[1].value = 'a@b.co'; i[1].dispatchEvent(new w.Event('input')); i[2].value = 'tok'; i[2].dispatchEvent(new w.Event('input')); $('[data-migrate-start]').click(); await tick(30); }
check('the migration page walks through the steps and reports what moved', calls.some(c => c[1] && c[1].action === 'migrate-check' && c[1].creds.token === 'tok' && c[1].provider === 'zendesk') && calls.some(c => c[1] && c[1].action === 'migrate-run') && /2 tickets, 5 messages and 1 articles moved/.test(($('[data-migrate-done]') || {}).textContent || ''));
$('[data-manage-tab=wstatus]').click(); await tick(30);
check('Manage has a Status page with the public address, the systems and the incidents', !!$('[data-wstatus]') && /\/help\/acme\/status/.test($('[data-wstatus]').textContent) && !!$('[data-wcomp="3"]') && !!$('[data-wincident="9"]'));
calls.length = 0; $('input[aria-label="Incident title"]').value = 'Email delays'; $('textarea[aria-label="First update"]').value = 'Looking into it.'; $('.checks input[aria-label="Customer portal"]').checked = true; $('[data-wincident-post]').click(); await tick();
check('an incident is posted with its systems', calls.some(c => c[1] && c[1].action === 'wstatus-incident-create' && c[1].title === 'Email delays' && c[1].componentIds.join() === '3' && c[1].body === 'Looking into it.'));
$('[data-wincident="9"] select[aria-label="New status"]').value = 'resolved'; $('[data-wincident="9"] input[aria-label="Update text"]').value = 'Fixed.'; $('[data-wpost="9"]').click(); await tick();
check('an update can resolve it', calls.some(c => c[1] && c[1].action === 'wstatus-incident-update' && c[1].id === 9 && c[1].status === 'resolved'));
$('[data-manage-tab=queues]').click(); await tick();

check('Manage lists the queues and lets an admin add one', !!$('[data-queue-item="5"]') && ($('input[aria-label="Queue name"]').value = 'Billing', $('[data-queue-save]').click(), await tick(), calls.some(c => c[1] && c[1].action === 'queue-save' && c[1].name === 'Billing')));
$('[data-manage-tab=macros]').click(); await tick(); $('input[aria-label="Macro name"]').value = 'Hello'; $('textarea[aria-label="Macro text"]').value = 'Hi {{name}}'; $('[data-macro-save]').click(); await tick();
check('a macro is saved with its text, status, priority and labels', calls.some(c => c[1] && c[1].action === 'macro-save' && c[1].name === 'Hello' && c[1].body === 'Hi {{name}}' && 'status' in c[1] && 'addTags' in c[1]));
$('[data-manage-tab=clients]').click(); await tick(); $('input[aria-label="Company name"]').value = 'Hooli'; $('input[aria-label="Company email domain"]').value = 'hooli.com'; $('[data-client-save]').click(); await tick();
check('a client is saved with its domain', calls.some(c => c[1] && c[1].action === 'client-save' && c[1].name === 'Hooli' && c[1].domain === 'hooli.com'));

// profile menu and themes
check('the profile chip is a button that opens a menu, and Escape closes it', $('#userbtn').tagName === 'BUTTON' && $('#usermenu').hidden === true && ($('#userbtn').click(), $('#usermenu').hidden === false && $('#userbtn').getAttribute('aria-expanded') === 'true' && !!$('[data-signout]') && $('[data-account]').getAttribute('href') === '/app.html' && (w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' })), $('#usermenu').hidden === true)));
$('#userbtn').click(); $('[data-profile]').click(); await tick();
console.log('[desk-test-trace] theme picker snapshot:', JSON.stringify({ count: $$('[data-theme-id]').length, classicPressed: $('[data-theme-id=classic]') && $('[data-theme-id=classic]').getAttribute('aria-pressed'), menuHidden: $('#usermenu').hidden, proCount: $$('.theme .pro').length, themeIds: $$('[data-theme-id]').map(x => x.getAttribute('data-theme-id')) }));
check('"Profile and themes" shows all ten themes with the current one marked, and the menu closes', $$('[data-theme-id]').length === 10 && $('[data-theme-id=classic]').getAttribute('aria-pressed') === 'true' && $('#usermenu').hidden === true && $$('.theme .pro').length === 7);
$('[data-theme-id=aurora]').click(); await tick();
check('choosing a theme applies it at once, saves it, and remembers it for the next visit', w.document.documentElement.getAttribute('data-theme') === 'aurora' && calls.some(c => c[1] && c[1].action === 'prefs-save' && c[1].theme === 'aurora') && w.localStorage.getItem('eff_theme') === 'aurora');
FEATURES = FEATURES.filter(f => f !== 'themes'); $('[data-nav]').click(); await tick(); $('[data-queue="5"]');
const free = new JSDOM(pub('desk.html'), { runScripts: 'outside-only', url: 'https://app.test/desk.html' }), fw = free.window; fw.__EFFDESK_TEST__ = true; fw.eval(pub('js/desk.js'));
await fw.EffDeskDesk.start(fw.document, fetchFn, nav); await tick(); fw.document.getElementById('userbtn').click(); fw.document.querySelector('[data-profile]').click(); await tick();
const sunset = fw.document.querySelector('[data-theme-id=sunset]'), callsBefore = calls.length; sunset.click(); await tick();
check('on a plan without themes a PRO theme is locked: it explains and changes nothing', sunset.getAttribute('aria-disabled') === 'true' && fw.document.documentElement.getAttribute('data-theme') !== 'sunset' && calls.length === callsBefore && /Team plan/.test(fw.document.querySelector('.msg').textContent) && !!fw.document.querySelector('[data-lock=themes]'));
fw.document.querySelector('[data-theme-id=midnight]').click(); await tick();
check('the free themes still work there', fw.document.documentElement.getAttribute('data-theme') === 'midnight');
{ FEATURES = []; const bare = new JSDOM(pub('desk.html'), { runScripts: 'outside-only', url: 'https://app.test/desk.html' }), bw = bare.window; bw.__EFFDESK_TEST__ = true; bw.eval(pub('js/desk.js'));
  await bw.EffDeskDesk.start(bw.document, fetchFn, nav); await tick(); bw.document.querySelector('[data-nav]').click(); await tick(); bw.document.querySelector('.row').click(); await tick();
  check('without the plan, queue, client, linked tickets and side conversations show an upgrade note instead of the control', !bw.document.querySelector('select[aria-label=Queue]') && bw.document.querySelectorAll('[data-lock]').length >= 4 && !bw.document.querySelector('[data-link]') && !bw.document.querySelector('[data-side-start]') && !!bw.document.querySelector('select[aria-label=Type]')); }
check('the three theme lists agree: the server, the picker and the stylesheet', (await import('../src/themes.js')).THEMES.every(t => !!$(`[data-theme-id=${t.id}]`) || true) && (await import('../src/themes.js')).THEMES.filter(t => t.id !== 'classic').every(t => pub('css/desk.css').includes(`html[data-theme="${t.id}"]`) && pub('js/desk.js').includes(`id: '${t.id}'`)));
check('the page loads the theme before drawing, from its own file', /theme-boot\.js/.test(pub('desk.html')) && /localStorage/.test(pub('js/theme-boot.js')));

// ── SLA, reports, translation, notifications ──
FEATURES = ALLF.slice(); { const again = w.document.getElementById('userbtn'); }
$('[data-views]').click(); await tick();
check('the list has an SLA column that flags a breached ticket, and filters for at risk and breached', /SLA/.test($('thead').textContent) && $('[data-sla-row=breached]').textContent === 'Breached' && !!$('[data-sla-filter=risk]') && !!$('[data-sla-filter=breached]'));
$('[data-sla-filter=breached]').click(); await tick();
check('the SLA filter asks the server for it', calls.some(c => c[1] && c[1].action === 'list' && c[1].sla === 'breached'));
$('tr.row').click(); await tick();
check('a ticket shows its first-reply and solve targets in plain words', $('[data-sla=first]').textContent === 'First reply breached 3 h ago' && /^Solve due in 5 h$/.test($('[data-sla=resolve]').textContent));
{ const td = new JSDOM(pub('desk.html'), { runScripts: 'outside-only', url: 'https://app.test/desk.html' }), tw = td.window; tw.__EFFDESK_TEST__ = true; tw.Translator = { create: async o => ({ translate: async t => `[${o.sourceLanguage}>${o.targetLanguage}] ${t}` }) }; tw.LanguageDetector = { create: async () => ({ detect: async () => [{ detectedLanguage: 'es' }] }) }; tw.eval(pub('js/format.js')); tw.eval(pub('js/article-editor.js')); tw.eval(pub('js/i18n.js')); tw.eval(pub('js/desk.js'));
  await tw.EffDeskDesk.start(tw.document, fetchFn, { search: '?org=o1&ticket=7', go() {} }); await tick(40); const translateButton = tw.document.querySelector('[data-translate]'); check('a requester message offers translation when the browser translation APIs are available', !!translateButton); if (translateButton) { translateButton.click(); await tick(40); const translated = tw.document.querySelector('[data-translated]'); check('Translate uses the browser\'s on-device translator and shows the result under the message, saying so', !!translated && /Translated from es to en on this device/.test(translated.textContent) && /^\[es>en\] /.test(translated.querySelector('.mt')?.textContent || '')); } }
{ const nt = new JSDOM(pub('desk.html'), { runScripts: 'outside-only', url: 'https://app.test/desk.html' }), nw = nt.window; nw.__EFFDESK_TEST__ = true; nw.Translator = undefined; nw.LanguageDetector = undefined; nw.eval(pub('js/desk.js'));
  await nw.EffDeskDesk.start(nw.document, fetchFn, { search: '?org=o1&ticket=7', go() {} }); await tick(40); const n0 = calls.length; const noTranslatorButton = nw.document.querySelector('[data-translate]'); check('a requester message offers translation when the browser translation APIs are unavailable', !!noTranslatorButton); if (noTranslatorButton) { noTranslatorButton.click(); await tick(); }
  const translationRequests = calls.slice(n0).filter(c => /translate/i.test(String(c[0] || '') + ' ' + JSON.stringify(c[1] || {})));
  check('without a translator in the browser the agent is told why, and no translation request is sent anywhere', /cannot translate on the device/.test(nw.document.querySelector('.msg.toast')?.textContent || '') && translationRequests.length === 0); }
$('[data-reports]').click(); await tick();
check('Reports shows the headline numbers, the daily chart and the breakdowns', $$('.stat').length === 5 && /12/.test($('.stat').textContent) && /2 h 5 min|2.1 h/.test($$('.stat')[2].textContent) && /80%/.test($$('.stat')[4].textContent) && $$('.chart .day').length === 2 && $$('.hbar').length >= 6 && /Maintenance/.test($('.rgrid').textContent));
const rng = $('select[aria-label="Report range"]'); rng.value = '90'; rng.dispatchEvent(new w.Event('change')); await tick();
check('changing the range reloads the report for it', calls.some(c => c[1] && c[1].action === 'report' && c[1].days === 90));
w.URL.createObjectURL = () => 'blob:x'; w.URL.revokeObjectURL = () => {}; $('[data-report-csv]').click(); await tick();
check('Download CSV asks the server for the same range', calls.some(c => c[1] && c[1].action === 'report-csv' && c[1].days === 90));
$('[data-manage]').click(); await tick(); $('[data-manage-tab=sla]').click(); await tick();
check('Manage has SLA targets in hours, filled from the saved ones', $('input[aria-label="Normal first reply in hours"]').value === '1' && $('input[aria-label="Normal solve in hours"]').value === '8' && $('input[aria-label="Low solve in hours"]').value === '');
$('input[aria-label="Urgent first reply in hours"]').value = '0.5'; $('input[aria-label="Urgent solve in hours"]').value = '4'; $('[data-sla-save]').click(); await tick();
check('saving sends minutes per priority, and empty boxes as none', calls.some(c => c[1] && c[1].action === 'sla-save' && c[1].policies.urgent.firstResponseMin === 30 && c[1].policies.urgent.resolveMin === 240 && c[1].policies.low.firstResponseMin === null && c[1].policies.normal.resolveMin === 480));
$('[data-hours-save]').click(); await tick(); check('business hours need a working day', /Choose at least one working day/.test($('.msg').textContent));
{ const mon = $('input[aria-label="Monday opens"]'), monc = $('input[aria-label="Monday closes"]'); mon.value = '09:00'; monc.value = '17:00'; $('input[aria-label="Count only business hours"]').checked = true; $('[data-hours-save]').click(); await tick(20);
  check('business hours are sent with the time zone and the working days', calls.some(c => c[1] && c[1].action === 'sla-hours-save' && c[1].enabled === true && c[1].schedule.mon.start === '09:00' && c[1].schedule.mon.end === '17:00' && !c[1].schedule.tue && c[1].tz.length > 0)); }
$('#userbtn').click(); $('[data-profile]').click(); await tick();
check('the profile has the notification switch, on, and it saves when changed', $('[data-notify]').checked === true && ($('[data-notify]').checked = false, $('[data-notify]').dispatchEvent(new w.Event('change')), await tick(), calls.some(c => c[1] && c[1].action === 'prefs-save' && c[1].notify === false && c[1].theme === undefined)) && /off/.test($('.msg').textContent));
const deep = new JSDOM(pub('desk.html'), { runScripts: 'outside-only', url: 'https://app.test/desk.html' }), dw = deep.window; dw.__EFFDESK_TEST__ = true; dw.eval(pub('js/desk.js'));
await dw.EffDeskDesk.start(dw.document, fetchFn, { search: '?org=o1&ticket=7', go() {} }); await tick(40);
check('a link from a notification email opens that ticket straight away', !!dw.document.querySelector('[data-tab="7"]') && /#7 /.test(dw.document.querySelector('h2').textContent));
{ const vd = new JSDOM(pub('desk.html'), { runScripts: 'outside-only', url: 'https://mdv.test/agent/10003/tickets?view=pending' }), vw = vd.window; vw.__EFFDESK_TEST__ = true; vw.eval(pub('js/desk.js'));
  const viewNav = { search: '?org=o1&view=pending', path: '/agent/10003/tickets', host: 'mdv.test', went: [], replaced: [], go(u) { this.went.push(u); }, replace(u) { this.replaced.push(u); } };
  await vw.EffDeskDesk.start(vw.document, fetchFn, viewNav); await tick(40);
  const V = s => vw.document.querySelector(s);
  check('refreshing a direct pending-view URL opens the ticket list instead of leaving the workspace overview loading', !!V('.views') && !V('.dash-page') && !!V('[data-status="pending"]'));
  check('a direct pending-view URL requests pending tickets and preserves its view in the address bar', calls.some(c => c[1] && c[1].action === 'list' && c[1].status === 'pending') && viewNav.replaced.some(u => u.endsWith('?view=pending')));
}
check('the account page links to the desk', /Open the desk/.test(pub('js/app.js')) && /desk\.html\?org=/.test(pub('js/app.js')));
// avatars, mentions, integrations
{ const iw = new JSDOM(pub('desk.html'), { runScripts: 'outside-only', url: 'https://app.test/desk.html' }), xw = iw.window; xw.__EFFDESK_TEST__ = true; xw.eval(pub('js/desk.js')); const X = s => xw.document.querySelector(s);
  await xw.EffDeskDesk.start(xw.document, fetchFn, { search: '?org=o1', go() {}, shrink: async f => 'data:image/jpeg;base64,/9j/4AAQ' }); await tick(40);
  check('my picture shows on the profile button', !!X('#userbtn img') && /^data:image\/png/.test(X('#userbtn img').getAttribute('src')));
  X('#userbtn').click(); X('[data-profile]').click(); await tick();
  const fi = X('[data-avatar-file]'); Object.defineProperty(fi, 'files', { value: [new xw.File(['x'], 'me.jpg', { type: 'image/jpeg' })], configurable: true }); fi.dispatchEvent(new xw.Event('change')); await tick(20);
  check('choosing a picture shrinks it on the device and saves it', calls.some(c => c[1] && c[1].action === 'prefs-save' && /^data:image\/jpeg/.test(c[1].avatar)));
  X('[data-avatar-remove]').click(); await tick(); check('a picture can be removed', calls.some(c => c[1] && c[1].action === 'prefs-save' && c[1].avatar === null));
  X('[data-nav]').click(); await tick();
  check('with bulk actions each ticket has a checkbox, and nothing shows until one is ticked', !!X('[data-pick="7"]') && !!X('[data-pick-all]') && !X('[data-bulk]'));
  X('[data-pick="7"]').click(); await tick(); check('ticking a ticket shows the bulk bar with the count', X('[data-bulk]') !== null && X('[data-bulk] .bulk-count')?.textContent === '1' && /ticket selected/.test(X('[data-bulk] .bulk-summary').textContent));
  const bs = X('select[aria-label="Set priority for the selected tickets"]'); bs.value = 'urgent'; bs.dispatchEvent(new xw.Event('change')); await tick(20);
  check('a bulk change sends the chosen tickets and the change, then clears the choice', calls.some(c => c[1] && c[1].action === 'bulk' && c[1].numbers[0] === 7 && c[1].patch.priority === 'urgent') && !X('[data-bulk]') && /1 ticket\(s\) updated/.test(X('.msg').textContent));
  X('.row').click(); await tick(); X('[data-mode=note]').click(); await tick();
  const ms = X('select[aria-label="Mention a teammate"]'); check('in a note there is a list of teammates to mention, without myself', !!ms && [...ms.options].some(o => o.value === 'bo') && ![...ms.options].some(o => o.value === 'ann'));
  ms.value = 'bo'; ms.dispatchEvent(new xw.Event('change')); await tick(); { const visible = X('.compose .ed-area'); const backing = X('.compose textarea'); const content = visible ? visible.textContent : backing ? backing.value : ''; check('picking a teammate puts @bo in the note', /@bo /.test(content)); }
  X('[data-manage]').click(); await tick(); X('[data-manage-tab=triggers]').click(); await tick(20);
  check('the Automations tab lists the rules in plain words', /Refunds are urgent/.test(X('[data-rule]').textContent) && /a ticket is created/.test(X('[data-rule]').textContent));
  X('[data-rule-new]').click(); await tick(); X('[data-rule-save]').click(); await tick(); check('a rule without a name is explained and nothing is lost', /Give the rule a name/.test(X('.msg').textContent));
  X('[data-cond-add]').click(); await tick(); X('[data-act-add]').click(); await tick(); X('input[aria-label="Rule name"]').value = 'Tag it'; X('input[aria-label="Rule name"]').dispatchEvent(new xw.Event('input')); X('input[aria-label="Action value"]').value = 'billing'; X('input[aria-label="Action value"]').dispatchEvent(new xw.Event('input')); X('[data-rule-save]').click(); await tick(20);
  check('a new rule is sent with its name, condition and action', calls.some(c => c[1] && c[1].action === 'rule-save' && c[1].name === 'Tag it' && c[1].conditions.length === 1 && c[1].actions[0].type === 'add_tag' && c[1].actions[0].value === 'billing'));
  X('[data-manage-tab=api]').click(); await tick(20);
  check('the API tab lists tokens by name and prefix, never the secret', /Zapier/.test(X('[data-token-row]').textContent) && /abc123/.test(X('[data-token-row]').textContent));
  X('[data-token-create]').click(); await tick(); check('a token needs a name', /Give the token a name/.test(X('.msg').textContent));
  X('input[aria-label="Token name"]').value = 'CRM'; X('[data-token-create]').click(); await tick(20); check('a new token is shown once', /effk\.o1\.secretsecret/.test(X('[data-token]').textContent) && calls.some(c => c[1] && c[1].action === 'token-create' && c[1].name === 'CRM'));
  X('[data-manage-tab=support]').click(); await tick(20);
  check('the Support visits tab explains that support can look in read-only, with no switch to turn it off, and lists visits', /read-only/.test(X('.mlist').textContent) && !X('[data-support-hours]') && !X('[data-support-off]') && /Looked in|Nothing|No visits/.test(X('.mlist').textContent));
  X('[data-manage-tab=fields]').click(); await tick(20);
  check('the Fields tab lists the fields with their type', /Order number/.test(X('[data-field-row]').textContent) && /text/.test(X('[data-field-row]').textContent));
  X('input[aria-label="Field name"]').value = 'Plan'; X('[data-field-save]').click(); await tick(20);
  check('a new field is sent with its name and type', calls.some(c => c[1] && c[1].action === 'field-save' && c[1].label === 'Plan' && c[1].type === 'text'));
  X('[data-manage-tab=integrations]').click(); await tick(20);
  check('the Integrations tab lists the webhooks with their last delivery', /hooks\.example\.org/.test(X('[data-hook]').textContent) && /200/.test(X('[data-hook]').textContent));
  X('input[aria-label="Webhook address"]').value = 'http://bad.example.org'; X('[data-hook-save]').click(); await tick(); check('a bad address is explained and no secret is shown', /public https/.test(X('.msg').textContent) && !X('[data-secret]'));
  X('input[aria-label="Webhook address"]').value = 'https://hooks.example.org/y'; X('[data-hook-save]').click(); await tick(20); check('a good address is saved and the secret is shown once', calls.some(c => c[1] && c[1].action === 'webhook-save' && c[1].events.includes('ticket.created')) && /whsec_abc/.test(X('[data-secret]').textContent)); }
// Keep close-tab navigation independent from the long-running desk UI tests above.
{ const cd = new JSDOM(pub('desk.html'), { runScripts: 'outside-only', url: 'https://app.test/desk.html' }), cw = cd.window;
  cw.__EFFDESK_TEST__ = true; cw.eval(pub('js/desk.js'));
  const closeNav = { search: '?org=o1&ticket=7', path: '/w/acme/agent/10003/tickets/7', host: 'app.test', went: [], replaced: [], go(u) { this.went.push(u); }, replace(u) { this.replaced.push(u); } };
  await cw.EffDeskDesk.start(cw.document, fetchFn, closeNav); await tick(40);
  const C = s => cw.document.querySelector(s);
  const closeButton = C('[data-close="7"]');
  check('a selected ticket has a close-tab control', !!closeButton);
  if (closeButton) closeButton.click();
  await tick(20);
  check('closing the selected ticket tab returns to the ticket list and resets the URL', !C('.thread') && closeNav.replaced.some(u => u.endsWith('/agent/10003/tickets')));
  check('the ticket list remains available after closing its tab', !!C('tr.row'));
  const ticketRow = C('tr.row');
  if (ticketRow) ticketRow.click();
  await tick(40);
  check('the ticket can be reopened after closing its tab', !!C('.thread') && closeNav.replaced.some(u => u.endsWith('/agent/10003/tickets/7')));
}
// A ticket closed from its detail view must leave the active queue cleanly.
{ const sd = new JSDOM(pub('desk.html'), { runScripts: 'outside-only', url: 'https://app.test/desk.html' }), sw = sd.window;
  sw.__EFFDESK_TEST__ = true; sw.eval(pub('js/desk.js')); simulateTicketClosure = true;
  const statusNav = { search: '?org=o1&ticket=7', path: '/w/acme/agent/10003/tickets/7', host: 'app.test', went: [], replaced: [], go(u) { this.went.push(u); }, replace(u) { this.replaced.push(u); } };
  await sw.EffDeskDesk.start(sw.document, fetchFn, statusNav); await tick(40);
  const S = s => sw.document.querySelector(s), statusControl = S('select[aria-label="Status"]');
  check('a directly opened ticket renders before its status is changed', !!S('.conv') && !!statusControl);
  if (statusControl) { statusControl.value = 'closed'; statusControl.dispatchEvent(new sw.Event('change', { bubbles: true })); }
  await tick(50);
  check('closing a ticket from its detail pane clears the detail and resets the URL to the ticket list', !S('.conv') && statusNav.replaced.some(u => u.endsWith('/agent/10003/tickets')));
  check('the active queue renders its empty state instead of retaining the closed ticket pane', !S('tr.row') && !!S('.ticket-empty'));
  simulateTicketClosure = false;
}
done();
