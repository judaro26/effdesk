// public/js/desk.js: the agent desk, laid out like a help-desk console: an icon rail, ticket tabs, an All Tickets tab with filters, queues and saved views, a ticket in three columns (properties, conversation, requester/client/linked/side conversations/timeline), Manage (queues, clients, macros), Email settings, Help center, and the profile menu with themes. Draws text only.
(function (root) {
  'use strict';
  var STATUS = ['active', 'open', 'pending', 'on_hold', 'solved', 'closed'];
  var ICONS = { home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10', tickets: 'M4 6h16M4 12h16M4 18h16', mail: 'M3 6h18v12H3z M3 7l9 6 9-6', help: 'M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5z M12 6v13', manage: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6', reports: 'M4 20V11M10 20V4M16 20v-8M22 20H2', account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-4 4-6 8-6s8 2 8 6', contacts: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 8v6 M23 11h-6', integrations: 'M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1 M14 11a5 5 0 0 0-7.1 0l-2 2a5 5 0 0 0 7.1 7.1l1.1-1.1', approvals: 'M5 12l4 4L19 6 M4 4h16v16H4z', itsm: 'M3 12h5l3 8 4-16 3 8h3', problems: 'M4 5h16M4 12h16M4 19h10 M18 16v6 M15 19h6', changes: 'M4 7h16M4 12h16M4 17h10 M17 15l3 3 3-3', assets: 'M4 7h16v13H4z M8 7V4h8v3 M8 12h8 M8 16h5', chat: 'M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3h.5a8.5 8.5 0 0 1 8 8v.5z', supervisor: 'M12 3l8 3v5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-3z M8.5 12l2.2 2.2 4.8-4.8', ai: 'M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.6 5.6l2.1 2.1 M16.3 16.3l2.1 2.1 M18.4 5.6l-2.1 2.1 M7.7 16.3l-2.1 2.1 M9 9h6v6H9z' };
  // preview colours for the theme cards: [rail, background, panel, accent]; the real look is in desk.css
  var THEMES = [
    { id: 'classic', name: 'Classic', blurb: 'White workspace with a teal rail and blue accents, the familiar help-desk look.', sw: ['#03363d', '#f4f5f7', '#ffffff', '#1f73b7'] },
    { id: 'midnight', name: 'Midnight', blurb: 'Always dark and easy on the eyes.', sw: ['#090c10', '#0f1318', '#171c23', '#f4a030'], },
    { id: 'mint', name: 'Mint', blurb: 'Fresh and light: soft mint, deep green and a clean teal accent.', sw: ['#0b3d36', '#f0f8f5', '#ffffff', '#0f9d7a'] },
    { id: 'aurora', name: 'Aurora', pro: true, blurb: 'Deep indigo with a violet and cyan glow.', sw: ['#3a22a0', '#0c0a1d', '#1a1640', '#8b7bff'] },
    { id: 'sunset', name: 'Sunset', pro: true, blurb: 'Warm cream, coral and plum.', sw: ['#ec4a6c', '#fff4ec', '#fffdfb', '#ec4a6c'] },
    { id: 'forest', name: 'Forest', pro: true, blurb: 'Calm greens with a touch of gold.', sw: ['#245c43', '#eef3ea', '#fbfdf8', '#d4a72c'] },
    { id: 'ocean', name: 'Ocean', pro: true, blurb: 'Crisp blues and clear aqua.', sw: ['#0f4cc0', '#ecf4fb', '#ffffff', '#0aa8cc'] },
    { id: 'orchid', name: 'Orchid', pro: true, blurb: 'Rich plum with pink and violet.', sw: ['#6a1f8c', '#190f20', '#28172f', '#ff6ec7'] },
    { id: 'obsidian', name: 'Obsidian', pro: true, blurb: 'Near-black glass with an electric emerald glow.', sw: ['#0e1a17', '#07090b', '#101416', '#2ee6a6'] },
    { id: 'champagne', name: 'Champagne', pro: true, blurb: 'Warm ivory, espresso and brushed gold. Quietly luxurious.', sw: ['#2b2118', '#faf6ee', '#fffdf9', '#c4902c'] }
  ];
  // Per-agent Live Chat workspace palettes; independent of the agent's overall desk theme.
  var CHAT_THEMES = [
    { id: 'classic', name: 'Classic', blurb: 'The familiar EffDesk blue and teal workspace.', sw: ['#03363d', '#f4f5f7', '#ffffff', '#1f73b7'] },
    { id: 'obsidian', name: 'Obsidian', blurb: 'A focused near-black workspace with vivid emerald accents.', sw: ['#07110e', '#080d0b', '#111a16', '#27d9a0'] },
    { id: 'royal', name: 'Royal Gold', blurb: 'Deep navy, soft ivory and confident gold highlights.', sw: ['#101c36', '#f2f3f7', '#fffdf7', '#c59b36'] },
    { id: 'ocean', name: 'Ocean', blurb: 'Cool blue surfaces with crisp aqua highlights.', sw: ['#0c3760', '#edf5fb', '#ffffff', '#1687c9'] },
    { id: 'forest', name: 'Forest', blurb: 'Calm evergreen tones with warm brass accents.', sw: ['#183c2b', '#eff5ef', '#fbfdf9', '#b38b2e'] },
    { id: 'champagne', name: 'Champagne', blurb: 'Warm ivory panels, espresso depth and brushed gold.', sw: ['#2b2118', '#faf6ee', '#fffdf9', '#b8862b'] }
  ];
  var PLAN_OF = { sandbox: 'Pro', article_import: 'Team', sso: 'Pro', live_chat: 'Suite', whatsapp: 'Suite', custom_fields: 'Suite', light_agents: 'Team', bulk_actions: 'Team', queues: 'Team', clients: 'Team', linked_tickets: 'Team', saved_views: 'Team', themes: 'Team', side_conversations: 'Suite', translation: 'Suite', sla: 'Team', reports: 'Team', integrations: 'Team', triggers: 'Team', api: 'Suite' };
  function start(doc, fetchFn, nav) {
    var main = doc.getElementById('main'), rail = doc.getElementById('rail'), tabsEl = doc.getElementById('tabs'), qBox = doc.getElementById('q'), newBtn = doc.getElementById('newbtn'), orgSlot = doc.getElementById('orgsel'), userBtn = doc.getElementById('userbtn'), userMenu = doc.getElementById('usermenu');
    var orgId = '', appBase = '', orgs = [], agents = [], list = [], counts = {}, filter = { status: 'active', assignee: '', q: '', columnFilters: {} }, current = null, note = '', bad = false, creating = false, settings = null, role = '', slug = '', pending = [], articles = null, editing = null, openTabs = [], draft = '', draftHtml = '', draftRequestId = '', mode = 'reply', me = '', meId = '', meName = '';
    var approvalInbox = false, approvalRows = null, approvalLoading = false, ticketTasks = {}, ticketApprovals = {};
    var aiWorkspaceOpen = false, aiPrepareNumber = '', aiPreparation = null, aiPreparing = false, aiPrepareError = '';
    var supervisorOpen = false, supervisorRows = [], supervisorLoading = false, supervisorError = '', supervisorSelected = null, supervisorDetail = null, supervisorNote = '', canSuperviseChat = false;
    var chatLandingOpen = false, chatLandingRows = [], chatLandingAgents = [], chatLandingLoading = false, chatLandingError = '', chatLandingTimer = null, chatInboxOpen = false, chatConversationOpen = false, chatWorkspaceRows = [], chatWorkspaceLoading = false, chatWorkspaceTimer = null, chatWorkspaceCapacity = { active: 0, max: 3, remaining: 3 }, chatTeamRows = [], chatTeamLoading = false, chatTransferOpen = false, chatInboxRows = [], chatInboxLoading = false, chatInboxError = '', chatInboxTimer = null, chatInboxSeq = 0, chatInboxRequest = 0, chatAccess = false, chatAvailable = false, chatInboxPrimed = false, chatSoundEnabled = false, chatAudioContext = null, chatInboxOffset = 0, chatInboxLimit = 40, chatInboxCursorStack = [''], chatInboxPageIndex = 0, chatInboxHasMore = false, chatInboxPageNextCursor = null, chatInboxTotal = 0, chatInboxCounts = { total: 0, waiting: 0, assigned: 0, needsReply: 0, solved: 0, closed: 0 }, chatInboxQuery = '', chatInboxView = 'all', chatInboxSearchTimer = null;
    var chatReplyCursor = null, chatReplyMonitorTimer = null, chatReplyMonitorBusy = false, chatReplyMonitorDelay = 30000, chatReplyAlertTimer = null;
    var sandboxInfo = null, sandboxLoading = false, deletionStatus = null, deletionLoading = false;
    var incidentsOpen = false, incidentRows = null, incidentLoading = false, incidentDetail = null, incidentServices = [], incidentSelected = 0, incidentSeverity = '', incidentMajorOnly = false, serviceEditorOpen = false;
    var problemsOpen = false, problemRows = null, problemLoading = false, problemDetail = null, problemSelected = 0, problemCreating = false, problemStatus = '';
    var integrationsOpen=false,integrationsRows=null,integrationsHooks=[],integrationsNative=[],integrationsScimTokens=[],integrationsScimSecret='',integrationsIncidentConnections=[],integrationsIncidentSecret='',integrationsIncidentProvider='',integrationsAlertConnections=[],integrationsAlertSecret='',integrationsAlertProvider='',integrationsLoading=false;
    var ciOpen=false, ciRows=null, ciLoading=false, ciDetail=null, ciSelected=0, ciEditing=null, ciServices=[], ciVendors=[], ciContracts=[], ciLicenses=[], ciWarranty=[], ciLifecycleOpen=false, ciDiscoveryStatus=null, ciDiscoveryAgents=[], ciDiscoverySoftware=[], ciNewAgentToken='', ciNewAgentCommand='', ciNewAgentProvider='windows_agent', ciNewSnmpTargets='', ciLicenseReconciliation=[], ciOwnershipReport=null, ciCompliancePolicies=[], ciComplianceEvaluation=null;
    var changesOpen = false, changeRows = null, changeLoading = false, changeDetail = null, changeSelected = 0, changeCreating = false, changeStatus = '', changeRisk = '', changeServices = [], changeApprovalStages = [], cabPolicyOpen = false, cabPolicy = null, cabPolicyLoading = false;
    var saveFile = function (name, text, type) { var u = root.URL.createObjectURL(new root.Blob([text], { type: type })), a = doc.createElement('a'); a.href = u; a.download = name; doc.body.appendChild(a); a.click(); doc.body.removeChild(a); setTimeout(function () { root.URL.revokeObjectURL(u); }, 1000); };
    var workspaceExportUi = { busy: false, phase: '', percent: null, failed: false };
    var updateWorkspaceExportUi = function (phase, percent, failed) {
      workspaceExportUi.phase = phase; workspaceExportUi.percent = percent; workspaceExportUi.failed = !!failed;
      var status = doc.querySelector('[data-workspace-export-status]'), fill = doc.querySelector('[data-workspace-export-fill]'), value = doc.querySelector('[data-workspace-export-percent]'), bar = doc.querySelector('[data-workspace-export-bar]');
      if (status) status.textContent = phase;
      if (fill) { fill.style.width = percent === null ? '34%' : Math.max(0, Math.min(100, percent)) + '%'; fill.classList.toggle('indeterminate', percent === null && workspaceExportUi.busy); }
      if (value) value.textContent = percent === null ? (workspaceExportUi.busy ? 'Working…' : '') : Math.round(percent) + '%';
      if (bar) { if (percent === null) bar.removeAttribute('aria-valuenow'); else bar.setAttribute('aria-valuenow', String(Math.round(percent))); }
      var panel = doc.querySelector('[data-workspace-export-panel]');
      if (panel) panel.classList.toggle('is-error', !!failed);
    };
    var downloadWorkspaceZip = function () {
      if (workspaceExportUi.busy) return;
      workspaceExportUi.busy = true; workspaceExportUi.failed = false; workspaceExportUi.percent = null;
      // Set the phase before drawing so the status panel exists on the first click.
      updateWorkspaceExportUi('Preparing your workspace ZIP on the server…', null, false);
      draw(); updateWorkspaceExportUi('Preparing your workspace ZIP on the server…', null, false);
      fetchFn('/api/workspace-export?org=' + encodeURIComponent(orgId), { method: 'GET', credentials: 'same-origin' }).then(function (r) {
        if (!r.ok) return r.json().catch(function () { return {}; }).then(function (b) { throw new Error(b.error || 'The workspace export could not be created.'); });
        var total = Number(r.headers && r.headers.get ? r.headers.get('content-length') : 0);
        if (!r.body || typeof r.body.getReader !== 'function') {
          updateWorkspaceExportUi('Downloading your ZIP…', null, false);
          return r.blob();
        }
        updateWorkspaceExportUi('Downloading your ZIP…', total > 0 ? 0 : null, false);
        var reader = r.body.getReader(), chunks = [], loaded = 0;
        var readNext = function () {
          return reader.read().then(function (part) {
            if (part.done) return new root.Blob(chunks, { type: 'application/zip' });
            chunks.push(part.value); loaded += part.value.byteLength;
            updateWorkspaceExportUi('Downloading your ZIP…', total > 0 ? Math.min(99, loaded / total * 100) : null, false);
            return readNext();
          });
        };
        return readNext();
      }).then(function (blob) {
        var u = root.URL.createObjectURL(blob), a = doc.createElement('a');
        a.href = u; a.download = 'effdesk-' + (slug || 'workspace') + '-workspace-export.zip';
        doc.body.appendChild(a); a.click(); doc.body.removeChild(a);
        root.setTimeout(function () { root.URL.revokeObjectURL(u); }, 1000);
        workspaceExportUi.busy = false; updateWorkspaceExportUi('Your workspace ZIP is ready and the download has started.', 100, false);
        say('Workspace ZIP downloaded. The export is recorded in the audit log.');
      }).catch(function (e) {
        workspaceExportUi.busy = false; updateWorkspaceExportUi(e.message || 'The workspace export failed.', null, true);
        say(e.message || 'The workspace export failed.', true);
      }).finally(function () {
        var button = doc.querySelector('[data-workspace-export-button]');
        if (button) button.disabled = workspaceExportUi.busy;
      });
    };
    var externalIssueUi = {}, hlook = null, hdomains = null, wst = null, statuses = [], mDetail = false, waCfg = null, waTpls = null, winClosed = false, tplSel = 0, tplVals = [], sending = false, others = [], othersSig = '', conflict = null, kbIndex = -1, helpOpen = false, pendingG = false, qSeq = 0, qItems = [], qSel = -1, routingCfg = null, myAvail = true, formsCfg = null, formEdit = null, mClosed = {}, agentOpen = '', agentInfo = {}, rolesCfg = null, auditCfg = null, exportCfg = null, auditFilter = '', auditWho = '', roleEdit = null, showTimeline = false, exportNotes = false, aiBusy = '', summaries = {}, mig = { provider: 'zendesk', sub: '', email: '', token: '', state: 'idle', log: [], tickets: 0, messages: 0, articles: 0, skipped: 0, note: '' }, hostSlug = '', myNo = '', contactProfile = null, contactRows = null, contactView = 'contacts', contactSearch = '', contactTimer = 0, contactOffset = 0, contactLimit = 50, contactTotal = 0, chatCfg = null, ssoCfg = null, support = false, supportEntered = false, supportAcc = null, fields = [], ticketSidebarFields = ['requester','assignee','priority','status','type','queue','client','tags','cc','followers','created','updated'], hoursCfg = null, picked = {}, team = null, tokens = null, newToken = '', rules = null, rulesLoading = false, rd = null, lifecyclePolicy = null, lifecyclePolicyLoading = false, lifecycleQueues = [], myAvatar = null, hooks = null, newSecret = '', home = true, dash = null, dashError = '', dashLoading = false, dashRequestSeq = 0, features = [], queues = [], clients = [], macros = [], views = [], favorites = { queues: [], views: [] }, ticketColumns = ['status', 'number', 'subject', 'requester', 'priority', 'assignee', 'updated'], columnsOpen = false, ticketPrefsSig = '', ticketPrefsTimer = 0, columnFilterTimer = 0, labels = [], isAdmin = false, theme = 'classic', chatTheme = 'classic', manage = '', profile = false, report = null, reportDays = 30, translated = {}, notify = true, sla = null, editMsg = null, mergeArmed = false, macroPatch = null, sendStatus = '', savingView = false, menuOpen = false, mEdit = null, contactProfile = null, contactRows = null, contactView = 'contacts', contactSearch = '';
    var locale = 'en', lastComposeInputAt = 0, ticketHistoryLoading = false;
    function draftStorageKey(number) { return 'effdesk_draft:' + orgId + ':' + meId + ':' + Number(number); }
    function newReplyRequestId() { try { var bytes = new Uint8Array(16); root.crypto.getRandomValues(bytes); return Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); } catch (e) { return (Date.now().toString(16) + Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2)).slice(0, 32); } }
    function saveTicketDraft(number) {
      if (!number || !orgId || !meId) return;
      var key = draftStorageKey(number), value = { body: draft || '', html: draftHtml || '', requestId: draftRequestId || '', mode: mode || 'reply', attachments: pending.map(function (p) { return { id: p.id, filename: p.filename, size: p.size, contentType: p.contentType }; }) };
      try { if (!value.body.trim() && !value.html.trim() && !value.attachments.length) root.localStorage.removeItem(key); else root.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage may be unavailable or full; keep the in-memory draft */ }
    }
    function restoreTicketDraft(number) {
      draft = ''; draftHtml = ''; draftRequestId = ''; pending = []; mode = 'reply';
      try { var raw = root.localStorage.getItem(draftStorageKey(number)); if (!raw) return; var value = JSON.parse(raw); if (!value || typeof value !== 'object') return; draft = typeof value.body === 'string' ? value.body : ''; draftHtml = typeof value.html === 'string' ? value.html : ''; draftRequestId = typeof value.requestId === 'string' ? value.requestId : ''; mode = value.mode === 'note' ? 'note' : 'reply'; pending = Array.isArray(value.attachments) ? value.attachments.filter(function (p) { return p && typeof p.id === 'string'; }).slice(0,5) : []; } catch (e) { /* ignore malformed or unavailable local drafts */ }
    }
    function clearTicketDraft(number) { try { root.localStorage.removeItem(draftStorageKey(number)); } catch (e) { /* storage may be unavailable */ } draft = ''; draftHtml = ''; draftRequestId = ''; }
    var replyEditorHeight = root.matchMedia && root.matchMedia('(max-width: 760px)').matches ? 180 : Math.max(200, Math.min(260, Math.round((root.innerHeight || 900) * 0.24)));
    var conversationSearch = '', conversationDateFrom = '', conversationDateTo = '';
    var threadScrollPositions = Object.create(null), threadScrollToBottom = 0, infoScrollPositions = Object.create(null), ticketPrefsSavePromise = Promise.resolve();
    var el = function (tag, props) { var e = doc.createElement(tag); if ((tag === 'textarea' || (tag === 'input' && (!props || !props.type || props.type === 'text'))) && !(props && Object.prototype.hasOwnProperty.call(props, 'spellcheck'))) e.setAttribute('spellcheck', 'true'); Object.keys(props || {}).forEach(function (k) { var v = props[k]; if (k === 'class') e.className = v; else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), v); else if (k === 'value') e.value = v; else e.setAttribute(k, v); }); var appendChild = function (c) { if (c == null || typeof c === 'boolean') return; if (Array.isArray(c)) { c.forEach(appendChild); return; } if (typeof c === 'string' || typeof c === 'number') { e.appendChild(doc.createTextNode(String(c))); return; } if (c && typeof c.nodeType === 'number') e.appendChild(c); }; [].slice.call(arguments, 2).forEach(appendChild); return e; };
    var icon = function (name) { var ns = 'http://www.w3.org/2000/svg', s = doc.createElementNS(ns, 'svg'), p = doc.createElementNS(ns, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[name]); s.appendChild(p); return s; };
    var post = function (path, body) { return fetchFn(path, { method: path === '/api/me' ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: path === '/api/me' ? undefined : JSON.stringify(body) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, body: j }; }); }); };
    var api = function (action, extra) { return post('/api/tickets', Object.assign({ orgId: orgId, action: action }, extra || {})); };
    var noteTimer = 0, say = function (t, isBad) { note = t; bad = !!isBad; draw(); root.clearTimeout(noteTimer); if (t) noteTimer = root.setTimeout(function () { if (note !== t) return; note = ''; var e = doc.querySelector('.deskapp .msg.toast'); if (e) e.remove(); }, isBad ? 8000 : 3500); };
    var size = function (n) { return n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; };
    var when = function (s) { try { return new Date(s).toLocaleString(); } catch (e) { return String(s); } };
    var agentTimeZone = (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time'; } catch (e) { return 'local time'; } })();
    var chatWhen = function (value) { if (!value) return 'Time unavailable'; var date = new Date(value); if (isNaN(date.getTime())) return 'Time unavailable'; try { return new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(date); } catch (e) { return date.toLocaleString(); } };
    var chatWhenTitle = function (value) { var date = new Date(value); return isNaN(date.getTime()) ? '' : 'Displayed in ' + agentTimeZone + ' · UTC ' + date.toISOString(); };
    var ago = function (s) { var m = Math.round((Date.now() - new Date(s).getTime()) / 60000); if (!isFinite(m)) return ''; if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; if (m < 1440) return Math.round(m / 60) + ' h ago'; return Math.round(m / 1440) + ' d ago'; };
    var cap = function (s) { return s ? s.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }) : ''; };
    var avatarEl = function (cls, name, url) { var s = el('span', { class: 'av ' + cls, 'aria-hidden': 'true' }); if (url && /^data:image\//.test(url)) s.appendChild(el('img', { src: url, alt: '' })); else s.textContent = initial(name); return s; };
    var avatarOf = function (id) { var a = agents.filter(function (x) { return x.id === id; })[0]; return a && a.avatar || null; };
    var paintMe = function () { var a = doc.getElementById('av'); if (!a) return; while (a.firstChild) a.removeChild(a.firstChild); if (myAvatar && /^data:image\//.test(myAvatar)) a.appendChild(el('img', { src: myAvatar, alt: '' })); else a.textContent = initial(me); };
    var initial = function (s) { return (String(s || '?').trim()[0] || '?').toUpperCase(); };
    var has = function (f) { return features.indexOf(f) >= 0; };
    var dur = function (ms) { var m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? m + ' min' : m < 2880 ? (Math.round(m / 6) / 10) + ' h' : Math.round(m / 1440) + ' d'; };
    var minsText = function (m) { return m === null || m === undefined ? '—' : dur(m * 60000); };
    var slaText = function (t) { if (!t) return ''; if (t.state === 'met') return 'met'; if (t.state === 'missed') return 'missed'; var d = t.due - Date.now(); return d < 0 ? 'breached ' + dur(-d) + ' ago' : 'due in ' + dur(d); };
    var slaChips = function (s) { return s ? [s.first ? el('span', { class: 'sla s-' + s.first.state, 'data-sla': 'first' }, 'First reply ' + slaText(s.first)) : null, s.resolve ? el('span', { class: 'sla s-' + s.resolve.state, 'data-sla': 'resolve' }, 'Solve ' + slaText(s.resolve)) : null] : []; };
    var lock = function (f) { return el('span', { class: 'lock', 'data-lock': f }, 'Part of the ' + PLAN_OF[f] + ' plan. ', el('a', { href: '/app.html' }, 'Upgrade')); };
    var closePanes = function () { aiWorkspaceOpen = false; aiPreparation = null; aiPreparing = false; aiPrepareError = ''; if (note) { note = ''; bad = false; root.clearTimeout(noteTimer); noteTimer = 0; } if (current && current.ticket) saveTicketDraft(current.ticket.number); if (menuOpen) setMenu(false); chatLandingOpen = false; if (chatLandingTimer) { root.clearTimeout(chatLandingTimer); chatLandingTimer = null; } chatInboxOpen = false; chatConversationOpen = false; supervisorOpen = false; supervisorSelected = null; supervisorDetail = null; chatInboxSeq++; if (chatInboxTimer) { root.clearTimeout(chatInboxTimer); chatInboxTimer = null; } integrationsOpen=false;ciOpen=false; ciSelected=0; ciDetail=null; ciEditing=null; changesOpen = false; changeSelected = 0; changeDetail = null; changeCreating = false; changeApprovalStages = []; problemsOpen = false; problemSelected = 0; problemDetail = null; problemCreating = false; incidentsOpen = false; incidentSelected = 0; incidentDetail = null; serviceEditorOpen = false; approvalInbox = false; winClosed = false; mDetail = false; picked = {}; home = false; current = null; creating = false; settings = null; articles = null; editing = null; manage = ''; profile = false; report = null; mergeArmed = false; editMsg = null; };
    var noteFrom = function (r) { return say(r.body.error || 'That did not work.', true); };

    function applyTheme(id) { theme = id; doc.documentElement.setAttribute('data-theme', id); try { root.localStorage.setItem('eff_theme', id); } catch (e) { /* storage may be blocked */ } }
    function applyChatTheme(id) { chatTheme = CHAT_THEMES.some(function (t) { return t.id === id; }) ? id : 'classic'; doc.documentElement.setAttribute('data-chat-theme', chatTheme); }
    function support0(n) { return !!new URLSearchParams(n.search || '').get('support'); }
    function boot() {
      return post('/api/me').then(function (r) {
        if (r.status === 401) return nav.go('/auth.html?mode=signin');
        orgs = r.body.organizations; me = r.body.user.email; meId = r.body.user.id; meName = r.body.user.name || me; doc.getElementById('who').textContent = me; doc.getElementById('av').textContent = initial(me);
        var base = r.body.deskBase || '', host = String(nav.host || '').toLowerCase(); appBase = base; hostSlug = base && host.length > base.length + 1 && host.slice(-(base.length + 1)) === '.' + base && host !== 'app.' + base ? host.slice(0, -(base.length + 1)) : '';
        var pm = /^(?:\/w\/([a-z0-9-]+))?(?:\/agent\/\d+)?(?:\/tickets\/(\d+))?/.exec(nav.path || ''), want = new URLSearchParams(nav.search || '').get('org'); var o = (hostSlug && orgs.filter(function (x) { return x.slug === hostSlug; })[0]) || (!hostSlug && pm && pm[1] && orgs.filter(function (x) { return x.slug === pm[1]; })[0]) || orgs.filter(function (x) { return x.id === want; })[0] || (new URLSearchParams(nav.search || '').get('support') && want ? { id: want, role: 'admin', slug: '' } : orgs[0]);
        if (!o) { main.textContent = ''; main.appendChild(el('p', { class: 'pad' }, 'Create an organization first on the ', el('a', { href: '/app.html' }, 'account page'), '.')); return; }
        if (hostSlug && o.slug !== hostSlug) { main.textContent = ''; main.appendChild(el('p', { class: 'pad' }, 'You are not a member of the workspace ' + hostSlug + '. Ask an owner to invite you, or ', el('a', { href: 'https://app.' + base + '/app.html' }, 'open your own workspaces'), '.')); return; }
        if (base && !hostSlug && o.slug && !support0(nav) && nav.go) { var np = r.body.user.agentNumber, routeParams = new URLSearchParams(nav.search || ''), routeQuery = []; if (routeParams.get('change')) routeQuery.push('change=' + encodeURIComponent(routeParams.get('change'))); if (routeParams.get('section')) routeQuery.push('section=' + encodeURIComponent(routeParams.get('section'))); if (routeParams.get('chat')) routeQuery.push('chat=' + encodeURIComponent(routeParams.get('chat'))); if (routeParams.get('view')) routeQuery.push('view=' + encodeURIComponent(routeParams.get('view'))); if (routeParams.get('org')) routeQuery.push('org=' + encodeURIComponent(routeParams.get('org'))); return nav.go('https://' + o.slug + '.' + base + '/agent/' + (np || 0) + '/tickets' + (pm && pm[2] ? '/' + pm[2] : '') + (routeQuery.length ? '?' + routeQuery.join('&') : '')); }
        announce(r.body.banner);
        if (o.suspended && !support0(nav)) { main.textContent = ''; main.appendChild(el('div', { class: 'pad', 'data-suspended': '1', role: 'alert' }, el('h2', {}, 'This workspace is suspended'), el('p', {}, typeof o.suspended === 'string' ? o.suspended : 'Access has been paused.'), el('p', { class: 'm' }, 'Write to support@effdesk.com to get it back.'))); return; }
        hlook = null; hdomains = null; orgId = o.id; role = o.role; slug = o.slug; if (root.EffDeskPerformanceVitals) root.EffDeskPerformanceVitals.start(orgId); var params = new URLSearchParams(nav.search || ''), tn = Number(params.get('ticket')) || (pm && Number(pm[2])) || 0, chatNo = Number(params.get('chat')) || 0, changeNo = Number(params.get('change')) || 0, requestedView = params.get('view') || ''; myNo = r.body.user.agentNumber || ''; return loadInit().then(function () { if (chatNo > 0) return open(chatNo, true); if (changeNo > 0) return loadChanges().then(function () { return openChange(changeNo); }); if (tn > 0) return open(tn); if (requestedView) { closePanes(); dashRequestSeq++; if (requestedView.indexOf('saved-') === 0) { var savedView = views.filter(function (v) { return String(v.id) === requestedView.slice(6); })[0]; if (savedView) return applyFilter(savedView.filter, savedView.columns); else return goViews(); } else if (requestedView.indexOf('queue-') === 0) { filter = { status: '', assignee: '', q: '', queue: requestedView.slice(6), columnFilters: {} }; return refresh(); } else if (requestedView === 'assigned') { filter = { status: '', assignee: 'me', q: '', columnFilters: {} }; return refresh(); } else if (requestedView === 'following') { filter = { status: '', assignee: '', q: '', following: 'me', columnFilters: {} }; return refresh(); } else if (requestedView === 'sla-risk' || requestedView === 'sla-breached') { filter = { status: '', assignee: '', q: '', sla: requestedView === 'sla-risk' ? 'risk' : 'breached', columnFilters: {} }; return refresh(); } else if (['all','active','open','pending','on_hold','solved','closed'].indexOf(requestedView) >= 0) { filter = { status: requestedView === 'all' ? '' : requestedView, assignee: '', q: '', columnFilters: {} }; return refresh(); } } if (params.get('section') === 'integrations') return loadIntegrations(); if (params.get('section') === 'assets') return loadConfigurationItems(); if (params.get('section') === 'contacts') { closePanes();home=false;manage='contacts';contactRows=null;mDetail=true;draw();return loadContacts(); } return goHome(); });
      });
    }
    // the platform owner's announcement, shown above everything and never rewritten by a page
    function announce(bn) {
      var old = doc.getElementById('announcement'); if (old) old.remove(); if (!bn || !bn.text) return;
      var bar = el('div', { id: 'announcement', class: 'announce ' + (bn.tone === 'warn' || bn.tone === 'danger' ? bn.tone : 'info'), role: 'status', 'data-announcement': '1' }, bn.text);
      if (bn.link) bar.appendChild(el('span', {}, ' ', el('a', { href: bn.link, target: '_blank', rel: 'noopener' }, 'Details')));
      doc.body.insertBefore(bar, doc.body.firstChild);
    }
    function supportBar() {
      if (!doc.getElementById('supportbar')) { var bar = el('div', { id: 'supportbar', class: 'supportbar', role: 'status', 'data-support-bar': '1' }, 'Support view: platform support access is read-only and logged for the customer. ', el('a', { href: '/admin.html#customers' }, 'Back to the admin page')); doc.body.insertBefore(bar, doc.body.firstChild); }
      if (!supportEntered) { supportEntered = true; api('support-enter'); }
    }
    function loadInit() { api('availability-get').then(function (r) { if (r.ok) myAvail = r.body.available !== false; }); return api('init').then(function (r) { if (!r.ok) return; var b = r.body; agents = b.agents || []; myAvatar = b.avatar || null; paintMe(); features = b.features || []; queues = b.queues || []; statuses = b.statuses || []; clients = b.clients || []; macros = b.macros || []; fields = b.fields || []; ticketSidebarFields = Array.isArray(b.ticketSidebarFields) ? b.ticketSidebarFields.slice() : ticketSidebarFields; support = !!b.support; chatAccess = b.chatAccess === true; chatAvailable = b.chatAvailable === true; canSuperviseChat = b.canSuperviseChat === true; if (chatAccess) startChatReplyMonitor(); if (support) supportBar(); views = b.views || []; if (b.ticketPrefs) { filter = Object.assign({ status: 'active', assignee: '', q: '', columnFilters: {} }, b.ticketPrefs.filters || {}); ticketColumns = Array.isArray(b.ticketPrefs.columns) && b.ticketPrefs.columns.length ? b.ticketPrefs.columns.slice() : ticketColumns; qBox.value = filter.q || ''; if (b.ticketPrefs.locale === 'es' || b.ticketPrefs.locale === 'en') locale = b.ticketPrefs.locale; else if (root.EffI18n) locale = root.EffI18n.getLocale(); if (root.EffI18n) root.EffI18n.setLocale(locale, { persist: false }); favorites = b.ticketPrefs.favorites && typeof b.ticketPrefs.favorites === 'object' ? { queues: Array.isArray(b.ticketPrefs.favorites.queues) ? b.ticketPrefs.favorites.queues.map(String) : [], views: Array.isArray(b.ticketPrefs.favorites.views) ? b.ticketPrefs.favorites.views.map(String) : [] } : { queues: [], views: [] }; ticketPrefsSig = JSON.stringify({ filters: filter, columns: ticketColumns, locale: locale, favorites: favorites }); } labels = b.labels || []; isAdmin = !!b.admin; notify = b.notify !== false; sla = b.sla || null; if (b.theme) applyTheme(b.theme); applyChatTheme(b.chatTheme || 'classic'); }); }
    function persistTicketPrefs(force) {
      var snapshot = { filters: filter, columns: ticketColumns, locale: locale, favorites: favorites }, signature = JSON.stringify(snapshot);
      if (signature === ticketPrefsSig) { root.clearTimeout(ticketPrefsTimer); ticketPrefsTimer = 0; return ticketPrefsSavePromise; }
      root.clearTimeout(ticketPrefsTimer);
      var save = function () {
        ticketPrefsTimer = 0;
        if (signature === ticketPrefsSig) return ticketPrefsSavePromise;
        ticketPrefsSavePromise = ticketPrefsSavePromise.catch(function () {}).then(function () {
          return api('ticket-prefs-save', snapshot).then(function (r) {
            if (r.ok) ticketPrefsSig = signature;
            else if (r.status !== 401) console.warn('Could not save ticket filters:', r.body.error || r.status);
          });
        });
        return ticketPrefsSavePromise;
      };
      if (force) return save();
      ticketPrefsTimer = root.setTimeout(save, 350);
      return ticketPrefsSavePromise;
    }
    function isFavorite(type, id) { return favorites[type].indexOf(String(id)) !== -1; }
    function toggleFavorite(type, id) {
      var key = String(id), current = favorites[type].slice(), at = current.indexOf(key);
      if (at >= 0) current.splice(at, 1); else current.push(key);
      favorites = Object.assign({}, favorites, { [type]: current });
      draw();
      persistTicketPrefs(true).then(function () { /* persistence is serialized with other agent preferences */ });
    }
    function favoriteButton(type, id, label) {
      var active = isFavorite(type, id);
      return el('button', { type: 'button', class: 'fav-toggle', 'aria-label': (active ? 'Remove ' : 'Add ') + label + ' from favorites', title: active ? 'Remove from favorites' : 'Add to favorites', 'aria-pressed': String(active), onclick: function (e) { e.stopPropagation(); toggleFavorite(type, id); } }, active ? '★' : '☆');
    }
    function ticketViewMeta() {
      var statusLabels = { active: 'Active', open: 'Open', pending: 'Pending', on_hold: 'On Hold', solved: 'Solved', closed: 'Closed' };
      if (filter.following === 'me') return { key: 'following', title: 'Following', description: 'Tickets you follow in this workspace.' };
      if (filter.sla === 'risk') return { key: 'sla-risk', title: 'SLA at risk', description: 'Tickets approaching an SLA deadline.' };
      if (filter.sla === 'breached') return { key: 'sla-breached', title: 'SLA breached', description: 'Tickets that have missed an SLA target.' };
      if (filter.queue) { var q = queues.filter(function (x) { return String(x.id) === String(filter.queue); })[0]; return { key: 'queue-' + filter.queue, title: filter.queue === 'none' ? 'Unassigned' : (q ? q.name : 'Queue'), description: filter.queue === 'none' ? 'Tickets that have not been assigned to a queue.' : 'Tickets in this queue.' }; }
      if (filter.status && statusLabels[filter.status]) return { key: filter.status, title: statusLabels[filter.status], description: filter.status === 'active' ? 'Tickets that are currently being worked on.' : 'Tickets with ' + statusLabels[filter.status].toLowerCase() + ' status.' };
      if (filter.assignee === 'me') return { key: 'assigned', title: 'Assigned to me', description: 'Tickets assigned to you.' };
      var saved = views.filter(function (v) { try { return JSON.stringify(v.filter || {}) === JSON.stringify(filter); } catch (e) { return false; } })[0];
      if (saved) return { key: 'saved-' + saved.id, title: saved.name, description: 'Saved ticket view.' };
      return { key: 'all', title: 'All Tickets', description: 'Browse, filter and manage every ticket in this workspace.' };
    }
    function refresh() { persistTicketPrefs(true); kbIndex = -1; return api('list', filter).then(function (r) { if (r.ok) { list = r.body.tickets; counts = r.body.counts; } else say(r.body.error || 'That did not work.', true); syncListAddress(); draw(); }); }
    // The address bar represents both the selected ticket and the active ticket view.
    function addr(n, isChat, viewKey) { try { if (nav.replace && slug && myNo) nav.replace((hostSlug ? '' : '/w/' + slug) + '/agent/' + myNo + '/tickets' + (isChat ? '?chat=' + encodeURIComponent(n) : (n ? '/' + n : (viewKey ? '?view=' + encodeURIComponent(viewKey) : '')))); } catch (e) { /* address only */ } }
    function syncListAddress() { var meta = ticketViewMeta(); addr(0, false, meta.key); }
    function open(n, isChat) {
      if (current && current.ticket && current.ticket.number !== n) saveTicketDraft(current.ticket.number);
      return persistTicketPrefs(true).then(function () { return api(isChat ? 'chat-get' : 'get', { number: n, messageLimit: isChat ? 500 : 50 }); }).then(function (r) {
        if (!r.ok) return say(r.body.error, true); addr(n, isChat === true);
        var switchingTicket = !current || current.ticket.number !== n;
        closePanes();
        chatConversationOpen = r.body.ticket.channel === 'chat';
        if (switchingTicket) { restoreTicketDraft(n); if (chatConversationOpen) pending = []; macroPatch = null; sendStatus = ''; conflict = null; others = []; othersSig = ''; lastComposeInputAt = 0; }
        current = r.body; if (!chatConversationOpen) list.forEach(function (ticket) { if (Number(ticket.number) === Number(n)) ticket.has_been_viewed = true; }); if (chatConversationOpen) loadMyChatWorkspace(); if (externalIssueUi[n]) { externalIssueUi[n].loaded = false; externalIssueUi[n].error = ''; }
        var hit = openTabs.filter(function (x) { return x.number === n; })[0]; if (hit) { hit.subject = r.body.ticket.subject; hit.isChat = chatConversationOpen; } else openTabs.push({ number: n, subject: r.body.ticket.subject, isChat: chatConversationOpen });
        draw(); presenceTick();
      });
    }
    function refreshChatVisitorPage(number) {
      return api('chat-get', { number: number, messageLimit: 1 }).then(function (r) {
        if (!r.ok || !r.body.ticket || !current || !current.ticket || current.ticket.number !== number) return;
        var priorProvenance = current.ticket.provenance || {}, nextProvenance = r.body.ticket.provenance || priorProvenance;
        var locationChanged = priorProvenance.latitude !== nextProvenance.latitude || priorProvenance.longitude !== nextProvenance.longitude;
        current.ticket.provenance = nextProvenance;
        if (locationChanged) { draw(); return; }
        var p = current.ticket.provenance, box = doc.querySelector('[data-ticket-provenance] .chat-visitor-page');
        if (!box) return;
        while (box.firstChild) box.removeChild(box.firstChild);
        box.appendChild(el('small', {}, 'Current page'));
        var host = 'Not available', path = 'Not provided';
        try { if (p.page_url) { var u = new URL(p.page_url); host = u.hostname; path = u.pathname || '/'; } } catch (e) {}
        if (p.page_url) box.appendChild(el('a', { href: p.page_url, target: '_blank', rel: 'noopener noreferrer' }, (p.page_title || host || 'Open page') + ' · ' + path + ' ↗'));
        else box.appendChild(el('span', { class: 'm' }, 'Not provided'));
        if (host !== 'Not available') box.appendChild(el('span', { class: 'm' }, host));
      }).catch(function () {});
    }
    function loadMyChatWorkspace() {
      if (!chatConversationOpen || !current || !current.ticket || current.ticket.channel !== 'chat') return Promise.resolve();
      chatWorkspaceLoading = true;
      return api('chat-inbox', { limit: 100, offset: 0, view: 'mine' }).then(function (r) {
        chatWorkspaceLoading = false; if (r.ok) { chatWorkspaceRows = r.body.tickets || []; chatWorkspaceCapacity = r.body.capacity || chatWorkspaceCapacity; }
        if (chatConversationOpen && current && current.ticket && current.ticket.channel === 'chat') { var latestChat = chatWorkspaceRows.filter(function (row) { return Number(row.number) === Number(current.ticket.number); })[0]; if (latestChat && latestChat.visitor_ended) { current.ticket.status = 'closed'; current.ticket.visitor_ended = true; current.ticket.closed_at = latestChat.closed_at || current.ticket.closed_at; } refreshChatVisitorPage(current.ticket.number); draw(); }
        if (chatWorkspaceTimer) root.clearTimeout(chatWorkspaceTimer);
        if (chatConversationOpen) chatWorkspaceTimer = root.setTimeout(loadMyChatWorkspace, 15000);
      }).catch(function () { chatWorkspaceLoading = false; if (chatConversationOpen) chatWorkspaceTimer = root.setTimeout(loadMyChatWorkspace, 30000); });
    }

    function loadChatTeam() {
      chatTeamLoading = true;
      return api('chat-team', {}).then(function(r) {
        chatTeamLoading = false;
        if (!r.ok) return say(r.body.error || 'Could not load available teammates.', true);
        chatTeamRows = r.body.agents || [];
        chatTransferOpen = true;
        draw();
      }).catch(function(){ chatTeamLoading = false; say('Could not load available teammates. Try again.', true); });
    }
    function submitChatTransfer(number) {
      var select = doc.getElementById('chat-transfer-agent'), targetId = select && select.value;
      if (!targetId) return say('Choose an available teammate first.', true);
      var button = doc.getElementById('chat-transfer-confirm'); if (button) button.disabled = true;
      api('chat-transfer', { number:number, userId:targetId }).then(function(r) {
        if (!r.ok) { chatTransferOpen = false; say(r.body.error || 'Could not transfer this chat.', true); draw(); return; }
        chatTransferOpen = false; say('Conversation transferred to ' + (r.body.agentName || 'your teammate') + '.');
        open(number);
      }).catch(function(){ chatTransferOpen = false; say('Connection interrupted. Check the conversation assignment and try again.', true); draw(); });
    }
    function chatTransferPanel(number) {
      if (!chatTransferOpen) return null;
      var select = el('select', { id:'chat-transfer-agent', 'aria-label':'Choose teammate' }), eligible = 0;
      chatTeamRows.forEach(function(a) {
        var option = (function(){ var option=el('option', { value:a.user_id }, a.name + ' · ' + a.active_chats + '/' + a.max_concurrent + ' chats · ' + (a.eligible ? 'Available' : (a.online ? 'At capacity' : 'Away'))); option.disabled=!a.eligible; return option; })();
        if (a.eligible) { eligible++; if (!select.value) option.selected = true; }
        select.appendChild(option);
      });
      return el('div', { class:'chat-transfer-panel' },
        el('label', { class:'chat-transfer-label' }, 'Transfer conversation to', select),
        eligible ? el('button', { type:'button', class:'btn sm', id:'chat-transfer-confirm', onclick:function(){submitChatTransfer(number);} }, 'Transfer chat') : el('span', { class:'chat-transfer-none' }, 'No teammates are currently available with spare capacity.'),
        el('button', { type:'button', class:'btn l sm', onclick:function(){chatTransferOpen=false;draw();} }, 'Cancel'));
    }
    function chatWorkspaceSidebar() {
      var rows = (chatWorkspaceRows || []).filter(function (t) { return ['open','pending','on_hold'].includes(t.status); });
      if (current && current.ticket && !rows.some(function (t) { return t.number === current.ticket.number; })) rows.unshift({ number: current.ticket.number, requester_name: current.ticket.requester_name, requester_email: current.ticket.requester_email, subject: current.ticket.subject, status: current.ticket.status, assignee_id: meId });
      rows.sort(function (a,b) { var ar = a.chat_last_public_message_kind === 'requester' ? 1 : 0, br = b.chat_last_public_message_kind === 'requester' ? 1 : 0; return br-ar || new Date(b.updated_at || 0)-new Date(a.updated_at || 0); });
      var item = function (t) { var active = current && current.ticket && current.ticket.number === t.number, needs = t.chat_last_public_message_kind === 'requester'; return el('button',{type:'button',class:'chat-workspace-item'+(active?' is-active':'')+(needs?' needs-reply':''),'aria-current':active?'page':null,onclick:function(){ if(!active) open(t.number); }},el('span',{class:'chat-workspace-avatar'},initial(t.requester_name || t.requester_email || 'C')),el('span',{class:'chat-workspace-copy'},el('strong',{},t.requester_name || t.requester_email || 'Website visitor'),el('span',{},String(t.subject || 'Live chat').replace(/^\\s*chat\\s*:\\s*/i,'').slice(0,70)),el('small',{},needs?'Customer replied · needs attention':'#'+t.number+' · '+cap(t.status)),el('small',{class:'chat-workspace-time',title:chatWhenTitle(t.updated_at || t.created_at)},chatWhen(t.updated_at || t.created_at))),needs?el('span',{class:'chat-workspace-unread','aria-label':'Customer replied'},'•'):null); };
      return el('aside',{class:'chat-workspace-sidebar','aria-label':'My active conversations'},el('div',{class:'chat-workspace-sidebar-head'},el('strong',{},'My chats'),el('span',{},String(chatWorkspaceCapacity.active)+'/'+String(chatWorkspaceCapacity.max))),el('div',{class:'chat-workspace-sidebar-sub'},String(rows.length)+' active conversations · '+String(chatWorkspaceCapacity.remaining)+' chat slots available'),rows.length?el('div',{class:'chat-workspace-list'},rows.map(item)):el('div',{class:'chat-workspace-empty'},chatWorkspaceLoading?'Loading your conversations…':'No other active chats yet.'),el('button',{type:'button',class:'chat-workspace-all',onclick:loadChatInbox},'← All conversations'));
    }
    function loadContacts() {
      if(!has('clients'))return Promise.resolve();
      return api('contact-list',{q:contactSearch,limit:contactLimit,offset:contactOffset}).then(function(r){if(!r.ok)return say(r.body.error||'Could not load contacts.',true);contactRows=r.body.contacts||[];contactTotal=Number(r.body.total||0);if((manage==='contacts'&&!contactProfile)||manage==='clients')draw();});
    }
    function openContact(email) {
      contactProfile=null;contactRows=null;contactSearch='';contactOffset=0;contactView='contacts';home=false;current=null;creating=false;settings=null;articles=null;report=null;profile=false;manage='contacts';mDetail=true;draw();
      api('contact-get',{email:email}).then(function(r){if(!r.ok)return say(r.body.error||'Could not open contact.',true);contactProfile=r.body;draw();});
    }
    function goViews() { closePanes(); filter = { status: '', assignee: '', q: '', columnFilters: {} }; qBox.value = ''; return refresh(); }
    function loadChatLanding() {
      if (chatWorkspaceTimer) { root.clearTimeout(chatWorkspaceTimer); chatWorkspaceTimer = null; }
      closePanes(); chatLandingOpen = true; chatLandingLoading = true; chatLandingError = ''; chatLandingRows = []; chatLandingAgents = []; draw();
      return fetchChatLanding(true);
    }
    function fetchChatLanding(showLoading) {
      if (!chatLandingOpen) return Promise.resolve();
      if (chatLandingTimer) { root.clearTimeout(chatLandingTimer); chatLandingTimer = null; }
      if (showLoading) { chatLandingLoading = true; draw(); }
      return Promise.all([api('chat-inbox', { limit: 100, cursorMode: true, view: 'all' }), api('chat-team', {})]).then(function (results) {
        if (!chatLandingOpen) return;
        var inbox = results[0], teamResult = results[1];
        chatLandingLoading = false;
        if (!inbox.ok) chatLandingError = inbox.body.error || 'Could not load current conversations.';
        else { chatLandingError = ''; chatLandingRows = inbox.body.tickets || []; }
        if (teamResult.ok) chatLandingAgents = teamResult.body.agents || [];
        draw();
        chatLandingTimer = root.setTimeout(function () { fetchChatLanding(false); }, 15000);
      }).catch(function () { if (!chatLandingOpen) return; chatLandingLoading = false; chatLandingError = 'The Live Chat overview could not refresh. Check your connection.'; draw(); chatLandingTimer = root.setTimeout(function () { fetchChatLanding(false); }, 20000); });
    }
    function joinChatQueue() {
      if (chatAvailable) return openNextLiveChat();
      api('chat-availability-set', { available: true }).then(function (r) {
        if (!r.ok) return say(r.body.error || 'Could not join the Live Chat queue.', true);
        chatAvailable = r.body.available === true; drawMenu(); loadChatInbox();
      });
    }
    function chatLandingPane() {
      var active = chatLandingRows.filter(function (t) { return ['open','pending','on_hold'].includes(t.status); });
      var ended = chatLandingRows.filter(function (t) { return t.visitor_ended === true; });
      var online = chatLandingAgents.filter(function (a) { return a.online === true; });
      var fmtName = function (a) { return a.name || a.email || 'Agent'; };
      var conversationCard = function (t) {
        var a = chatLandingAgents.filter(function (x) { return x.user_id === t.assignee_id; })[0];
        return el('button', { type:'button', class:'chat-landing-conversation' + (t.visitor_ended ? ' is-ended' : ''), onclick:function(){open(t.number, true);} },
          el('span',{class:'chat-landing-avatar'},initial(t.requester_name || t.requester_email || 'V')),
          el('span',{class:'chat-landing-conversation-copy'},el('strong',{},t.requester_name || t.requester_email || 'Website visitor'),el('span',{},String(t.subject || 'Live Chat').replace(/^\s*chat\s*:\s*/i,'').slice(0,72)),el('small',{},'#'+t.number+' · '+(t.visitor_ended?'Visitor ended':(a?fmtName(a):'Waiting for an agent'))),el('small',{class:'chat-landing-timestamp',title:chatWhenTitle(t.updated_at || t.created_at)},'Last activity · '+chatWhen(t.updated_at || t.created_at))),
          el('span',{class:'chat-landing-status'+(t.visitor_ended?' ended':'')},t.visitor_ended?'Ended':cap(t.status)));
      };
      return el('div',{class:'chat-landing'},
        el('header',{class:'chat-landing-hero'},el('div',{},el('span',{class:'chat-agent-eyebrow'},'EFFDESK · LIVE CHAT OPERATIONS'),el('h1',{},'Live Chat'),el('p',{},'A real-time view of your team and customer conversations.')),el('div',{class:'chat-landing-actions'},el('span',{class:'chat-landing-live'+(chatAvailable?' online':'')},chatAvailable?'● You are in the queue':'○ You are not in the queue'),el('button',{type:'button',class:'btn',onclick:joinChatQueue},chatAvailable?'Open chat grid':'Join queue'))),
        chatLandingError?el('p',{class:'msg err',role:'alert'},chatLandingError):null,
        el('div',{class:'chat-landing-metrics'},el('div',{class:'chat-landing-metric'},el('span',{},'Active conversations'),el('strong',{},String(active.length))),el('div',{class:'chat-landing-metric'},el('span',{},'Agents online'),el('strong',{},String(online.length))),el('div',{class:'chat-landing-metric'},el('span',{},'Waiting for an agent'),el('strong',{},String(active.filter(function(t){return !t.assignee_id;}).length))),el('div',{class:'chat-landing-metric'},el('span',{},'Ended by visitors'),el('strong',{},String(ended.length)))),
        el('div',{class:'chat-landing-layout'},
          el('section',{class:'chat-landing-panel'},el('div',{class:'chat-landing-panel-head'},el('div',{},el('h2',{},'Current conversations'),el('p',{},'Open any conversation to review or join the exchange')),el('button',{type:'button',class:'btn l sm',onclick:openNextLiveChat},'Open my next chat →')),active.length?el('div',{class:'chat-landing-grid'},active.map(conversationCard)):el('div',{class:'chat-landing-empty'},chatLandingLoading?'Loading conversations…':'No active conversations right now.'),
            ended.length?el('div',{class:'chat-landing-ended'},el('strong',{},'Recently ended by visitors'),ended.slice(0,6).map(conversationCard)):null),
          el('aside',{class:'chat-landing-panel chat-landing-roster'},el('div',{class:'chat-landing-panel-head'},el('div',{},el('h2',{},'Agents online'),el('p',{},'Live availability and current workload')),el('span',{class:'chat-landing-count'},String(online.length))),
            online.length?el('div',{class:'chat-landing-agent-list'},online.map(function(a){return el('div',{class:'chat-landing-agent'},avatarEl('',fmtName(a),null),el('span',{class:'chat-landing-agent-copy'},el('strong',{},fmtName(a)),el('small',{},String(a.active_chats||0)+' / '+String(a.max_concurrent||3)+' chats')) ,el('span',{class:'chat-landing-agent-dot',title:'Online'}));})):el('div',{class:'chat-landing-empty'},'No agents are currently online.'),
            el('div',{class:'chat-landing-roster-foot'},chatLandingLoading?'Refreshing team…':'Auto-refresh · 15 seconds'))));
    }
    function openNextLiveChat() {
      var active = (chatLandingRows || []).filter(function (t) { return t.visitor_ended !== true && ['open','pending','on_hold'].indexOf(t.status) >= 0; });
      var mine = active.filter(function (t) { return t.assignee_id === meId; }).sort(function (a,b) { return new Date(b.updated_at || 0) - new Date(a.updated_at || 0); });
      var waiting = active.filter(function (t) { return !t.assignee_id; }).sort(function (a,b) { return new Date(a.created_at || 0) - new Date(b.created_at || 0); });
      var next = mine[0] || waiting[0] || active[0];
      if (!next) return say('There are no active conversations to open right now.', false);
      if (!next.assignee_id) return claimChatTicket(next.number);
      return open(next.number, true);
    }
    function loadChatInbox() {
      if (chatWorkspaceTimer) { root.clearTimeout(chatWorkspaceTimer); chatWorkspaceTimer = null; }
      closePanes(); chatInboxOpen = true; chatInboxLoading = true; chatInboxError = ''; chatInboxRows = []; chatInboxPrimed = false; chatInboxOffset = 0; chatInboxCursorStack = ['']; chatInboxPageIndex = 0; chatInboxHasMore = false; chatInboxPageNextCursor = null; chatInboxQuery = ''; chatInboxView = 'all'; chatInboxTotal = 0; chatInboxCounts = { total: 0, waiting: 0, assigned: 0, needsReply: 0, solved: 0, closed: 0 }; try { chatSoundEnabled = root.localStorage.getItem('eff_chat_sound:' + orgId + ':' + meId) === '1'; } catch (e) { chatSoundEnabled = false; } draw();
      return fetchChatInbox(true);
    }
    function playChatSound() {
      var Audio = root.AudioContext || root.webkitAudioContext; if (!Audio) return;
      try {
        if (!chatAudioContext) chatAudioContext = new Audio(); var ctx = chatAudioContext;
        var tone = function () { var oscillator = ctx.createOscillator(), gain = ctx.createGain(); oscillator.type = 'sine'; oscillator.frequency.value = 880; gain.gain.setValueAtTime(0.0001, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.025); gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22); oscillator.connect(gain); gain.connect(ctx.destination); oscillator.start(); oscillator.stop(ctx.currentTime + 0.24); };
        if (ctx.state === 'suspended' && ctx.resume) ctx.resume().then(tone).catch(function () {}); else tone();
      } catch (e) { /* Audio may be blocked by browser policy. */ }
    }
    function toggleChatSound() {
      chatSoundEnabled = !chatSoundEnabled; try { root.localStorage.setItem('eff_chat_sound:' + orgId + ':' + meId, chatSoundEnabled ? '1' : '0'); } catch (e) { /* Keep the setting for this session if storage is unavailable. */ }
      if (chatSoundEnabled) { var Audio = root.AudioContext || root.webkitAudioContext; if (Audio && !chatAudioContext) { try { chatAudioContext = new Audio(); } catch (e) {} } if (chatAudioContext && chatAudioContext.resume) chatAudioContext.resume().catch(function () {}); playChatSound(); }
      else if (chatAudioContext && chatAudioContext.close) { chatAudioContext.close(); chatAudioContext = null; }
      draw();
    }
    function fetchChatInbox(showLoading, resetPage) {
      if (!chatInboxOpen) return Promise.resolve();
      if (chatInboxTimer) { root.clearTimeout(chatInboxTimer); chatInboxTimer = null; }
      if (resetPage) { chatInboxOffset = 0; chatInboxCursorStack = ['']; chatInboxPageIndex = 0; chatInboxHasMore = false; chatInboxPageNextCursor = null; }
      var seq = chatInboxSeq, request = ++chatInboxRequest;
      if (showLoading) { chatInboxLoading = true; draw(); }
      return api('chat-inbox', { limit: chatInboxLimit, cursorMode: false, offset: chatInboxPageIndex * chatInboxLimit, q: chatInboxQuery, view: chatInboxView }).then(function (r) {
        if (seq !== chatInboxSeq || request !== chatInboxRequest || !chatInboxOpen) return;
        chatInboxLoading = false;
        if (!r.ok) chatInboxError = r.body.error || 'Could not load live chats.';
        else {
          chatInboxError = ''; var nextRows = r.body.tickets || []; chatInboxTotal = Number(r.body.counts && r.body.counts.total || 0); chatInboxCounts = r.body.counts || chatInboxCounts; chatInboxHasMore = !!(r.body.page && r.body.page.hasMore); chatInboxPageNextCursor = r.body.page && r.body.page.nextCursor || null; chatInboxOffset = chatInboxPageIndex * chatInboxLimit;
          if (chatInboxPrimed && chatSoundEnabled) {
            var previous = {}; chatInboxRows.forEach(function (t) { previous[String(t.number)] = t.updated_at || t.created_at || ''; });
            var hasNewReply = nextRows.some(function (t) { var prior = previous[String(t.number)]; return t.chat_last_public_message_kind === 'requester' && (!prior || prior !== (t.updated_at || t.created_at || '')); });
            if (hasNewReply) playChatSound();
          }
          chatInboxRows = nextRows; chatInboxPrimed = true;
        }
        draw();
        chatInboxTimer = root.setTimeout(function () { fetchChatInbox(false); }, chatInboxView === 'history' ? 60000 : 15000);
      }).catch(function () {
        if (seq !== chatInboxSeq || request !== chatInboxRequest || !chatInboxOpen) return;
        chatInboxLoading = false; chatInboxError = 'The inbox could not refresh. Check your connection and try again.'; draw();
        chatInboxTimer = root.setTimeout(function () { fetchChatInbox(false); }, 20000);
      });
    }
    function showChatReplyAlert(ticket) {
      var existing = doc.getElementById('chat-reply-global-alert'); if (existing) existing.remove();
      var alert = el('div', { id: 'chat-reply-global-alert', class: 'chat-reply-global-alert', role: 'status' },
        el('span', { class: 'chat-reply-global-alert-copy' }, el('strong', {}, 'New Live Chat reply'), el('span', {}, (ticket.requester_name || ticket.requester_email || 'A customer') + ' replied · Ticket #' + ticket.number)),
        el('button', { type: 'button', class: 'chat-reply-global-alert-open', onclick: function () { if (chatReplyAlertTimer) root.clearTimeout(chatReplyAlertTimer); alert.remove(); open(Number(ticket.number)); } }, 'Open conversation'),
        el('button', { type: 'button', class: 'chat-reply-global-alert-close', 'aria-label': 'Dismiss notification', onclick: function () { if (chatReplyAlertTimer) root.clearTimeout(chatReplyAlertTimer); alert.remove(); } }, '×'));
      doc.body.appendChild(alert);
      if (chatReplyAlertTimer) root.clearTimeout(chatReplyAlertTimer);
      chatReplyAlertTimer = root.setTimeout(function () { if (alert.parentNode) alert.remove(); chatReplyAlertTimer = null; }, 10000);
    }
    function pollChatReplies() {
      if (!chatAccess || chatReplyMonitorBusy) return scheduleChatReplyMonitor();
      chatReplyMonitorBusy = true;
      api('chat-reply-alerts', { after: chatReplyCursor || '0' }).then(function (r) {
        if (!r.ok) return;
        chatReplyCursor = String(r.body.cursor || chatReplyCursor || '0');
        var replies = r.body.replies || [];
        if (replies.length && !chatInboxOpen) showChatReplyAlert(replies[replies.length - 1]);
        chatReplyMonitorDelay = r.body.hasMore ? 1000 : 30000;
      }).catch(function () {}).then(function () {
        chatReplyMonitorBusy = false;
        scheduleChatReplyMonitor(chatReplyMonitorDelay || 30000);
      });
    }
    function scheduleChatReplyMonitor(delay) {
      if (chatReplyMonitorTimer) root.clearTimeout(chatReplyMonitorTimer);
      if (chatAccess) chatReplyMonitorTimer = root.setTimeout(pollChatReplies, delay || 30000);
    }
    function startChatReplyMonitor() {
      if (!chatAccess || chatReplyMonitorTimer || chatReplyMonitorBusy || chatReplyCursor !== null) return;
      chatReplyMonitorBusy = true;
      api('chat-reply-alerts', { initialize: true }).then(function (r) { if (r.ok) chatReplyCursor = String(r.body.cursor || '0'); }).catch(function () {}).then(function () {
        chatReplyMonitorBusy = false;
        scheduleChatReplyMonitor();
      });
    }
    function claimChatTicket(number) {
      api('chat-claim', { number: number }).then(function (r) {
        if (!r.ok) { say(r.body.error || 'Could not accept this conversation.', true); return fetchChatInbox(false); }
        say(r.body.alreadyAssigned ? 'This conversation is already assigned to you.' : 'You accepted the conversation.');
        return fetchChatInbox(false).then(function () { open(number, true); });
      });
    }
    function loadChatSupervision() {
      closePanes(); supervisorOpen = true; supervisorLoading = true; supervisorError = ''; supervisorRows = []; supervisorSelected = null; supervisorDetail = null; draw();
      return refreshSupervisedChats();
    }
    function refreshSupervisedChats() {
      supervisorLoading = true; draw();
      return api('chat-supervision-inbox').then(function (r) {
        supervisorLoading = false;
        if (!r.ok) supervisorError = r.body.error || 'Could not load supervised conversations.';
        else { supervisorRows = r.body.chats || []; supervisorError = ''; }
        draw();
      }).catch(function () { supervisorLoading = false; supervisorError = 'The supervision inbox could not be refreshed.'; draw(); });
    }
    function inspectSupervisedChat(number) {
      supervisorSelected = Number(number); supervisorDetail = null; supervisorNote = ''; draw();
      api('chat-monitor', { number: supervisorSelected }).then(function (r) {
        if (!r.ok) { supervisorError = r.body.error || 'Could not open this conversation.'; return draw(); }
        supervisorDetail = r.body; supervisorError = ''; draw();
      });
    }
    function supervisorPane() {
      var rows = supervisorRows || [], selected = supervisorDetail, ticket = selected && selected.ticket;
      var fmt = function(v) { return chatWhen(v); };
      var list = el('section',{class:'chat-supervisor-list'},el('div',{class:'chat-supervisor-list-head'},el('div',{},el('strong',{},'Team conversations'),el('span',{class:'m'},rows.length+' active chats')),el('button',{type:'button',class:'btn l sm',onclick:refreshSupervisedChats},'Refresh')));
      if (supervisorLoading && !rows.length) list.appendChild(el('p',{class:'m'},'Loading active conversations…'));
      else if (!rows.length) list.appendChild(el('div',{class:'chat-supervisor-empty'},el('strong',{},'No active chats right now'),el('p',{class:'m'},'New and assigned conversations will appear here.')));
      rows.forEach(function(t){
        var assignee=t.assignee_name||t.assignee_email||'Unassigned';
        list.appendChild(el('button',{type:'button',class:'chat-supervisor-row'+(supervisorSelected===Number(t.number)?' selected':''),onclick:function(){inspectSupervisedChat(t.number);}},
          el('span',{class:'chat-supervisor-avatar'},String(t.requester_name||t.requester_email||'V').trim().charAt(0).toUpperCase()),
          el('span',{class:'chat-supervisor-row-copy'},el('strong',{},t.requester_name||t.requester_email||'Website visitor'),el('span',{},assignee),el('small',{},'#'+t.number+' · '+(t.page_title||t.page_url||'Website visitor')),el('small',{class:'chat-supervisor-timestamp',title:chatWhenTitle(t.updated_at || t.created_at)},chatWhen(t.updated_at || t.created_at))),
          el('span',{class:'chat-supervisor-status'},t.assignee_id?'Assigned':'Waiting')));
      });
      var detail = el('section',{class:'chat-supervisor-detail'});
      if (!ticket) detail.appendChild(el('div',{class:'chat-supervisor-empty'},el('strong',{},'Select a conversation'),el('p',{class:'m'},'Monitor the transcript, leave private coaching for the agent, or take over when needed.')));
      else {
        detail.appendChild(el('div',{class:'chat-supervisor-detail-head'},el('div',{},el('span',{class:'chat-agent-eyebrow'},'READ-ONLY SUPERVISION'),el('h2',{},ticket.requester_name||ticket.requester_email||'Website visitor'),el('span',{class:'m'},'Ticket #'+ticket.number+' · '+(ticket.assignee?(ticket.assignee.name||ticket.assignee.email):'Unassigned'))),el('span',{class:'badge'},'Monitoring')));
        if(selected.provenance&&selected.provenance.page_url) detail.appendChild(el('a',{href:selected.provenance.page_url,target:'_blank',rel:'noopener noreferrer',class:'chat-supervisor-page'},'Viewing: '+(selected.provenance.page_title||selected.provenance.page_url)));
        var transcript=el('div',{class:'chat-supervisor-transcript','aria-label':'Read-only conversation transcript'});
        (selected.messages||[]).forEach(function(m){transcript.appendChild(el('article',{class:'chat-supervisor-message '+(m.kind==='requester'?'visitor':'agent')},el('div',{class:'m'},(m.author_name|| (m.kind==='requester'?'Visitor':'Agent'))+' · '+fmt(m.created_at)+(m.kind==='note'?' · Private note':'')),el('p',{},m.body||'')));});
        detail.appendChild(transcript);
        var coach=el('div',{class:'chat-supervisor-coach'},el('label',{},'Private coaching note'),el('textarea',{placeholder:'Share guidance with the assigned agent…','aria-label':'Private coaching note',maxlength:'2000'}),el('button',{type:'button',class:'btn sm',onclick:function(){var field=coach.querySelector('textarea'),body=field.value.trim();if(!body)return say('Write a coaching note first.',true);api('chat-copilot',{number:ticket.number,body:body}).then(function(r){if(!r.ok)return say(r.body.error||'Could not send coaching note.',true);say('Private coaching note added.');field.value='';inspectSupervisedChat(ticket.number);});}},'Send private note'));
        detail.appendChild(coach);
        detail.appendChild(el('div',{class:'chat-supervisor-actions'},el('span',{class:'m'},'Monitoring is read-only; visitors do not see coaching notes.'),el('button',{type:'button',class:'btn sm',onclick:function(){if(!root.confirm||root.confirm('Take over this live conversation? The current agent will lose assignment.'))api('chat-takeover',{number:ticket.number}).then(function(r){if(!r.ok)return say(r.body.error||'Could not take over chat.',true);say('You are now assigned to this conversation.');loadChatSupervision();});}},'Take over chat')));
      }
      return el('div',{class:'chat-supervisor-workspace'},el('header',{class:'chat-supervisor-header'},el('div',{},el('span',{class:'chat-agent-eyebrow'},'LIVE CHAT OPERATIONS'),el('h1',{},'Supervisor workspace'),el('p',{class:'m'},'A team-wide view of active conversations with transparent, permission-controlled oversight.')),el('span',{class:'chat-supervisor-live'},'● Active oversight')),supervisorError?el('p',{class:'msg err',role:'alert'},supervisorError):null,el('div',{class:'chat-supervisor-layout'},list,detail));
    }
    function chatInboxPane() {
      var rows = (chatInboxRows || []).slice(), history = chatInboxView === 'history', waiting = rows.filter(function (t) { return !history && !t.assignee_id && t.visitor_ended !== true; }).sort(function (a, b) { return new Date(a.created_at || a.updated_at || 0) - new Date(b.created_at || b.updated_at || 0); }), assigned = rows.filter(function (t) { return !!t.assignee_id || t.visitor_ended === true; }).sort(function (a, b) { var aNeedsReply = a.chat_last_public_message_kind === 'requester' ? 1 : 0, bNeedsReply = b.chat_last_public_message_kind === 'requester' ? 1 : 0; return bNeedsReply - aNeedsReply || new Date(b.updated_at || b.created_at || 0) - new Date(a.updated_at || a.created_at || 0); }), needsReply = assigned.filter(function (t) { return !t.visitor_ended && t.chat_last_public_message_kind === 'requester'; });
      var fmt = function (value) { return chatWhen(value); };
      var agentName = function (id, ticket) { if (ticket && (ticket.assignee_name || ticket.assignee_email)) return ticket.assignee_name || ticket.assignee_email; var a = agents.filter(function (x) { return x.id === id; })[0]; return a ? (a.name || a.email) : 'Assigned'; };
      var initials = function (name) { return String(name || 'C').trim().split(/\\s+/).slice(0,2).map(function(x){return x.charAt(0).toUpperCase();}).join('') || 'C'; };
      var chatSubject = function (t) { return String(t.subject || 'Live chat').replace(/^\s*chat\s*:\s*/i, '').trim() || 'Live chat'; };
      var openCard = function (t) {
        var isEnded = t.visitor_ended === true, isWaiting = !history && !isEnded && !t.assignee_id, activityAt = history ? (t.closed_at || t.solved_at || t.updated_at) : (t.updated_at || t.created_at), statusLabel = isEnded ? 'Ended by visitor' : t.status === 'solved' ? 'Resolved' : t.status === 'closed' ? 'Closed' : cap(t.status);
        var main = el('button', { type: 'button', class: 'chat-inbox-card-main', 'aria-label': (history ? 'Open past conversation with ' : isWaiting ? 'Open new chat from ' : 'Open conversation with ') + (t.requester_name || t.requester_email || 'website visitor') + ', ticket ' + t.number, onclick: function () { if (history || isEnded || t.assignee_id) open(t.number, true); else claimChatTicket(t.number); } },
          el('span', { class: 'chat-inbox-avatar' }, initials(t.requester_name || t.requester_email)),
          el('span', { class: 'chat-inbox-card-copy' },
            el('span', { class: 'chat-inbox-card-top' }, el('strong', {}, t.requester_name || t.requester_email || 'Website visitor'), isWaiting ? el('span', { class: 'chat-inbox-new-label', title: 'New unassigned conversation' }, 'NEW') : null, isWaiting ? el('span', { class: 'chat-inbox-waiting-age', title: 'Waiting since ' + chatWhenTitle(t.created_at || t.updated_at) }, 'Waiting since ' + fmt(t.created_at || t.updated_at)) : null, !isWaiting ? el('span', { class: 'chat-inbox-time', title: chatWhenTitle(activityAt) }, fmt(activityAt)) : null),
            el('span', { class: 'chat-inbox-subject' }, chatSubject(t)),
            isEnded ? el('span', { class: 'chat-inbox-customer-replied visitor-ended-label', role: 'status' }, 'Visitor ended this conversation · review transcript or create a ticket') : t.assignee_id && t.chat_last_public_message_kind === 'requester' ? el('span', { class: 'chat-inbox-customer-replied', role: 'status' }, 'Customer replied · needs attention') : null,
            el('span', { class: 'chat-inbox-card-meta' }, el('span', { class: 'chat-inbox-ticket' }, '#' + t.number), el('span', { class: 'chat-inbox-dot' }, '·'), el('span', {}, isWaiting ? 'Waiting for an agent' : t.assignee_id ? agentName(t.assignee_id, t) : 'Unassigned'), el('span', { class: 'chat-inbox-dot' }, '·'), el('span', {}, statusLabel))),
          el('span', { class: 'chat-inbox-open', 'aria-hidden': 'true' }, '›'));
        var accept = !history && isWaiting ? el('button', { type: 'button', class: 'chat-inbox-accept', disabled: !chatAvailable, 'aria-label': 'Accept chat ' + t.number, title: chatAvailable ? 'Accept this conversation' : 'Switch on Accept live chats to take a conversation', onclick: function () { claimChatTicket(t.number); } }, 'Accept') : null;
        return el('div', { class: 'chat-inbox-card' + (isWaiting ? ' is-new' : '') + (history ? ' is-history' : '') + (isEnded ? ' is-ended' : '') }, main, accept);
      };
      var panel = function (title, subtitle, items, empty, modifier, emptyHint) {
        var count = modifier === 'chat-inbox-panel-new' ? chatInboxCounts.waiting : modifier === 'chat-inbox-panel-history' ? chatInboxTotal : chatInboxCounts.assigned;
        return el('section', { class: 'chat-inbox-panel' + (modifier ? ' ' + modifier : '') }, 
          el('div', { class: 'chat-inbox-panel-head' }, el('div', {}, el('h2', {}, title), el('p', {}, subtitle)), el('span', { class: 'chat-inbox-count', 'aria-label': count + ' conversations' }, String(count))),
          items.length ? el('div', { class: 'chat-inbox-list' }, items.map(openCard)) : el('div', { class: 'chat-inbox-empty' }, el('span', { class: 'chat-inbox-empty-icon' }, '✓'), el('strong', {}, count ? 'More conversations on another page' : empty), el('span', {}, count ? 'Use the page controls below to continue through this queue.' : (emptyHint || 'New conversations will appear here.'))));
      };
      return el('div', { class: 'chat-inbox' },
        el('div', { class: 'chat-inbox-hero' },
          el('div', { class: 'chat-inbox-hero-copy' }, el('span', { class: 'chat-inbox-eyebrow' }, 'CUSTOMER CONVERSATIONS'), el('h1', {}, 'Live Chat'), el('p', {}, 'Meet customers in the moment. Conversations stay separate until your team chooses to create a ticket.')),
          el('div', { class: 'chat-inbox-hero-actions' }, el('span', { class: 'chat-inbox-live-indicator' + (chatAvailable ? ' is-available' : '' ) }, el('i', {}), chatAvailable ? 'Available for new chats' : 'Not accepting new chats'), el('button', { type: 'button', class: 'chat-inbox-refresh chat-inbox-sound', 'aria-pressed': chatSoundEnabled ? 'true' : 'false', title: 'Play a short sound when a customer reply arrives', onclick: toggleChatSound }, chatSoundEnabled ? '♫ Sound on' : '♫ Sound off'), el('span', { class: 'chat-inbox-refresh-note' }, chatInboxLoading ? 'Refreshing…' : 'Auto-refresh · 15 sec'), el('button', { type: 'button', class: 'chat-inbox-refresh', disabled: chatInboxLoading, onclick: function () { fetchChatInbox(true); } }, chatInboxLoading ? 'Refreshing…' : '↻ Refresh'))),
        chatInboxView === 'history' ? el('div', { class: 'chat-inbox-stats chat-inbox-stats-history' },
          el('div', { class: 'chat-inbox-stat' }, el('span', {}, 'Past conversations'), el('strong', {}, String(chatInboxCounts.total)), el('small', {}, 'Resolved or closed')),
          el('div', { class: 'chat-inbox-stat' }, el('span', {}, 'Resolved'), el('strong', {}, String(chatInboxCounts.solved)), el('small', {}, 'Marked as solved')),
          el('div', { class: 'chat-inbox-stat' }, el('span', {}, 'Closed'), el('strong', {}, String(chatInboxCounts.closed)), el('small', {}, 'Permanently closed'))) : el('div', { class: 'chat-inbox-stats' },
          el('div', { class: 'chat-inbox-stat' }, el('span', {}, 'Open conversations'), el('strong', {}, String(chatInboxCounts.total)), el('small', {}, 'Active, pending or on hold')),
          el('div', { class: 'chat-inbox-stat chat-inbox-stat-new' }, el('span', {}, 'New chats'), el('strong', {}, String(chatInboxCounts.waiting)), el('small', {}, 'Waiting for an agent to pick up')), 
          el('div', { class: 'chat-inbox-stat chat-inbox-stat-needs-reply' }, el('span', {}, 'Needs reply'), el('strong', {}, String(chatInboxCounts.needsReply)), el('small', {}, 'Customer replied; agent response pending')),
          el('div', { class: 'chat-inbox-stat' }, el('span', {}, 'Assigned'), el('strong', {}, String(chatInboxCounts.assigned)), el('small', {}, 'Owned by a teammate'))),
        el('div', { class: 'chat-inbox-toolbar' },
          el('input', { type: 'search', class: 'chat-inbox-search', 'aria-label': 'Search live chats by customer, email, subject or ticket number', placeholder: 'Search customers, email or conversation #…', value: chatInboxQuery, oninput: function (event) { chatInboxQuery = event.target.value; chatInboxOffset = 0; if (chatInboxSearchTimer) root.clearTimeout(chatInboxSearchTimer); chatInboxSearchTimer = root.setTimeout(function () { chatInboxSearchTimer = null; fetchChatInbox(true, true); }, 300); } }),
          el('select', { class: 'chat-inbox-filter', 'aria-label': 'Filter live chat queue', value: chatInboxView, onchange: function (event) { chatInboxView = event.target.value; fetchChatInbox(true, true); } },
            el('option', { value: 'all' }, 'All open chats'),
            el('option', { value: 'waiting' }, 'Waiting for an agent'),
            el('option', { value: 'needs-reply' }, 'Needs a reply'),
            el('option', { value: 'mine' }, 'Assigned to me'),
            el('option', { value: 'history' }, 'Chat History'))),
        chatInboxError ? el('div', { class: 'chat-inbox-error', role: 'alert' }, chatInboxError, el('button', { type: 'button', onclick: loadChatInbox }, 'Try again')) : null,
        chatInboxLoading && !chatInboxPrimed ? el('div', { class: 'chat-inbox-loading' }, el('span', { class: 'chat-inbox-spinner' }), 'Loading conversations…') : el('div', { class: 'chat-inbox-columns' + (history ? ' is-history' : '') }, 
          history ? panel('Chat History', 'Most recently resolved or closed first', rows, 'No past conversations', 'chat-inbox-panel-history', 'Resolved and closed conversations will appear here.') : [
            panel('New chats', 'First come, first served · oldest waiting first', waiting, 'You’re all caught up', 'chat-inbox-panel-new', 'New customer conversations will appear here. Accept one to take ownership and start helping.'),
            panel('In progress', 'Recently active first · customer replies rise to the top', assigned, 'Nothing in progress', 'chat-inbox-panel-assigned', 'Chats you accept will stay here, with customer replies highlighted.')
          ]),
        el('div', { class: 'chat-inbox-pagination' },
          el('span', { class: 'chat-inbox-page-summary' }, chatInboxTotal ? 'Showing ' + (chatInboxOffset + 1) + '–' + Math.min(chatInboxOffset + rows.length, chatInboxTotal) + ' of ' + chatInboxTotal + ' conversations' : 'No conversations found'),
          el('div', { class: 'chat-inbox-page-actions' },
            el('button', { type: 'button', class: 'chat-inbox-page-btn', disabled: chatInboxPageIndex <= 0 || chatInboxLoading, onclick: function () { chatInboxPageIndex = Math.max(0, chatInboxPageIndex - 1); chatInboxOffset = chatInboxPageIndex * chatInboxLimit; fetchChatInbox(true); } }, 'Previous'),
            el('button', { type: 'button', class: 'chat-inbox-page-btn', disabled: !chatInboxHasMore || chatInboxLoading, onclick: function () { chatInboxPageIndex += 1; chatInboxOffset = chatInboxPageIndex * chatInboxLimit; fetchChatInbox(true); } }, 'Next'))),
        el('p', { class: 'chat-inbox-footnote' }, history ? 'Chat History is read-only from this list. Open a conversation to review its messages or reopen it.' : 'This inbox shows open Live Chat conversations. Resolved and closed conversations are kept in Chat History.'));
    }
    function loadApprovals() {
      closePanes(); approvalInbox = true; approvalRows = null; approvalLoading = true; draw();
      return api('approvals-list', { status: 'pending' }).then(function (r) {
        approvalLoading = false;
        if (!r.ok) { approvalRows = []; say(r.body.error || 'Could not load approvals.', true); }
        else approvalRows = r.body.approvals || [];
        draw();
      });
    }
    function approvalsPane() {
      var rows = approvalRows || [];
      var content = approvalLoading ? el('p', { class: 'm' }, 'Loading approvals…') : !rows.length ? el('div', { class: 'pcard approval-empty' }, el('div', { class: 'approval-empty-icon' }, '✓'), el('h3', {}, 'You’re all caught up'), el('p', { class: 'm' }, 'Requests waiting for your approval will appear here.')) : rows.map(function (a) {
        var decisions = a.decisions || [], stageIndex = Number(a.current_stage) || 0, activeStage = (a.stages || [])[stageIndex], stageDecisions = decisions.filter(function (d) { return Number(d.stageIndex || 0) === stageIndex; }), responded = stageDecisions.some(function (d) { return d.approverId === meId; });
        var comment = el('textarea', { rows: '2', maxlength: '2000', 'aria-label': 'Approval comment for ticket ' + a.ticket_number, placeholder: 'Add a comment (optional)…' });
        var rule = (activeStage && activeStage.name ? activeStage.name + ' · ' : '') + (a.mode === 'any' ? 'Any one approver' : 'All approvers') + ((a.stages || []).length > 1 ? ' · Stage ' + (stageIndex + 1) + ' of ' + a.stages.length : '');
        return el('article', { class: 'approval-card', 'data-approval': String(a.id) },
          el('div', { class: 'approval-card-top' }, el('div', { class: 'approval-card-title' }, el('span', { class: 'approval-kicker' }, 'TICKET #' + a.ticket_number), el('h3', {}, a.title || 'Request approval'), el('p', { class: 'm' }, a.subject || 'Service request'), el('p', { class: 'm' }, (a.requester_name || a.requester_email || 'Requester') + ' · ' + ago(a.created_at))), el('span', { class: 'approval-rule' }, rule)),
          el('div', { class: 'approval-progress' }, el('span', {}, stageDecisions.filter(function (d) { return d.decision === 'approved'; }).length + ' approved in this stage'), el('span', {}, ' · ' + stageDecisions.length + ' of ' + (a.approver_ids || []).length + ' responses')),
          decisions.length ? el('div', { class: 'approval-decisions' }, decisions.map(function (d) { var ag = agents.filter(function (x) { return x.id === d.approverId; })[0]; return el('span', { class: 'approval-decision ' + d.decision }, (ag ? ag.name || ag.email : 'Approver') + ' · ' + cap(d.decision)); })) : null,
          responded ? el('p', { class: 'm' }, 'You have already responded to this request.') : el('div', { class: 'approval-actions' }, comment, el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', onclick: function () { api('approval-decide', { id: a.id, decision: 'approved', comment: comment.value }).then(function (r) { if (!r.ok) return say(r.body.error || 'Could not approve this request.', true); say(r.body.status === 'approved' ? 'Request approved.' : 'Approval recorded.'); loadApprovals(); }); } }, 'Approve'), el('button', { type: 'button', class: 'btn danger', onclick: function () { if (!comment.value.trim() && !root.confirm('Reject this request without a comment?')) return; api('approval-decide', { id: a.id, decision: 'rejected', comment: comment.value }).then(function (r) { if (!r.ok) return say(r.body.error || 'Could not reject this request.', true); say('Request rejected.'); loadApprovals(); }); } }, 'Reject'))),
          el('button', { type: 'button', class: 'btn l sm', onclick: function () { open(a.ticket_number); } }, 'Open ticket →'));
      });
      return el('div', { class: 'page wide approvals-page' }, el('div', { class: 'bar approval-heading' }, el('div', {}, el('h2', {}, 'Approvals'), el('p', { class: 'm' }, 'Review service requests assigned to you and keep decisions moving.')), el('span', { class: 'grow' }), el('button', { type: 'button', class: 'btn l', onclick: loadApprovals }, 'Refresh')), el('div', { class: 'approval-list' }, content));
    }

    // ── ITSM incident workspace (incidents remain ordinary tickets) ──
    function loadItsm() {
      closePanes(); incidentsOpen = true; incidentRows = null; incidentServices = []; incidentLoading = true; incidentSelected = 0; incidentDetail = null; draw();
      return Promise.all([api('itsm-incident-list', { limit: 200 }), api('itsm-services-list')]).then(function (rs) {
        incidentLoading = false;
        if (!rs[0].ok || !rs[1].ok) { incidentRows = []; incidentServices = []; say((!rs[0].ok ? rs[0].body.error : rs[1].body.error) || 'Could not load ITSM.', true); }
        else { incidentRows = rs[0].body.incidents || []; incidentServices = rs[1].body.services || []; }
        draw();
      });
    }
    function openIncidentDetail(number) {
      incidentSelected = Number(number) || 0; incidentDetail = null; draw();
      return api('itsm-incident-get', { number: incidentSelected }).then(function (r) {
        if (!r.ok) { incidentSelected = 0; return say(r.body.error || 'Could not load incident.', true); }
        incidentDetail = r.body; draw();
      });
    }
    function itsmPane() {
      var rows = incidentRows || [], selected = incidentDetail && incidentDetail.incident;
      var severityOptions = [['','All severities'],['P1','P1 · Critical'],['P2','P2 · High'],['P3','P3 · Moderate'],['P4','P4 · Low']];
      var filterSeverity = el('select', { 'aria-label': 'Filter by severity' });
      severityOptions.forEach(function (o) { var op=el('option',{value:o[0]},o[1]); op.selected=o[0]===incidentSeverity; filterSeverity.appendChild(op); });
      filterSeverity.addEventListener('change',function(){incidentSeverity=filterSeverity.value;incidentRows=null;incidentLoading=true;draw();api('itsm-incident-list',{limit:200,severity:incidentSeverity,majorOnly:incidentMajorOnly}).then(function(r){incidentLoading=false;incidentRows=r.ok?(r.body.incidents||[]):[];if(!r.ok)say(r.body.error,true);draw();});});
      var refreshButton=el('button',{type:'button',class:'btn l',onclick:loadItsm},'Refresh');
      var majorToggle=el('button',{type:'button',class:'btn '+(incidentMajorOnly?'':'l'),'aria-pressed':String(incidentMajorOnly),onclick:function(){incidentMajorOnly=!incidentMajorOnly;incidentRows=null;incidentLoading=true;draw();api('itsm-incident-list',{limit:200,severity:incidentSeverity,majorOnly:incidentMajorOnly}).then(function(r){incidentLoading=false;incidentRows=r.ok?(r.body.incidents||[]):[];if(!r.ok)say(r.body.error,true);draw();});}},incidentMajorOnly?'Major incidents only ✓':'Major incidents');
      var p1=rows.filter(function(x){return x.severity==='P1';}).length, major=rows.filter(function(x){return x.is_major;}).length, active=rows.filter(function(x){return ['open','pending','on_hold'].indexOf(x.status)>=0;}).length;
      var stats=el('div',{class:'stats itsm-stats'},
        el('div',{class:'stat'},el('div',{class:'sv'},String(rows.length)),el('div',{class:'sl'},'Incidents')),
        el('div',{class:'stat'},el('div',{class:'sv'},String(active)),el('div',{class:'sl'},'Active')),
        el('div',{class:'stat'},el('div',{class:'sv'},String(p1)),el('div',{class:'sl'},'P1 critical')),
        el('div',{class:'stat'},el('div',{class:'sv'},String(major)),el('div',{class:'sl'},'Major incidents')));
      var table=el('div',{class:'itsm-table-wrap'});
      if(incidentLoading)table.appendChild(el('p',{class:'m'},'Loading incidents…'));
      else if(!rows.length)table.appendChild(el('div',{class:'pcard approval-empty'},el('h3',{},'No incidents found'),el('p',{class:'m'},'Create a ticket and set its type to Incident. It will appear here automatically.')));
      else {
        var tbl=el('table',{class:'itsm-table'});
        tbl.appendChild(el('thead',{},el('tr',{},['Severity','Incident','Status','Impact','Services','Updated'].map(function(h){return el('th',{},h);}))));
        var body=el('tbody');
        rows.forEach(function(x){
          var tr=el('tr',{class:incidentSelected===Number(x.number)?'selected':'','data-incident':String(x.number),tabindex:'0',role:'button','aria-label':'Open incident #'+x.number+' '+x.subject});
          tr.appendChild(el('td',{},el('span',{class:'itsm-severity '+String(x.severity||'P3').toLowerCase()},x.severity||'P3'),x.is_major?el('span',{class:'itsm-major-tag'},'MAJOR'):null));
          tr.appendChild(el('td',{},el('strong',{},'#'+x.number+' '+x.subject),el('span',{class:'itsm-subline'},x.requester_name||x.requester_email||'Unknown requester')));
          tr.appendChild(el('td',{},el('span',{class:'badge s-'+x.status},cap(x.status))));
          tr.appendChild(el('td',{},cap(x.impact||'medium')));
          tr.appendChild(el('td',{},String(x.affected_services||0)));
          tr.appendChild(el('td',{},ago(x.updated_at)));
          var choose=function(){openIncidentDetail(x.number);};tr.addEventListener('click',choose);tr.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();choose();}});
          body.appendChild(tr);
        });
        tbl.appendChild(body);table.appendChild(tbl);
      }
      var listCard=el('section',{class:'pcard itsm-list-card'},
        el('div',{class:'itsm-card-head'},el('div',{},el('h3',{},'Incident queue'),el('p',{class:'m'},'Prioritized by severity and recent activity.')),el('div',{class:'itsm-toolbar'},filterSeverity,majorToggle,refreshButton)),table);
      var servicesCard=el('section',{class:'pcard itsm-services-card'},el('div',{class:'itsm-card-head'},el('div',{},el('h3',{},'Business services'),el('p',{class:'m'},'Services that can be associated with affected incidents.')),isAdmin?el('button',{type:'button',class:'btn l sm',onclick:function(){serviceEditorOpen=!serviceEditorOpen;draw();}},serviceEditorOpen?'Cancel':'＋ Add service'):null));
      if(serviceEditorOpen&&isAdmin){
        var sn=el('input',{type:'text',maxlength:'120',placeholder:'Service name','aria-label':'Service name'});
        var sd=el('textarea',{rows:'2',maxlength:'2000',placeholder:'What does this service do?','aria-label':'Service description'});
        var sc=el('select',{'aria-label':'Service criticality'},[['low','Low criticality'],['medium','Medium criticality'],['high','High criticality'],['critical','Critical']].map(function(x){return el('option',{value:x[0]},x[1]);}));
        var ss=el('select',{'aria-label':'Service status'},[['operational','Operational'],['degraded','Degraded'],['outage','Outage'],['maintenance','Maintenance'],['retired','Retired']].map(function(x){return el('option',{value:x[0]},x[1]);}));
        servicesCard.appendChild(el('div',{class:'itsm-service-form'},sn,sd,sc,ss,el('button',{type:'button',class:'btn',onclick:function(){if(!sn.value.trim())return say('Give the service a name.',true);api('itsm-service-save',{name:sn.value,description:sd.value,criticality:sc.value,status:ss.value}).then(function(r){if(!r.ok)return say(r.body.error||'Could not save service.',true);serviceEditorOpen=false;loadItsm();say('Business service created.');});}},'Save service')));
      }
      if(!incidentServices.length)servicesCard.appendChild(el('p',{class:'m'},'No business services have been configured yet.'));
      else {
        var serviceGrid=el('div',{class:'itsm-service-grid'});
        incidentServices.forEach(function(s){serviceGrid.appendChild(el('div',{class:'itsm-service-item'},el('span',{class:'itsm-service-dot '+s.status},''),el('div',{class:'grow'},el('strong',{},s.name),el('span',{class:'itsm-subline'},cap(s.criticality)+' criticality · '+cap(s.status))),el('span',{class:'itsm-service-owner'},s.owner_name||'')));});
        servicesCard.appendChild(serviceGrid);
      }
      var detailCard=el('section',{class:'pcard itsm-detail-card'});
      if(!incidentSelected)detailCard.appendChild(el('div',{class:'itsm-detail-empty'},el('span',{class:'itsm-empty-icon'},'✦'),el('h3',{},'Incident command center'),el('p',{class:'m'},'Select an incident to review impact, coordinate ownership, update communications and track affected services.')));
      else if(!selected)detailCard.appendChild(el('p',{class:'m'},'Loading incident details…'));
      else {
        var d=selected, details=incidentDetail.services||[], related=incidentDetail.related||[];
        var impact=el('select',{'aria-label':'Impact'},[['low','Low'],['medium','Medium'],['high','High'],['critical','Critical']].map(function(x){return el('option',{value:x[0]},x[1]);}));
        var urgency=el('select',{'aria-label':'Urgency'},[['low','Low'],['medium','Medium'],['high','High'],['critical','Critical']].map(function(x){return el('option',{value:x[0]},x[1]);}));
        var sev=el('select',{'aria-label':'Severity'},[['P1','P1 · Critical'],['P2','P2 · High'],['P3','P3 · Moderate'],['P4','P4 · Low']].map(function(x){return el('option',{value:x[0]},x[1]);}));
        var commander=el('select',{'aria-label':'Incident commander'});commander.appendChild(el('option',{value:''},'Unassigned'));agents.forEach(function(a){if(a.role!=='light')commander.appendChild(el('option',{value:a.id},a.name||a.email));});
        impact.value=d.impact||'medium';urgency.value=d.urgency||'medium';sev.value=d.severity||'P3';commander.value=d.commander_id||'';
        var majorBox=el('input',{type:'checkbox','aria-label':'Mark as major incident'});majorBox.checked=!!d.is_major;
        var publicSummary=el('textarea',{rows:'3',maxlength:'3000','aria-label':'Public incident update',placeholder:'Customer-safe summary and current impact…'});publicSummary.value=d.public_summary||'';
        var internalSummary=el('textarea',{rows:'3',maxlength:'5000','aria-label':'Internal incident notes',placeholder:'Internal coordination notes, investigation and next actions…'});internalSummary.value=d.internal_summary||'';
        var nextUpdate=el('input',{type:'datetime-local','aria-label':'Next customer update'});if(d.next_update_at){var nd=new Date(d.next_update_at);nextUpdate.value=new Date(nd.getTime()-nd.getTimezoneOffset()*60000).toISOString().slice(0,16);}
        var affected=el('div',{class:'itsm-check-grid'});
        incidentServices.forEach(function(s){var cb=el('input',{type:'checkbox'});cb.checked=details.some(function(x){return Number(x.id)===Number(s.id);});cb.value=String(s.id);affected.appendChild(el('label',{class:'itsm-check'},cb,el('span',{},s.name,el('small',{},cap(s.status)+' · '+cap(s.criticality)))));});
        var relatedInput=el('input',{type:'text',placeholder:'e.g. 104, 108','aria-label':'Related incident ticket numbers',value:related.map(function(x){return x.number;}).join(', ')});
        var save=el('button',{type:'button',class:'btn',onclick:function(){
          var next=nextUpdate.value?new Date(nextUpdate.value):null;
          api('itsm-incident-save',{number:d.number,impact:impact.value,urgency:urgency.value,severity:sev.value,isMajor:majorBox.checked,commanderId:commander.value,publicSummary:publicSummary.value,internalSummary:internalSummary.value,nextUpdateAt:next&&Number.isFinite(next.getTime())?next.toISOString():null,serviceIds:Array.prototype.slice.call(affected.querySelectorAll('input:checked')).map(function(x){return Number(x.value);}),relatedNumbers:relatedInput.value.split(',').map(function(x){return Number(x.trim());}).filter(function(x){return Number.isSafeInteger(x)&&x>0;})}).then(function(r){if(!r.ok)return say(r.body.error||'Could not save incident.',true);incidentDetail=r.body;return api('itsm-incident-list',{limit:200,severity:incidentSeverity,majorOnly:incidentMajorOnly}).then(function(l){if(l.ok)incidentRows=l.body.incidents||[];draw();say('Incident updated.');});});
        }},'Save incident');
        detailCard.appendChild(el('div',{class:'itsm-detail-head'},el('div',{},el('span',{class:'itsm-kicker'},'INCIDENT #'+d.number),el('h3',{},d.subject),el('p',{class:'m'},(d.requester_name||d.requester_email||'Requester')+' · '+cap(d.status)+' · Updated '+ago(d.updated_at))),el('div',{class:'itsm-detail-actions'},el('span',{class:'itsm-severity '+String(d.severity||'P3').toLowerCase()},d.severity||'P3'),el('button',{type:'button',class:'btn l sm',onclick:function(){open(d.number);}},'Open ticket'))));
        var providerIncidents=incidentDetail.providerIncidents||[];
        if(providerIncidents.length){
          var providerLinks=el('div',{class:'itsm-form-section incident-provider-links'},el('h4',{},'Connected incident platforms'));
          providerIncidents.forEach(function(x){var label=({pagerduty:'PagerDuty',rootly:'Rootly',firehydrant:'FireHydrant'})[x.provider]||cap(x.provider);providerLinks.appendChild(el('div',{class:'incident-provider-link-row'},el('span',{class:'incident-provider-link-brand'},label),el('span',{class:'m'},cap(x.external_status||'updated')+' · '+(x.external_severity||'Severity not provided')+(x.external_owner?' · Responder: '+x.external_owner:'')+(x.external_service?' · Service: '+x.external_service:'')+(x.external_escalation?' · Escalation: '+x.external_escalation:'')+(x.last_event_at?' · '+ago(x.last_event_at):'')),x.external_url?el('a',{href:x.external_url,target:'_blank',rel:'noopener noreferrer'},'Open provider incident'):null));});
          detailCard.appendChild(providerLinks);
        }
        var monitoringAlerts=incidentDetail.monitoringAlerts||[];
        if(monitoringAlerts.length){
          var alertLinks=el('div',{class:'itsm-form-section monitoring-alert-links'},el('h4',{},'Monitoring alert sources'));
          monitoringAlerts.forEach(function(x){var label=({datadog:'Datadog',grafana:'Grafana',splunk:'Splunk',sentry:'Sentry'})[x.provider]||cap(x.provider);alertLinks.appendChild(el('div',{class:'incident-provider-link-row'},el('span',{class:'incident-provider-link-brand'},label),el('span',{class:'m'},cap(x.external_status||'updated')+' · '+(x.external_severity||'Severity not provided')+(x.last_event_at?' · '+ago(x.last_event_at):'')),x.external_url?el('a',{href:x.external_url,target:'_blank',rel:'noopener noreferrer'},'Open alert'):null));});
          detailCard.appendChild(alertLinks);
        }
        detailCard.appendChild(el('div',{class:'itsm-field-grid'},el('label',{},el('span',{},'Impact'),impact),el('label',{},el('span',{},'Urgency'),urgency),el('label',{},el('span',{},'Severity'),sev),el('label',{},el('span',{},'Incident commander'),commander)));
        detailCard.appendChild(el('label',{class:'itsm-major-toggle'},majorBox,el('span',{},el('strong',{},'Major incident'),el('small',{},'Flag this incident for coordinated response and communication.'))));
        detailCard.appendChild(el('div',{class:'itsm-form-section'},el('h4',{},'Affected services'),affected));
        detailCard.appendChild(el('div',{class:'itsm-form-section'},el('h4',{},'Customer communications'),el('p',{class:'m'},'Use a customer-safe summary and set when the next update is expected.'),publicSummary,el('label',{class:'itsm-next-update'},el('span',{},'Next update'),nextUpdate)));
        detailCard.appendChild(el('div',{class:'itsm-form-section'},el('h4',{},'Internal coordination'),internalSummary,el('label',{},el('span',{},'Related incident numbers'),relatedInput)));
        detailCard.appendChild(el('div',{class:'itsm-save-row'},save,el('span',{class:'m'},'Changes are recorded in the ticket timeline.')));
      }
      return el('div',{class:'page wide itsm-page'},el('div',{class:'itsm-page-head'},el('div',{},el('span',{class:'itsm-kicker'},'SERVICE MANAGEMENT'),el('h2',{},'Incident management'),el('p',{class:'m'},'Coordinate service disruptions using the ticket, service and approval foundations already in EffDesk.')),el('div',{class:'itsm-head-actions'},el('span',{class:'itsm-plan-pill'},'PRO'),el('button',{type:'button',class:'btn',onclick:function(){closePanes();creating=true;newf=blankNew();newf.type='incident';pending=[];draw();}},'＋ Create incident'))),stats,el('div',{class:'itsm-layout'},el('div',{class:'itsm-main-col'},listCard,servicesCard),el('div',{class:'itsm-detail-col'},detailCard)));
    }



    // ── Change Management: risk, change calendar, sequential approvals and controlled implementation ──
    function loadChanges() {
      closePanes(); changesOpen=true; changeRows=null; changeDetail=null; changeSelected=0; changeCreating=false; changeLoading=true; changeApprovalStages=[]; draw();
      return Promise.all([api('itsm-change-list',{limit:200,status:changeStatus,risk:changeRisk}),api('itsm-services-list')]).then(function(rs){
        changeLoading=false;
        if(!rs[0].ok||!rs[1].ok){changeRows=[];changeServices=[];say((!rs[0].ok?rs[0].body.error:rs[1].body.error)||'Could not load changes.',true);}
        else{changeRows=rs[0].body.changes||[];changeServices=rs[1].body.services||[];}
        draw();
      });
    }
    function openChange(id) {
      changeSelected=Number(id)||0;changeCreating=false;changeDetail=null;draw();
      return api('itsm-change-get',{id:changeSelected}).then(function(r){
        if(!r.ok){changeSelected=0;say(r.body.error||'Could not load change request.',true);return;}
        changeDetail=r.body;changeApprovalStages=(r.body.change.approval_stages||[]).map(function(s){return {name:s.name||'',mode:s.mode||'all',approverIds:(s.approverIds||[]).slice()};});draw();
      });
    }
    function changeDateInput(v) {
      if(!v)return '';var d=new Date(v);if(!Number.isFinite(d.getTime()))return '';
      var pad=function(n){return String(n).padStart(2,'0');};
      return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
    }
    function changeDateLabel(v) { return v?new Date(v).toLocaleString():'Not scheduled'; }
    function loadCabPolicy() {
      cabPolicyLoading=true;draw();
      return api('itsm-change-policy-get').then(function(r){
        cabPolicyLoading=false;
        if(!r.ok){say(r.body.error||'Could not load CAB policy.',true);cabPolicyOpen=false;draw();return;}
        cabPolicy=r.body.policy;draw();
      });
    }
    function cabPolicyPane() {
      if(!cabPolicyOpen)return null;
      var p=cabPolicy||{conflictMode:'warn',emergencyConflictOverride:false,approvalMode:'all',requiredStages:{standard:0,normal:1,emergency:1},minApproversByRisk:{low:1,medium:1,high:2,critical:3},standardMaxRisk:'low',standardMaxImpact:'medium'};
      var conflictMode=el('select',{'aria-label':'Maintenance conflict handling'});
      [['warn','Warn and allow scheduling'],['block','Block scheduling until resolved']].forEach(function(x){conflictMode.appendChild(el('option',{value:x[0]},x[1]));});conflictMode.value=p.conflictMode||'warn';
      var override=el('input',{type:'checkbox','aria-label':'Allow emergency changes to override conflicts'});override.checked=!!p.emergencyConflictOverride;
      var approvalMode=el('select',{'aria-label':'CAB approval quorum'});[['all','All assigned approvers must approve'],['any','Any one assigned approver may approve']].forEach(function(x){approvalMode.appendChild(el('option',{value:x[0]},x[1]));});approvalMode.value=p.approvalMode||'all';
      function numberField(label,value,min,max){var n=el('input',{type:'number',min:String(min),max:String(max),step:'1','aria-label':label,value:String(value)});return el('label',{class:'change-policy-field'},el('span',{},label),n);}
      function riskSelect(label,value){var x=el('select',{'aria-label':label});[['low','Low'],['medium','Medium'],['high','High'],['critical','Critical']].forEach(function(o){x.appendChild(el('option',{value:o[0]},o[1]));});x.value=value;return el('label',{class:'change-policy-field'},el('span',{},label),x);}
      var stages={standard:numberField('Standard · minimum stages',p.requiredStages.standard,0,10),normal:numberField('Normal · minimum stages',p.requiredStages.normal,0,10),emergency:numberField('Emergency · minimum stages',p.requiredStages.emergency,0,10)};
      var approvers={low:numberField('Low risk · minimum approvers per stage',p.minApproversByRisk.low,1,30),medium:numberField('Medium risk · minimum approvers per stage',p.minApproversByRisk.medium,1,30),high:numberField('High risk · minimum approvers per stage',p.minApproversByRisk.high,1,30),critical:numberField('Critical risk · minimum approvers per stage',p.minApproversByRisk.critical,1,30)};
      var maxRisk=riskSelect('Standard pre-approval · maximum risk',p.standardMaxRisk||'low'),maxImpact=riskSelect('Standard pre-approval · maximum impact',p.standardMaxImpact||'medium');
      var save=el('button',{type:'button',class:'btn',onclick:function(){
        var read=function(x){return Number(x.querySelector('input').value);};
        var next={conflictMode:conflictMode.value,emergencyConflictOverride:override.checked,approvalMode:approvalMode.value,
          requiredStages:{standard:read(stages.standard),normal:read(stages.normal),emergency:read(stages.emergency)},
          minApproversByRisk:{low:read(approvers.low),medium:read(approvers.medium),high:read(approvers.high),critical:read(approvers.critical)},
          standardMaxRisk:maxRisk.querySelector('select').value,standardMaxImpact:maxImpact.querySelector('select').value};
        api('itsm-change-policy-save',{policy:next}).then(function(r){if(!r.ok)return say(r.body.error||'Could not save CAB policy.',true);cabPolicy=r.body.policy;draw();say('CAB policy saved.');});
      }},'Save CAB policy');
      return el('section',{class:'pcard change-policy-card'},el('div',{class:'itsm-card-head'},el('div',{},el('h3',{},'Configurable CAB policy'),el('p',{class:'m'},'Set approval thresholds and maintenance-window conflict handling for this workspace.')),el('button',{type:'button',class:'btn l sm',onclick:function(){cabPolicyOpen=false;draw();}},'Close')),
        cabPolicyLoading?el('p',{class:'m'},'Loading CAB policy…'):null,
        el('div',{class:'change-policy-grid'},el('label',{class:'change-policy-field'},el('span',{},'Overlapping changes on the same service'),conflictMode),el('label',{class:'change-policy-field'},el('span',{},'Approval quorum for each CAB stage'),approvalMode),el('label',{class:'change-policy-check'},override,el('span',{},'Allow emergency changes to override a blocking conflict')),stages.standard,stages.normal,stages.emergency,approvers.low,approvers.medium,approvers.high,approvers.critical,maxRisk,maxImpact),
        el('div',{class:'itsm-save-row'},save));
    }
    function changesPane() {
      var rows=changeRows||[];
      var active=rows.filter(function(x){return ['submitted','assessing','awaiting_approval','approved','scheduled','implementing'].indexOf(x.status)>=0;}).length;
      var awaiting=rows.filter(function(x){return x.status==='awaiting_approval';}).length;
      var highRisk=rows.filter(function(x){return x.risk==='high'||x.risk==='critical';}).length;
      var upcoming=rows.filter(function(x){return x.planned_start&&new Date(x.planned_start)>=new Date()&&['approved','scheduled'].indexOf(x.status)>=0;}).length;
      var stats=el('div',{class:'stats itsm-stats'},
        el('div',{class:'stat'},el('div',{class:'sv'},String(rows.length)),el('div',{class:'sl'},'Change requests')),
        el('div',{class:'stat'},el('div',{class:'sv'},String(awaiting)),el('div',{class:'sl'},'Awaiting approval')),
        el('div',{class:'stat'},el('div',{class:'sv'},String(highRisk)),el('div',{class:'sl'},'High / critical risk')),
        el('div',{class:'stat'},el('div',{class:'sv'},String(upcoming)),el('div',{class:'sl'},'Upcoming windows')));
      var statusFilter=el('select',{'aria-label':'Filter changes by status'});
      [['','All statuses'],['draft','Draft'],['submitted','Submitted'],['assessing','Assessing'],['awaiting_approval','Awaiting approval'],['approved','Approved'],['rejected','Rejected'],['scheduled','Scheduled'],['implementing','Implementing'],['completed','Completed'],['failed','Failed'],['cancelled','Cancelled']].forEach(function(x){var o=el('option',{value:x[0]},x[1]);o.selected=x[0]===changeStatus;statusFilter.appendChild(o);});
      statusFilter.addEventListener('change',function(){changeStatus=statusFilter.value;refreshChangeList();});
      var riskFilter=el('select',{'aria-label':'Filter changes by risk'});
      [['','All risk levels'],['critical','Critical'],['high','High'],['medium','Medium'],['low','Low']].forEach(function(x){var o=el('option',{value:x[0]},x[1]);o.selected=x[0]===changeRisk;riskFilter.appendChild(o);});
      riskFilter.addEventListener('change',function(){changeRisk=riskFilter.value;refreshChangeList();});
      var list=el('div',{class:'itsm-table-wrap'});


      if(changeLoading)list.appendChild(el('p',{class:'m'},'Loading change requests…'));
      else if(!rows.length)list.appendChild(el('div',{class:'itsm-detail-empty'},el('h3',{},'No change requests yet'),el('p',{class:'m'},'Create a change request to assess risk, plan a maintenance window and coordinate approvals.')));
      else {
        var tbl=el('table',{class:'itsm-table change-table'});
        tbl.appendChild(el('thead',{},el('tr',{},['Change','Type','Risk','Status','Window','Owner'].map(function(x){return el('th',{},x);}))));
        var body=el('tbody');
        rows.forEach(function(x){
          var tr=el('tr',{class:changeSelected===Number(x.id)?'selected':'',tabindex:'0',role:'button','aria-label':'Open change CHG-'+x.id+' '+x.title});
          tr.appendChild(el('td',{},el('strong',{},'CHG-'+x.id+' · '+x.title),el('span',{class:'itsm-subline'},(x.service_count||0)+' services · '+(x.incident_count||0)+' incidents')));
          tr.appendChild(el('td',{},cap(x.change_type)));
          tr.appendChild(el('td',{},el('span',{class:'itsm-severity '+String(x.risk||'medium').toLowerCase()},cap(x.risk))));
          tr.appendChild(el('td',{},el('span',{class:'badge s-'+(x.status==='completed'?'solved':x.status==='rejected'||x.status==='failed'?'closed':x.status==='awaiting_approval'?'pending':'open')},cap(x.status.replace(/_/g,' ')))));
          tr.appendChild(el('td',{},changeDateLabel(x.planned_start)));
          tr.appendChild(el('td',{},x.owner_name||x.owner_email||'Unassigned'));
          var choose=function(){openChange(x.id);};tr.addEventListener('click',choose);tr.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();choose();}});body.appendChild(tr);
        });
        tbl.appendChild(body);list.appendChild(tbl);
      }
      var listCard=el('section',{class:'pcard itsm-list-card'},el('div',{class:'itsm-card-head'},el('div',{},el('h3',{},'Change register'),el('p',{class:'m'},'Review proposed work, risk, approvals and upcoming maintenance windows.')),el('div',{class:'itsm-toolbar'},statusFilter,riskFilter,el('button',{type:'button',class:'btn l sm',onclick:loadChanges},'Refresh'))),list);
      var detail=el('section',{class:'pcard itsm-detail-card change-detail-card'});
      var ch=changeDetail&&changeDetail.change;
      if(!changeCreating&&!changeSelected)detail.appendChild(el('div',{class:'itsm-detail-empty'},el('span',{class:'itsm-empty-icon'},'↗'),el('h3',{},'Change workspace'),el('p',{class:'m'},'Select a change request or create one to assess risk, define implementation and rollback plans, and schedule a controlled release.')));
      else if(changeSelected&&!ch)detail.appendChild(el('p',{class:'m'},'Loading change request…'));
      else {
        ch=ch||{title:'',description:'',change_type:'normal',status:'draft',risk:'medium',impact:'medium',implementation_plan:'',test_plan:'',rollback_plan:'',outcome:'',owner_id:'',approval_stages:[]};
        var pendingApproval=ch.status==='awaiting_approval',terminal=['completed','failed','cancelled'].indexOf(ch.status)>=0;
        var title=el('input',{type:'text',maxlength:'180',placeholder:'Change title','aria-label':'Change title',value:ch.title||''});
        var description=el('textarea',{rows:'3',maxlength:'5000',placeholder:'Describe the proposed change, reason and scope…','aria-label':'Change description'});description.value=ch.description||'';
        var type=el('select',{'aria-label':'Change type'});[['standard','Standard'],['normal','Normal'],['emergency','Emergency']].forEach(function(x){type.appendChild(el('option',{value:x[0]},x[1]));});type.value=ch.change_type||'normal';
        var status=el('select',{'aria-label':'Change status'});
        var allowed={draft:['draft','submitted','assessing','awaiting_approval','cancelled'],submitted:['submitted','assessing','awaiting_approval','approved','cancelled'],assessing:['assessing','awaiting_approval','approved','cancelled'],awaiting_approval:['awaiting_approval','cancelled'],approved:['approved','scheduled','cancelled'],rejected:['rejected','draft','cancelled'],scheduled:['scheduled','implementing','cancelled'],implementing:['implementing','completed','failed'],completed:['completed'],failed:['failed'],cancelled:['cancelled']};
        (allowed[ch.status]||[ch.status]).forEach(function(x){status.appendChild(el('option',{value:x},cap(x.replace(/_/g,' '))));});status.value=ch.status||'draft';
        var risk=el('select',{'aria-label':'Change risk'});[['low','Low'],['medium','Medium'],['high','High'],['critical','Critical']].forEach(function(x){risk.appendChild(el('option',{value:x[0]},x[1]));});risk.value=ch.risk||'medium';
        var impact=el('select',{'aria-label':'Change impact'});[['low','Low'],['medium','Medium'],['high','High'],['critical','Critical']].forEach(function(x){impact.appendChild(el('option',{value:x[0]},x[1]));});impact.value=ch.impact||'medium';
        var owner=el('select',{'aria-label':'Change owner'});owner.appendChild(el('option',{value:''},'Unassigned'));agents.forEach(function(a){if(a.role!=='light')owner.appendChild(el('option',{value:a.id},a.name||a.email));});owner.value=ch.owner_id||'';
        var start=el('input',{type:'datetime-local','aria-label':'Planned start',value:changeDateInput(ch.planned_start)});
        var end=el('input',{type:'datetime-local','aria-label':'Planned end',value:changeDateInput(ch.planned_end)});
        var implementation=el('textarea',{rows:'4',maxlength:'8000',placeholder:'Step-by-step implementation plan…','aria-label':'Implementation plan'});implementation.value=ch.implementation_plan||'';
        var testing=el('textarea',{rows:'3',maxlength:'5000',placeholder:'Validation steps and success criteria…','aria-label':'Test plan'});testing.value=ch.test_plan||'';
        var rollback=el('textarea',{rows:'3',maxlength:'5000',placeholder:'Rollback triggers and recovery steps…','aria-label':'Rollback plan'});rollback.value=ch.rollback_plan||'';
        var outcome=el('textarea',{rows:'2',maxlength:'5000',placeholder:'Record the outcome after implementation…','aria-label':'Change outcome'});outcome.value=ch.outcome||'';
        var serviceSelect=el('select',{multiple:true,'aria-label':'Affected services',size:Math.min(5,Math.max(3,changeServices.length))});
        changeServices.forEach(function(s){var o=el('option',{value:s.id},s.name+' · '+cap(s.criticality));o.selected=(changeDetail&&changeDetail.services||[]).some(function(x){return Number(x.id)===Number(s.id);});serviceSelect.appendChild(o);});
        var incidentInput=el('input',{type:'text',placeholder:'Incident ticket numbers, separated by commas','aria-label':'Related incident numbers',value:(changeDetail&&changeDetail.incidents||[]).map(function(x){return x.number;}).join(', ')});
        var conflictPreview=el('div',{class:'change-conflict-preview'});
        var checkConflicts=el('button',{type:'button',class:'btn l sm',onclick:function(){
          var selectedServices=Array.prototype.filter.call(serviceSelect.options,function(o){return o.selected;}).map(function(o){return Number(o.value);});
          api('itsm-change-conflicts',{id:changeSelected||0,plannedStart:start.value||null,plannedEnd:end.value||null,serviceIds:selectedServices}).then(function(r){
            conflictPreview.textContent='';
            if(!r.ok){conflictPreview.appendChild(el('p',{class:'m'},r.body.error||'Could not check this window.'));return;}
            if(!r.body.conflicts.length){conflictPreview.appendChild(el('p',{class:'m'},'No overlapping changes found for the selected services and window.'));return;}
            conflictPreview.appendChild(el('strong',{},r.body.conflicts.length+' overlapping change(s) found'));
            r.body.conflicts.forEach(function(x){conflictPreview.appendChild(el('div',{class:'change-conflict-row'},el('b',{},'CHG-'+x.id+' · '+x.title),el('span',{class:'m'},cap(x.status)+' · '+changeDateLabel(x.planned_start)+' – '+changeDateLabel(x.planned_end)),el('small',{},(x.shared_services||[]).join(', '))));});
          });
        }},'Check maintenance conflicts');
        var approvalBox=el('div',{class:'change-approval-stages'});
        function renderStages(){
          approvalBox.textContent='';
          changeApprovalStages.forEach(function(stage,ix){
            var name=el('input',{type:'text',maxlength:'80',placeholder:'Stage '+(ix+1)+' name',value:stage.name||('Stage '+(ix+1)),disabled:pendingApproval});
            var mode=el('select',{'aria-label':'Approval rule for stage '+(ix+1),disabled:pendingApproval});[['all','All approvers'],['any','Any one approver']].forEach(function(x){mode.appendChild(el('option',{value:x[0]},x[1]));});mode.value=stage.mode||'all';
            var people=el('select',{multiple:true,disabled:pendingApproval,size:Math.min(5,Math.max(3,agents.filter(function(a){return a.role!=='light';}).length)),'aria-label':'Approvers for stage '+(ix+1)});
            agents.forEach(function(a){if(a.role!=='light'){var o=el('option',{value:a.id},a.name||a.email);o.selected=(stage.approverIds||[]).indexOf(a.id)>=0;people.appendChild(o);}});
            var remove=el('button',{type:'button',class:'btn l sm',disabled:pendingApproval,onclick:function(){changeApprovalStages.splice(ix,1);renderStages();}},'Remove stage');
            approvalBox.appendChild(el('div',{class:'change-stage-card'},el('div',{class:'change-stage-head'},el('strong',{},'Stage '+(ix+1)),remove),name,mode,people));
            stage._controls={name:name,mode:mode,people:people};
          });
        }
        if(!changeApprovalStages.length&&!pendingApproval)changeApprovalStages=[{name:'CAB review',mode:'all',approverIds:[]}];
        renderStages();
        var addStage=el('button',{type:'button',class:'btn l sm',disabled:pendingApproval||changeApprovalStages.length>=10,onclick:function(){changeApprovalStages.push({name:'Stage '+(changeApprovalStages.length+1),mode:'all',approverIds:[]});renderStages();}},'＋ Add approval stage');
        var save=el('button',{type:'button',class:'btn',disabled:terminal,onclick:function(){
          if(!title.value.trim())return say('Give the change request a title.',true);
          var stages=changeApprovalStages.map(function(s){return {name:s._controls?s._controls.name.value:s.name,mode:s._controls?s._controls.mode.value:s.mode,approverIds:s._controls?Array.prototype.filter.call(s._controls.people.options,function(o){return o.selected;}).map(function(o){return o.value;}):s.approverIds};});
          var services=Array.prototype.filter.call(serviceSelect.options,function(o){return o.selected;}).map(function(o){return Number(o.value);});
          var incidents=incidentInput.value.split(',').map(function(x){return Number(x.trim());}).filter(function(x){return Number.isSafeInteger(x)&&x>0;});
          api('itsm-change-save',{id:changeSelected||undefined,title:title.value,description:description.value,changeType:type.value,status:status.value,risk:risk.value,impact:impact.value,plannedStart:start.value||null,plannedEnd:end.value||null,implementationPlan:implementation.value,testPlan:testing.value,rollbackPlan:rollback.value,outcome:outcome.value,ownerId:owner.value,serviceIds:services,incidentNumbers:incidents,approvalStages:stages}).then(function(r){
            if(!r.ok){if(r.body&&Array.isArray(r.body.conflicts)){changeDetail=changeDetail||{change:ch,services:[],incidents:[],decisions:[],events:[]};changeDetail.conflicts=r.body.conflicts;draw();}return say(r.body.error||'Could not save change request.',true);}
            changeSelected=Number(r.body.change.id);changeCreating=false;changeDetail=r.body;
            return refreshChangeList(false).then(function(){draw();say('Change request saved.');});
          });
        }},changeCreating?'Create change request':'Save changes');
        detail.appendChild(el('div',{class:'itsm-detail-head'},el('div',{},el('span',{class:'itsm-kicker'},changeCreating?'NEW CHANGE':'CHANGE CHG-'+ch.id),el('h3',{},changeCreating?'New change request':ch.title||'Change request'),el('p',{class:'m'},'Created '+changeDateLabel(ch.created_at)+' · Updated '+changeDateLabel(ch.updated_at))),el('div',{class:'itsm-detail-actions'},changeSelected?el('button',{type:'button',class:'btn l sm',onclick:function(){openChange(changeSelected);}},'Reload'):null)));
        detail.appendChild(el('div',{class:'change-form-grid'},el('label',{},el('span',{},'Title'),title),el('label',{},el('span',{},'Type'),type),el('label',{},el('span',{},'Status'),status),el('label',{},el('span',{},'Risk'),risk),el('label',{},el('span',{},'Impact'),impact),el('label',{},el('span',{},'Change owner'),owner),el('label',{},el('span',{},'Planned start'),start),el('label',{},el('span',{},'Planned end'),end)));
        detail.appendChild(el('div',{class:'problem-form-section'},el('h4',{},'Description and business justification'),description));
        detail.appendChild(el('div',{class:'problem-form-section'},el('h4',{},'Implementation plan'),implementation));
        detail.appendChild(el('div',{class:'problem-form-section'},el('h4',{},'Test and validation plan'),testing));
        detail.appendChild(el('div',{class:'problem-form-section'},el('h4',{},'Rollback plan'),rollback));
        detail.appendChild(el('div',{class:'problem-form-section'},el('h4',{},'Affected business services'),el('p',{class:'m'},'Select services impacted by this change. Use Ctrl/Cmd to select multiple.'),serviceSelect,checkConflicts,conflictPreview));
        detail.appendChild(el('div',{class:'problem-form-section'},el('h4',{},'Related incidents'),el('p',{class:'m'},'Link incident ticket numbers from this workspace.'),incidentInput));
        detail.appendChild(el('div',{class:'problem-form-section'},el('div',{class:'change-stage-title'},el('h4',{},'Sequential approval stages'),el('span',{class:'m'},pendingApproval?'Approval stages are locked while decisions are in progress.':'All stages must complete in order.')),approvalBox,addStage));
        if(pendingApproval&&changeDetail){
          var ix=Math.max(0,Math.min(Number(ch.current_stage)||0,(ch.approval_stages||[]).length-1)),stage=(ch.approval_stages||[])[ix]||{};
          var already=(changeDetail.decisions||[]).some(function(d){return Number(d.round_index)===Number(ch.approval_round||1)&&Number(d.stage_index)===ix&&d.approver_id===meId;});
          if((stage.approverIds||[]).indexOf(meId)>=0&&!already){
            var comment=el('textarea',{rows:'2',maxlength:'2000',placeholder:'Optional approval comment…','aria-label':'Approval comment'});
            var actions=el('div',{class:'change-decision-actions'},comment,
              el('button',{type:'button',class:'btn',onclick:function(){api('itsm-change-decide',{id:ch.id,decision:'approved',comment:comment.value}).then(function(r){if(!r.ok)return say(r.body.error||'Could not approve change.',true);changeDetail=r.body;refreshChangeList(false).then(draw);say('Change approved.');});}},'Approve'),
              el('button',{type:'button',class:'btn l',onclick:function(){api('itsm-change-decide',{id:ch.id,decision:'rejected',comment:comment.value}).then(function(r){if(!r.ok)return say(r.body.error||'Could not reject change.',true);changeDetail=r.body;refreshChangeList(false).then(draw);say('Change rejected.');});}},'Reject'));
            detail.appendChild(el('div',{class:'problem-form-section'},el('h4',{},'Your approval is required'),actions));
          }
        }
        if(changeDetail&&changeDetail.conflicts&&changeDetail.conflicts.length){
          var conflicts=el('div',{class:'problem-form-section change-conflicts'},el('h4',{},'Maintenance-window conflicts'),el('p',{class:'m'},'These approved or in-flight changes overlap this window on one or more selected services.'));
          changeDetail.conflicts.forEach(function(x){conflicts.appendChild(el('div',{class:'change-conflict-row'},el('strong',{},'CHG-'+x.id+' · '+x.title),el('span',{class:'m'},cap(x.status)+' · '+changeDateLabel(x.planned_start)+' – '+changeDateLabel(x.planned_end)),el('small',{},(x.shared_services||[]).join(', '))));});
          detail.appendChild(conflicts);
        }
        if(changeDetail&&changeDetail.decisions&&changeDetail.decisions.length){
          var history=el('div',{class:'problem-history'},el('h4',{},'Approval decisions'));
          changeDetail.decisions.forEach(function(x){var s=(ch.approval_stages||[])[x.stage_index]||{};var a=agents.filter(function(v){return v.id===x.approver_id;})[0];history.appendChild(el('div',{class:'problem-history-item'},el('strong',{},a?a.name||a.email:x.approver_id),el('span',{class:'m'},'Round '+(x.round_index||1)+' · '+(s.name||'Stage '+(x.stage_index+1))+' · '+x.decision+(x.comment?' · '+x.comment:'')),el('small',{},changeDateLabel(x.created_at))));});detail.appendChild(history);
        }
        if(changeDetail&&changeDetail.events&&changeDetail.events.length){
          var activity=el('div',{class:'problem-history'},el('h4',{},'Change activity'));
          changeDetail.events.forEach(function(x){activity.appendChild(el('div',{class:'problem-history-item'},el('strong',{},x.actor_name||'System'),el('span',{class:'m'},x.detail),el('small',{},changeDateLabel(x.created_at))));});detail.appendChild(activity);
        }
        detail.appendChild(el('div',{class:'itsm-save-row'},save));
        if(ch.status==='implementing'||ch.status==='completed'||ch.status==='failed'){
          detail.appendChild(el('div',{class:'problem-form-section'},el('h4',{},'Implementation outcome'),outcome));
        }
      }
      var upcoming=rows.filter(function(x){return x.planned_start&&['approved','scheduled','implementing'].indexOf(x.status)>=0;}).sort(function(a,b){return new Date(a.planned_start)-new Date(b.planned_start);}).slice(0,8);
      var calendar=el('section',{class:'pcard change-calendar'},el('h3',{},'Upcoming maintenance windows'),el('p',{class:'m'},'Approved and scheduled changes with planned start and end times.'));
      if(!upcoming.length)calendar.appendChild(el('p',{class:'m'},'No approved maintenance windows are scheduled.'));
      upcoming.forEach(function(x){calendar.appendChild(el('button',{type:'button',class:'change-calendar-row',onclick:function(){openChange(x.id);}},el('span',{class:'change-calendar-date'},changeDateLabel(x.planned_start)),el('span',{class:'change-calendar-title'},el('strong',{},'CHG-'+x.id+' · '+x.title),el('small',{},changeDateLabel(x.planned_end))),el('span',{class:'itsm-severity '+String(x.risk||'medium').toLowerCase()},cap(x.risk))));});
      return el('div',{class:'page wide itsm-page changes-page'},el('div',{class:'itsm-page-head'},el('div',{},el('span',{class:'itsm-kicker'},'SERVICE MANAGEMENT'),el('h2',{},'Change management'),el('p',{class:'m'},'Assess risk, coordinate approvals and schedule controlled service changes.')),el('div',{class:'itsm-head-actions'},el('span',{class:'itsm-plan-pill'},'PRO'),(role==='owner'||role==='admin')?el('button',{type:'button',class:'btn l',onclick:function(){cabPolicyOpen=!cabPolicyOpen;if(cabPolicyOpen)loadCabPolicy();else draw();}},'CAB policy'):null,el('button',{type:'button',class:'btn',onclick:function(){closePanes();changesOpen=true;changeCreating=true;changeSelected=0;changeDetail=null;changeApprovalStages=[{name:'CAB review',mode:'all',approverIds:[]}];draw();}},'＋ New change'))),cabPolicyPane(),stats,el('div',{class:'itsm-layout change-layout'},el('div',{class:'itsm-main-col'},listCard,calendar),el('div',{class:'itsm-detail-col'},detail)));
    }
    function refreshChangeList(redraw) {
      changeLoading=true;if(redraw!==false)draw();
      return api('itsm-change-list',{limit:200,status:changeStatus,risk:changeRisk}).then(function(r){changeLoading=false;if(!r.ok){say(r.body.error||'Could not refresh changes.',true);return;}changeRows=r.body.changes||[];if(redraw!==false)draw();});
    }

    // ── Problem management: root-cause records linked to existing incidents ──
    function integrationRequest(method,path,body){
      return fetchFn('/api/integrations'+path+'?org='+encodeURIComponent(orgId),{method:method,credentials:'same-origin',headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}).then(function(r){return r.json().catch(function(){return {};}).then(function(j){return {ok:r.ok,status:r.status,body:j};});});
    }
    function loadIntegrations(){
      if(!isAdmin)return Promise.resolve();
      closePanes();integrationsOpen=true;integrationsRows=null;integrationsHooks=[];integrationsLoading=true;draw();
      return Promise.all([integrationRequest('GET','/connections'),api('webhooks-list'),api('integration-hub-list'),api('scim-token-list'),api('incident-provider-list'),api('monitoring-alert-list')]).then(function(rs){
        integrationsLoading=false;
        if(!rs[0].ok){integrationsRows=[];say(rs[0].body.error||'Could not load external integrations.',true);}else integrationsRows=rs[0].body.connections||[];
        integrationsHooks=rs[1].ok?(rs[1].body.webhooks||[]):[];
        integrationsNative=rs[2].ok?(rs[2].body.connections||[]):[];
        integrationsScimTokens=rs[3].ok?(rs[3].body.tokens||[]):[];
        integrationsIncidentConnections=rs[4].ok?(rs[4].body.connections||[]):[];
        integrationsAlertConnections=rs[5].ok?(rs[5].body.connections||[]):[];
        draw();
      }).catch(function(){integrationsLoading=false;integrationsRows=[];integrationsHooks=[];integrationsNative=[];integrationsScimTokens=[];integrationsIncidentConnections=[];integrationsAlertConnections=[];say('Could not load external integrations.',true);draw();});
    }
    function integrationsPane(){
      var rows=integrationsRows||[],hookRows=integrationsHooks||[];
      function integrationLogo(name,key){
        var assets={
          linear:'linear',jira:'jira',github:'github',gitlab:'gitlab',slack:'slack',cliq:'cliq',
          teams:'teams',entra:'microsoft',microsoftentra:'microsoft',okta:'okta',
          googleworkspace:'google-workspace',pagerduty:'pagerduty',rootly:'rootly',firehydrant:'firehydrant',
          datadog:'datadog',grafana:'grafana',splunk:'splunk',sentry:'sentry',intune:'intune',
          microsoftintune:'intune',jamf:'jamf',aws:'aws',azure:'azure',microsoftazure:'azure',
          azuredevops:'azure-devops',salesforce:'salesforce',hubspot:'hubspot',zapier:'zapier',make:'make',
          n8n:'n8n',microsoftdefender:'microsoft-defender',crowdstrike:'crowdstrike'
        };
        var inlineLogos=Object.assign({},root.EffIntegrationBrandLogos||{},{"linear":"<svg role=\"img\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><title>Linear</title><path d=\"M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z\"/></svg>","jira":"<svg fill=\"#0052CC\" role=\"img\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><title>Jira</title><path d=\"M11.571 11.513H0a5.218 5.218 0 0 0 5.232 5.215h2.13v2.057A5.215 5.215 0 0 0 12.575 24V12.518a1.005 1.005 0 0 0-1.005-1.005zm5.723-5.756H5.736a5.215 5.215 0 0 0 5.215 5.214h2.129v2.058a5.218 5.218 0 0 0 5.215 5.214V6.758a1.001 1.001 0 0 0-1.001-1.001zM23.013 0H11.455a5.215 5.215 0 0 0 5.215 5.215h2.129v2.057A5.215 5.215 0 0 0 24 12.483V1.005A1.001 1.001 0 0 0 23.013 0Z\"/></svg>","slack":"<svg\n  enable-background=\"new 0 0 2447.6 2452.5\"\n  viewBox=\"0 0 2447.6 2452.5\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n>\n  <g clip-rule=\"evenodd\" fill-rule=\"evenodd\">\n    <path\n      d=\"m897.4 0c-135.3.1-244.8 109.9-244.7 245.2-.1 135.3 109.5 245.1 244.8 245.2h244.8v-245.1c.1-135.3-109.5-245.1-244.9-245.3.1 0 .1 0 0 0m0 654h-652.6c-135.3.1-244.9 109.9-244.8 245.2-.2 135.3 109.4 245.1 244.7 245.3h652.7c135.3-.1 244.9-109.9 244.8-245.2.1-135.4-109.5-245.2-244.8-245.3z\"\n      fill=\"#36c5f0\"\n    />\n    <path\n      d=\"m2447.6 899.2c.1-135.3-109.5-245.1-244.8-245.2-135.3.1-244.9 109.9-244.8 245.2v245.3h244.8c135.3-.1 244.9-109.9 244.8-245.3zm-652.7 0v-654c.1-135.2-109.4-245-244.7-245.2-135.3.1-244.9 109.9-244.8 245.2v654c-.2 135.3 109.4 245.1 244.7 245.3 135.3-.1 244.9-109.9 244.8-245.3z\"\n      fill=\"#2eb67d\"\n    />\n    <path\n      d=\"m1550.1 2452.5c135.3-.1 244.9-109.9 244.8-245.2.1-135.3-109.5-245.1-244.8-245.2h-244.8v245.2c-.1 135.2 109.5 245 244.8 245.2zm0-654.1h652.7c135.3-.1 244.9-109.9 244.8-245.2.2-135.3-109.4-245.1-244.7-245.3h-652.7c-135.3.1-244.9 109.9-244.8 245.2-.1 135.4 109.4 245.2 244.7 245.3z\"\n      fill=\"#ecb22e\"\n    />\n    <path\n      d=\"m0 1553.2c-.1 135.3 109.5 245.1 244.8 245.2 135.3-.1 244.9-109.9 244.8-245.2v-245.2h-244.8c-135.3.1-244.9 109.9-244.8 245.2zm652.7 0v654c-.2 135.3 109.4 245.1 244.7 245.3 135.3-.1 244.9-109.9 244.8-245.2v-653.9c.2-135.3-109.4-245.1-244.7-245.3-135.4 0-244.9 109.8-244.8 245.1 0 0 0 .1 0 0\"\n      fill=\"#e01e5a\"\n    />\n  </g>\n</svg>\n","teams":"<svg xmlns=\"http://www.w3.org/2000/svg\" fill=\"none\" viewBox=\"4 4 36 38\"><path fill=\"url(#a)\" d=\"M22 20h12a6 6 0 0 1 6 6v10a6 6 0 0 1-12 0V26a6 6 0 0 0-6-6Z\"/><path fill=\"url(#b)\" d=\"M8 24a6 6 0 0 1 6-6h8a6 6 0 0 1 6 6v12a6 6 0 0 0 6 6H18c-5.523 0-10-4.477-10-10v-8Z\"/><path fill=\"url(#c)\" fill-opacity=\".7\" d=\"M8 24a6 6 0 0 1 6-6h8a6 6 0 0 1 6 6v12a6 6 0 0 0 6 6H18c-5.523 0-10-4.477-10-10v-8Z\"/><path fill=\"url(#d)\" fill-opacity=\".7\" d=\"M8 24a6 6 0 0 1 6-6h8a6 6 0 0 1 6 6v12a6 6 0 0 0 6 6H18c-5.523 0-10-4.477-10-10v-8Z\"/><path fill=\"url(#e)\" d=\"M33 18a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z\"/><path fill=\"url(#f)\" fill-opacity=\".46\" d=\"M33 18a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z\"/><path fill=\"url(#g)\" fill-opacity=\".4\" d=\"M33 18a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z\"/><path fill=\"url(#h)\" d=\"M18 16a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z\"/><path fill=\"url(#i)\" fill-opacity=\".6\" d=\"M18 16a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z\"/><path fill=\"url(#j)\" fill-opacity=\".5\" d=\"M18 16a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z\"/><rect width=\"16\" height=\"16\" x=\"4\" y=\"23\" fill=\"url(#k)\" rx=\"3.25\"/><rect width=\"16\" height=\"16\" x=\"4\" y=\"23\" fill=\"url(#l)\" fill-opacity=\".7\" rx=\"3.25\"/><path fill=\"#fff\" d=\"M15.48 28.105h-2.448v7.466h-2.065v-7.466H8.52V26.43h6.96v1.676Z\"/><defs><radialGradient id=\"a\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(13.4784 0 0 33.2694 39.797 22.174)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#A98AFF\"/><stop offset=\".14\" stop-color=\"#8C75FF\"/><stop offset=\".565\" stop-color=\"#5F50E2\"/><stop offset=\".9\" stop-color=\"#3C2CB8\"/></radialGradient><radialGradient id=\"b\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(12.1875 30.39997 -30.74442 12.3256 8.812 16.4)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#85C2FF\"/><stop offset=\".69\" stop-color=\"#7588FF\"/><stop offset=\"1\" stop-color=\"#6459FE\"/></radialGradient><radialGradient id=\"d\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(113.326 8.093 17.645) scale(19.2186 15.4273)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#BD96FF\"/><stop offset=\".687\" stop-color=\"#BD96FF\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"e\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(0 -10 12.6216 0 33 11.571)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".268\" stop-color=\"#6868F7\"/><stop offset=\"1\" stop-color=\"#3923B1\"/></radialGradient><radialGradient id=\"f\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(5.47024 4.59847 -6.65117 7.91208 28.867 10.544)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".271\" stop-color=\"#A1D3FF\"/><stop offset=\".813\" stop-color=\"#A1D3FF\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"g\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(-41.658 32.118 -43.42) scale(8.51275 20.8824)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#E3ACFD\"/><stop offset=\".816\" stop-color=\"#9FA2FF\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"h\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(0 -12 15.146 0 18 8.286)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".268\" stop-color=\"#8282FF\"/><stop offset=\"1\" stop-color=\"#3923B1\"/></radialGradient><radialGradient id=\"i\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(40.052 -3.155 21.416) scale(8.57554 12.4035)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".271\" stop-color=\"#A1D3FF\"/><stop offset=\".813\" stop-color=\"#A1D3FF\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"j\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(-41.658 20.382 -26.516) scale(10.2153 25.0589)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#E3ACFD\"/><stop offset=\".816\" stop-color=\"#9FA2FF\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"k\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(45 -25.763 16.328) scale(22.6274)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".047\" stop-color=\"#688EFF\"/><stop offset=\".947\" stop-color=\"#230F94\"/></radialGradient><radialGradient id=\"l\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(0 11.2 -13.0702 0 12 32.6)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".571\" stop-color=\"#6965F6\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#8F8FFF\"/></radialGradient><linearGradient id=\"c\" x1=\"20.594\" x2=\"20.594\" y1=\"18\" y2=\"42\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".801\" stop-color=\"#6864F6\" stop-opacity=\"0\"/><stop offset=\"1\" stop-color=\"#5149DE\"/></linearGradient></defs></svg>","microsoft":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 64\" role=\"img\" aria-label=\"Microsoft\"><path fill=\"#f25022\" d=\"M4 4h26v26H4z\"/><path fill=\"#7fba00\" d=\"M34 4h26v26H34z\"/><path fill=\"#00a4ef\" d=\"M4 34h26v26H4z\"/><path fill=\"#ffb900\" d=\"M34 34h26v26H34z\"/></svg>","cliq":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 64\"><path d=\"M13 12h38a7 7 0 0 1 7 7v24a7 7 0 0 1-7 7H31L17 60v-10h-4a7 7 0 0 1-7-7V19a7 7 0 0 1 7-7Z\" fill=\"none\" stroke=\"#1686c9\" stroke-width=\"5\" stroke-linejoin=\"round\"/><circle cx=\"23\" cy=\"31\" r=\"3.5\" fill=\"#e74b55\"/><circle cx=\"32\" cy=\"31\" r=\"3.5\" fill=\"#e74b55\"/><circle cx=\"41\" cy=\"31\" r=\"3.5\" fill=\"#e74b55\"/></svg>"});
        var aliases={
          git:'github',github:'github',gitlab:'gitlab',splink:'splunk',googleworkspace:'google-workspace',
          microsoftentra:'microsoft',microsoftintune:'intune',microsoftazure:'azure',azuredevops:'azure-devops'
        };
        var raw=String(key||'').toLowerCase().replace(/[^a-z]/g,'').replace(/planned$/,'');
        var named=String(name||'').toLowerCase().replace(/[^a-z]/g,'').replace(/planned$/,'');
        var lookup=aliases[raw]||raw||named;
        var src=assets[lookup]||assets[named]||null;
        if(!src){var candidates=[raw,named].map(function(v){return v.replace(/^(microsoft|zoho)/,'');});for(var i=0;i<candidates.length&&!src;i++)src=assets[candidates[i]]||null;}
        var fallback={cliq:'Z'};
        var initials=fallback[raw]||String(name||'').trim().split(/\s+/).slice(0,2).map(function(part){return part.charAt(0);}).join('').toUpperCase()||'IN';
        var mark=el('div',{class:'integration-provider-mark integration-provider-logo',role:'img','aria-label':name+' logo',title:name});
        if(src){
          var svgMarkup=inlineLogos[src];
          if(svgMarkup){
            try{
              var parsed=new DOMParser().parseFromString(svgMarkup,'image/svg+xml');
              var svg=parsed.documentElement;
              if(svg&&String(svg.tagName).toLowerCase()==='svg'&&!parsed.querySelector('parsererror')){
                svg.setAttribute('class','integration-provider-svg');
                svg.setAttribute('aria-hidden','true');
                svg.setAttribute('focusable','false');
                svg.setAttribute('width','100%');
                svg.setAttribute('height','100%');
                mark.appendChild(document.importNode(svg,true));
              }else throw new Error('Invalid provider SVG');
            }catch(_){
              var img=el('img',{src:'/assets/integrations/'+src+'.svg',alt:name+' logo',loading:'eager',decoding:'async',onerror:function(){
                if(!img.parentNode)return;
                var textMark=el('span',{'aria-hidden':'true'},initials);img.parentNode.replaceChild(textMark,img);mark.setAttribute('data-logo-fallback','true');
              }});
              mark.appendChild(img);
            }
          }else{
            var fallbackImg=el('img',{src:'/assets/integrations/'+src+'.svg',alt:name+' logo',loading:'eager',decoding:'async',onerror:function(){
              if(!fallbackImg.parentNode)return;
              var textMark=el('span',{'aria-hidden':'true'},initials);fallbackImg.parentNode.replaceChild(textMark,fallbackImg);mark.setAttribute('data-logo-fallback','true');
            }});
            mark.appendChild(fallbackImg);
          }
        }else{
          mark.appendChild(el('span',{'aria-hidden':'true'},initials));
          mark.setAttribute('data-logo-fallback','true');
        }
        return mark;
      }
      var providers=[{id:'linear',name:'Linear',detail:'Engineering issues, teams and cycles.'},{id:'jira',name:'Jira',detail:'Projects, workflows and issue synchronization.'}];
      var comms=[{id:'slack',name:'Slack',detail:'Channel notifications for tickets and customer replies.'},{id:'cliq',name:'Zoho Cliq',detail:'Team and operations notifications in Cliq channels.'},{id:'teams',name:'Microsoft Teams',detail:'Channel notifications through Teams webhooks.'}];
      function destinations(id){return hookRows.filter(function(h){return (h.kind||'json')===id;});}
      function developerCard(provider){
        var connection=integrationsNative.filter(function(x){return x.provider===provider;})[0],name=provider==='github'?'GitHub':'GitLab',connected=!!connection;
        function tokenEditor(trigger){
          var editor=el('div',{class:'integration-channel-editor integration-token-editor'},el('p',{class:'m'},'Create a customer-owned '+name+' personal access token with the minimum issue-management permissions required. GitHub: repository metadata read and Issues read/write for selected repositories. GitLab: api scope (or an appropriately scoped project/group token). EffDesk encrypts the token and never displays it again.'));
          var token=el('input',{type:'password',autocomplete:'new-password',maxlength:'1000',placeholder:provider==='github'?'github_pat_…':'glpat-…','aria-label':name+' personal access token'});
          var save=el('button',{type:'button',class:'btn',onclick:function(){save.disabled=true;api('integration-connect',{provider:provider,token:token.value}).then(function(r){save.disabled=false;if(!r.ok)return say(r.body.error||'Could not connect '+name+'.',true);say(name+' connected as '+(r.body.accountUsername||'your account')+'.');loadIntegrations();}).catch(function(){save.disabled=false;say('Could not connect '+name+'.',true);});}},'Verify and connect');
          var cancel=el('button',{type:'button',class:'btn l',onclick:function(){loadIntegrations();}},'Cancel');
          editor.append(token,el('div',{class:'bar'},save,cancel));trigger.parentNode.appendChild(editor);token.focus();trigger.disabled=true;
        }
        return el('article',{class:'integration-provider-card integration-provider-'+provider},
          el('div',{class:'integration-provider-top'},integrationLogo(name,provider),el('div',{class:'integration-provider-title'},el('h3',{},name),el('p',{class:'m'},provider==='github'?'Browse repositories, search issues, create and link issues, and sync ticket titles, status, and agent replies.':'Browse projects, search issues, create and link issues, and sync ticket titles, status, and agent replies.')),el('span',{class:'integration-status '+(connected?(connection.status==='connected'?'is-connected':'is-disconnected'):'is-disconnected')},connected?(connection.status==='connected'?'Connected':'Needs attention'):'Not connected')),
          el('p',{class:'integration-provider-description'},connected?'Connected as '+(connection.account_username||connection.account_name||'your account')+'. '+(connection.granted_scopes&&connection.granted_scopes.length?'Granted scopes: '+connection.granted_scopes.join(', '):'Token scopes are not reported by the provider.')+(connection.last_error?' Last check: '+connection.last_error:''):'Use a workspace-owned personal access token. The token is verified before it is stored.'),
          el('div',{class:'integration-provider-foot'},el('span',{class:'integration-provider-meta'},connected?'Last verified: '+(connection.last_success_at?new Date(connection.last_success_at).toLocaleString():'Not yet'):'Secure token connection'),
            connected?el('div',{class:'bar'},
              el('button',{type:'button',class:'btn l sm',onclick:function(e){var b=e.currentTarget; b.disabled=true;api('integration-test',{provider:provider}).then(function(r){b.disabled=false;if(!r.ok)return say(r.body.error||name+' test failed.',true);say(name+' connection is healthy.');loadIntegrations();}).catch(function(){b.disabled=false;say(name+' test failed.',true);});}},'Test connection'),
              el('button',{type:'button',class:'btn l sm',onclick:function(){if(!root.confirm('Remove the stored '+name+' credential from EffDesk? Also revoke the personal access token in '+name+' to invalidate it completely.'))return;api('integration-disconnect',{provider:provider}).then(function(r){if(!r.ok)return say(r.body.error||'Could not disconnect '+name+'.',true);say(name+' disconnected.');loadIntegrations();});}},'Disconnect'))
              :el('button',{type:'button',class:'btn',onclick:function(e){tokenEditor(e.currentTarget);}},'Connect '+name))
        );
      }
      function communicationCard(p){
        var connected=destinations(p.id).length>0;
        return el('article',{class:'integration-provider-card integration-provider-'+p.id},
          el('div',{class:'integration-provider-top'},integrationLogo(p.name,p.id),el('div',{class:'integration-provider-title'},el('h3',{},p.name),el('p',{class:'m'},p.detail)),el('span',{class:'integration-status '+(connected?'is-connected':'is-disconnected')},connected?'Connected':'Not connected')),
          el('div',{class:'integration-provider-description'},connected?destinations(p.id).length+' channel destination'+(destinations(p.id).length===1?'':'s')+' configured.':'Connect a channel using its incoming webhook URL.'),
          el('div',{class:'integration-provider-foot'},el('span',{class:'integration-provider-meta'},connected?'Workspace notification destination':'Webhook-based connection'),
            el('button',{type:'button',class:'btn l sm',onclick:function(e){var trigger=e.currentTarget;var kind=el('input',{type:'hidden',value:p.id});var url=el('input',{type:'url',maxlength:'1000',placeholder:p.id==='slack'?'https://hooks.slack.com/services/…':p.id==='cliq'?'https://cliq.zoho.com/api/v2/…':'https://…webhook.office.com/…','aria-label':p.name+' incoming webhook URL'});var events={};var checks=el('div',{class:'bar',role:'group','aria-label':'Events to send'});['ticket.created','ticket.updated','message.agent','message.customer','ticket.mentioned'].forEach(function(ev){var cb=el('input',{type:'checkbox','aria-label':ev});cb.checked=ev!=='ticket.mentioned';events[ev]=cb;checks.appendChild(el('label',{class:'m'},cb,' '+ev));});var save=el('button',{type:'button',class:'btn',onclick:function(){save.disabled=true;api('webhook-save',{kind:kind.value,url:url.value,events:Object.keys(events).filter(function(ev){return events[ev].checked;})}).then(function(r){save.disabled=false;if(!r.ok)return say(r.body.error||'Could not save the channel connection.',true);say(p.name+' channel connected.');loadIntegrations();}).catch(function(){save.disabled=false;say('Could not save the channel connection.',true);});}},'Save connection');var cancel=el('button',{type:'button',class:'btn l',onclick:function(){loadIntegrations();}},'Cancel');var form=el('div',{class:'integration-channel-editor'},el('p',{class:'m'},'Paste an incoming webhook URL created in '+p.name+'. EffDesk validates the provider domain and stores the destination within this workspace.'),url,checks,el('div',{class:'bar'},save,cancel));var parent=trigger.parentNode;parent.appendChild(form);url.focus();trigger.disabled=true;}},connected?'Manage channel':'Connect '+p.name))
        );
      }
      function issueCard(p){
        var connection=rows.filter(function(x){return x.provider===p.id;})[0],connected=!!connection;
        return el('article',{class:'integration-provider-card integration-provider-'+p.id},
          el('div',{class:'integration-provider-top'},integrationLogo(p.name,p.id),el('div',{class:'integration-provider-title'},el('h3',{},p.name),el('p',{class:'m'},p.detail)),el('span',{class:'integration-status '+(connected?'is-connected':'is-disconnected')},connected?'Connected':'Not connected')),
          el('p',{class:'integration-provider-description'},connected?'Connected to '+(connection.external_workspace_name||'your '+p.name+' workspace')+'. Ticket and issue updates can synchronize with EffDesk.':'Connect your '+p.name+' workspace to link external issues with EffDesk tickets.'),
          el('div',{class:'integration-provider-foot'},el('span',{class:'integration-provider-meta'},connected?'Workspace connection active':'Secure OAuth connection'),
            connected?el('button',{type:'button',class:'btn l sm',onclick:function(){if(!root.confirm('Disconnect '+p.name+' from this workspace?'))return;integrationRequest('POST','/disconnect',{provider:p.id}).then(function(r){if(!r.ok)return say(r.body.error||'Could not disconnect '+p.name+'.',true);say(p.name+' disconnected.');loadIntegrations();});}},'Disconnect'):el('button',{type:'button',class:'btn',onclick:function(e){var b=e.currentTarget;b.disabled=true;b.textContent='Connecting…';integrationRequest('POST','/oauth/start',{provider:p.id}).then(function(r){if(!r.ok||!r.body.url){b.disabled=false;b.textContent='Connect '+p.name;return say(r.body.error||'Could not start OAuth connection.',true);}root.location.assign(r.body.url);}).catch(function(){b.disabled=false;b.textContent='Connect '+p.name;say('Could not start OAuth connection.',true);});}},'Connect '+p.name))
        );
      }
      var incidentProviders=[{id:'pagerduty',name:'PagerDuty',detail:'Incident lifecycle and escalation status.'},{id:'rootly',name:'Rootly',detail:'Incident updates and response coordination.'},{id:'firehydrant',name:'FireHydrant',detail:'Incident lifecycle and response visibility.'}];
      var incidentPanel=el('section',{class:'integration-hub-section incident-provider-section'},
        el('div',{class:'integration-hub-heading'},el('div',{},el('span',{class:'itsm-kicker'},'04 · INCIDENT RESPONSE'),el('h3',{},'Incident response platforms'),el('p',{class:'m'},'Receive incident lifecycle events and keep EffDesk incident tickets synchronized with your response platforms.'))),
        el('div',{class:'integration-providers-grid'},incidentProviders.map(function(p){
          var connection=integrationsIncidentConnections.filter(function(x){return x.provider===p.id&&x.active;})[0];
          var revealed=integrationsIncidentProvider===p.id&&integrationsIncidentSecret;
          return el('article',{class:'integration-provider-card integration-provider-'+p.id},
            el('div',{class:'integration-provider-top'},integrationLogo(p.name,p.id),el('div',{class:'integration-provider-title'},el('h3',{},p.name),el('p',{class:'m'},p.detail)),el('span',{class:'integration-status '+(connection?'is-connected':'is-disconnected')},connection?'Connected':'Not connected')),
            el('p',{class:'integration-provider-description'},connection?'Webhook endpoint active. Last event: '+(connection.last_at?ago(connection.last_at):'Waiting for first event')+(connection.last_status?' · '+connection.last_status:''):'Create a private endpoint, then configure incident webhooks in '+p.name+'.'),
            revealed?el('div',{class:'integration-channel-editor'},el('strong',{},'Copy this endpoint now. It contains the one-time secret.'),el('input',{type:'text',readonly:true,value:root.location.origin+'/api/integrations/incidents/'+p.id+'/'+integrationsIncidentSecret,'aria-label':p.name+' webhook endpoint',onclick:function(e){e.currentTarget.select();}}),el('p',{class:'m'},'Treat the complete URL as a password. It will not be shown again; revoke this connection to rotate it.'),el('button',{type:'button',class:'btn l sm',onclick:function(){integrationsIncidentSecret='';integrationsIncidentProvider='';draw();}},'Done')):null,
            el('div',{class:'integration-provider-foot'},el('span',{class:'integration-provider-meta'},connection?'Tenant-scoped inbound webhook':'One-time secret URL · JSON events'),
              connection?el('button',{type:'button',class:'btn l sm',onclick:function(){if(!root.confirm('Revoke the '+p.name+' webhook endpoint? New events will be rejected.'))return;api('incident-provider-revoke',{id:connection.id}).then(function(r){if(!r.ok)return say(r.body.error||'Could not revoke incident webhook.',true);say(p.name+' webhook revoked.');loadIntegrations();});}},'Revoke endpoint'):
              el('button',{type:'button',class:'btn',onclick:function(e){var b=e.currentTarget,input=main.querySelector('#incident-provider-name-'+p.id),name=input&&input.value.trim()||p.name;b.disabled=true;api('incident-provider-create',{provider:p.id,name:name}).then(function(r){b.disabled=false;if(!r.ok)return say(r.body.error||'Could not create incident webhook.',true);integrationsIncidentSecret=r.body.secret||'';integrationsIncidentProvider=p.id;say(p.name+' webhook endpoint created. Copy its URL now.');loadIntegrations();}).catch(function(){b.disabled=false;say('Could not create incident webhook.',true);});}},'Generate endpoint')),
            !connection?el('input',{type:'text',maxlength:'100',placeholder:p.name+' connection name','aria-label':p.name+' connection name',id:'incident-provider-name-'+p.id}):null
          );
        })),
        el('p',{class:'integration-provider-meta'},'Events are deduplicated and mapped to tenant-owned EffDesk incident tickets. The endpoint secret is stored only as a SHA-256 digest. Provider payloads are normalized; this initial connector does not call provider APIs or synchronize escalation policies back to those platforms.')
      );
      var alertProviders=[{id:'datadog',name:'Datadog',detail:'Monitor alerts, transitions, and recovery events.'},{id:'grafana',name:'Grafana',detail:'Alert rule firing and resolved notifications.'},{id:'splunk',name:'Splunk',detail:'Saved search and alert action notifications.'},{id:'sentry',name:'Sentry',detail:'Issue creation, updates, and resolution events.'}];
      var alertPanel=el('section',{class:'integration-hub-section monitoring-alert-section'},
        el('div',{class:'integration-hub-heading'},el('div',{},el('span',{class:'itsm-kicker'},'05 · MONITORING & OBSERVABILITY'),el('h3',{},'Monitoring alerts'),el('p',{class:'m'},'Turn incoming alerts into deduplicated EffDesk incidents and keep their status synchronized as alerts recover.'))),
        el('div',{class:'integration-providers-grid'},alertProviders.map(function(p){
          var connection=integrationsAlertConnections.filter(function(x){return x.provider===p.id&&x.active;})[0];
          var revealed=integrationsAlertProvider===p.id&&integrationsAlertSecret;
          return el('article',{class:'integration-provider-card integration-provider-'+p.id},
            el('div',{class:'integration-provider-top'},integrationLogo(p.name,p.id),el('div',{class:'integration-provider-title'},el('h3',{},p.name),el('p',{class:'m'},p.detail)),el('span',{class:'integration-status '+(connection?'is-connected':'is-disconnected')},connection?'Connected':'Not connected')),
            el('p',{class:'integration-provider-description'},connection?'Alert endpoint active. Last delivery: '+(connection.last_at?ago(connection.last_at):'Waiting for first alert')+(connection.last_status?' · '+connection.last_status:''):'Create a private endpoint and configure '+p.name+' to send alert webhooks to it.'),
            revealed?el('div',{class:'integration-channel-editor'},el('strong',{},'Copy this endpoint now. It contains the one-time secret.'),el('input',{type:'text',readonly:true,value:root.location.origin+'/api/integrations/alerts/'+p.id+'/'+integrationsAlertSecret,'aria-label':p.name+' alert webhook endpoint',onclick:function(e){e.currentTarget.select();}}),el('p',{class:'m'},'Treat the complete URL as a password. It will not be shown again; revoke this endpoint to rotate it.'),el('button',{type:'button',class:'btn l sm',onclick:function(){integrationsAlertSecret='';integrationsAlertProvider='';draw();}},'Done')):null,
            el('div',{class:'integration-provider-foot'},el('span',{class:'integration-provider-meta'},connection?'Tenant-scoped alert webhook':'One-time secret URL · JSON events'),
              connection?el('button',{type:'button',class:'btn l sm',onclick:function(){if(!root.confirm('Revoke the '+p.name+' alert endpoint? New alerts will be rejected.'))return;api('monitoring-alert-revoke',{id:connection.id}).then(function(r){if(!r.ok)return say(r.body.error||'Could not revoke alert endpoint.',true);say(p.name+' alert endpoint revoked.');loadIntegrations();});}},'Revoke endpoint'):
              el('button',{type:'button',class:'btn',onclick:function(e){var b=e.currentTarget,input=main.querySelector('#monitoring-alert-name-'+p.id),name=input&&input.value.trim()||p.name;b.disabled=true;api('monitoring-alert-create',{provider:p.id,name:name}).then(function(r){b.disabled=false;if(!r.ok)return say(r.body.error||'Could not create alert endpoint.',true);integrationsAlertSecret=r.body.secret||'';integrationsAlertProvider=p.id;say(p.name+' alert endpoint created. Copy its URL now.');loadIntegrations();}).catch(function(){b.disabled=false;say('Could not create alert endpoint.',true);});}},'Generate endpoint')),
            !connection?el('input',{type:'text',maxlength:'100',placeholder:p.name+' connection name','aria-label':p.name+' connection name',id:'monitoring-alert-name-'+p.id}):null
          );
        })),
        el('p',{class:'integration-provider-meta'},'Incoming alerts are deduplicated by provider alert identity and delivery. Firing alerts create incidents; acknowledgements update them; recovery/resolution marks them solved. This first increment uses a one-time secret URL and does not yet validate provider-specific signatures or call provider APIs.')
      );
      var scimTokenItems=integrationsScimTokens.map(function(t){return el('div',{class:'mitem'},el('span',{class:'grow'},el('strong',{},t.name),el('div',{class:'m'},'Created '+new Date(t.created_at).toLocaleDateString()+' · Last used: '+(t.last_used_at?ago(t.last_used_at):'Never'))),el('button',{type:'button',class:'btn l sm',onclick:function(){if(!root.confirm('Revoke this SCIM token? Identity-provider provisioning using it will stop immediately.'))return;api('scim-token-revoke',{id:t.id}).then(function(r){if(!r.ok)return say(r.body.error||'Could not revoke SCIM token.',true);say('SCIM token revoked.');loadIntegrations();});}},'Revoke'));});
      var scimPanel=el('section',{class:'integration-hub-section scim-provisioning-section'},
        el('div',{class:'integration-hub-heading'},el('div',{},el('span',{class:'itsm-kicker'},'06 · IDENTITY LIFECYCLE'),el('h3',{},'SCIM 2.0 user provisioning'),el('p',{class:'m'},'Connect Microsoft Entra ID, Okta, or Google Workspace using a tenant-specific bearer token. Provisioning creates or links users, assigns the standard Member role, and deprovisions only this workspace membership.'),el('div',{class:'integration-identity-providers'},el('div',{class:'integration-identity-chip'},integrationLogo('Microsoft Entra ID','entra'),el('span',{},'Microsoft Entra ID')),el('div',{class:'integration-identity-chip'},integrationLogo('Okta','okta'),el('span',{},'Okta')),el('div',{class:'integration-identity-chip'},integrationLogo('Google Workspace','googleworkspace'),el('span',{},'Google Workspace'))))),
        has('sso')?el('div',{class:'integration-scim-card'},
          integrationsScimSecret?el('div',{class:'integration-channel-editor'},el('strong',{},'Copy this token now — it will not be shown again.'),el('input',{type:'text',readonly:true,value:integrationsScimSecret,'aria-label':'New SCIM bearer token',onclick:function(e){e.currentTarget.select();}}),el('p',{class:'m'},'Paste it into your identity provider’s SCIM bearer-token field, then close this message.'),el('button',{type:'button',class:'btn l sm',onclick:function(){integrationsScimSecret='';draw();}},'Done')):null,
          el('div',{class:'bar'},el('input',{type:'text',maxlength:'80',placeholder:'Token name, e.g. Entra ID production','aria-label':'SCIM token name',id:'scim-token-name'}),el('button',{type:'button',class:'btn',onclick:function(e){var b=e.currentTarget,input=main.querySelector('#scim-token-name');if(!input||!input.value.trim())return say('Enter a name for this SCIM token.',true);b.disabled=true;api('scim-token-create',{name:input.value.trim()}).then(function(r){b.disabled=false;if(!r.ok)return say(r.body.error||'Could not create SCIM token.',true);integrationsScimSecret=r.body.secret||'';say('SCIM token created. Copy it now; it will not be shown again.');loadIntegrations();}).catch(function(){b.disabled=false;say('Could not create SCIM token.',true);});}},'＋ Create token')),
          scimTokenItems.length?el('div',{class:'integration-channel-list'},scimTokenItems):el('p',{class:'m'},'No SCIM tokens have been created for this workspace.'),
          el('p',{class:'integration-provider-meta'},'SCIM base URL: '+root.location.origin+'/api/scim/v2 · Resource: Users · OIDC single sign-on remains a separate authentication flow.')
        ):lock('sso')
      );
      var channelList=hookRows.filter(function(h){return ['slack','cliq','teams'].indexOf(h.kind||'json')>=0;});
      var channelItems=channelList.map(function(h){var label=({slack:'Slack',cliq:'Zoho Cliq',teams:'Microsoft Teams'})[h.kind];return el('div',{class:'mitem'},el('span',{class:'grow'},el('strong',{},label+' channel'),el('div',{class:'m'},h.events.join(' · ')+' · Last delivery: '+(h.last_status||'not yet sent')+(h.last_at?' · '+ago(h.last_at):''))),el('button',{type:'button',class:'btn l sm',onclick:function(){if(!root.confirm('Remove this '+label+' destination?'))return;api('webhook-delete',{id:h.id}).then(function(r){if(!r.ok)return say(r.body.error||'Could not remove destination.',true);say(label+' destination removed.');loadIntegrations();});}},'Disconnect'));});
      var planned=[
        ['Identity & access','Microsoft Entra ID','Okta','Google Workspace'],
        ['Developer tools','Azure DevOps'],
        ['Endpoint & cloud','Microsoft Intune','Jamf','AWS','Microsoft Azure'],
        ['CRM & automation','Salesforce','HubSpot','Zapier','Make','n8n'],
        ['Security','Microsoft Defender','CrowdStrike']
      ];
      return el('div',{class:'page wide integrations-desk-page'},
        el('div',{class:'itsm-page-head'},el('div',{},el('span',{class:'itsm-kicker'},'WORKSPACE CONNECTIONS'),el('h2',{},'External integrations'),el('p',{class:'m'},'Manage communication channels, engineering tools, and connected services for this workspace.'))),
        integrationsLoading?el('p',{class:'m'},'Loading workspace connections…'):
          el('div',{class:'integration-hub'},
            el('section',{class:'integration-hub-section'},el('div',{class:'integration-hub-heading'},el('div',{},el('span',{class:'itsm-kicker'},'01 · COMMUNICATIONS'),el('h3',{},'Team notifications'),el('p',{class:'m'},'Send ticket and customer activity into the channels your team already uses.'))),el('div',{class:'integration-providers-grid'},comms.map(communicationCard)),channelItems.length?el('div',{class:'integration-channel-list'},channelItems):null),
            el('section',{class:'integration-hub-section'},el('div',{class:'integration-hub-heading'},el('div',{},el('span',{class:'itsm-kicker'},'02 · ISSUE TRACKING'),el('h3',{},'Engineering work'),el('p',{class:'m'},'Keep support tickets and engineering issues synchronized in both directions.'))),el('div',{class:'integration-providers-grid'},providers.map(issueCard))),
            el('section',{class:'integration-hub-section'},el('div',{class:'integration-hub-heading'},el('div',{},el('span',{class:'itsm-kicker'},'03 · DEVELOPER TOOLS'),el('h3',{},'Engineering platforms'),el('p',{class:'m'},'Connect GitHub and GitLab using credentials owned by this workspace. Tokens are encrypted at rest and can be tested or revoked here.'))),el('div',{class:'integration-providers-grid'},[developerCard('github'),developerCard('gitlab')])),
            incidentPanel,
            alertPanel,
            scimPanel,
             el('section',{class:'integration-hub-section'},el('div',{class:'integration-hub-heading'},el('div',{},el('span',{class:'itsm-kicker'},'07 · INTEGRATION CATALOG'),el('h3',{},'Expand your stack'),el('p',{class:'m'},'Additional provider adapters are being added to the shared integration framework. Planned entries are clearly marked and cannot be connected yet.'))),
              planned.map(function(group){return el('div',{class:'integration-catalog-group'},el('h4',{},group[0]),el('div',{class:'integration-catalog-list'},group.slice(1).map(function(name){var key=({ 'Microsoft Entra ID':'entra','Google Workspace':'googleworkspace','PagerDuty':'pagerduty','Rootly':'rootly','FireHydrant':'firehydrant','Datadog':'datadog','Grafana':'grafana','Splunk':'splunk','Sentry':'sentry','Microsoft Intune':'intune','Jamf':'jamf','AWS':'aws','Microsoft Azure':'azure','Azure DevOps':'azuredevops','Salesforce':'salesforce','HubSpot':'hubspot','Zapier':'zapier','Make':'make','n8n':'n8n','Microsoft Defender':'microsoftdefender','CrowdStrike':'crowdstrike'})[name]||'';return el('div',{class:'integration-catalog-item'},integrationLogo(name,key),el('span',{class:'integration-catalog-name'},name),el('small',{},'Planned'));})));})
            )
          ),
        el('p',{class:'m'},'All connections and notification destinations belong to this workspace. Credentials and activity remain isolated from other customer organizations.')
      );
    }
    function loadConfigurationItems(){
      closePanes();ciOpen=true;ciRows=null;ciDetail=null;ciSelected=0;ciEditing=null;ciLoading=true;draw();
      return Promise.all([api('itsm-ci-list',{limit:500}),api('itsm-services-list'),api('itsm-ci-vendors-list'),api('itsm-ci-contracts-list'),api('itsm-ci-licenses-list'),api('itsm-ci-warranty-report',{days:90}),api('itsm-ci-discovery-status'),api('itsm-ci-agent-list'),api('itsm-ci-license-reconciliation'),api('itsm-ci-ownership-report'),api('itsm-ci-compliance-list'),api('itsm-ci-compliance-evaluate')]).then(function(rs){
        ciLoading=false;
        if(!rs[0].ok||!rs[1].ok){ciRows=[];ciServices=[];say((!rs[0].ok?rs[0].body.error:rs[1].body.error)||'Could not load assets.',true);}
        else{ciRows=rs[0].body.items||[];ciServices=rs[1].body.services||[];ciVendors=rs[2].ok?(rs[2].body.vendors||[]):[];ciContracts=rs[3].ok?(rs[3].body.contracts||[]):[];ciLicenses=rs[4].ok?(rs[4].body.licenses||[]):[];ciWarranty=rs[5].ok?(rs[5].body.items||[]):[];ciDiscoveryStatus=rs[6].ok?rs[6].body:null;ciDiscoveryAgents=rs[7].ok?(rs[7].body.agents||[]):[];ciDiscoverySoftware=rs[7].ok?(rs[7].body.softwareItems||[]):[];ciLicenseReconciliation=rs[8].ok?(rs[8].body.licenses||[]):[];ciOwnershipReport=rs[9].ok?rs[9].body:null;ciCompliancePolicies=rs[10].ok?(rs[10].body.policies||[]):[];ciComplianceEvaluation=rs[11].ok?rs[11].body:null;}
        draw();
      });
    }
    function openConfigurationItem(id){
      ciSelected=Number(id)||0;ciEditing=null;ciDetail=null;draw();
      return api('itsm-ci-get',{id:ciSelected}).then(function(r){
        if(!r.ok){ciSelected=0;say(r.body.error||'Could not load configuration item.',true);return;}
        ciDetail=r.body;draw();
      });
    }
    function configurationItemsPane(){
      var rows=ciRows||[],active=rows.filter(function(x){return ['in_use','in_repair'].indexOf(x.lifecycle)>=0;}).length;
      var critical=rows.filter(function(x){return x.criticality==='critical'||x.criticality==='high';}).length;
      var warranty=rows.filter(function(x){return x.warranty_expires_at&&new Date(x.warranty_expires_at+'T00:00:00')>=new Date()&&new Date(x.warranty_expires_at+'T00:00:00')<new Date(Date.now()+90*86400000);}).length;
      var stats=el('div',{class:'stats itsm-stats'},
        el('div',{class:'stat'},el('div',{class:'sv'},String(rows.length)),el('div',{class:'sl'},'Configuration items')),
        el('div',{class:'stat'},el('div',{class:'sv'},String(active)),el('div',{class:'sl'},'In use / repair')),
        el('div',{class:'stat'},el('div',{class:'sv'},String(critical)),el('div',{class:'sl'},'High criticality')),
        el('div',{class:'stat'},el('div',{class:'sv'},String(warranty)),el('div',{class:'sl'},'Warranty due in 90 days')));
      var list=el('div',{class:'itsm-table-wrap'});
      if(ciLoading)list.appendChild(el('p',{class:'m'},'Loading configuration items…'));
      else if(!rows.length)list.appendChild(el('div',{class:'itsm-detail-empty'},el('h3',{},'No assets or configuration items yet'),el('p',{class:'m'},'Start with laptops, servers, applications and other components. You can connect them to business services and map dependencies.')));
      else{
        var tbl=el('table',{class:'itsm-table'});
        tbl.appendChild(el('thead',{},el('tr',{},['Asset tag','Configuration item','Type','Lifecycle','Criticality','Business service','Source','Operating system','Compliance','Dependencies'].map(function(x){return el('th',{},x);}))));
        var body=el('tbody');
        rows.forEach(function(x){var tr0=el('tr',{class:ciSelected===Number(x.id)?'selected':'',tabindex:'0',role:'button','aria-label':'Open '+x.name,onclick:function(){openConfigurationItem(x.id);}});
          [x.asset_tag||'—',el('strong',{},x.name),cap(x.ci_type),cap(x.lifecycle),el('span',{class:'itsm-severity '+String(x.criticality||'medium').toLowerCase()},cap(x.criticality)),x.service_name||'—',x.discovery_source?cap(x.discovery_source):'Manual',x.operating_system?(x.operating_system+' '+(x.os_version||'')):'—',x.compliance_state?cap(x.compliance_state):'—',String(x.relationship_count||0)].forEach(function(v){tr0.appendChild(el('td',{},v));});
          body.appendChild(tr0);
        });tbl.appendChild(body);list.appendChild(tbl);
      }
      var detail=el('div',{class:'pcard itsm-detail-empty'},el('h3',{},'Select a configuration item'),el('p',{class:'m'},'Review ownership, lifecycle, service association, dependencies and linked work.'));
      var item=ciEditing||(ciDetail&&ciDetail.item);
      if(item){
        var isNew=!item.id,field=function(label,value,type,max){var x=el(type==='textarea'?'textarea':'input',{ 'aria-label':label, ...(type==='textarea'?{rows:'3'}:{type:type||'text'}),maxlength:String(max||240)});x.value=value||'';return x;};
        var name=field('Name',item.name),tag=field('Asset tag',item.asset_tag||item.assetTag),desc=field('Description',item.description,'textarea',5000);
        var type=sel('Configuration item type',item.ci_type||item.ciType||'hardware',[['hardware','Hardware'],['software','Software'],['application','Application'],['database','Database'],['network','Network'],['cloud_resource','Cloud resource'],['service','Service'],['other','Other']],function(){});
        var life=sel('Lifecycle',item.lifecycle||'in_use',[['planned','Planned'],['in_use','In use'],['in_repair','In repair'],['retired','Retired'],['disposed','Disposed']],function(){});
        var crit=sel('Criticality',item.criticality||'medium',[['low','Low'],['medium','Medium'],['high','High'],['critical','Critical']],function(){});
        var manufacturer=field('Manufacturer',item.manufacturer),model=field('Model',item.model),serial=field('Serial number',item.serial_number||item.serialNumber),location=field('Location',item.location);
        var purchase=field('Purchase date',item.purchase_date||item.purchaseDate,'date'),warranty=field('Warranty expiry',item.warranty_expires_at||item.warrantyExpiresAt,'date');
        var owner=sel('Owner',item.owner_id||item.ownerId||'', [['','Unassigned']].concat(agents.filter(function(a){return a.role!=='light';}).map(function(a){return [a.id,a.name||a.email];})),function(){});
        var service=sel('Business service',String(item.business_service_id||item.businessServiceId||''),[['','No service']].concat(ciServices.map(function(x){return [String(x.id),x.name];})),function(){});
        var vendor=sel('Vendor',String(item.vendor_id||item.vendorId||''),[['','No vendor']].concat(ciVendors.map(function(x){return [String(x.id),x.name];})),function(){});
        var contract=sel('Contract',String(item.contract_id||item.contractId||''),[['','No contract']].concat(ciContracts.map(function(x){return [String(x.id),x.name];})),function(){});
        var save=el('button',{type:'button',class:'btn',onclick:function(){
          api('itsm-ci-save',{id:item.id,assetTag:tag.value,name:name.value,description:desc.value,ciType:type.value,lifecycle:life.value,criticality:crit.value,manufacturer:manufacturer.value,model:model.value,serialNumber:serial.value,location:location.value,ownerId:owner.value,businessServiceId:service.value,vendorId:vendor.value,contractId:contract.value,purchaseDate:purchase.value,warrantyExpiresAt:warranty.value}).then(function(r){
            if(!r.ok)return say(r.body.error||'Could not save configuration item.',true);
            say('Configuration item saved.');ciEditing=null;return loadConfigurationItems().then(function(){return openConfigurationItem(r.body.item.id);});
          });
        }},'Save configuration item');
        detail=el('div',{class:'pcard'},el('div',{class:'bar'},el('div',{},el('span',{class:'itsm-kicker'},isNew?'NEW ASSET':'CONFIGURATION ITEM'),el('h3',{},isNew?'Add asset or CI':item.name)),el('span',{class:'grow'}),el('button',{type:'button',class:'btn l sm',onclick:function(){ciEditing=null;ciDetail=null;ciSelected=0;draw();}},'Close')),
          el('div',{class:'problem-form-grid'},el('label',{},el('span',{},'Name'),name),el('label',{},el('span',{},'Asset tag'),tag),el('label',{},el('span',{},'Type'),type),el('label',{},el('span',{},'Lifecycle'),life),el('label',{},el('span',{},'Criticality'),crit),el('label',{},el('span',{},'Owner'),owner),el('label',{},el('span',{},'Business service'),service),el('label',{},el('span',{},'Vendor'),vendor),el('label',{},el('span',{},'Contract'),contract),el('label',{},el('span',{},'Manufacturer'),manufacturer),el('label',{},el('span',{},'Model'),model),el('label',{},el('span',{},'Serial number'),serial),el('label',{},el('span',{},'Location'),location),el('label',{},el('span',{},'Purchase date'),purchase),el('label',{},el('span',{},'Warranty expiry'),warranty)),
          el('div',{class:'problem-form-section'},el('h4',{},'Description'),desc),el('div',{class:'itsm-save-row'},save));
        if(!isNew&&item.discovery_source==='intune')detail.appendChild(el('div',{class:'pcard'},el('h4',{},'Microsoft Intune discovery'),el('p',{class:'m'},'Source: Microsoft Intune · '+cap(item.discovery_status||'current')),el('p',{class:'m'},'Operating system: '+[item.operating_system,item.os_version].filter(Boolean).join(' ')+' · Compliance: '+(item.compliance_state||'Unknown')),el('p',{class:'m'},'Last seen: '+(item.discovery_last_seen_at?new Date(item.discovery_last_seen_at).toLocaleString():'Not available'))));
        if(!isNew&&ciDetail){
          var target=sel('Related CI','',[['','Choose a configuration item']].concat(rows.filter(function(x){return Number(x.id)!==Number(item.id);}).map(function(x){return [String(x.id),x.name];})),function(){});
          var rel=sel('Relationship','depends_on',[['depends_on','Depends on'],['runs_on','Runs on'],['hosted_on','Hosted on'],['connects_to','Connects to'],['managed_by','Managed by']],function(){});
          var relBox=el('div',{class:'pcard'},el('h4',{},'Service map relationships'),el('p',{class:'m'},'Create a directed relationship from this item to another configuration item.'),el('div',{class:'bar'},target,rel,el('button',{type:'button',class:'btn sm',onclick:function(){if(!target.value)return say('Choose a related configuration item.',true);api('itsm-ci-relationship-save',{sourceCiId:item.id,targetCiId:target.value,relationship:rel.value}).then(function(r){if(!r.ok)return say(r.body.error,true);openConfigurationItem(item.id);});}},'Add relationship')));
          (ciDetail.relationships||[]).forEach(function(x){relBox.appendChild(el('p',{class:'m'},x.source_name+' — '+cap(x.relationship)+' → '+x.target_name));});
          var rt=sel('Record type','ticket',[['ticket','Ticket'],['problem','Problem'],['change','Change']],function(){}),rid=field('Record ID','','number',12);
          var linkBox=el('div',{class:'pcard'},el('h4',{},'Linked work'),el('p',{class:'m'},'Associate this CI with existing tickets, problems or change requests in this workspace.'),el('div',{class:'bar'},rt,rid,el('button',{type:'button',class:'btn sm',onclick:function(){api('itsm-ci-record-link',{ciId:item.id,recordType:rt.value,recordId:rid.value}).then(function(r){if(!r.ok)return say(r.body.error,true);openConfigurationItem(item.id);});}},'Link record')));
          (ciDetail.tickets||[]).forEach(function(x){linkBox.appendChild(el('p',{class:'m'},'Ticket #'+x.number+' · '+x.subject+' · '+cap(x.status)));});
          (ciDetail.problems||[]).forEach(function(x){linkBox.appendChild(el('p',{class:'m'},'Problem #'+x.id+' · '+x.title+' · '+cap(x.status)));});
          (ciDetail.changes||[]).forEach(function(x){linkBox.appendChild(el('p',{class:'m'},'Change CHG-'+x.id+' · '+x.title+' · '+cap(x.status)));});
          detail.appendChild(relBox);detail.appendChild(linkBox);
          if((ciDetail.events||[]).length){var hist=el('div',{class:'problem-history'},el('h4',{},'CI activity'));ciDetail.events.forEach(function(e){hist.appendChild(el('div',{class:'problem-history-item'},el('strong',{},e.actor_name||'System'),el('span',{class:'m'},e.detail),el('small',{},ago(e.created_at))));});detail.appendChild(hist);}
        }
      }
      var lifecycle=el('section',{class:'pcard'},el('div',{class:'itsm-card-head'},el('div',{},el('h3',{},'Procurement & lifecycle'),el('p',{class:'m'},'Manage suppliers, commercial agreements, software entitlements and upcoming warranty dates.'))));
      var actions=el('div',{class:'itsm-toolbar'});
      var exportBtn=el('button',{type:'button',class:'btn l sm',onclick:function(){api('itsm-ci-export-csv').then(function(r){if(!r.ok)return say(r.body.error||'Could not export assets.',true);saveFile(r.body.filename||'effdesk-assets.csv',r.body.csv||'','text/csv;charset=utf-8');say('Asset CSV exported.');});}},'Export CSV');
      if(isAdmin)actions.appendChild(exportBtn);
      if(isAdmin){var importInput=el('input',{type:'file',accept:'.csv,text/csv','aria-label':'Import asset CSV',style:'max-width:190px'});importInput.addEventListener('change',function(){var file=importInput.files&&importInput.files[0];if(!file)return;if(file.size>400000)return say('CSV must be smaller than 400 KB.',true);var reader=new root.FileReader();reader.onload=function(){api('itsm-ci-import-csv',{csv:String(reader.result||'')}).then(function(r){if(!r.ok)return say(r.body.error||'Could not import assets.',true);say('Import complete: '+r.body.imported+' created, '+r.body.updated+' updated, '+r.body.failed+' skipped.');loadConfigurationItems();});};reader.onerror=function(){say('Could not read that CSV file.',true);};reader.readAsText(file);importInput.value='';});actions.appendChild(importInput);}
      var refreshLife=el('button',{type:'button',class:'btn l sm',onclick:loadConfigurationItems},'Refresh lifecycle');
      actions.appendChild(refreshLife);lifecycle.appendChild(actions);
      var tabBar=el('div',{class:'itsm-toolbar'});
      [['vendors','Vendors ('+ciVendors.length+')'],['contracts','Contracts ('+ciContracts.length+')'],['licenses','Software licenses ('+ciLicenses.length+')'],['warranty','Warranty alerts ('+ciWarranty.length+')'],['license-reconcile','License reconciliation'],['ownership','Asset ownership'],['compliance','Compliance policies'],['discovery','Automated discovery']].forEach(function(t){tabBar.appendChild(el('button',{type:'button',class:'btn l sm'+(ciLifecycleOpen===t[0]?' active':''),onclick:function(){ciLifecycleOpen=t[0];draw();}},t[1]));});
      lifecycle.appendChild(tabBar);
      var table=el('div',{class:'itsm-table-wrap'});
      function simpleTable(headers,values){var t=el('table',{class:'itsm-table'});t.appendChild(el('thead',{},el('tr',{},headers.map(function(x){return el('th',{},x);})))) ;var b=el('tbody');values.forEach(function(row){var tr=el('tr');row.forEach(function(v){tr.appendChild(el('td',{},v==null||v===''?'—':String(v)));});b.appendChild(tr);});t.appendChild(b);return t;}
      if(ciLifecycleOpen==='vendors'){
        table.appendChild(simpleTable(['Vendor','Support email','Website','Contracts','Licenses'],ciVendors.map(function(v){return [v.name,v.support_email,v.website,v.contract_count,v.license_count];})));
        if(isAdmin){var vn=el('input',{placeholder:'Vendor name','aria-label':'Vendor name',maxlength:'180'}),ve=el('input',{placeholder:'Support email','aria-label':'Vendor support email',type:'email'}),vw=el('input',{placeholder:'Website','aria-label':'Vendor website'});table.appendChild(el('div',{class:'bar'},vn,ve,vw,el('button',{type:'button',class:'btn sm',onclick:function(){if(!vn.value.trim())return say('Enter a vendor name.',true);api('itsm-ci-vendor-save',{name:vn.value,supportEmail:ve.value,website:vw.value}).then(function(r){if(!r.ok)return say(r.body.error,true);say('Vendor saved.');loadConfigurationItems();});}},'Add vendor')));}
      }else if(ciLifecycleOpen==='contracts'){
        table.appendChild(simpleTable(['Contract','Vendor','Type','Status','Start','End','Renewal'],ciContracts.map(function(x){return [x.name,x.vendor_name,cap(x.contract_type),cap(x.status),x.starts_on,x.ends_on,x.auto_renew?'Auto-renew':'Manual'];})));
        if(isAdmin){var cn=el('input',{placeholder:'Contract name','aria-label':'Contract name'}),cv=sel('Vendor','',[['','No vendor']].concat(ciVendors.map(function(v){return [String(v.id),v.name];})),function(){}),ct=el('input',{placeholder:'Contract number','aria-label':'Contract number'}),cs=el('input',{type:'date','aria-label':'Contract start date'}),ce=el('input',{type:'date','aria-label':'Contract end date'});table.appendChild(el('div',{class:'bar'},cn,cv,ct,cs,ce,el('button',{type:'button',class:'btn sm',onclick:function(){if(!cn.value.trim())return say('Enter a contract name.',true);api('itsm-ci-contract-save',{name:cn.value,vendorId:cv.value,contractNumber:ct.value,startsOn:cs.value,endsOn:ce.value}).then(function(r){if(!r.ok)return say(r.body.error,true);say('Contract saved.');loadConfigurationItems();});}},'Add contract')));}
      }else if(ciLifecycleOpen==='licenses'){
        table.appendChild(simpleTable(['Software','Publisher','Vendor','License type','Seats','Available','Status','Renewal / end'],ciLicenses.map(function(x){return [x.product_name,x.publisher,x.vendor_name,cap(x.license_type),x.seats_purchased,x.seats_available,cap(x.status),x.renewal_date||x.ends_on];})));
        if(isAdmin){var ln=el('input',{placeholder:'Software product','aria-label':'Software product'}),lv=sel('Vendor','',[['','No vendor']].concat(ciVendors.map(function(v){return [String(v.id),v.name];})),function(){}),lc=sel('Contract','',[['','No contract']].concat(ciContracts.map(function(v){return [String(v.id),v.name];})),function(){}),lp=el('input',{type:'number',min:'0',value:'1','aria-label':'Purchased seats'}),la=el('input',{type:'number',min:'0',value:'0','aria-label':'Assigned seats'}),le=el('input',{type:'date','aria-label':'License end date'});table.appendChild(el('div',{class:'bar'},ln,lv,lc,lp,la,le,el('button',{type:'button',class:'btn sm',onclick:function(){if(!ln.value.trim())return say('Enter a software product.',true);api('itsm-ci-license-save',{productName:ln.value,vendorId:lv.value,contractId:lc.value,seatsPurchased:lp.value,seatsAssigned:la.value,endsOn:le.value}).then(function(r){if(!r.ok)return say(r.body.error,true);say('Software license saved.');loadConfigurationItems();});}},'Add license')));}
      }else if(ciLifecycleOpen==='license-reconcile'){
        var reconciliation=ciLicenseReconciliation;
        table.appendChild(simpleTable(['Licensed product','Purchased seats','Observed devices','Potential overage','Unused seats','Status'],reconciliation.map(function(x){return [x.product_name,x.seats_purchased,x.discovered_devices,x.potential_overage,x.unused_seats,x.expired?'Expired':x.potential_overage?'Review overage':'Within entitlement'];})));
        var licensePick=sel('License','',[['','Choose a license']].concat(ciLicenses.map(function(x){return [String(x.id),x.product_name];})),function(){}),aliasName=el('input',{placeholder:'Discovered software name / alias','aria-label':'Discovered software alias'});
        if(isAdmin)table.appendChild(el('div',{class:'bar'},licensePick,aliasName,el('button',{type:'button',class:'btn sm',onclick:function(){if(!licensePick.value||!aliasName.value.trim())return say('Choose a license and enter a discovered software name.',true);api('itsm-ci-license-alias-save',{licenseId:licensePick.value,softwareName:aliasName.value}).then(function(r){if(!r.ok)return say(r.body.error||'Could not save software mapping.',true);say('Software alias mapped to license.');loadConfigurationItems();});}},'Map software to license')));
        table.appendChild(el('p',{class:'m'},'Observed devices are distinct enrolled endpoints reporting an exact software-name match or an administrator-defined alias. Treat overages as review signals: shared devices, suites and per-user licensing may require manual interpretation.'));
      }else if(ciLifecycleOpen==='ownership'){
        var own=ciOwnershipReport||{summary:{total:0,assigned:0,unassigned:0},items:[]};
        table.appendChild(el('div',{class:'stats itsm-stats'},el('div',{class:'stat'},el('div',{class:'sv'},String(own.summary.total||0)),el('div',{class:'sl'},'Assets')),el('div',{class:'stat'},el('div',{class:'sv'},String(own.summary.assigned||0)),el('div',{class:'sl'},'Assigned')),el('div',{class:'stat'},el('div',{class:'sv'},String(own.summary.unassigned||0)),el('div',{class:'sl'},'Unassigned'))));
        table.appendChild(simpleTable(['Owner','Email','Assigned assets'],(own.owners||[]).map(function(x){return [x.name,x.email,x.assetCount];})));table.appendChild(simpleTable(['Asset','Type','Current owner','Owner email'],(own.items||[]).map(function(x){return [x.name,cap(x.ci_type),x.owner_name||'Unassigned',x.owner_email||'—'];})));
        if(isAdmin&&(own.items||[]).length){var assetPick=sel('Asset','',[['','Choose asset']].concat(own.items.map(function(x){return [String(x.id),x.name];})),function(){}),ownerPick=sel('Assign owner','',[['','Unassigned']].concat(agents.filter(function(a){return a.role!=='light';}).map(function(a){return [a.id,a.name||a.email];})),function(){});table.appendChild(el('div',{class:'bar'},assetPick,ownerPick,el('button',{type:'button',class:'btn sm',onclick:function(){if(!assetPick.value)return say('Choose an asset.',true);api('itsm-ci-owner-assign',{assetIds:[assetPick.value],ownerId:ownerPick.value||null}).then(function(r){if(!r.ok)return say(r.body.error||'Could not assign asset owner.',true);say('Asset owner updated.');loadConfigurationItems();});}},'Save ownership')));}
        table.appendChild(el('p',{class:'m'},'Owner assignment is workspace-scoped and limited to current workspace members. Use the asset detail editor for individual updates, or this view to review ownership coverage.'));
      }else if(ciLifecycleOpen==='compliance'){
        var ceval=ciComplianceEvaluation||{policies:0,assets:0,passed:0,failed:0,results:[]};
        table.appendChild(el('div',{class:'stats itsm-stats'},el('div',{class:'stat'},el('div',{class:'sv'},String(ceval.policies||0)),el('div',{class:'sl'},'Enabled policies')),el('div',{class:'stat'},el('div',{class:'sv'},String(ceval.passed||0)),el('div',{class:'sl'},'Assets passing')),el('div',{class:'stat'},el('div',{class:'sv'},String(ceval.failed||0)),el('div',{class:'sl'},'Assets failing'))));
        table.appendChild(simpleTable(['Policy','Severity','Enabled','Rules'],ciCompliancePolicies.map(function(x){return [x.name,cap(x.severity),x.enabled?'Yes':'No',Object.keys(x.rules||{}).filter(function(k){return x.rules[k]===true||x.rules[k]!=null;}).join(', ')||'—'];})));if(isAdmin)ciCompliancePolicies.forEach(function(p){table.appendChild(el('div',{class:'bar'},el('span',{},p.name+' · '+(p.enabled?'Enabled':'Disabled')),el('span',{class:'grow'}),el('button',{type:'button',class:'btn l sm',onclick:function(){api('itsm-ci-compliance-save',{id:p.id,name:p.name,description:p.description,severity:p.severity,enabled:!p.enabled,rules:p.rules}).then(function(r){if(!r.ok)return say(r.body.error||'Could not update policy.',true);say('Policy '+(p.enabled?'disabled':'enabled')+'.');loadConfigurationItems();});}},p.enabled?'Disable':'Enable')));});
        if(isAdmin){var pn=el('input',{placeholder:'Policy name','aria-label':'Policy name'}),pd=el('input',{placeholder:'Description (optional)','aria-label':'Policy description'}),ps=sel('Severity','high',[['low','Low'],['medium','Medium'],['high','High'],['critical','Critical']],function(){}),ro=el('input',{type:'checkbox'}),rtag=el('input',{type:'checkbox'}),rser=el('input',{type:'checkbox'}),rdisc=el('input',{type:'checkbox'}),rw=el('input',{type:'checkbox'}),age=el('input',{type:'number',min:'1',max:'3650',placeholder:'Max discovery age (days)'});table.appendChild(el('div',{class:'pcard'},el('h4',{},'Create compliance policy'),el('div',{class:'problem-form-grid'},pn,pd,ps,el('label',{},ro,'Require asset owner'),el('label',{},rtag,'Require asset tag'),el('label',{},rser,'Require serial number'),el('label',{},rdisc,'Require managed discovery'),el('label',{},rw,'Require current warranty'),el('label',{},'Maximum discovery age (days)',age)),el('button',{type:'button',class:'btn sm',onclick:function(){if(!pn.value.trim())return say('Enter a policy name.',true);api('itsm-ci-compliance-save',{name:pn.value,description:pd.value,severity:ps.value,rules:{requireOwner:ro.checked,requireAssetTag:rtag.checked,requireSerial:rser.checked,requireDiscovery:rdisc.checked,requireWarranty:rw.checked,maxDiscoveryAgeDays:age.value?Number(age.value):null}}).then(function(r){if(!r.ok)return say(r.body.error||'Could not save policy.',true);say('Compliance policy saved.');loadConfigurationItems();});}},'Save policy')));}
        table.appendChild(el('button',{type:'button',class:'btn l sm',onclick:function(){api('itsm-ci-compliance-evaluate').then(function(r){if(!r.ok)return say(r.body.error||'Could not evaluate policies.',true);ciComplianceEvaluation=r.body;draw();});}},'Evaluate compliance now'));
        table.appendChild(simpleTable(['Asset','Result','Failed policies','Findings'],(ceval.results||[]).filter(function(x){return x.status==='failed';}).map(function(x){return [x.name,'Failed',x.failedPolicies,x.issues.map(function(p){return p.policyName+': '+p.issues.join(' ');}).join(' · ')];})));
      }else if(ciLifecycleOpen==='warranty'){
        table.appendChild(simpleTable(['Asset','Asset tag','Warranty expires','Days remaining','Criticality'],ciWarranty.map(function(x){return [x.name,x.asset_tag,x.warranty_expires_at,x.days_remaining,x.criticality];})));
        if(!ciWarranty.length)table.appendChild(el('p',{class:'m'},'No active assets have warranties expiring within the next 90 days.'));
      }else if(ciLifecycleOpen==='discovery'){
        var ds=ciDiscoveryStatus||{},connected=!!ds.configured;
        var activeAgentCount=ciDiscoveryAgents.filter(function(a){return !a.revoked_at&&new Date(a.expires_at)>new Date();}).length;
        var agentCard=el('div',{class:'pcard'},el('div',{class:'bar'},el('div',{},el('h4',{},'EffDesk endpoint and network discovery'),el('p',{class:'m'},'Subscription-free Windows, macOS, Linux and authorized SNMPv3 inventory.')) ,el('span',{class:'grow'}),el('span',{class:'itsm-severity low'},activeAgentCount+' active')));
        agentCard.appendChild(el('p',{class:'m'},'Windows uses the native PowerShell agent; macOS and Linux use osquery; network devices use an explicitly scoped SNMPv3 authPriv poller. Endpoint agents send read-only hardware/software snapshots, and the network poller reads only system-identification MIB values. No Microsoft subscription or Entra app is required.'));
        if(ciNewAgentToken){
          var isWindowsAgent=ciNewAgentProvider==='windows_agent',isSnmpAgent=ciNewAgentProvider==='snmp_agent';
          var scriptUrl=(root.location&&root.location.origin||'https://app.effdesk.com')+(isWindowsAgent?'/agents/windows/effdesk-discovery.ps1':isSnmpAgent?'/agents/snmp/effdesk-snmp-discovery.py':'/agents/osquery/effdesk-osquery-discovery.py');
          agentCard.appendChild(el('div',{class:'pcard'},el('h4',{},'Enrollment token — shown once'),el('p',{class:'m'},'Copy this token now. EffDesk stores only its hash and cannot display it again. If it is lost, revoke this agent and create a replacement.'),el('textarea',{rows:'3',readonly:true,style:'width:100%;font-family:monospace'},ciNewAgentToken),el('p',{class:'m'},'Download the agent: ',el('a',{href:scriptUrl,download:isWindowsAgent?'effdesk-discovery.ps1':isSnmpAgent?'effdesk-snmp-discovery.py':'effdesk-osquery-discovery.py'},isWindowsAgent?'effdesk-discovery.ps1':isSnmpAgent?'effdesk-snmp-discovery.py':'effdesk-osquery-discovery.py')),el('p',{class:'m'},isWindowsAgent?'Run this command in PowerShell on the target Windows device:':isSnmpAgent?'Install Python 3.9+ and pysnmp 7.x on a customer-managed poller with access to the approved network ranges. Keep the SNMPv3 credential JSON and enrollment token in separate chmod-600 files:':'Install osquery and Python 3.8+ first, then run this command on the target Mac or Linux device:'),el('textarea',{rows:'3',readonly:true,style:'width:100%;font-family:monospace'},ciNewAgentCommand),el('div',{class:'bar'},el('button',{type:'button',class:'btn sm',onclick:function(){var text=ciNewAgentToken+'\n'+ciNewAgentCommand;if(root.navigator&&root.navigator.clipboard&&root.navigator.clipboard.writeText)root.navigator.clipboard.writeText(text).then(function(){say('Token and command copied.');},function(){say('Select and copy the token and command manually.');});else say('Select and copy the token and command manually.');}},'Copy token + command'),el('button',{type:'button',class:'btn l sm',onclick:function(){ciNewAgentToken='';ciNewAgentCommand='';draw();}},'Close'))));
        }
        function createDiscoveryAgent(provider){
          var defaultName=provider==='windows_agent'?'Windows device':provider==='osquery_agent'?'macOS / Linux device':'SNMPv3 network poller';
          var n=root.prompt('Name this discovery agent:',defaultName);
          if(!n||!n.trim())return;
          var targets='';
          if(provider==='snmp_agent'){targets=root.prompt('Enter customer-approved private CIDR/IP targets (for example 10.20.0.0/24):','192.168.1.0/24');if(!targets||!targets.trim())return;}
          api('itsm-ci-agent-create',{name:n.trim(),provider:provider,allowedNetworks:provider==='snmp_agent'?[targets.trim()]:[]}).then(function(r){
            if(!r.ok)return say(r.body.error||'Could not create discovery agent.',true);
            ciNewAgentToken=r.body.token;ciNewAgentProvider=provider;ciNewSnmpTargets=targets;
            var origin=(root.location&&root.location.origin||'https://app.effdesk.com'),apiUrl=origin+(provider==='snmp_agent'?'/api/cmdb-snmp-agent':'/api/cmdb-agent');
            ciNewAgentCommand=provider==='windows_agent'
              ? 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\\effdesk-discovery.ps1 -EnrollmentToken "'+ciNewAgentToken+'" -InstallScheduledTask -ApiUrl "'+apiUrl+'"'
              : provider==='osquery_agent'
                ? 'python3 effdesk-osquery-discovery.py --token "'+ciNewAgentToken+'" --api-url "'+apiUrl+'"'
                : 'python3 effdesk-snmp-discovery.py --targets "'+targets.trim()+'" --credentials-file /etc/effdesk/snmpv3.json --token-file /etc/effdesk/snmp-enrollment-token --api-url "'+apiUrl+'"';
            loadDiscoveryAgentRows();
          });
        }
        if(isAdmin)agentCard.appendChild(el('div',{class:'bar'},el('button',{type:'button',class:'btn sm',disabled:!!ciNewAgentToken,onclick:function(){createDiscoveryAgent('windows_agent');}},'＋ Windows agent'),el('button',{type:'button',class:'btn sm',disabled:!!ciNewAgentToken,onclick:function(){createDiscoveryAgent('osquery_agent');}},'＋ macOS / Linux agent'),el('button',{type:'button',class:'btn sm',disabled:!!ciNewAgentToken,onclick:function(){createDiscoveryAgent('snmp_agent');}},'＋ SNMPv3 network poller')));
        function loadDiscoveryAgentRows(){api('itsm-ci-agent-list').then(function(r){if(r.ok){ciDiscoveryAgents=r.body.agents||[];ciDiscoverySoftware=r.body.softwareItems||[];draw();}});}
        if(ciDiscoveryAgents.length){
          ciDiscoveryAgents.forEach(function(a){if(a.last_sync_error)agentCard.appendChild(el('p',{class:'m'},a.name+': '+a.last_sync_error));});
          agentCard.appendChild(simpleTable(['Agent','Provider','Device / count','OS / last network scan','Last seen','Inventory count','Status'],ciDiscoveryAgents.map(function(a){return [a.name,a.provider==='osquery_agent'?'osquery':a.provider==='snmp_agent'?'SNMPv3':'Native Windows',a.provider==='snmp_agent'?(a.network_device_count||0)+' network devices':a.hostname||'Not yet reported',a.provider==='snmp_agent'?(a.last_network_scan_at?ago(a.last_network_scan_at):'—'):(a.os_version||'—'),a.last_seen_at?ago(a.last_seen_at):'Never',a.provider==='snmp_agent'?(a.network_device_count||0):(a.software_count||0),a.revoked_at?'Revoked':new Date(a.expires_at)<new Date()?'Expired':a.last_sync_status==='failed'?'Sync failed':!a.last_seen_at?'Awaiting check-in':Date.now()-new Date(a.last_seen_at).getTime()>86400000?'Stale':a.last_sync_status==='success'?'Healthy':'Awaiting check-in'];})));
          if(isAdmin)ciDiscoveryAgents.forEach(function(a){if(!a.revoked_at&&new Date(a.expires_at)>new Date())agentCard.appendChild(el('div',{class:'bar'},el('span',{class:'m'},a.name+' · '+a.id.slice(0,8)),el('span',{class:'grow'}),el('button',{type:'button',class:'btn l sm',onclick:function(){if(!root.confirm('Revoke this discovery agent? Its next check-in will be rejected.'))return;api('itsm-ci-agent-revoke',{id:a.id}).then(function(r){if(!r.ok)return say(r.body.error||'Could not revoke agent.',true);say('Discovery agent revoked.');loadDiscoveryAgentRows();});}},'Revoke')));});
        }else agentCard.appendChild(el('p',{class:'m'},'No endpoint agents have been enrolled in this workspace yet.'));
        table.appendChild(agentCard);
        var softwareCount=ciDiscoveryAgents.reduce(function(n,a){return n+(Number(a.software_count)||0);},0);
        table.appendChild(el('p',{class:'m'},'Discovery agents: '+ciDiscoveryAgents.length+' enrolled · '+softwareCount+' endpoint software entries. SNMPv3 pollers report network-device inventory separately.'));
        if(ciDiscoverySoftware.length){table.appendChild(el('h4',{},'Discovered endpoint software'));table.appendChild(simpleTable(['Application','Publisher','Version','Device','Last seen'],ciDiscoverySoftware.map(function(x){return [x.name,x.publisher,x.version,x.hostname||'—',x.last_seen_at?ago(x.last_seen_at):'—'];})));}

        table.appendChild(el('div',{class:'pcard'},el('div',{class:'bar'},el('div',{},el('h4',{},'Microsoft Intune discovery'),el('p',{class:'m'},connected?'Connected to Entra tenant '+ds.tenantId:'Connect your Microsoft Entra tenant to discover managed devices automatically.')),el('span',{class:'grow'}),el('span',{class:'itsm-severity '+(connected?'low':'medium')},connected?'Connected':'Not connected')),
          el('p',{class:'m'},'EffDesk reads managed-device inventory only. It does not change device settings, retire devices or write back to Microsoft.'),
          connected?el('div',{class:'bar'},el('span',{class:'m'},'Last sync: '+(ds.lastSyncAt?new Date(ds.lastSyncAt).toLocaleString():'Never')),el('span',{class:'m'},'Current: '+(ds.assets&&ds.assets.current||0)),el('span',{class:'m'},'Missing: '+(ds.assets&&ds.assets.missing||0)),isAdmin?el('button',{type:'button',class:'btn sm',onclick:function(){api('itsm-ci-discovery-sync').then(function(r){if(!r.ok)return say(r.body.error||'Discovery sync failed.',true);say('Intune sync complete: '+r.body.discovered+' devices found, '+r.body.created+' created and '+r.body.updated+' updated.');loadConfigurationItems();});}},'Sync now'):null,isAdmin?el('button',{type:'button',class:'btn l sm',onclick:function(){if(!root.confirm('Disconnect Microsoft Intune? Discovered assets will remain in the CMDB.'))return;api('itsm-ci-discovery-disconnect').then(function(r){if(!r.ok)return say(r.body.error||'Could not disconnect Intune.',true);say('Intune disconnected. Existing discovered assets were retained.');loadConfigurationItems();});}},'Disconnect'):null):
          (isAdmin?el('div',{class:'bar'},(function(){var tenant=el('input',{type:'text',placeholder:'Entra tenant ID or domain','aria-label':'Microsoft Entra tenant ID or domain',style:'min-width:280px'});var connect=el('button',{type:'button',class:'btn sm',onclick:function(){if(!tenant.value.trim())return say('Enter your Microsoft Entra tenant ID or verified domain.',true);api('itsm-ci-discovery-start',{tenantId:tenant.value.trim()}).then(function(r){if(!r.ok)return say(r.body.error||'Could not start Microsoft authorization.',true);root.location.assign(r.body.url);});}},'Connect Microsoft Intune');return el('div',{class:'bar'},tenant,connect);})()):el('p',{class:'m'},'Only workspace owners and admins can connect Microsoft Intune.')),
          ds.lastSyncError?el('p',{class:'itsm-severity high'},'Last sync error: '+ds.lastSyncError):null));
        if(ds.runs&&ds.runs.length)table.appendChild(simpleTable(['Started','Status','Devices','Created','Updated','Missing','Error'],ds.runs.map(function(x){return [x.started_at?new Date(x.started_at).toLocaleString():'—',cap(x.status),x.discovered,x.created,x.updated,x.marked_missing,x.error||''];})));
        if(!connected)table.appendChild(el('p',{class:'m'},'Requires an EffDesk Microsoft OAuth app and an Entra administrator to grant the requested delegated DeviceManagementManagedDevices.Read.All permission.'));
      }else table.appendChild(el('p',{class:'m'},'Choose a lifecycle area to review procurement records or upcoming warranty expirations.'));
      lifecycle.appendChild(table);
      return el('div',{class:'page wide itsm-page'},el('div',{class:'itsm-page-head'},el('div',{},el('span',{class:'itsm-kicker'},'IT OPERATIONS'),el('h2',{},'Assets & CMDB'),el('p',{class:'m'},'Track hardware and software assets, map technical dependencies and connect configuration items to service work.')),el('div',{class:'itsm-head-actions'},el('span',{class:'itsm-plan-pill'},'PRO'),el('button',{type:'button',class:'btn',onclick:function(){ciEditing={};ciDetail=null;ciSelected=0;draw();}},'＋ Add asset / CI'),el('button',{type:'button',class:'btn l',onclick:loadConfigurationItems},'Refresh'))),stats,lifecycle,el('div',{class:'itsm-layout'},el('div',{class:'itsm-main-col'},list),el('div',{class:'itsm-detail-col'},detail)));
    }
    function loadProblems() {
      closePanes(); problemsOpen=true; problemRows=null; problemDetail=null; problemSelected=0; problemCreating=false; problemLoading=true; draw();
      return api('itsm-problem-list',{limit:200,status:problemStatus}).then(function(r){
        problemLoading=false; if(!r.ok){problemRows=[];say(r.body.error||'Could not load problems.',true);}else problemRows=r.body.problems||[];draw();
      });
    }
    function openProblem(id) {
      problemSelected=Number(id)||0;problemCreating=false;problemDetail=null;draw();
      return api('itsm-problem-get',{id:problemSelected}).then(function(r){
        if(!r.ok){problemSelected=0;say(r.body.error||'Could not load problem.',true);return;}
        problemDetail=r.body;draw();
      });
    }
    function problemsPane() {
      var rows=problemRows||[], active=rows.filter(function(x){return ['open','investigating','known_error'].indexOf(x.status)>=0;}).length;
      var known=rows.filter(function(x){return x.known_error;}).length, p1=rows.filter(function(x){return x.priority==='P1';}).length;
      var stats=el('div',{class:'stats itsm-stats'},
        el('div',{class:'stat'},el('div',{class:'sv'},String(rows.length)),el('div',{class:'sl'},'Problems')),
        el('div',{class:'stat'},el('div',{class:'sv'},String(active)),el('div',{class:'sl'},'Active')),
        el('div',{class:'stat'},el('div',{class:'sv'},String(known)),el('div',{class:'sl'},'Known errors')),
        el('div',{class:'stat'},el('div',{class:'sv'},String(p1)),el('div',{class:'sl'},'P1 priority')));
      var statusFilter=el('select',{'aria-label':'Filter problems by status'});
      [['','All statuses'],['open','Open'],['investigating','Investigating'],['known_error','Known error'],['resolved','Resolved'],['closed','Closed']].forEach(function(x){var o=el('option',{value:x[0]},x[1]);o.selected=x[0]===problemStatus;statusFilter.appendChild(o);});
      statusFilter.addEventListener('change',function(){problemStatus=statusFilter.value;problemRows=null;problemLoading=true;draw();api('itsm-problem-list',{limit:200,status:problemStatus}).then(function(r){problemLoading=false;problemRows=r.ok?(r.body.problems||[]):[];if(!r.ok)say(r.body.error||'Could not load problems.',true);draw();});});
      var list=el('div',{class:'itsm-table-wrap'});
      if(problemLoading)list.appendChild(el('p',{class:'m'},'Loading problems…'));
      else if(!rows.length)list.appendChild(el('div',{class:'itsm-detail-empty'},el('h3',{},'No problem records yet'),el('p',{class:'m'},'Create a problem to investigate recurring or high-impact incidents and document a lasting fix.')));
      else {
        var tbl=el('table',{class:'itsm-table problem-table'});
        tbl.appendChild(el('thead',{},el('tr',{},['Priority','Problem','Status','Incidents','Owner','Updated'].map(function(x){return el('th',{},x);}))));
        var body=el('tbody');
        rows.forEach(function(p){
          var tr=el('tr',{class:problemSelected===Number(p.id)?'selected':'',tabindex:'0',role:'button','aria-label':'Open problem '+p.title});
          tr.appendChild(el('td',{},el('span',{class:'itsm-severity '+String(p.priority||'P3').toLowerCase()},p.priority||'P3')));
          tr.appendChild(el('td',{},el('strong',{},p.title),el('span',{class:'itsm-subline'},'#PRB-'+p.id+(p.known_error?' · Known error':''))));
          tr.appendChild(el('td',{},el('span',{class:'badge s-'+(p.status==='known_error'?'pending':p.status==='resolved'||p.status==='closed'?'solved':'open')},cap(p.status.replace('_',' ')))));
          tr.appendChild(el('td',{},String(p.incident_count||0)+(p.active_incident_count?' · '+p.active_incident_count+' active':'')));
          tr.appendChild(el('td',{},p.owner_name||p.owner_email||'Unassigned'));
          tr.appendChild(el('td',{},ago(p.updated_at)));
          var choose=function(){openProblem(p.id);};tr.addEventListener('click',choose);tr.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();choose();}});body.appendChild(tr);
        });
        tbl.appendChild(body);list.appendChild(tbl);
      }
      var listCard=el('section',{class:'pcard itsm-list-card'},
        el('div',{class:'itsm-card-head'},el('div',{},el('h3',{},'Problem register'),el('p',{class:'m'},'Find recurring incidents, understand root causes and track permanent fixes.')),
          el('div',{class:'itsm-toolbar'},statusFilter,el('button',{type:'button',class:'btn l sm',onclick:loadProblems},'Refresh'))),list);
      var detail=el('section',{class:'pcard itsm-detail-card problem-detail-card'});
      var p=problemDetail&&problemDetail.problem;
      if(!problemCreating&&!problemSelected)detail.appendChild(el('div',{class:'itsm-detail-empty'},el('span',{class:'itsm-empty-icon'},'⌁'),el('h3',{},'Problem investigation'),el('p',{class:'m'},'Select a problem or create a new record to document root cause, workaround, known errors and affected incidents.')));
      else if(problemSelected&&!p)detail.appendChild(el('p',{class:'m'},'Loading problem details…'));
      else {
        p=p||{title:'',description:'',status:'open',priority:'P3',known_error:false,root_cause:'',workaround:'',resolution:'',owner_id:''};
        var title=el('input',{type:'text',maxlength:'180',placeholder:'Problem title','aria-label':'Problem title',value:p.title||''});
        var description=el('textarea',{rows:'3',maxlength:'5000',placeholder:'Describe the recurring issue, symptoms and scope…','aria-label':'Problem description'});description.value=p.description||'';
        var status=el('select',{'aria-label':'Problem status'});
        [['open','Open'],['investigating','Investigating'],['known_error','Known error'],['resolved','Resolved'],['closed','Closed']].forEach(function(x){status.appendChild(el('option',{value:x[0]},x[1]));});status.value=p.status||'open';
        var priority=el('select',{'aria-label':'Problem priority'});
        [['P1','P1 · Critical'],['P2','P2 · High'],['P3','P3 · Moderate'],['P4','P4 · Low']].forEach(function(x){priority.appendChild(el('option',{value:x[0]},x[1]));});priority.value=p.priority||'P3';
        var owner=el('select',{'aria-label':'Problem owner'});owner.appendChild(el('option',{value:''},'Unassigned'));
        agents.forEach(function(a){if(a.role!=='light')owner.appendChild(el('option',{value:a.id},a.name||a.email));});owner.value=p.owner_id||'';
        var known=el('input',{type:'checkbox','aria-label':'Mark as known error'});known.checked=!!p.known_error;
        var rootCause=el('textarea',{rows:'3',maxlength:'5000',placeholder:'Document the underlying technical or process cause…','aria-label':'Root cause'});rootCause.value=p.root_cause||'';
        var workaround=el('textarea',{rows:'3',maxlength:'5000',placeholder:'Document a safe temporary workaround…','aria-label':'Workaround'});workaround.value=p.workaround||'';
        var resolution=el('textarea',{rows:'3',maxlength:'5000',placeholder:'Document the permanent fix and verification…','aria-label':'Resolution'});resolution.value=p.resolution||'';
        var linked=el('input',{type:'text',placeholder:'Incident ticket numbers, separated by commas','aria-label':'Linked incident numbers',value:(problemDetail&&problemDetail.incidents||[]).map(function(x){return x.number;}).join(', ')});
        var save=el('button',{type:'button',class:'btn',onclick:function(){
          if(!title.value.trim())return say('Give the problem a title.',true);
          var numbers=linked.value.split(',').map(function(x){return Number(x.trim());}).filter(function(x){return Number.isSafeInteger(x)&&x>0;});
          api('itsm-problem-save',{id:problemSelected||undefined,title:title.value,description:description.value,status:status.value,priority:priority.value,knownError:known.checked,rootCause:rootCause.value,workaround:workaround.value,resolution:resolution.value,ownerId:owner.value,incidentNumbers:numbers}).then(function(r){
            if(!r.ok)return say(r.body.error||'Could not save problem.',true);
            problemSelected=Number(r.body.problem.id);problemCreating=false;problemDetail=r.body;
            return api('itsm-problem-list',{limit:200,status:problemStatus}).then(function(l){if(l.ok)problemRows=l.body.problems||[];draw();say('Problem saved.');});
          });
        }},problemCreating?'Create problem':'Save problem');
        detail.appendChild(el('div',{class:'itsm-detail-head'},el('div',{},el('span',{class:'itsm-kicker'},problemCreating?'NEW PROBLEM':'PROBLEM #PRB-'+p.id),el('h3',{},problemCreating?'New problem':p.title||'Problem'),el('p',{class:'m'},problemCreating?'Capture the issue once and associate all related incidents.':'Created '+ago(p.created_at)+' · Updated '+ago(p.updated_at))),el('div',{class:'itsm-detail-actions'},problemSelected?el('button',{type:'button',class:'btn l sm',onclick:function(){problemCreating=false;openProblem(problemSelected);}},'Reload'):null)));
        detail.appendChild(el('div',{class:'problem-form-grid'},el('label',{},el('span',{},'Title'),title),el('label',{},el('span',{},'Status'),status),el('label',{},el('span',{},'Priority'),priority),el('label',{},el('span',{},'Problem owner'),owner)));
        detail.appendChild(el('div',{class:'problem-form-section'},el('h4',{},'Description'),description));
        detail.appendChild(el('label',{class:'problem-known-error'},known,el('span',{},el('strong',{},'Known error'),el('small',{},'The root cause is understood or a documented workaround exists.'))));
        detail.appendChild(el('div',{class:'problem-form-section'},el('h4',{},'Root-cause analysis'),rootCause));
        detail.appendChild(el('div',{class:'problem-form-section'},el('h4',{},'Workaround'),workaround));
        detail.appendChild(el('div',{class:'problem-form-section'},el('h4',{},'Permanent resolution'),resolution));
        detail.appendChild(el('div',{class:'problem-form-section'},el('h4',{},'Related incidents'),el('p',{class:'m'},'Link incident ticket numbers from this workspace. Only incident tickets can be linked.'),linked));
        detail.appendChild(el('div',{class:'itsm-save-row'},save));
        if(problemSelected&&problemDetail&&problemDetail.events&&problemDetail.events.length){
          var history=el('div',{class:'problem-history'},el('h4',{},'Problem activity'));
          problemDetail.events.forEach(function(e){history.appendChild(el('div',{class:'problem-history-item'},el('strong',{},e.actor_name||'System'),el('span',{class:'m'},e.detail),el('small',{},ago(e.created_at))));});detail.appendChild(history);
        }
      }
      return el('div',{class:'page wide itsm-page problems-page'},el('div',{class:'itsm-page-head'},el('div',{},el('span',{class:'itsm-kicker'},'SERVICE MANAGEMENT'),el('h2',{},'Problem management'),el('p',{class:'m'},'Move beyond recurring incidents with documented root causes, workarounds and permanent fixes.')),el('div',{class:'itsm-head-actions'},el('span',{class:'itsm-plan-pill'},'PRO'),el('button',{type:'button',class:'btn',onclick:function(){closePanes();problemsOpen=true;problemCreating=true;problemDetail=null;problemSelected=0;draw();}},'＋ New problem'))),stats,el('div',{class:'itsm-layout'},el('div',{class:'itsm-main-col'},listCard),el('div',{class:'itsm-detail-col'},detail)));
    }

    function goHome() { addr(0); closePanes(); home = true; dash = null; dashError = ''; dashLoading = true; var requestId = ++dashRequestSeq; draw(); function load(attempt) { return api('dashboard').then(function (r) { if (requestId !== dashRequestSeq || !home) return; if (!r.ok) throw new Error(r.body && r.body.error || 'The workspace overview could not be loaded.'); dash = r.body; dashError = ''; dashLoading = false; draw(); }).catch(function (err) { if (requestId !== dashRequestSeq || !home) return; if (attempt < 1) return new Promise(function (resolve) { root.setTimeout(resolve, 600); }).then(function () { if (requestId === dashRequestSeq && home) return load(attempt + 1); }); dash = null; dashLoading = false; dashError = 'We could not load the workspace overview. Check your connection and try again.'; console.warn('EffDesk dashboard request failed:', err); draw(); }); } return load(0); }
    function search() { filter.q = qBox.value.trim(); closePanes(); refresh(); }
    qBox.addEventListener('keydown', function (e) { if (e.key === 'Enter') search(); });
    newBtn.addEventListener('click', function () { closePanes(); creating = true; newf = blankNew(); pending = []; draw(); });


    // ── who else is looking at this ticket ──
    function othersText() { if (!others.length) return ''; var names = others.map(function (o) { return o.name || 'Someone'; }), typers = others.filter(function (o) { return o.typing; }).map(function (o) { return o.name || 'Someone'; }); if (typers.length) return (typers.length > 2 ? typers.slice(0, 2).join(', ') + ' and ' + (typers.length - 2) + ' more' : typers.join(' and ')) + (typers.length === 1 ? ' is typing…' : ' are typing…'); return (names.length > 2 ? names.slice(0, 2).join(', ') + ' and ' + (names.length - 2) + ' more' : names.join(' and ')) + (names.length > 1 ? ' are also here' : ' is viewing this conversation'); }
    function paintOthers() { var b = main.querySelector('.collide'); if (!b) return; b.textContent = othersText(); b.hidden = !others.length; b.classList.toggle('typing', others.some(function (o) { return o.typing; })); }
    function presenceTick() {
      if (!current || (doc.visibilityState && doc.visibilityState === 'hidden')) return;
      var n = current.ticket.number;
      api(chatConversationOpen ? 'chat-presence' : 'presence', { number: n, typing: !!(lastComposeInputAt && Date.now() - lastComposeInputAt < 6000) }).then(function (r) { if (!r.ok || !current || current.ticket.number !== n) return; var o = r.body.others || [], sig = JSON.stringify(o); if (sig !== othersSig) { othersSig = sig; others = o; paintOthers(); } });
    }
    root.setInterval(presenceTick, 5000);
    function chatHeartbeatTick() { if (!chatAccess || !chatAvailable || !orgId) return; api('chat-heartbeat', {}).then(function(r){ if ((!r.ok && r.status === 403) || (r.ok && r.body.accepting === false)) { chatAvailable = false; drawMenu(); } }); }
    root.setInterval(chatHeartbeatTick, 30000);
    root.addEventListener('focus', chatHeartbeatTick);
    doc.addEventListener('visibilitychange', function () { if (!doc.visibilityState || doc.visibilityState === 'visible') chatHeartbeatTick(); });
    chatHeartbeatTick();

    // ── a preview of matching tickets under the search box ──
    var qWrap = el('span', { class: 'qwrap' }), qPop = el('div', { class: 'qpop', id: 'qpop', role: 'listbox', 'aria-label': 'Matching tickets' });
    qPop.hidden = true; qBox.parentNode.insertBefore(qWrap, qBox); qWrap.appendChild(qBox); qWrap.appendChild(qPop);
    qBox.setAttribute('role', 'combobox'); qBox.setAttribute('aria-expanded', 'false'); qBox.setAttribute('aria-controls', 'qpop'); qBox.setAttribute('aria-autocomplete', 'list');
    function qClose() { qPop.hidden = true; qItems = []; qSel = -1; qBox.setAttribute('aria-expanded', 'false'); qBox.removeAttribute('aria-activedescendant'); }
    function qPick(i) {
      var item=qItems[i];if(!item)return;qClose();qBox.value='';qBox.blur();
      if(item.kind==='ticket')return open(item.number);
      closePanes();home=false;current=null;creating=false;settings=null;articles=null;report=null;profile=false;
      if(item.kind==='contact')return openContact(item.email);
      if(item.kind==='company'){manage='clients';mEdit={id:item.id,name:item.name,domain:item.domain||'',notes:item.notes||'',shareTickets:item.share_tickets===true};mDetail=true;draw();return;}
      if(item.kind==='agent'){manage='team';agentOpen=item.id;mDetail=true;team=null;draw();return;}
    }
    function qDraw() {
      while(qPop.firstChild)qPop.removeChild(qPop.firstChild);
      if(!qItems.length)qPop.appendChild(el('div',{class:'qnone m'},'No matching tickets, agents, contacts or companies.'));
      var groups=[['ticket','Tickets'],['contact','Contacts'],['company','Companies'],['agent','Agents']];
      groups.forEach(function(g){
        var matches=qItems.map(function(x,i){return {item:x,index:i};}).filter(function(x){return x.item.kind===g[0];});
        if(!matches.length)return;
        qPop.appendChild(el('div',{class:'qgroup-label'},g[1]));
        matches.forEach(function(x){
          var a=x.item,title='',meta='';
          if(a.kind==='ticket'){title='#'+a.number+' '+a.subject;meta=(a.requester_name?a.requester_name+' · ':'')+a.requester_email;}
          else if(a.kind==='contact'){title=a.name||a.email;meta=a.email+(a.company_name?' · '+a.company_name:'');}
          else if(a.kind==='company'){title=a.name;meta=a.domain?'@'+a.domain:'Company';}
          else{title=a.name||a.email;meta=a.email+' · '+a.role;}
          qPop.appendChild(el('button',{type:'button',class:'qi qresult',role:'option',id:'qi'+x.index,'aria-selected':String(x.index===qSel),onmousedown:function(e){e.preventDefault();qPick(x.index);}},el('span',{class:'qresult-icon'},a.kind==='ticket'?'#':a.kind==='contact'?'◉':a.kind==='company'?'▦':'♙'),el('span',{class:'qresult-copy'},el('strong',{},title),el('span',{class:'m'},meta)),a.kind==='ticket'?el('span',{class:'badge s-'+a.status},cap(a.status)):null));
        });
      });
      if(qItems.length)qPop.appendChild(el('div',{class:'qfoot m'},'Select a result · Enter to search tickets · ↑ ↓ to choose'));
      qPop.hidden=false;qBox.setAttribute('aria-expanded','true');
      if(qSel>=0)qBox.setAttribute('aria-activedescendant','qi'+qSel);else qBox.removeAttribute('aria-activedescendant');
    }
    var qTimer = 0;
    qBox.addEventListener('input', function () {
      root.clearTimeout(qTimer); var v = qBox.value.trim(); if (v.length < 2) { qSeq++; return qClose(); }
      qTimer = root.setTimeout(function () { var my = ++qSeq; api('global-search', { q: v }).then(function (r) { if (my !== qSeq || !r.ok) return; var b=r.body;qItems=(b.tickets||[]).map(function(x){return Object.assign({kind:'ticket'},x);}).concat((b.contacts||[]).map(function(x){return Object.assign({kind:'contact'},x);}), (b.companies||[]).map(function(x){return Object.assign({kind:'company'},x);}), (b.agents||[]).map(function(x){return Object.assign({kind:'agent'},x);}));qSel=-1;qDraw(); }); }, 200);
    });
    qBox.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (qPop.hidden || !qItems.length) return; e.preventDefault(); qSel = (qSel + (e.key === 'ArrowDown' ? 1 : -1) + qItems.length + 1) % (qItems.length + 1); if (qSel === qItems.length) qSel = -1; qDraw(); }
      else if (e.key === 'Enter' && qSel >= 0 && !qPop.hidden) { e.preventDefault(); e.stopImmediatePropagation(); qPick(qSel); }
      else if (e.key === 'Escape') { qClose(); }
    }, true);
    qBox.addEventListener('blur', function () { root.setTimeout(qClose, 120); });
    qBox.addEventListener('focus', function () { if (qBox.value.trim().length >= 2 && qItems.length) qDraw(); });

    // ── keyboard shortcuts ──
    var SHORTCUTS = [['/', 'Search tickets'], ['c', 'New ticket'], ['j / k', 'Next / previous ticket in the list'], ['o', 'Open the highlighted ticket'], ['r', 'Reply to the customer'], ['m', 'Write an internal note'], ['g then h', 'Go to Home'], ['g then v', 'Go to All Tickets'], ['Ctrl or ⌘ + Enter', 'Send what you wrote'], ['?', 'Show this list'], ['Esc', 'Close this list or leave the search']];
    var helpEl = null;
    // while a message is on its way the send buttons and the text box are locked, so it cannot go out twice
    function paintSending() { Array.prototype.forEach.call(root.document.querySelectorAll('[data-reply],[data-note],.compose textarea,.split select'), function (n) { if (sending) { n.setAttribute('disabled', 'disabled'); } else { n.removeAttribute('disabled'); } }); var b = root.document.querySelector('[data-reply]'); if (b) { if (sending) { b.setAttribute('data-label', b.textContent); b.textContent = 'Sending…'; } else if (b.getAttribute('data-label')) { b.textContent = b.getAttribute('data-label'); b.removeAttribute('data-label'); } } }
    function closeHelp() { helpOpen = false; if (helpEl && helpEl.parentNode) helpEl.parentNode.removeChild(helpEl); helpEl = null; }
    function showHelp() {
      if (helpOpen) return; helpOpen = true;
      helpEl = el('div', { class: 'khelp-bg', 'data-khelp': '1', onclick: function (e) { if (e.target === helpEl) closeHelp(); } }, el('div', { class: 'khelp', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Keyboard shortcuts' }, el('h2', {}, 'Keyboard shortcuts'),
        el('table', {}, el('tbody', {}, SHORTCUTS.map(function (x) { return el('tr', {}, el('th', { scope: 'row' }, x[0].split(' then ').reduce(function (acc, k, i) { if (i) acc.push(' then '); acc.push(el('kbd', {}, k)); return acc; }, [])), el('td', {}, x[1])); }))),
        el('button', { type: 'button', class: 'btn', 'data-help-close': '1', onclick: closeHelp }, 'Close')));
      doc.body.appendChild(helpEl);
      var cb = helpEl.querySelector('[data-help-close]'); if (cb && cb.focus) cb.focus();
    }
    function kbRows() { return [].slice.call(main.querySelectorAll('tbody tr[tabindex], .tlist tr[tabindex], [data-ticket-row]')); }
    function kbMove(d) { var rows = kbRows(); if (!rows.length) return; kbIndex = Math.max(0, Math.min(rows.length - 1, (kbIndex < 0 ? (d > 0 ? 0 : 0) : kbIndex + d))); rows.forEach(function (r, i) { r.classList.toggle('kb-on', i === kbIndex); }); var r = rows[kbIndex]; if (r && r.scrollIntoView) r.scrollIntoView({ block: 'nearest' }); }
    function focusCompose(m) { if (!current) return; if (mode !== m) { var ta0 = main.querySelector('.compose textarea'); if (ta0) draft = ta0.value; saveTicketDraft(current.ticket.number); mode = m; saveTicketDraft(current.ticket.number); draw(); } var a = main.querySelector('.compose .ed-area') || main.querySelector('.compose textarea'); if (a && a.focus) a.focus(); }
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && helpOpen) { closeHelp(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var t = e.target; if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
      if (helpOpen) return;
      var k = e.key;
      if (pendingG) { pendingG = false; if (k === 'h') { e.preventDefault(); goHome(); } else if (k === 'v') { e.preventDefault(); goViews(); } return; }
      if (k === '?') { e.preventDefault(); showHelp(); }
      else if (k === '/') { e.preventDefault(); qBox.focus(); }
      else if (k === 'c') { e.preventDefault(); newBtn.click(); }
      else if (k === 'g') { pendingG = true; root.setTimeout(function () { pendingG = false; }, 1200); }
      else if (k === 'j') { e.preventDefault(); kbMove(1); }
      else if (k === 'k') { e.preventDefault(); kbMove(-1); }
      else if (k === 'o' || (k === 'Enter' && kbIndex >= 0 && !current)) { var rows = kbRows(); if (!current && rows[kbIndex]) { e.preventDefault(); rows[kbIndex].click(); } }
      else if (k === 'r') { e.preventDefault(); focusCompose('reply'); }
      else if (k === 'm') { e.preventDefault(); focusCompose('note'); }
    });

    // ── the profile menu ──
    function setMenu(on) { menuOpen = on; userBtn.setAttribute('aria-expanded', String(on)); drawMenu(); }
    function drawMenu() {
      while (userMenu.firstChild) userMenu.removeChild(userMenu.firstChild);
      userMenu.hidden = !menuOpen; if (!menuOpen) return;
      userMenu.appendChild(el('div', { class: 'who-line' }, el('strong', {}, meName), el('div', { class: 'm' }, me)));
      userMenu.appendChild(el('button', { type: 'button', role: 'menuitem', 'data-profile': '1', onclick: function () { setMenu(false); closePanes(); profile = true; draw(); } }, 'Profile and themes'));
      userMenu.appendChild(el('button', { type: 'button', role: 'menuitemcheckbox', 'aria-checked': String(myAvail), 'data-availability': '1', onclick: function () { var v = !myAvail; api('availability-set', { available: v }).then(function (r) { if (!r.ok) return say(r.body.error, true); myAvail = v; drawMenu(); say(v ? 'You will get new tickets again.' : 'You are away: new tickets will go to others.'); }); } }, myAvail ? '● Available for new tickets' : '○ Away (no new tickets)'));
      if (has('live_chat') && chatAccess && role !== 'light') userMenu.appendChild(el('button', { type: 'button', role: 'menuitemcheckbox', 'aria-checked': String(chatAvailable), 'data-chat-availability': '1', onclick: function () { var v = !chatAvailable; api('chat-availability-set', { available: v }).then(function (r) { if (!r.ok) return say(r.body.error || 'Could not update Live Chat availability.', true); chatAvailable = r.body.available === true; drawMenu(); say(chatAvailable ? 'You are now accepting live chats.' : 'You are no longer accepting new live chats.'); }); } }, chatAvailable ? '● Accepting live chats' : '○ Not accepting live chats'));
      userMenu.appendChild(el('button', { type: 'button', role: 'menuitem', 'data-shortcuts': '1', onclick: function () { setMenu(false); showHelp(); } }, 'Keyboard shortcuts'));
      var lang = el('label', { class: 'effdesk-language-menu' }, el('span', {}, 'Language'), sel('Language', locale, [['en','English'],['es','Español']], function (v) { locale = v; if (root.EffI18n) root.EffI18n.setLocale(v); persistTicketPrefs(); draw(); }));
      userMenu.appendChild(lang);
      userMenu.appendChild(el('a', { role: 'menuitem', href: '/app.html', 'data-account': '1' }, 'Account and billing'));
      userMenu.appendChild(el('button', { type: 'button', role: 'menuitem', 'data-signout': '1', onclick: function () { post('/api/auth/sign-out', {}).then(function () { nav.go('/'); }); } }, 'Sign out'));
    }
    userBtn.addEventListener('click', function (e) { e.stopPropagation(); setMenu(!menuOpen); });
    doc.addEventListener('click', function (e) { if (menuOpen && !userMenu.contains(e.target)) setMenu(false); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menuOpen) { setMenu(false); userBtn.focus(); } });

    // ── chrome: the rail and the tabs ──
    function drawChrome() {
      var where = aiWorkspaceOpen ? 'ai' : supervisorOpen ? 'supervisor' : (chatLandingOpen || chatInboxOpen || chatConversationOpen) ? 'chat' : integrationsOpen ? 'integrations' : ciOpen ? 'assets' : changesOpen ? 'changes' : problemsOpen ? 'problems' : incidentsOpen ? 'itsm' : approvalInbox ? 'approvals' : home ? 'home' : articles ? 'help' : settings ? 'mail' : manage ? 'manage' : report ? 'reports' : 'tickets';
      var item = function (name, label, data, onclick) { var b = el('button', { type: 'button', class: 'ri', 'aria-label': label, title: label, 'aria-current': String(where === name) }, icon(name)); b.setAttribute(data, '1'); b.addEventListener('click', onclick); return b; };
      while (rail.firstChild) rail.removeChild(rail.firstChild);
      rail.appendChild(el('a', { class: 'logo', href: '/desk.html' + (orgId ? '?org=' + encodeURIComponent(orgId) : ''), 'data-home': '1', 'aria-label': 'Dashboard', title: 'Dashboard', onclick: function (e) { e.preventDefault(); goHome(); } }, el('img', { src: '/brand/mark.svg', alt: '', width: 34, height: 34 })));
      rail.appendChild(item('home', 'Dashboard', 'data-dash', goHome));
      rail.appendChild(item('tickets', 'All Tickets', 'data-nav', goViews));
      if (has('ai_assist') && role !== 'light') rail.appendChild(item('ai', 'EffDesk Intelligence', 'data-ai-workspace', loadAiWorkspace));
      if (has('live_chat') && role !== 'light' && chatAccess) rail.appendChild(item('chat', 'Live Chat', 'data-chat-inbox', loadChatLanding));
      if (has('live_chat') && canSuperviseChat) rail.appendChild(item('supervisor', 'Live Chat supervision', 'data-chat-supervision', loadChatSupervision));
      if (has('request_forms')) rail.appendChild(item('approvals', 'Approvals', 'data-approvals', loadApprovals));
      if (role !== 'light' && has('itsm')) { rail.appendChild(item('itsm', 'Incident management', 'data-itsm', loadItsm)); rail.appendChild(item('problems', 'Problem management', 'data-problems', loadProblems)); rail.appendChild(item('changes', 'Change management', 'data-changes', loadChanges)); }
      if (role !== 'light' && has('itsm')) rail.appendChild(item('assets', 'Assets and CMDB', 'data-assets', loadConfigurationItems));
      if (has('clients')) rail.appendChild(item('contacts', 'Contacts and companies', 'data-contacts', function () { closePanes();home=false;current=null;creating=false;manage='contacts';contactProfile=null;contactRows=null;mDetail=true;draw();loadContacts(); }));
      if (isAdmin || support) rail.appendChild(item('manage', 'Manage the workspace', 'data-manage', function () { closePanes(); manage = 'team'; mEdit = null; draw(); }));
      if (isAdmin) rail.appendChild(item('integrations', 'External integrations', 'data-integrations', loadIntegrations));
      rail.appendChild(item('reports', 'Reports', 'data-reports', loadReport));
      if (isAdmin || support) rail.appendChild(item('mail', 'Email settings', 'data-mail', function () { api('mail-get').then(function (r) { if (!r.ok) return say(r.body.error, true); closePanes(); settings = r.body; draw(); }); }));
      rail.appendChild(item('help', 'Help center', 'data-help', loadArticles));
      rail.appendChild(el('span', { class: 'grow' }));
      rail.appendChild(el('a', { class: 'ri', href: '/app.html', 'aria-label': 'Account', title: 'Account and billing' }, icon('account')));
      while (tabsEl.firstChild) tabsEl.removeChild(tabsEl.firstChild);
      tabsEl.hidden = chatConversationOpen || aiWorkspaceOpen;
      var onViews = !chatInboxOpen && !chatConversationOpen && !integrationsOpen && !home && !approvalInbox && !current && !creating && !settings && !articles && !manage && !profile && !report;
      tabsEl.appendChild(el('button', { type: 'button', role: 'tab', class: 'tab', 'data-home-tab': '1', 'aria-selected': String(home), onclick: goHome }, 'Home'));
      tabsEl.appendChild(el('button', { type: 'button', role: 'tab', class: 'tab', 'data-views': '1', 'aria-selected': String(onViews), onclick: goViews }, 'All Tickets'));
      openTabs.forEach(function (t) {
        var on = !!current && current.ticket.number === t.number;
        tabsEl.appendChild(el('span', { class: 'tab has-x', 'aria-selected': String(on) },
          el('button', { type: 'button', role: 'tab', 'data-tab': String(t.number), 'aria-selected': String(on), onclick: function () { open(t.number, t.isChat === true); } }, 'Conversation #' + t.number + ' ' + t.subject),
          el('button', { type: 'button', class: 'x', 'data-close': String(t.number), 'aria-label': 'Close #' + t.number, onclick: function () { var closingCurrent = !!current && current.ticket.number === t.number; openTabs = openTabs.filter(function (x) { return x.number !== t.number; }); if (closingCurrent) { addr(0); closePanes(); refresh(); } else draw(); } }, '×')));
      });
      while (orgSlot.firstChild) orgSlot.removeChild(orgSlot.firstChild);
      if (orgs.length > 1) orgSlot.appendChild(sel('Organization', orgId, orgs.map(function (o) { return [o.id, o.name]; }), function (v) { orgId = v; sandboxInfo = null; sandboxLoading = false; closePanes(); openTabs = []; ticketTasks = {}; ticketApprovals = {}; approvalRows = null; rules = null; rulesLoading = false; lifecyclePolicy = null; lifecyclePolicyLoading = false; lifecycleQueues = []; rd = null; loadInit().then(refresh); }));
    }

    // ── Views: filters, queues, saved views and the ticket table ──
    function applyFilter(f, columns) { filter = Object.assign({ status: '', assignee: '', q: '', columnFilters: {} }, f); qBox.value = filter.q || ''; if (Array.isArray(columns) && columns.length) ticketColumns = columns.slice(); refresh(); }
    function viewsPane() {
      var n = function (s) { return s === 'active' ? (counts.open || 0) + (counts.pending || 0) + (counts.on_hold || 0) : counts[s]; };
      var flt = function (label, pressed, onclick, count, data) { var b = el('button', { type: 'button', class: 'flt', 'aria-pressed': String(pressed), onclick: onclick }, el('span', {}, label), count != null && count !== '' ? el('span', { class: 'n' }, String(count)) : null); if (data) b.setAttribute(data[0], data[1]); return b; };
      var statusBtns = STATUS.map(function (s) { return flt(s === 'active' ? 'Active' : cap(s), filter.status === s && !filter.queue && !filter.following, function () { filter = { status: s, assignee: filter.assignee || '', q: filter.q || '', columnFilters: Object.assign({}, filter.columnFilters || {}) }; refresh(); }, n(s), ['data-status', s]); });
      statusBtns.push(flt('Assigned to me', filter.assignee === 'me', function () { filter.assignee = filter.assignee === 'me' ? '' : 'me'; refresh(); }, null, ['data-mine', '1']));
      statusBtns.push(flt('Following', filter.following === 'me', function () { filter = { status: '', assignee: '', q: '', following: filter.following === 'me' ? '' : 'me', columnFilters: Object.assign({}, filter.columnFilters || {}) }; refresh(); }, null, ['data-following', '1']));
      if (has('sla')) { statusBtns.push(flt('SLA at risk', filter.sla === 'risk', function () { filter = { status: '', assignee: '', q: '', sla: filter.sla === 'risk' ? '' : 'risk', columnFilters: Object.assign({}, filter.columnFilters || {}) }; refresh(); }, null, ['data-sla-filter', 'risk'])); statusBtns.push(flt('SLA breached', filter.sla === 'breached', function () { filter = { status: '', assignee: '', q: '', sla: filter.sla === 'breached' ? '' : 'breached', columnFilters: Object.assign({}, filter.columnFilters || {}) }; refresh(); }, null, ['data-sla-filter', 'breached'])); }
      var side = el('div', { class: 'side' }, el('h3', {}, 'Tickets'), el('div', { role: 'group', 'aria-label': 'Status' }, statusBtns));
      var favoriteQueues = queues.filter(function (q) { return isFavorite('queues', q.id); });
      var favoriteViews = views.filter(function (v) { return isFavorite('views', v.id); });
      if (favoriteQueues.length || favoriteViews.length) {
        side.appendChild(el('h3', {}, 'Favorites'));
        favoriteQueues.forEach(function (q) { side.appendChild(el('div', { class: 'vrow' }, flt(q.name, String(filter.queue) === String(q.id), function () { filter = { status: filter.status || '', assignee: '', q: '', queue: String(q.id), columnFilters: Object.assign({}, filter.columnFilters || {}) }; refresh(); }, q.active, ['data-favorite-queue', String(q.id)]), favoriteButton('queues', q.id, q.name))); });
        favoriteViews.forEach(function (v) { side.appendChild(el('div', { class: 'vrow' }, flt(v.name + (v.shared ? ' (team)' : ''), false, function () { applyFilter(v.filter, v.columns); }, null, ['data-favorite-view', String(v.id)]), favoriteButton('views', v.id, v.name))); });
      }
      side.appendChild(el('h3', {}, 'Queues'));
      if (!has('queues')) side.appendChild(lock('queues'));
      else if (!queues.length) side.appendChild(el('p', { class: 'm' }, isAdmin ? 'No queues yet. Add some under Manage.' : 'No queues yet.'));
      else { side.appendChild(flt('Unassigned', filter.queue === 'none', function () { filter = { status: filter.status || '', assignee: '', q: '', queue: filter.queue === 'none' ? '' : 'none', columnFilters: Object.assign({}, filter.columnFilters || {}) }; refresh(); }, null, ['data-queue', 'none'])); queues.forEach(function (q) { side.appendChild(el('div', { class: 'vrow' }, flt(q.name, String(filter.queue) === String(q.id), function () { filter = { status: filter.status || '', assignee: '', q: '', queue: String(filter.queue) === String(q.id) ? '' : String(q.id), columnFilters: Object.assign({}, filter.columnFilters || {}) }; refresh(); }, q.active, ['data-queue', String(q.id)]), favoriteButton('queues', q.id, q.name))); }); }
      side.appendChild(el('h3', {}, 'Saved views'));
      if (!has('saved_views')) side.appendChild(lock('saved_views'));
      else {
        views.forEach(function (v) { side.appendChild(el('div', { class: 'vrow' }, flt(v.name + (v.shared ? ' (team)' : ''), false, function () { applyFilter(v.filter, v.columns); }, null, ['data-view', String(v.id)]), favoriteButton('views', v.id, v.name), el('button', { type: 'button', class: 'view-refresh', 'aria-label': 'Refresh the ' + v.name + ' view', 'data-view-refresh': String(v.id), title: 'Refresh this view', onclick: function (e) { e.stopPropagation(); applyFilter(v.filter); say('Refreshing ' + v.name + '…'); } }, '↻'), v.mine || isAdmin ? el('button', { type: 'button', class: 'x', 'aria-label': 'Delete the view ' + v.name, 'data-view-delete': String(v.id), onclick: function () { api('view-delete', { id: v.id }).then(function (r) { if (!r.ok) return noteFrom(r); return loadInit().then(draw); }); } }, '×') : null)); });
        if (savingView) {
          var nm = el('input', { 'aria-label': 'View name', placeholder: 'Name this view', maxlength: '60' }), sh = el('input', { type: 'checkbox', 'aria-label': 'Share with the team' });
          side.appendChild(el('div', { class: 'saveview' }, nm, el('button', { type: 'button', class: 'btn sm', 'data-view-save': '1', onclick: function () { api('view-save', { name: nm.value, shared: sh.checked, filter: filter, columns: ticketColumns }).then(function (r) { if (!r.ok) return noteFrom(r); savingView = false; return loadInit().then(draw); }); } }, 'Save')));
          if (isAdmin) side.appendChild(el('label', { class: 'm' }, sh, ' Share with the team'));
        } else side.appendChild(el('button', { type: 'button', class: 'btn l sm', 'data-view-new': '1', style: 'margin-top:8px', onclick: function () { savingView = true; draw(); } }, 'Save current filters and columns as a view'));
      }
      var viewMeta = ticketViewMeta();
      var name = function (id) { var a = agents.filter(function (x) { return x.id === id; })[0]; return a ? (a.name || a.email) : ''; };
      var pickBox = function (n) { var cb = el('input', { type: 'checkbox', 'aria-label': 'Select #' + n, 'data-pick': String(n) }); cb.checked = !!picked[n]; cb.addEventListener('click', function (e) { e.stopPropagation(); }); cb.addEventListener('change', function () { if (cb.checked) picked[n] = true; else delete picked[n]; draw(); }); return cb; };
      var nPicked = Object.keys(picked).length, bulk = function (patch, label) { return api('bulk', { numbers: Object.keys(picked).map(Number), patch: patch }).then(function (r) { if (!r.ok) return say(r.body.error, true); picked = {}; return refresh().then(function () { say(label + ': ' + r.body.done + ' ticket(s) updated' + (r.body.failed ? ', ' + r.body.failed + ' could not be changed (' + r.body.error + ')' : '') + '.', !!r.body.failed); }); }); };
      var bulkBar = nPicked ? el('div', { class: 'bar bulk', role: 'group', 'aria-label': 'Bulk actions', 'data-bulk': '1' }, el('div', { class: 'bulk-summary' }, el('span', { class: 'bulk-count' }, String(nPicked)), el('span', {}, nPicked === 1 ? 'ticket selected' : 'tickets selected')),
        el('span', { class: 'bulk-divider', 'aria-hidden': 'true' }),
        el('label', { class: 'bulk-control' }, el('span', {}, 'Status'), sel('Set status for the selected tickets', '', [['', 'Choose status…']].concat(statusOpts()), function (v) { if (v) bulk(statusPatch(v), 'Status'); })),
        el('label', { class: 'bulk-control' }, el('span', {}, 'Priority'), sel('Set priority for the selected tickets', '', [['', 'Choose priority…'], ['low', 'Low'], ['normal', 'Normal'], ['high', 'High'], ['urgent', 'Urgent']], function (v) { if (v) bulk({ priority: v }, 'Priority'); })),
        el('label', { class: 'bulk-control' }, el('span', {}, 'Assignee'), sel('Assign the selected tickets', '', [['', 'Choose assignee…'], ['none', 'Nobody']].concat(agents.map(function (a) { return [a.id, a.name || a.email]; })), function (v) { if (v) bulk({ assigneeId: v === 'none' ? null : v }, 'Assignee'); })),
        el('button', { type: 'button', class: 'bulk-clear', onclick: function () { picked = {}; draw(); } }, 'Clear selection')) : null;
      var columnDefs = {
        status: { label: 'Status', cls: 'c-status', cell: function (t) { return el('span', { class: 'badge s-' + t.status, title: t.custom_status_id ? 'Counts as ' + t.status : null }, statusName(t)); } },
        number: { label: 'Ticket', cls: 'num', cell: function (t) { return '#' + t.number; } },
        subject: { label: 'Subject', cls: 'subj', cell: function (t) { var tags = (t.tags || []).map(function (g) { return el('button', { type: 'button', class: 'tag', 'data-tag': g, onclick: function (e) { e.stopPropagation(); filter = { status: '', assignee: '', q: '', tag: g, columnFilters: Object.assign({}, filter.columnFilters || {}) }; refresh(); } }, g); }); var subject = t.has_been_viewed === false ? el('strong', { class: 'ticket-unopened-subject' }, t.subject) : t.subject; return [subject, tags.length ? el('span', { class: 'tagline' }, tags) : null]; } },
        requester: { label: 'Requester', cls: 'c-req', cell: function (t) { return t.requester_name || t.requester_email; } },
        priority: { label: 'Priority', cls: 'c-pri', cell: function (t) { return cap(t.priority); } },
        assignee: { label: 'Assignee', cls: 'c-asg', cell: function (t) { return name(t.assignee_id) || '—'; } },
        sla: { label: 'SLA', cls: 'c-sla', cell: function (t) { return t.sla && t.sla.worst !== 'ok' && t.sla.worst !== 'met' ? el('span', { class: 'sla s-' + t.sla.worst, 'data-sla-row': t.sla.worst }, t.sla.worst === 'breached' ? 'Breached' : t.sla.worst === 'missed' ? 'Missed' : 'At risk') : '—'; } },
        updated: { label: 'Updated', cls: 'when', cell: function (t) { return ago(t.updated_at); } }
      };
      var setColumnFilter = function (key, value) {
        filter.columnFilters = filter.columnFilters || {};
        if (value) filter.columnFilters[key] = value; else delete filter.columnFilters[key];
        root.clearTimeout(columnFilterTimer);
        columnFilterTimer = root.setTimeout(refresh, 300);
      };
      var textColumnFilter = function (key, placeholder, type) {
        var input = el('input', { class: 'column-filter-input', type: type || 'search', 'aria-label': 'Filter ' + key, placeholder: placeholder, value: (filter.columnFilters || {})[key] || '' });
        input.addEventListener('change', function () { setColumnFilter(key, input.value.trim()); });
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); setColumnFilter(key, input.value.trim()); input.blur(); } });
        return input;
      };
      var updatedDateFilter = function (cf) {
        var from = cf.updatedFrom || '', to = cf.updatedTo || '';
        var label = !from && !to ? 'Any date' : from && to ? (from === to ? from : from + ' – ' + to) : from ? 'From ' + from : 'Through ' + to;
        var trigger = el('button', { type: 'button', class: 'updated-date-trigger', 'aria-label': 'Choose updated date or date range', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' },
          el('span', { class: 'calendar-glyph', 'aria-hidden': 'true' }, '▦'), el('span', {}, label), el('span', { class: 'calendar-chevron', 'aria-hidden': 'true' }, '▾'));
        var popup = null, month = new Date(); month.setDate(1);
        var formatDate = function (d) { return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
        var close = function () {
          if (popup && popup.parentNode) popup.parentNode.removeChild(popup);
          popup = null; trigger.setAttribute('aria-expanded','false');
          doc.removeEventListener('pointerdown', outside, true);
        };
        var outside = function (e) { if (popup && !popup.contains(e.target) && !trigger.contains(e.target)) close(); };
        var render = function () {
          popup.replaceChildren();
          var head = el('div', { class: 'updated-calendar-head' },
            el('button', { type: 'button', class: 'updated-calendar-nav', 'aria-label': 'Previous month', onclick: function () { month.setMonth(month.getMonth()-1); render(); } }, '‹'),
            el('strong', {}, 'Select updated date'),
            el('button', { type: 'button', class: 'updated-calendar-nav', 'aria-label': 'Next month', onclick: function () { month.setMonth(month.getMonth()+1); render(); } }, '›'));
          popup.appendChild(head);
          var mode = popup.dataset.mode || 'range';
          var modes = el('div', { class: 'updated-calendar-modes' });
          modes.appendChild(el('button', { type: 'button', class: 'updated-calendar-mode' + (mode==='range'?' active':''), onclick: function () { popup.dataset.mode='range'; render(); } }, 'Date range'));
          modes.appendChild(el('button', { type: 'button', class: 'updated-calendar-mode' + (mode==='single'?' active':''), onclick: function () { popup.dataset.mode='single'; render(); } }, 'Single date'));
          popup.appendChild(modes);
          var months = el('div', { class: 'updated-calendar-months' });
          [0,1].forEach(function (offset) {
            var first = new Date(month.getFullYear(), month.getMonth()+offset, 1);
            var panel = el('div', { class: 'updated-calendar-month' });
            panel.appendChild(el('div', { class: 'updated-calendar-month-title' }, first.toLocaleDateString(undefined,{month:'long',year:'numeric'})));
            var grid = el('div', { class: 'updated-calendar-grid' });
            ['Su','Mo','Tu','We','Th','Fr','Sa'].forEach(function (dayName) { grid.appendChild(el('span',{class:'updated-calendar-weekday'},dayName)); });
            var offsetDay = first.getDay(), days = new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
            for (var blank=0; blank<offsetDay; blank++) grid.appendChild(el('span',{class:'updated-calendar-empty'}));
            for (var day=1; day<=days; day++) {
              var value = formatDate(new Date(first.getFullYear(),first.getMonth(),day));
              var isEndpoint = value===from || value===to;
              var inRange = from && to && value>=from && value<=to;
              var cls = 'updated-calendar-day' + (inRange?' selected':'') + (isEndpoint?' endpoint':'');
              var button = el('button',{type:'button',class:cls,'aria-pressed':String(!!inRange),'aria-label':value},String(day));
              button.addEventListener('click',function(v){return function(){
                if (popup.dataset.mode==='single') { from=v; to=v; }
                else if (!from || (from && to)) { from=v; to=''; }
                else if (v<from) { to=from; from=v; }
                else { to=v; }
                close();
                setColumnFilter('updatedFrom',from);
                setColumnFilter('updatedTo',to);
              };}(value));
              grid.appendChild(button);
            }
            panel.appendChild(grid); months.appendChild(panel);
          });
          popup.appendChild(months);
          var foot = el('div',{class:'updated-calendar-foot'},
            el('span',{class:'updated-calendar-hint'},mode==='single'?'Choose one date':'Choose a start date, then an end date'),
            el('button',{type:'button',class:'updated-calendar-clear',onclick:function(){close();setColumnFilter('updatedFrom','');setColumnFilter('updatedTo','');}},'Clear dates'));
          popup.appendChild(foot);
        };
        trigger.addEventListener('click',function(e){
          e.stopPropagation();
          if (popup) { close(); return; }
          popup=el('div',{class:'updated-calendar-popover',role:'dialog','aria-label':'Filter by updated date'});
          popup.dataset.mode='range'; render();
          var rect=trigger.getBoundingClientRect();
          popup.style.position='fixed'; popup.style.zIndex='10000';
          popup.style.top=Math.max(12,Math.min(rect.bottom+6,root.innerHeight-390))+'px';
          popup.style.left=Math.max(12,Math.min(rect.left,root.innerWidth-590))+'px';
          doc.body.appendChild(popup); trigger.setAttribute('aria-expanded','true');
          doc.addEventListener('pointerdown',outside,true);
        });
        return el('div',{class:'updated-date-filter'},trigger);
      };
      var columnControl = function (key) {
        var cf = filter.columnFilters || {}, opts;
        if (key === 'status') return sel('Filter status', cf.status || '', [['','Any status'],['open','Open'],['pending','Pending'],['on_hold','On hold'],['solved','Solved'],['closed','Closed']], function (v) { setColumnFilter(key, v); });
        if (key === 'priority') return sel('Filter priority', cf.priority || '', [['','Any priority'],['low','Low'],['normal','Normal'],['high','High'],['urgent','Urgent']], function (v) { setColumnFilter(key, v); });
        if (key === 'assignee') return sel('Filter assignee', cf.assignee || '', [['','Any assignee'],['me','Me'],['none','Unassigned']].concat(agents.map(function (a) { return [a.id, a.name || a.email]; })), function (v) { setColumnFilter(key, v); });
        if (key === 'sla') return sel('Filter SLA', cf.sla || '', [['','Any SLA'],['risk','At risk'],['breached','Breached']], function (v) { setColumnFilter(key, v); });
        if (key === 'number') return textColumnFilter('number', '#');
        if (key === 'subject') return textColumnFilter('subject', 'Contains…');
        if (key === 'requester') return textColumnFilter('requester', 'Name or email…');
        if (key === 'updated') return updatedDateFilter(cf);
        return null;
      };
      var shownColumns = ticketColumns.filter(function (k) { return columnDefs[k] && (k !== 'sla' || has('sla')); });
      var rows = list.map(function (t) {
        var unopened = t.has_been_viewed === false;
        var tr = el('tr', { class: 'row' + (unopened ? ' ticket-unopened' : ''), tabindex: '0', 'data-number': String(t.number), 'aria-current': String(!!current && current.ticket.number === t.number), title: unopened ? 'Not yet opened by an agent' : '' });
        if (has('bulk_actions')) tr.appendChild(el('td', { class: 'pick' }, pickBox(t.number)));
        shownColumns.forEach(function (k) { var d = columnDefs[k]; tr.appendChild(el('td', { class: d.cls }, d.cell(t))); });
        tr.addEventListener('click', function () { open(t.number); }); tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') open(t.number); });
        return tr;
      });
      var columnPicker = columnsOpen ? el('div', { class: 'column-picker', role: 'group', 'aria-label': 'Ticket columns' },
        [['status','Status'],['number','Ticket'],['subject','Subject'],['requester','Requester'],['priority','Priority'],['assignee','Assignee'],['sla','SLA'],['updated','Updated']].filter(function (x) { return x[0] !== 'sla' || has('sla'); }).map(function (x) {
          var cb = el('input', { type: 'checkbox', 'aria-label': x[1], 'data-column': x[0] }); cb.checked = ticketColumns.indexOf(x[0]) >= 0;
          cb.addEventListener('change', function () { if (cb.checked) { if (ticketColumns.indexOf(x[0]) < 0) ticketColumns.push(x[0]); } else ticketColumns = ticketColumns.filter(function (k) { return k !== x[0]; }); persistTicketPrefs(); draw(); });
          return el('label', { class: 'chk' }, cb, ' ' + x[1]);
        })) : null;
      return el('div', { class: 'views' }, side, el('div', { class: 'tbl' }, el('div', { class: 'views-head' }, el('div', {}, el('h2', { 'data-ticket-view-title': viewMeta.key }, viewMeta.title), el('p', { class: 'm', 'data-ticket-view-description': '1' }, viewMeta.description)), el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn l sm', 'data-columns-toggle': '1', 'aria-expanded': String(columnsOpen), onclick: function () { columnsOpen = !columnsOpen; draw(); } }, 'Columns'), el('button', { type: 'button', class: 'btn l sm', 'data-list-refresh': '1', onclick: function () { var b = main.querySelector('[data-list-refresh]'); if (b) { b.disabled = true; b.textContent = 'Refreshing…'; } refresh().then(function () { say('Ticket list refreshed.'); }); } }, '↻ Refresh'))), columnPicker, bulkBar, el('table', { class: 'ticket-table' }, el('thead', {}, el('tr', {},
        (has('bulk_actions') ? [el('th', {}, (function () { var all = el('input', { type: 'checkbox', 'aria-label': 'Select all tickets on this page', 'data-pick-all': '1' }); all.checked = list.length > 0 && list.every(function (t) { return picked[t.number]; }); all.addEventListener('change', function () { list.forEach(function (t) { if (all.checked) picked[t.number] = true; else delete picked[t.number]; }); draw(); }); return all; })())] : []).concat(shownColumns.map(function (k) {
          var th = el('th', { class: 'ticket-column-head', draggable: 'true', 'data-column-key': k, title: 'Drag to reorder ' + columnDefs[k].label },
            el('span', { class: 'column-head-label' }, columnDefs[k].label),
            el('span', { class: 'column-drag-handle', 'aria-hidden': 'true' }, '⠿'),
            columnControl(k));
          th.addEventListener('dragstart', function (e) { th.classList.add('dragging'); if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', k); } });
          th.addEventListener('dragend', function () { th.classList.remove('dragging'); [].slice.call(th.parentNode.children).forEach(function (x) { x.classList.remove('drag-over'); }); });
          th.addEventListener('dragover', function (e) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'; th.classList.add('drag-over'); });
          th.addEventListener('dragleave', function () { th.classList.remove('drag-over'); });
          th.addEventListener('drop', function (e) {
            e.preventDefault(); th.classList.remove('drag-over');
            var from = e.dataTransfer && e.dataTransfer.getData('text/plain'), to = k;
            if (!from || from === to || ticketColumns.indexOf(from) < 0 || ticketColumns.indexOf(to) < 0) return;
            var ordered = ticketColumns.filter(function (x) { return columnDefs[x] && (x !== 'sla' || has('sla')); });
            var fromIndex = ordered.indexOf(from), toIndex = ordered.indexOf(to);
            if (fromIndex < 0 || toIndex < 0) return;
            ordered.splice(toIndex, 0, ordered.splice(fromIndex, 1)[0]);
            ticketColumns = ordered.concat(ticketColumns.filter(function (x) { return ordered.indexOf(x) < 0; }));
            persistTicketPrefs(); draw();
          });
          return th;
        }))
      )), el('tbody', {}, rows.length ? rows : [el('tr', { class: 'ticket-empty' }, el('td', { colspan: String(shownColumns.length + (has('bulk_actions') ? 1 : 0)) }, 'No tickets match these filters.'))]))));
    }

    // upload files for a ticket (t) or, while writing a new ticket, before it exists (t = null); they wait as chips until the message is sent
    function uploadFiles(t, list) {
      var draftOwnerNumber = t ? t.number : (newf && newf.lifecycleParentTicketNumber), files = [].slice.call(list || []).slice(0, Math.max(0, 5 - pending.length)), next = Promise.resolve();
      files.forEach(function (f) { next = next.then(function () {
        if (f.size > 5 * 1024 * 1024) return say((f.name || 'That file') + ' is over 5 MB.', true);
        return fetchFn('/api/attachments?org=' + encodeURIComponent(orgId) + (t ? (chatConversationOpen ? '&chat=' + t.number : '&ticket=' + t.number) : '') + '&name=' + encodeURIComponent(f.name || 'file') + '&type=' + encodeURIComponent(f.type || 'application/octet-stream'), { method: 'POST', credentials: 'same-origin', body: f }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) return say(j.error || 'That file could not be uploaded.', true); pending.push(j.attachment); if (draftRequestId) draftRequestId = ''; if (draftOwnerNumber) saveTicketDraft(draftOwnerNumber); }); });
      }); });
      return next.then(function () { if (draftOwnerNumber) saveTicketDraft(draftOwnerNumber); draw(); });
    }
    // pasting a picture (a screenshot, a copied image) into a message attaches it
    function pasteFiles(t) {
      return function (e) {
        var items = (e.clipboardData && e.clipboardData.items) || [], files = [];
        [].slice.call(items).forEach(function (it) { if (it.kind === 'file' && /^image\//.test(it.type)) { var f = it.getAsFile(); if (f) { var ext = (it.type.split('/')[1] || 'png').replace('jpeg', 'jpg'); files.push(new root.File([f], f.name && f.name !== 'image.png' ? f.name : 'pasted-image-' + Date.now() + '.' + ext, { type: it.type })); } } });
        if (!files.length) return; e.preventDefault(); uploadFiles(t, files);
      };
    }
    // a message as page elements (never as HTML): tables, ``` code, --- lines, `code`, **bold** and links. Without the formatter it is plain text.
    function renderBody(text) {
      if (!root.EffFormat) return el('div', { class: 'mt' }, text);
      return root.EffFormat.toDom(doc, text, el('div', { class: 'mt rich' }));
    }
    // Render the sanitized original HTML for inbound email; keep plain text as the source for editing/search.
    function renderMessageBody(message) {
      if (!message.html_body) return renderBody(message.body);
      var box = el('div', { class: 'mt email-html' });
      box.innerHTML = message.html_body;
      return box;
    }
    function htmlPlain(html) {
      var box = doc.createElement('div'); box.innerHTML = String(html || '');
      [].slice.call(box.querySelectorAll('img')).forEach(function (n) { var alt = n.getAttribute('alt') || ''; if (alt) n.parentNode.replaceChild(doc.createTextNode('[' + alt + ']'), n); else n.parentNode.removeChild(n); });
      [].slice.call(box.querySelectorAll('p,div,h1,h2,h3,h4,h5,h6,li,tr,td,th,blockquote,pre,figcaption')).forEach(function (n) { n.appendChild(doc.createTextNode('\n')); });
      [].slice.call(box.querySelectorAll('br')).forEach(function (n) { n.parentNode.replaceChild(doc.createTextNode('\n'), n); });
      return String(box.textContent || '').replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    }
    function htmlEsc(value) { return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;').replace(/'/g, '&#39;'); }
    function uploadHelpImage(file) { return fetchFn('/api/help-assets/image?org=' + encodeURIComponent(orgId), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'That picture could not be uploaded.'); return j.url; }); }); }
    function uploadHelpPdf(file) { return fetchFn('/api/help-assets/pdf?org=' + encodeURIComponent(orgId), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': file.type || 'application/pdf' }, body: file }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'That PDF could not be imported.'); return j; }); }); }
    // a message box with the formatting toolbar; the plain text box inside stays the value, and a pasted picture is attached
    function editor(ta, t) {
      if (!root.EffEditor) return ta;
      try { return root.EffEditor.enhance(doc, ta, { onImages: function (files) { uploadFiles(t, files); } }); } catch (e) { return ta; }
    }
    function picker(t, disabled) {
      var input = el('input', { type: 'file', multiple: 'multiple', 'aria-label': 'Attach files', 'data-attach': '1' }); if (disabled) input.disabled = true;
      input.addEventListener('change', function () { uploadFiles(t, input.files); });
      return el('span', { class: 'attach' }, el('label', { class: 'btn l sm' + (disabled ? ' disabled' : ''), 'aria-disabled': disabled ? 'true' : 'false' }, 'Attach', input), pending.map(function (p) { return el('span', { class: 'chip', 'data-pending': p.id }, p.filename + ' (' + size(p.size) + ') ', el('button', { type: 'button', disabled: disabled ? 'disabled' : undefined, 'aria-label': 'Remove ' + p.filename, onclick: function () { pending = pending.filter(function (x) { return x.id !== p.id; }); if (draftRequestId) draftRequestId = ''; if (t || (newf && newf.lifecycleParentTicketNumber)) saveTicketDraft(t ? t.number : newf.lifecycleParentTicketNumber); api('delete-file', { id: p.id }); draw(); } }, '×')); }));
    }
    var BASE_STATUS = [['open', 'Open'], ['pending', 'Pending'], ['on_hold', 'On hold'], ['solved', 'Solved'], ['closed', 'Closed']];
    // built-in statuses plus the workspace's own (value 'c:<id>'); a ticket's current value is its custom status when it has one
    function statusOpts() { return BASE_STATUS.concat(statuses.map(function (x) { return ['c:' + x.id, x.name]; })); }
    function statusValue(t) { return t.custom_status_id && statuses.some(function (x) { return String(x.id) === String(t.custom_status_id); }) ? 'c:' + t.custom_status_id : t.status; }
    function statusName(t) { var v = statusValue(t); if (v.indexOf('c:') !== 0) return cap(t.status); var x = statuses.filter(function (y) { return 'c:' + y.id === v; })[0]; return x ? x.name : cap(t.status); }
    function statusPatch(v) { return String(v).indexOf('c:') === 0 ? { customStatusId: Number(v.slice(2)) } : { status: v }; }
    function sel(label, value, opts, onchange) { var s = el('select', { 'aria-label': label }, opts.map(function (o) { var op = el('option', { value: o[0] }, o[1]); if (o[0] === value) op.setAttribute('selected', 'selected'); return op; })); s.value = value; s.addEventListener('change', function () { onchange(s.value); }); return s; }
    var prop = function (label, child) { return el('div', { class: 'prop' }, el('div', { class: 'pl' }, label), child); };

    // ── a ticket in three columns ──
    function ticketPane() {
      var t = current.ticket, permanentlyClosed = t.permanently_closed === true, x = current.extras || { followers: [], events: [], sides: [], incidents: [], merged: [] }, body = el('textarea', { 'aria-label': 'Message', placeholder: mode === 'note' ? 'Write an internal note. Only your team sees it.' : 'Write a public reply. The customer is emailed.' });
      body.value = draft; body.disabled = permanentlyClosed && mode === 'reply'; body.addEventListener('input', function () { if (mode === 'reply') lastComposeInputAt = Date.now(); if (draftRequestId && body.value !== draft) draftRequestId = ''; draft = body.value; saveTicketDraft(t.number); }); body.addEventListener('blur', function () { lastComposeInputAt = 0; presenceTick(); }); if (mode === 'reply' && !permanentlyClosed) body.addEventListener('paste', pasteFiles(t));
      var richEditor = root.EffArticleEditor ? root.EffArticleEditor.create(doc, { html: draftHtml || (draft ? '<p>' + htmlEsc(draft).replace(/\n/g, '<br>') + '</p>' : ''), canSource: has('article_import'), canImport: has('article_import'), hideVideo: true, say: say, upload: uploadHelpImage, importPdf: uploadHelpPdf }) : null;
      if (richEditor) { if (mode === 'reply' && !permanentlyClosed) richEditor.area.addEventListener('paste', pasteFiles(t)); if (permanentlyClosed && mode === 'reply') { richEditor.area.setAttribute('contenteditable', 'false'); richEditor.area.setAttribute('aria-disabled', 'true'); richEditor.area.setAttribute('data-permanently-closed', '1'); Array.prototype.forEach.call(richEditor.el.querySelectorAll('button,input,select'), function (control) { control.disabled = true; }); } richEditor.area.addEventListener('input', function () { if (mode === 'reply') lastComposeInputAt = Date.now(); var nextHtml = richEditor.getHtml(), nextBody = htmlPlain(nextHtml); if (draftRequestId && (nextBody !== draft || nextHtml !== draftHtml)) draftRequestId = ''; body.value = nextBody; draft = nextBody; draftHtml = nextHtml; saveTicketDraft(t.number); }); richEditor.area.addEventListener('blur', function () { lastComposeInputAt = 0; presenceTick(); }); }
      var bodyBox = richEditor ? richEditor.el : editor(body, t);
      var resizeHandle = richEditor ? el('div', { class: 'editor-resize-handle', role: 'separator', tabindex: '0', 'aria-orientation': 'horizontal', 'aria-label': 'Resize reply editor', title: 'Drag to resize the reply editor' }) : null;
      if (richEditor) {
        richEditor.area.style.height = replyEditorHeight + 'px';
        richEditor.area.style.minHeight = '0px';
        richEditor.area.style.maxHeight = 'none';
        var resizeTo = function (height) {
          replyEditorHeight = Math.max(0, Math.min(Math.round(root.innerHeight * 0.8), height));
          richEditor.area.style.height = replyEditorHeight + 'px';
          richEditor.area.style.minHeight = '0px';
          richEditor.area.style.overflow = replyEditorHeight === 0 ? 'hidden' : 'auto';
          resizeHandle.setAttribute('aria-valuenow', String(replyEditorHeight));
        };
        resizeHandle.addEventListener('pointerdown', function (e) {
          if (e.button !== 0) return;
          e.preventDefault();
          var startY = e.clientY, startHeight = richEditor.area.getBoundingClientRect().height || replyEditorHeight;
          var move = function (ev) { resizeTo(startHeight - (ev.clientY - startY)); };
          var up = function () {
            doc.removeEventListener('pointermove', move);
            doc.removeEventListener('pointerup', up);
            doc.removeEventListener('pointercancel', up);
            if (resizeHandle.releasePointerCapture && resizeHandle.hasPointerCapture && resizeHandle.hasPointerCapture(e.pointerId)) resizeHandle.releasePointerCapture(e.pointerId);
          };
          if (resizeHandle.setPointerCapture) resizeHandle.setPointerCapture(e.pointerId);
          doc.addEventListener('pointermove', move);
          doc.addEventListener('pointerup', up);
          doc.addEventListener('pointercancel', up);
        });
        resizeHandle.addEventListener('keydown', function (e) {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
          e.preventDefault();
          resizeTo(replyEditorHeight + (e.key === 'ArrowUp' ? 24 : -24));
        });
        resizeHandle.setAttribute('aria-valuemin', '0');
        resizeHandle.setAttribute('aria-valuemax', String(Math.round(root.innerHeight * 0.8)));
        resizeHandle.setAttribute('aria-valuenow', String(replyEditorHeight));
      }
      var loadOlderMessages = function () {
        if (ticketHistoryLoading || !current.messagesPage || !current.messagesPage.hasMore || !current.messagesPage.nextCursor) return;
        var requestedNumber = t.number, cursor = current.messagesPage.nextCursor;
        ticketHistoryLoading = true; draw();
        api('get', { number: requestedNumber, messageLimit: current.messagesPage.limit || 50, messageCursor: cursor }).then(function (r) {
          ticketHistoryLoading = false;
          if (!current || !current.ticket || current.ticket.number !== requestedNumber) { draw(); return; }
          if (!r.ok) return say(r.body.error || 'Could not load older messages.', true);
          var seen = {}; current.messages.forEach(function (m) { seen[String(m.id)] = true; });
          current.messages = (r.body.messages || []).filter(function (m) { return !seen[String(m.id)]; }).concat(current.messages);
          current.messagesPage = r.body.messagesPage || { hasMore: false, nextCursor: null };
          draw();
        }).catch(function () { ticketHistoryLoading = false; say('Connection interrupted. Try loading older messages again.', true); draw(); });
      };
      var after = function () { return Promise.all([open(t.number, chatConversationOpen), refresh()]); };
      var update = function (patch) {
        var statusFilter = filter && filter.status || '', nextStatus = patch && patch.status;
        var leavesCurrentList = !chatConversationOpen && nextStatus && (statusFilter === 'active'
          ? ['solved', 'closed'].indexOf(nextStatus) >= 0
          : ['open', 'pending', 'on_hold', 'solved', 'closed'].indexOf(statusFilter) >= 0 && statusFilter !== nextStatus);
        var action = chatConversationOpen ? (patch.status === 'closed' ? 'chat-end-agent' : 'chat-update') : 'update';
        return api(action, { number: t.number, patch: patch }).then(function (r) {
          if (!r.ok) return say(r.body.error, true);
          if (leavesCurrentList) {
            openTabs = openTabs.filter(function (tab) { return Number(tab.number) !== Number(t.number); });
            addr(0); closePanes();
            return refresh();
          }
          return after();
        });
      };
      var fieldInput = function (f, v) {
        var put = function (val) { var c = {}; c[f.key] = val; update({ custom: c }); };
        if (f.type === 'dropdown') return sel(f.label, v === undefined ? '' : String(v), [['', '—']].concat(f.options.map(function (o) { return [o, o]; })), function (x) { put(x); });
        if (f.type === 'checkbox') { var cb = el('input', { type: 'checkbox', 'aria-label': f.label, 'data-field': f.key }); cb.checked = v === true; cb.addEventListener('change', function () { put(cb.checked); }); return cb; }
        var i = el('input', { type: f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text', 'aria-label': f.label, 'data-field': f.key, value: v === undefined ? '' : String(v), maxlength: '500' });
        i.addEventListener('change', function () { put(i.value); }); return i;
      };
      var act = function (action, extra, ok) { return api(action, Object.assign({ number: t.number }, extra || {})).then(function (r) { if (!r.ok) return say(r.body.error, true); return after().then(function () { if (ok) say(ok); }); }); };
      var send = function (action, force) {
        if (sending) return;
        var richHtml = richEditor ? richEditor.getHtml() : undefined; if (richEditor) body.value = htmlPlain(richHtml);
        draft = body.value; draftHtml = richHtml || ''; saveTicketDraft(t.number); if (action === 'reply' && permanentlyClosed) return say('This ticket is permanently closed. Create a linked follow-up ticket instead.', true); if (!body.value.trim() && !(action === 'reply' && pending.length)) { if (action === 'reply' && sendStatus && sendStatus !== t.status) { var ns = sendStatus; sendStatus = ''; return update({ status: ns }).then(function () { say('Status set to ' + ns + '.'); }); } return say('Write a message first, or choose a status in the bar above to change only the status.', true); }
        var status = action === 'reply' ? (sendStatus || (macroPatch && macroPatch.status) || undefined) : undefined, ids = action === 'reply' ? pending.map(function (p) { return p.id; }) : [], mp = action === 'reply' ? macroPatch : null;
        if (action === 'reply' && !draftRequestId) draftRequestId = newReplyRequestId(); saveTicketDraft(t.number);
        var chatAction = chatConversationOpen && action === 'reply' ? 'chat-reply' : (chatConversationOpen && action === 'note' ? 'chat-note' : action);
        var req = api(chatAction, { number: t.number, body: body.value, html: richHtml, status: status, idempotencyKey: action === 'reply' ? draftRequestId : undefined, attachmentIds: ids, seenMessageId: action === 'reply' ? current.messages.reduce(function (m, x) { return Math.max(m, x.id || 0); }, 0) : undefined, force: force === true });
        lastComposeInputAt = 0; presenceTick();
        sending = true; paintSending();
        var done = function () { sending = false; paintSending(); };
        req.then(function (r) {
          if (!r.ok && r.body && r.body.duplicate) { done(); return after().then(function () { conflict = { text: r.body.error || 'This message may already have been sent. Check the conversation before retrying.', duplicate: true }; draw(); }); }
          if (!r.ok && r.body && r.body.window) { done(); winClosed = true; tplSel = 0; tplVals = []; if (!waTpls) api('whatsapp-templates').then(function (x) { waTpls = x.ok ? x.body.templates : []; draw(); }); return draw(); }
          if (!r.ok && r.body && r.body.conflict) { done(); conflict = { text: r.body.error }; return draw(); }
          if (!r.ok) { done(); return say(r.body.error, true); }
          var n = ''; if (r.body.whatsapp === 'failed') n = 'Saved, but WhatsApp delivery failed: ' + (r.body.whatsappWhy || 'try again later') + '.'; else if (r.body.email === 'failed') n = 'Saved to the conversation, but email delivery failed. Try again later.'; else if (r.body.email === 'queued') n = 'Reply saved. Email is queued for delivery.'; else if (r.body.email === 'sent') n = 'Sent to the customer.'; else if (r.body.email === 'skipped') n = r.body.emailWhy === 'no-inbox' ? 'Saved, but no email was sent: set up your support address under Email settings.' : r.body.emailWhy === 'limit' ? 'Saved, but no email was sent: you reached today\'s email limit for your plan.' : r.body.emailWhy === 'mailer-unavailable' ? 'Saved to the conversation, but email delivery was unavailable. Check Email settings.' : r.body.emailWhy === 'chat-open' ? 'Saved to the conversation. Email was not sent because live chat is active.' : 'Saved to the conversation; email was not sent.';
          if (!n) n = 'Reply saved to the conversation.';
          done(); pending = []; clearTicketDraft(t.number); macroPatch = null; sendStatus = ''; conflict = null;
          threadScrollToBottom = t.number;
          var patch = {}; if (mp && mp.priority) patch.priority = mp.priority; if (mp && mp.add_tags && mp.add_tags.length) patch.tags = (t.tags || []).concat(mp.add_tags);
          return (Object.keys(patch).length ? api('update', { number: t.number, patch: patch }) : Promise.resolve()).then(after).then(function () { if (n) say(n, n.indexOf('Saved, but') === 0); });
        }).catch(function () { done(); saveTicketDraft(t.number); say('Could not confirm that the message was sent. Your draft is saved in this browser. Check the conversation before retrying.', true); });
      };
      var sendShortcut = function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(mode === 'note' ? 'note' : 'reply'); } }; body.addEventListener('keydown', sendShortcut); if (richEditor) richEditor.area.addEventListener('keydown', sendShortcut);
      var who = t.requester_name || t.requester_email;
      // labels: chips plus one box with suggestions
      var addLabel = function (v) { var g = String(v || '').trim(); if (!g) return; update({ tags: (t.tags || []).concat(g) }); };
      var lab = el('input', { 'aria-label': 'Add a label', placeholder: 'Add a label', list: 'dl-labels', maxlength: '30' }); lab.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addLabel(lab.value); } }); lab.addEventListener('change', function () { addLabel(lab.value); });
      var dl = el('datalist', { id: 'dl-labels' }, labels.filter(function (l) { return (t.tags || []).indexOf(l.name) < 0; }).map(function (l) { return el('option', { value: l.name }); }));
      var cc = el('input', { 'aria-label': 'CC', value: (t.cc || []).join(', '), placeholder: 'Add people to copy on replies' }); cc.addEventListener('change', function () { update({ cc: cc.value }); });
      var mergeBox = el('input', { 'aria-label': 'Merge into ticket number', placeholder: 'Merge into #', inputmode: 'numeric', maxlength: '9' });
      var sidebarProp = function (key) {
        if (key === 'requester') return prop('Requester', el('div', {}, who));
        if (key === 'assignee') return prop('Assignee', sel('Assignee', t.assignee_id || '', [['', 'Unassigned']].concat(agents.map(function (a) { return [a.id, a.name || a.email]; })), function (v) { update({ assigneeId: v || null }); }));
        if (key === 'priority') return prop('Priority', el('div', {}, sel('Priority', t.priority, [['low', 'Low'], ['normal', 'Normal'], ['high', 'High'], ['urgent', 'Urgent']], function (v) { update({ priority: v }); }), t.priority === 'low' || t.priority === 'normal' ? el('button', { type: 'button', class: 'btn l sm', 'data-escalate': '1', onclick: function () { update({ priority: 'high' }); } }, 'Escalate to high') : null));
        if (key === 'status') return prop('Status', sel('Status', statusValue(t), statusOpts(), function (v) { update(statusPatch(v)); }));
        if (key === 'type') return prop('Type', sel('Type', t.type || 'question', [['question', 'Question'], ['incident', 'Incident'], ['problem', 'Problem'], ['task', 'Task']], function (v) { update({ type: v }); }));
        if (key === 'queue') return prop('Queue', has('queues') ? sel('Queue', t.queue_id ? String(t.queue_id) : '', [['', 'No queue']].concat(queues.map(function (q) { return [String(q.id), q.name]; })), function (v) { update({ queueId: v || null }); }) : lock('queues'));
        if (key === 'client') return prop('Client', has('clients') ? sel('Client', t.client_id ? String(t.client_id) : '', [['', 'No client']].concat(clients.map(function (k) { return [String(k.id), k.name]; })), function (v) { update({ clientId: v || null }); }) : lock('clients'));
        if (key === 'tags') return prop('Labels', el('div', {}, el('div', { class: 'chips' }, (t.tags || []).map(function (g) { return el('span', { class: 'chip', 'data-label': g }, g, el('button', { type: 'button', 'aria-label': 'Remove the label ' + g, onclick: function () { update({ tags: (t.tags || []).filter(function (y) { return y !== g; }) }); } }, '×')); })), lab, dl));
        if (key === 'cc') return prop('CC', cc);
        if (key === 'followers') {
          var followerIds = (x.followers || []).map(function (f) { return String(f.user_id); });
          var followerPick = sel('Add follower', '', [['', 'Add a team member…']].concat(agents.filter(function (a) { return followerIds.indexOf(String(a.id)) < 0; }).map(function (a) { return [String(a.id), a.name || a.email]; })), function (v) { followerPick.value = v; });
          var saveFollowers = function (ids) {
            api('ticket-followers-save', { number: t.number, userIds: ids }).then(function (r) {
              if (!r.ok) return say(r.body.error || 'Could not update followers.', true);
              api('get', { number: t.number }).then(function (fresh) { if (!fresh.ok || !current || current.ticket.number !== t.number) return; current.extras = fresh.body.extras || current.extras; draw(); say('Ticket followers updated.'); });
            });
          };
          return prop('Followers', el('div', {},
            (x.followers || []).map(function (f) { return el('div', { class: 'mitem' }, el('span', { class: 'grow' }, f.name || f.email), el('button', { type: 'button', class: 'btn l sm', 'aria-label': 'Remove follower ' + (f.name || f.email), onclick: function () { saveFollowers(followerIds.filter(function (id) { return id !== String(f.user_id); })); } }, 'Remove')); }),
            el('div', { class: 'bar' }, followerPick, el('button', { type: 'button', class: 'btn l sm', disabled: agents.length === followerIds.length || !agents.length, onclick: function () { if (!followerPick.value) return; saveFollowers(followerIds.concat(followerPick.value)); } }, 'Add')),
            el('button', { type: 'button', class: 'btn l sm', 'data-follow': '1', onclick: function () { act('follow', { on: !x.following }); } }, x.following ? 'Stop following' : 'Follow ticket')));
        }
        if (key === 'created') return prop('Created', el('div', {}, when(t.created_at)));
        if (key === 'updated') return prop('Last update', el('div', {}, ago(t.updated_at)));
        if (key.indexOf('custom:') === 0 && has('custom_fields')) { var fd = fields.filter(function (f) { return f.key === key.slice(7); })[0]; if (fd) return prop(fd.label, fieldInput(fd, (t.custom || {})[fd.key])); }
        return null;
      };
      var sidebarKeys = Array.isArray(ticketSidebarFields) ? ticketSidebarFields : ['requester','assignee','priority','status','type','queue','client','tags','cc','followers','created','updated'];
      var props = el('aside', { class: 'col props', 'aria-label': 'Ticket properties' },
        sidebarKeys.map(sidebarProp).filter(Boolean),
        prop('Merge', mergeArmed ? el('div', {}, el('div', { class: 'm' }, 'Merge #' + t.number + ' into #' + mergeArmed + '? The messages move over and this ticket is closed. This cannot be undone.'), el('button', { type: 'button', class: 'btn sm', 'data-merge-confirm': '1', onclick: function () { var into = mergeArmed; act('merge', { into: into }, 'Merged into #' + into + '.'); } }, 'Yes, merge'), ' ', el('button', { type: 'button', class: 'btn l sm', onclick: function () { mergeArmed = false; draw(); } }, 'Cancel')) : el('div', {}, mergeBox, el('button', { type: 'button', class: 'btn l sm', 'data-merge': '1', onclick: function () { var v = Number(String(mergeBox.value).replace('#', '')); if (!v || v === t.number) return say('Enter the number of another ticket.', true); mergeArmed = v; draw(); } }, 'Merge into…'))));
      // Local search/date filtering for the currently loaded conversation and timeline.
      var conversationItemMatches = function (item) {
        var q = conversationSearch.trim().toLowerCase(), hay = [item.body, item.detail, item.author_name, item.kind].join(' ').toLowerCase();
        if (q && hay.indexOf(q) < 0) return false;
        var at = new Date(item.created_at).getTime();
        if (conversationDateFrom) { var from = new Date(conversationDateFrom + 'T00:00:00').getTime(); if (isFinite(from) && at < from) return false; }
        if (conversationDateTo) { var to = new Date(conversationDateTo + 'T00:00:00').getTime() + 86400000; if (isFinite(to) && at >= to) return false; }
        return true;
      };
      // the toolbar above the conversation: refresh, timeline, AI summary, print and download
      var exportUrl = function (fmt, mid) { return '/api/ticket-export?org=' + encodeURIComponent(orgId) + '&number=' + t.number + '&format=' + fmt + (mid ? '&message=' + mid : '') + (exportNotes ? '&notes=1' : '') + (fmt === 'print' ? '&auto=1' : ''); };
      var timelineEl = function () {
        var rows = (x.events || []).filter(conversationItemMatches).map(function (e) { return { at: e.created_at, node: el('li', { 'data-event': e.kind, class: 'tl-e' }, el('span', { class: 'dot' }), el('b', {}, e.actor_name || 'Someone'), ' ' + e.detail, el('span', { class: 'm' }, ' · ' + chatWhen(e.created_at))) }; })
          .concat(current.messages.filter(function (m) { return m.kind !== 'system' && conversationItemMatches(m); }).map(function (m) { return { at: m.created_at, node: el('li', { 'data-tl-message': String(m.id), class: 'tl-m ' + m.kind }, el('span', { class: 'dot' }), el('b', {}, m.author_name || (m.kind === 'requester' ? t.requester_email : 'Agent')), ' ' + ({ requester: 'wrote', agent: 'replied', note: 'added an internal note' })[m.kind], el('span', { class: 'm' }, ' · ' + chatWhen(m.created_at)), el('div', { class: 'tl-prev' }, String(m.body).replace(/\s+/g, ' ').slice(0, 160))) }; }));
        rows.sort(function (a, b) { return new Date(a.at) - new Date(b.at); });
        return el('ul', { class: 'timeline tl-full', 'data-timeline-view': '1' }, rows.map(function (r) { return r.node; }));
      };
      var aiBtn = function (label, key, run) { return el('button', Object.assign({ type: 'button', class: 'btn l sm', 'data-ai': key, onclick: run }, aiBusy ? { disabled: 'disabled' } : {}), aiBusy === key ? 'Working…' : label); };
      var aiRun = function (key, action, extra, done) { aiBusy = key; draw(); api(action, Object.assign({ number: t.number }, extra)).then(function (r) { aiBusy = ''; if (!r.ok) { draw(); return say(r.body.error || 'The AI could not answer.', true); } done(r.body); draw(); }); };
      var conversationFilter = el('div', { class: 'conversation-filter', role: 'search', 'aria-label': 'Find messages in this conversation' },
        el('input', { type: 'search', class: 'conversation-search', 'aria-label': 'Search this conversation', placeholder: 'Search conversation…', value: conversationSearch, oninput: function (e) { var pos = e.target.selectionStart; conversationSearch = e.target.value; draw(); var next = main.querySelector('.conversation-search'); if (next) { next.focus(); if (next.setSelectionRange) next.setSelectionRange(pos, pos); } } }),
        el('input', { type: 'date', class: 'conversation-date', 'aria-label': 'Messages from date', title: 'From date', value: conversationDateFrom, onchange: function (e) { conversationDateFrom = e.target.value; draw(); } }),
        el('input', { type: 'date', class: 'conversation-date', 'aria-label': 'Messages through date', title: 'Through date', value: conversationDateTo, onchange: function (e) { conversationDateTo = e.target.value; draw(); } }),
        el('button', { type: 'button', class: 'ib conversation-filter-clear', title: 'Clear conversation search and date filters', 'aria-label': 'Clear conversation filters', onclick: function () { conversationSearch = ''; conversationDateFrom = ''; conversationDateTo = ''; draw(); } }, '×'));
      var hdrTools = el('div', { class: 'chtools', role: 'toolbar', 'aria-label': 'Conversation tools' },
        conversationFilter,
        el('button', { type: 'button', class: 'ib', 'data-refresh': '1', title: 'Refresh: load the latest messages and changes', 'aria-label': 'Refresh conversation', onclick: function () { after().then(function () { say('Up to date.'); }); } }, '↻'),
        el('button', { type: 'button', class: 'ib', 'data-timeline': '1', title: showTimeline ? 'Back to the conversation' : 'History: show the ticket timeline', 'aria-label': 'History', 'aria-pressed': String(showTimeline), onclick: function () { showTimeline = !showTimeline; draw(); } }, '🕘'),
        sel('Print or download this conversation', '', [['', '⤓ Print / download'], ['print', 'Print or save as PDF'], ['eml', 'Download as .eml']], function (v) { if (v) root.open(exportUrl(v), '_blank', 'noopener'); }));
      var tools = el('div', { class: 'ctools', role: 'toolbar', 'aria-label': 'More conversation tools' },
        has('ai_assist') ? aiBtn('✦ Summarize', 'summary', function () { aiRun('summary', 'ai-summary', {}, function (b) { summaries[t.number] = b.text; }); }) : null,
        el('label', { class: 'chk m' }, (function () { var cb = el('input', { type: 'checkbox', 'aria-label': 'Include internal notes in prints and downloads' }); cb.checked = exportNotes; cb.addEventListener('change', function () { exportNotes = cb.checked; }); return cb; })(), ' include internal notes when printing or downloading'));
      // Keep secondary conversation actions in the header rather than consuming
      // a separate full-width row above the message history.
      hdrTools.appendChild(tools);
      var dlv = {}; (current.delivery || []).forEach(function (d) { dlv[d.message_id] = d; });
      var DLV = { sent: 'Sent', delivered: 'Delivered', read: 'Read', delayed: 'Delayed, still trying', bounced: 'Bounced', complained: 'Marked as spam', failed: 'Not delivered' };
      var filteredMessages = current.messages.filter(conversationItemMatches);
      var msgs = filteredMessages.map(function (m) {
        if (m.kind === 'system') return el('div', { class: 'msg-row sys' }, el('span', { class: 'sysmsg', 'data-kind': 'system' }, m.body));
        var side = m.kind === 'requester' ? 'in' : 'out', mine = (m.kind === 'agent' || m.kind === 'note') && m.author_id === meId, editing1 = editMsg === m.id, ed = null, edBox = null;
        if (editing1) { ed = el('textarea', { 'aria-label': 'Edit message' }); ed.value = m.body; edBox = editor(ed, t); }
        return el('div', { class: 'msg-row ' + side }, avatarEl(m.kind, m.author_name, avatarOf(m.author_id)),
          el('div', { class: 'msg-b ' + m.kind, 'data-kind': m.kind }, el('div', { class: 'mh' }, el('strong', {}, m.author_name || (m.kind === 'requester' ? t.requester_email : 'Agent')), el('span', { class: 'm' }, (m.kind === 'note' ? ' · Internal note · ' : ' · ') + chatWhen(m.created_at) + (m.edited_at ? ' · edited' : '')), dlv[m.id] ? el('span', { class: 'dlv ' + (dlv[m.id].status === 'bounced' || dlv[m.id].status === 'complained' ? 'failed' : dlv[m.id].status), 'data-delivery': dlv[m.id].status, title: dlv[m.id].error || '' }, dlv[m.id].status === 'failed' || dlv[m.id].status === 'bounced' || dlv[m.id].status === 'complained' ? ' · ' + (DLV[dlv[m.id].status] || 'Not sent') + (dlv[m.id].error ? ': ' + dlv[m.id].error : '') : ' · ' + DLV[dlv[m.id].status]) : null, el('a', { class: 'edit', href: exportUrl('print', m.id), target: '_blank', rel: 'noopener', 'data-print-msg': String(m.id) }, 'Print'), el('a', { class: 'edit', href: exportUrl('eml', m.id), target: '_blank', rel: 'noopener', 'data-eml-msg': String(m.id) }, '.eml'), mine && !editing1 ? el('button', { type: 'button', class: 'edit', 'data-edit': String(m.id), onclick: function () { editMsg = m.id; draw(); } }, 'Edit') : null),
            editing1 ? el('div', {}, edBox, el('button', { type: 'button', class: 'btn sm', 'data-edit-save': '1', onclick: function () { api('edit-message', { number: t.number, messageId: m.id, body: ed.value }).then(function (r) { if (!r.ok) return say(r.body.error, true); editMsg = null; return after(); }); } }, 'Save'), ' ', el('button', { type: 'button', class: 'btn l sm', onclick: function () { editMsg = null; draw(); } }, 'Cancel')) : renderMessageBody(m),
            translated[m.id] ? el('div', { class: 'tr', 'data-translated': String(m.id) }, el('div', { class: 'm' }, translated[m.id].note), translated[m.id].text ? el('div', { class: 'mt' }, translated[m.id].text) : null) : null,
            m.kind === 'requester' && has('translation') && !translated[m.id] ? el('button', { type: 'button', class: 'edit', 'data-translate': String(m.id), onclick: function () { translate(m); } }, 'Translate') : null,
            (m.attachments || []).filter(function (a) { return !(m.html_body && m.html_body.indexOf('/api/attachments/' + a.id) >= 0); }).length ? el('div', { class: 'files' }, el('div', { class: 'files-title' }, 'Attachments'), el('div', { class: 'files-list' }, m.attachments.filter(function (a) { return !(m.html_body && m.html_body.indexOf('/api/attachments/' + a.id) >= 0); }).map(function (a) { var u = '/api/attachments/' + encodeURIComponent(a.id) + '?org=' + encodeURIComponent(orgId), pic = /^image\/(png|jpeg|gif|webp)$/.test(a.content_type || a.contentType || ''); return el('span', { class: 'file1' }, pic ? el('a', { href: u, target: '_blank', rel: 'noopener', 'data-thumb': a.id }, el('img', { src: u + '&inline=1', alt: a.filename, class: 'thumb', loading: 'lazy' })) : null, el('a', { href: u, 'data-file': a.id, download: a.filename }, a.filename + ' (' + size(a.size) + ')'), el('small',{class:'file-sent-at',title:chatWhenTitle(m.created_at)},'Sent '+chatWhen(m.created_at))); }))) : null));
      });
      var modeBtn = function (m, label) { return el('button', Object.assign({ type: 'button', role: 'tab', 'data-mode': m, 'aria-selected': String(mode === m), onclick: function () { var ta = main.querySelector('.compose textarea'); if (richEditor) { draft = htmlPlain(richEditor.getHtml()); draftHtml = richEditor.getHtml(); body.value = draft; } else if (ta) draft = ta.value; mode = m; saveTicketDraft(t.number); draw(); } }, permanentlyClosed && m === 'reply' ? { disabled: 'disabled' } : {}), label); };
      var macroSel = macros.length && mode === 'reply' ? sel('Insert a macro', '', [['', 'Insert a macro…']].concat(macros.map(function (m) { return [String(m.id), m.name]; })), function (v) { var m = macros.filter(function (y) { return String(y.id) === v; })[0]; if (!m) return; var ta = main.querySelector('.compose textarea'); if (ta) draft = ta.value; var first = String(t.requester_name || '').split(' ')[0] || 'there'; draft = (draft ? draft + '\n\n' : '') + m.body.replace(/\{\{\s*name\s*\}\}/g, first).replace(/\{\{\s*agent\s*\}\}/g, meName); macroPatch = { status: m.status, priority: m.priority, add_tags: m.add_tags }; draw(); }) : null;
      var mentionSel = mode === 'note' && agents.length > 1 ? sel('Mention a teammate', '', [['', '@ Mention a teammate…']].concat(agents.filter(function (a) { return a.id !== meId; }).map(function (a) { return [String(a.email).split('@')[0], a.name || a.email]; })), function (v) { if (!v) return; var ta = main.querySelector('.compose textarea'); if (richEditor) draft = htmlPlain(richEditor.getHtml()); else if (ta) draft = ta.value; draft = (draft ? draft + ' ' : '') + '@' + v + ' '; draftHtml = ''; draw(); }) : null;
      var chosen = sendStatus || t.status, statusSel = sel('Choose the status to submit as', chosen, [['open', 'Submit as Open'], ['pending', 'Submit as Pending'], ['on_hold', 'Submit as On hold'], ['solved', 'Submit as Solved']], function (v) { var ta = main.querySelector('.compose textarea'); if (ta) draft = ta.value; sendStatus = v === t.status ? '' : v; draw(); });
      var aiBar = has('ai_assist') ? el('div', { class: 'aibar', role: 'group', 'aria-label': 'AI assist' },
        mode === 'reply' ? aiBtn('✦ Suggest a reply', 'suggest', function () { var ta = main.querySelector('.compose textarea'); if (ta) draft = ta.value; aiRun('suggest', 'ai-suggest', {}, function (b) { draft = (draft ? draft + '\n\n' : '') + b.text; }); }) : null,
        sel('Rewrite your draft with AI', '', [['', '✦ Rewrite…'], ['friendlier', 'Friendlier'], ['shorter', 'Shorter'], ['clearer', 'Clearer'], ['formal', 'More formal'], ['fix', 'Fix spelling and grammar']], function (v) { var ta = main.querySelector('.compose textarea'); var text = richEditor ? htmlPlain(richEditor.getHtml()) : ta ? ta.value : draft; if (richEditor) { body.value = text; draft = text; } if (!v) return; if (!String(text).trim()) return say('Write a draft first, then choose how to rewrite it.', true); aiRun('rewrite', 'ai-rewrite', { mode: v, text: text }, function (b) { draft = b.text; }); }),
        el('span', { class: 'm' }, 'Drafts only. You read and send.')) : null;
      var actions = mode === 'note' ? el('button', { class: 'btn', type: 'button', 'data-note': '1', onclick: function () { send('note'); } }, 'Add internal note') : permanentlyClosed ? el('button', { class: 'btn', type: 'button', 'data-reply': '1', disabled: true }, 'Public replies disabled') : el('span', { class: 'split' }, el('button', { class: 'btn', type: 'button', 'data-reply': '1', onclick: function () { send('reply'); } }, 'Submit as ' + cap(chosen)), statusSel);
      var permanentNotice = permanentlyClosed ? el('div', { class: 'permanent-close-notice', role: 'status', 'data-permanent-closed': '1' }, el('strong', {}, 'This ticket is permanently closed. Public replies are disabled.'), el('p', {}, 'Create a linked follow-up ticket to continue the conversation. Your saved draft and attachments will be carried over.'), el('button', { type: 'button', class: 'btn sm', 'data-create-followup': '1', onclick: function () { var old = t; newf = blankNew(); newf.subject = 'Follow-up: ' + old.subject; newf.requesterName = old.requester_name || ''; newf.requesterEmail = old.requester_email || ''; newf.body = draft; newf.bodyHtml = draftHtml; newf.firstKind = 'agent'; newf.priority = old.priority || 'normal'; newf.tags = (old.tags || []).join(', '); newf.lifecycleParentTicketNumber = old.number; closePanes(); current = null; creating = true; draw(); } }, 'Create linked follow-up ticket')) : null;
      var chatThemeQuick = el('select', { class: 'chat-theme-quick-select', 'aria-label': 'Live Chat appearance', title: 'Change your personal Live Chat appearance', onchange: function () { var next = this.value, previous = chatTheme; applyChatTheme(next); api('prefs-save', { chatTheme: next }).then(function (r) { if (!r.ok) { applyChatTheme(previous); return say(r.body.error || 'Could not save your Live Chat theme.', true); } say('Live Chat appearance updated.'); }).catch(function () { applyChatTheme(previous); say('Could not save your Live Chat theme. Try again.', true); }); } });
      CHAT_THEMES.forEach(function (choice) { chatThemeQuick.appendChild(el('option', { value: choice.id }, choice.name)); }); chatThemeQuick.value = chatTheme;
      var chatHead = chatConversationOpen ? el('div', { class: 'chat-agent-head' }, el('div', { class: 'chat-agent-head-copy' }, el('span', { class: 'chat-agent-eyebrow' }, 'LIVE CHAT · CUSTOMER CONVERSATION'), el('strong', {}, who || 'Website visitor'), el('span', { class: 'chat-agent-email' }, t.requester_email || ''), el('span',{class:'chat-agent-time-meta'},'Started '+chatWhen(t.created_at)+' · Updated '+chatWhen(t.updated_at))), el('div', { class: 'chat-agent-head-actions' }, chatThemeQuick, el('span', { class: 'badge s-' + t.status }, cap(t.status)), (t.assignee_id === meId || role === 'owner' || role === 'admin') ? el('button',{type:'button',class:'btn sm chat-transfer-trigger',onclick:loadChatTeam},chatTeamLoading?'Loading…':'Transfer') : null, t.converted_ticket ? el('button',{type:'button',class:'btn sm',onclick:function(){open(t.converted_ticket.number);}},'Open ticket #'+t.converted_ticket.number) : el('button',{type:'button',class:'btn sm','data-convert-chat':'1',onclick:function(){var b=this;b.disabled=true;api('chat-convert-to-ticket',{number:t.number}).then(function(r){b.disabled=false;if(!r.ok)return say(r.body.error||'Could not create ticket.',true);say(r.body.alreadyConverted?'This chat already has a linked ticket.':'Created ticket #'+r.body.number+' with transcript.');open(r.body.number);}).catch(function(){b.disabled=false;say('Could not create the ticket. Try again.',true);});}},'Create ticket from chat'), ['open','pending','on_hold'].includes(t.status) ? el('button',{type:'button',class:'btn l sm chat-agent-end','data-agent-end-chat':'1',onclick:function(){if(typeof root.confirm==='function'&&!root.confirm('End this live chat? The visitor will no longer be able to send messages.'))return;update({status:'closed'}).then(function(){say('Live Chat ended.');chatWorkspaceRows=chatWorkspaceRows.filter(function(x){return x.number!==t.number;});loadChatInbox();});}},'End chat') : null, el('button', { type: 'button', class: 'btn l sm', 'data-back-chat-inbox': '1', onclick: loadChatInbox }, '← All conversations')), chatTransferPanel(t.number)) : null;
      var center = el('section', { class: 'col conv' }, chatHead, chatConversationOpen && t.status==='closed' ? el('div',{class:'chat-ended-banner',role:'status'},t.visitor_ended?'The visitor ended this conversation. The transcript is read-only; review it or create a follow-up ticket.':'This conversation has ended. The transcript is read-only; review it or create a follow-up ticket.') : null, el('div', { class: 'ch' }, hdrTools, el('h2', {}, chatConversationOpen ? 'Conversation #' + t.number : '#' + t.number + ' ' + t.subject), (function () { var b = el('div', { class: 'collide' + (others.some(function (o) { return o.typing; }) ? ' typing' : ''), role: 'status', 'data-collide': '1' }, othersText()); b.hidden = !others.length; return b; })(), el('div', { class: 'm' }, (t.requester_name ? t.requester_name + ' · ' : '') + t.requester_email + ' · ', el('span', { class: 'badge s-' + t.status }, cap(t.status)), t.type && t.type !== 'question' ? ' · ' + cap(t.type) : ''), t.sla ? el('div', { class: 'slas' }, slaChips(t.sla)) : null, t.csat ? el('div', { class: 'm', 'data-csat': t.csat.good ? 'good' : 'bad' }, (t.csat.good ? '👍 Customer rated the support good' : '👎 Customer rated the support bad') + (t.csat.comment ? ': “' + t.csat.comment + '”' : '')) : null),
        permanentNotice,        permanentNotice,
        summaries[t.number] ? el('div', { class: 'aisum', 'data-ai-summary': '1' }, el('strong', {}, 'AI summary'), renderBody(summaries[t.number]), el('button', { type: 'button', class: 'btn l sm', onclick: function () { delete summaries[t.number]; draw(); } }, 'Hide')) : null,
        winClosed ? (function () {
          var tl = waTpls || [], tp = tl[tplSel], kids = [el('strong', {}, 'WhatsApp only lets you reply with free text within 24 hours of the customer\'s last message. Send an approved template to start the conversation again. Your text is kept.'), ' '];
          if (!waTpls) kids.push(el('span', { class: 'm' }, 'Loading templates…'));
          else if (!tl.length) kids.push(el('span', { class: 'm' }, 'No templates yet. An admin can add them under Manage, WhatsApp.'));
          else {
            var ts = el('select', { 'aria-label': 'Template', 'data-wa-tpl': '1', onchange: function () { tplSel = Number(ts.value); tplVals = []; draw(); } }, tl.map(function (x, i) { return el('option', { value: String(i), selected: i === tplSel }, x.name + ' (' + x.language + ')'); }));
            kids.push(ts, el('p', { class: 'm', 'data-wa-tpl-body': '1' }, tp.body));
            for (var vi = 0; vi < tp.slots; vi++) (function (k) { var inp = el('input', { 'aria-label': 'Variable ' + (k + 1), 'data-wa-var': String(k + 1), maxlength: '200', placeholder: 'Variable ' + (k + 1), value: tplVals[k] || '' }); inp.addEventListener('input', function () { tplVals[k] = inp.value; }); kids.push(inp, ' '); })(vi);
            kids.push(el('button', { type: 'button', class: 'btn sm', 'data-wa-tpl-send': '1', onclick: function () { api('whatsapp-template-send', { number: t.number, name: tp.name, language: tp.language, params: tplVals.slice(0, tp.slots).map(function (v) { return v || ''; }), status: sendStatus || undefined }).then(function (r) { if (!r.ok) return say(r.body.error, true); winClosed = false; draft = ''; sendStatus = ''; return after().then(function () { if (r.body.whatsapp === 'failed') say('Saved, but WhatsApp did not deliver it: ' + (r.body.whatsappWhy || 'try again later') + '.', true); }); }); } }, 'Send template'), ' ', el('button', { type: 'button', class: 'btn l sm', onclick: function () { winClosed = false; draw(); } }, 'Cancel'));
          }
          return el('div', { class: 'conflict', role: 'alert', 'data-wa-window': '1' }, kids);
        })() : null,
        conflict ? el('div', { class: 'conflict', role: 'alert', 'data-conflict': '1' }, el('strong', {}, conflict.text), conflict.duplicate ? el('p', {}, 'Your draft has been kept. Review the conversation to confirm whether it already appears before trying again.') : [' ', el('button', { type: 'button', class: 'btn sm', 'data-send-anyway': '1', onclick: function () { conflict = null; send('reply', true); } }, 'Send anyway'), ' ', el('button', { type: 'button', class: 'btn l sm', 'data-show-new': '1', onclick: function () { var ta = main.querySelector('.compose textarea'); if (ta) draft = ta.value; conflict = null; after(); } }, 'Show what is new')]) : null,
        el('div', { class: 'thread', 'data-ticket-number': String(t.number) }, current.messagesPage && current.messagesPage.hasMore ? el('div', { class: 'thread-older' }, el('button', { type: 'button', class: 'btn l sm', 'data-load-older-messages': '1', disabled: ticketHistoryLoading, onclick: loadOlderMessages }, ticketHistoryLoading ? 'Loading older messages…' : '↑ Load older messages')) : null, showTimeline ? timelineEl() : (msgs.length ? msgs : [el('div', { class: 'conversation-empty m', role: 'status' }, 'No messages match these search and date filters.') ])),
        el('div', { class: 'compose' }, resizeHandle,
          el('div', { class: 'compose-head' },
            el('div', { class: 'modes', role: 'tablist' }, modeBtn('reply', 'Public reply'), modeBtn('note', 'Internal note'), macroSel, mentionSel),
            aiBar),
          bodyBox,
          el('div', { class: 'cbar' }, picker(t, permanentlyClosed || (chatConversationOpen && ['closed','solved'].indexOf(t.status) >= 0)), el('span', { class: 'hint m' }, 'Ctrl or ⌘ + Enter to send'), actions)));
      // right column: requester, client, linked tickets, side conversations, followers, timeline
      var cards = [el('h3', {}, 'Requester'), el('div', { class: 'pcard requester-card' }, el('button', { type:'button',class:'requester-profile-link',onclick:function(){openContact(t.requester_email);}},el('span',{class:'av in','aria-hidden':'true'},initial(who)),el('span',{},el('strong',{},who),el('span',{class:'m'},t.requester_email),el('small',{},'View contact profile →'))),el('div', { class: 'm' }, 'Channel: ' + (t.channel || 'web')))];
      if (!chatConversationOpen) {
        var ticketViewers = Array.isArray(t.viewers) ? t.viewers : [];
        cards.push(el('h3', {}, 'Viewed by'));
        cards.push(el('div', { class: 'pcard ticket-viewers' }, ticketViewers.length ? ticketViewers.map(function (v) {
          return el('div', { class: 'ticket-viewer-row' },
            el('span', { class: 'av sm' }, initial(v.agent_name || v.agent_email || 'A')),
            el('span', { class: 'ticket-viewer-copy' },
              el('strong', {}, v.agent_name || v.agent_email || 'Agent'),
              el('small', {}, 'Last opened ' + when(v.last_viewed_at) + ' · ' + Number(v.view_count || 1) + (Number(v.view_count || 1) === 1 ? ' view' : ' views'))));
        }) : [el('span', { class: 'm' }, t.agent_viewed_at ? 'This ticket predates view tracking; earlier agent views are unavailable.' : 'No agent views recorded yet.')]));
      }
      var provenance=t.provenance||{}, visitorUa=String(provenance.user_agent||''), visitorBrowser=/Edg\//.test(visitorUa)?'Microsoft Edge':/Firefox\//.test(visitorUa)?'Firefox':/Chrome\//.test(visitorUa)?'Google Chrome':/Safari\//.test(visitorUa)&&!/Chrome\//.test(visitorUa)?'Safari':'Unknown browser', visitorOs=/iPhone|iPad|iPod/.test(visitorUa)?'iOS':/Android/.test(visitorUa)?'Android':/Windows NT/.test(visitorUa)?'Windows':/Mac OS X/.test(visitorUa)?'macOS':/Linux/.test(visitorUa)?'Linux':'Unknown operating system', visitorDevice=/iPad|Tablet/.test(visitorUa)?'Tablet':/Mobi|iPhone|Android/.test(visitorUa)?'Mobile':'Desktop', visitorPage='Not provided', visitorSite='Not available'; try{if(provenance.page_url){var visitorUrl=new URL(provenance.page_url);visitorPage=visitorUrl.pathname+visitorUrl.search;visitorSite=visitorUrl.hostname;}}catch(e){} var visitorLatRaw = provenance.latitude ?? provenance.lat, visitorLonRaw = provenance.longitude ?? provenance.lon ?? provenance.lng;
      var visitorLat = Number(visitorLatRaw), visitorLon = Number(visitorLonRaw);
      var hasVisitorCoords = visitorLatRaw !== undefined && visitorLatRaw !== null && visitorLatRaw !== '' && visitorLonRaw !== undefined && visitorLonRaw !== null && visitorLonRaw !== '' && Number.isFinite(visitorLat) && Number.isFinite(visitorLon) && Math.abs(visitorLat) <= 90 && Math.abs(visitorLon) <= 180;
      var visitorLocation = [provenance.city, provenance.region || provenance.region_name, provenance.country].filter(Boolean).join(', ');
      var visitorMap = el('div',{class:'chat-visitor-map'});
      visitorMap.appendChild(el('div',{class:'chat-visitor-map-head'},el('span',{},el('strong',{},'Visitor location'),el('small',{},hasVisitorCoords?'Approximate shared location':'Location data not available'))));
      if (hasVisitorCoords) {
        var delta = 0.025, bbox = [visitorLon-delta,visitorLat-delta,visitorLon+delta,visitorLat+delta].join(',');
        var mapFrame = el('iframe',{title:'Approximate visitor location map',loading:'lazy',referrerpolicy:'no-referrer',src:'https://www.openstreetmap.org/export/embed.html?bbox='+encodeURIComponent(bbox)+'&layer=mapnik&marker='+encodeURIComponent(visitorLat+','+visitorLon)});
        visitorMap.appendChild(mapFrame);
        visitorMap.appendChild(el('a',{href:'https://www.openstreetmap.org/?mlat='+encodeURIComponent(visitorLat)+'&mlon='+encodeURIComponent(visitorLon)+'#map=13/'+encodeURIComponent(visitorLat)+'/'+encodeURIComponent(visitorLon),target:'_blank',rel:'noopener noreferrer'},'Open larger map ↗'));
      } else visitorMap.appendChild(el('div',{class:'chat-visitor-map-empty'},el('span',{class:'chat-visitor-map-pin','aria-hidden':'true'},'⌖'),el('strong',{},'No location to plot yet'),el('span',{},'A map will appear when approximate coordinates are supplied by an enabled location source.')));
      cards.push(el('h3',{},chatConversationOpen?'Visitor overview':'Submission context'));
      cards.push(el('div',{class:'pcard ticket-provenance'+(chatConversationOpen?' chat-visitor-context':''),'data-ticket-provenance':'1'},
        chatConversationOpen?el('div',{class:'chat-visitor-overview'},
          el('section',{class:'chat-visitor-identity'},el('span',{class:'chat-visitor-avatar','aria-hidden':'true'},initial(t.requester_name||t.requester_email||'?')),el('span',{},el('strong',{},t.requester_name||'Website visitor'),el('small',{},t.requester_email||'Anonymous visitor'),el('em',{},'Identity · '+(provenance.identity_type||'Not recorded')))),
          el('section',{class:'chat-visitor-context-stack'},
            el('div',{class:'chat-visitor-context-item'},el('span',{class:'chat-visitor-context-icon','aria-hidden':'true'},'⌖'),el('span',{},el('small',{},'Location'),el('strong',{},visitorLocation||(hasVisitorCoords?'Approximate location shared':'Not available')),el('em',{},hasVisitorCoords?'Approximate location from network data':'No approximate location data supplied'))),
            el('div',{class:'chat-visitor-context-item'},el('span',{class:'chat-visitor-context-icon','aria-hidden':'true'},'▣'),el('span',{},el('small',{},'Device'),el('strong',{},visitorDevice),el('em',{},visitorOs))),
            el('div',{class:'chat-visitor-context-item'},el('span',{class:'chat-visitor-context-icon','aria-hidden':'true'},'◉'),el('span',{},el('small',{},'Browser'),el('strong',{},visitorBrowser),el('em',{},visitorUa?'Detected from browser user agent':'Not provided')))),
          visitorMap,
          el('section',{class:'chat-visitor-page'},el('small',{},'Current page'),provenance.page_url?el('a',{href:provenance.page_url,target:'_blank',rel:'noopener noreferrer'},(provenance.page_title||visitorSite||'Open page')+' · '+visitorPage+' ↗'):el('span',{class:'m'},'Not provided'),visitorSite!=='Not available'?el('span',{class:'m'},visitorSite):null),
          provenance.referrer?el('div',{class:'chat-visitor-referrer'},el('small',{},'Arrived from'),el('span',{},provenance.referrer)):null)
        :null,
        !chatConversationOpen?el('div',{class:'m'},'Identity: '+(provenance.identity_type||'Not recorded')+' · '+(t.requester_name||t.requester_email||'Unknown requester')):null,
        el('div',{class:'m chat-visitor-ip'},'IP address: '+(provenance.ip_address||'Unavailable for this channel')),
        !chatConversationOpen?el('div',{class:'chat-visitor-page'},el('small',{},'Page at submission'),provenance.page_url?el('a',{href:provenance.page_url,target:'_blank',rel:'noopener noreferrer'},(provenance.page_title||visitorSite||'Open page')+' · '+visitorPage+' ↗'):el('span',{class:'m'},'Not provided')):null,
        provenance.user_agent?el('details',{class:'chat-visitor-raw-ua'},el('summary',{},'Technical browser details'),el('div',{class:'m ticket-provenance-agent'},visitorUa)):null,
        provenance.submitted_at?el('div',{class:'m'},'Captured: '+new Date(provenance.submitted_at).toLocaleString()):null));
      cards.push(el('h3', {}, 'About this company'));
      if (!has('clients')) cards.push(el('div', { class: 'pcard' }, lock('clients')));
      else if (!x.client) cards.push(el('div', { class: 'pcard m' }, 'No company linked yet. Add a company domain or link this contact to a company from their profile.'));
      else { var k = x.client, notes = el('textarea', { 'aria-label': 'Client notes', placeholder: 'Notes for the team: contacts, history, what to know. The client never sees this.' }); notes.value = k.notes || '';
        cards.push(el('div', { class: 'pcard', 'data-client': String(k.id) }, el('strong', {}, k.name), el('div', { class: 'm' }, k.stats.total + ' tickets · ' + k.stats.open + ' open · ' + k.stats.solved + ' solved'), notes, el('button', { type: 'button', class: 'btn l sm', 'data-client-notes': '1', onclick: function () { api('client-notes', { id: k.id, notes: notes.value }).then(function (r) { if (!r.ok) return say(r.body.error, true); say('Notes saved.'); }); } }, 'Save notes'), ' ', el('button', { type: 'button', class: 'btn l sm', 'data-client-tickets': '1', onclick: function () { closePanes(); filter = { status: '', assignee: '', q: '', client: String(k.id) }; refresh(); } }, 'All tickets'), el('div', { class: 'pl m', style: 'margin-top:10px' }, 'People'), k.people.map(function (p) { return el('div', { class: 'm' }, (p.name ? p.name + ' · ' : '') + p.email + ' · ' + p.tickets); }))); }
      cards.push(el('h3', {}, 'Linked tickets'));
      if (!has('linked_tickets')) cards.push(el('div', { class: 'pcard' }, lock('linked_tickets')));
      else {
        var lk = el('div', { class: 'pcard' });
        if (x.problem) { lk.appendChild(el('div', { class: 'm' }, 'Incident of problem:')); lk.appendChild(el('button', { type: 'button', class: 'lnk', 'data-open': String(x.problem.number), onclick: function () { open(x.problem.number); } }, '#' + x.problem.number + ' ' + x.problem.subject + ' (' + x.problem.status + ')')); lk.appendChild(el('button', { type: 'button', class: 'btn l sm', 'data-unlink': '1', onclick: function () { act('unlink'); } }, 'Unlink')); }
        else if (t.type === 'problem' || x.incidents.length) { lk.appendChild(el('div', { class: 'm' }, 'Incidents of this problem:')); x.incidents.forEach(function (i) { lk.appendChild(el('button', { type: 'button', class: 'lnk', 'data-open': String(i.number), onclick: function () { open(i.number); } }, '#' + i.number + ' ' + i.subject + ' (' + i.status + ')')); }); lk.appendChild(el('button', { type: 'button', class: 'btn l sm', 'data-resolve': '1', onclick: function () { act('problem-resolve', {}, 'Problem and its incidents solved.'); } }, 'Solve problem and incidents')); }
        else { var pn = el('input', { 'aria-label': 'Problem ticket number', placeholder: 'Problem ticket #', inputmode: 'numeric', maxlength: '9' }); lk.appendChild(pn); lk.appendChild(el('button', { type: 'button', class: 'btn l sm', 'data-link': '1', onclick: function () { act('link', { problem: Number(String(pn.value).replace('#', '')) }); } }, 'Link as incident')); }
        cards.push(lk);
      }
      if (x.merged.length) { cards.push(el('h3', {}, 'Merged into this ticket')); cards.push(el('div', { class: 'pcard' }, x.merged.map(function (m) { return el('div', { class: 'm' }, '#' + m.number + ' ' + m.subject); }))); }

      // External project issues: search/link existing work or create a provider-native issue without leaving this ticket.
      function externalIssuePanel() {
        var ui=externalIssueUi[t.number]||(externalIssueUi[t.number]={provider:'linear',mode:'idle',connections:[],links:[],loaded:false,loading:false,loadFailed:false,query:'',results:[],catalog:null,options:null,projectId:'',issueTypeId:'',title:'[EffDesk #'+t.number+'] '+t.subject,description:'EffDesk ticket #'+t.number+'\\nRequester: '+(t.requester_name||t.requester_email)+'\\n\\n'+((current.messages||[]).filter(function(m){return m.kind==='requester';}).slice(-1)[0]?.body||''),priority:t.priority==='urgent'?'1':t.priority==='high'?'2':t.priority==='low'?'4':'3',assigneeId:'',projectId2:'',stateId:'',labelIds:[],fields:{},templates:[],templatesLoadedProvider:'',templateId:'',template:null,busy:false,error:''});
        var request=function(method,route,data){
          var parts=String(route).split('&'),routePath=parts.shift(),query=parts.join('&'),url='/api/integrations/'+routePath+'?org='+encodeURIComponent(orgId)+(query?'&'+query:'');
          return fetchFn(url,{method:method,credentials:'same-origin',headers:{'Content-Type':'application/json'},body:method==='GET'?undefined:JSON.stringify(Object.assign({orgId:orgId},data||{}))}).then(function(r){return r.json().catch(function(){return{};}).then(function(body){if(!r.ok)throw new Error(body.error||'External issue request failed.');return body;});});
        };
        var redraw=function(){if(current&&current.ticket.number===t.number)draw();};
        var loadContext=function(){
          if(ui.loaded||ui.loading||ui.loadFailed)return;
          ui.loading=true;
          request('GET','ticket-context&ticketNumber='+t.number).then(function(d){ui.connections=d.connections||[];ui.links=d.links||[];ui.loaded=true;ui.loading=false;ui.loadFailed=false;if(!ui.connections.some(function(x){return x.provider===ui.provider;}))ui.provider=ui.connections[0]?.provider||'linear';redraw();}).catch(function(e){ui.loading=false;ui.loadFailed=true;ui.error=e.message;redraw();});
        };
        var connected=function(p){return ui.connections.some(function(x){return x.provider===p;});};
        var reconcileTemplateState=function(){
          var selected=ui.templateId?ui.templates.filter(function(x){return String(x.id)===String(ui.templateId);})[0]||null:null;
          if(!selected){
            if(ui.templateId||ui.template){ui.templateId='';ui.template=null;ui.fields={};ui.projectId='';ui.issueTypeId='';ui.options=null;}
            return;
          }
          ui.template=selected;
        };
        var loadTemplates=function(){
          if(ui.provider==='github'||ui.provider==='gitlab'){ui.templates=[];ui.templatesLoadedProvider=ui.provider;reconcileTemplateState();return Promise.resolve(ui.templates);}
          if(ui.templatesLoadedProvider===ui.provider){reconcileTemplateState();return Promise.resolve(ui.templates);}
          return request('GET','templates&provider='+ui.provider).then(function(d){ui.templates=d.templates||[];ui.templatesLoadedProvider=ui.provider;reconcileTemplateState();return ui.templates;});
        };
        var chooseTemplate=function(id){
          ui.templateId=id||'';ui.template=null;ui.fields={};ui.title='[EffDesk #'+t.number+'] '+t.subject;ui.description='EffDesk ticket #'+t.number+'\\nRequester: '+(t.requester_name||t.requester_email);
          ui.projectId='';ui.issueTypeId='';ui.options=null;
          if(id){
            ui.template=ui.templates.filter(function(x){return String(x.id)===String(id);})[0]||null;
            if(ui.template){
              ui.projectId=ui.template.project_id||'';ui.issueTypeId=ui.template.issue_type_id||'';
              var cfg=ui.template.form_config||{},fields=cfg.fields||[];
              fields.forEach(function(f){
                var mapped={'ticket.subject':t.subject,'ticket.description':(current.messages||[]).filter(function(m){return m.kind==='requester';}).slice(-1)[0]?.body||'','ticket.number':String(t.number),'ticket.requester_name':t.requester_name||'','ticket.requester_email':t.requester_email||'','ticket.priority':t.priority||''}[f.mapping];
                if(f.defaultValue)ui.fields[f.id]=f.defaultValue;
                if(mapped!==undefined&&mapped!=='')ui.fields[f.id]=mapped;
              });
              if(ui.fields.title!==undefined)ui.title=ui.fields.title;
              if(ui.fields.description!==undefined)ui.description=ui.fields.description;else if(!fields.some(function(f){return f.id==='description';}))ui.description='';
              if(ui.fields.priority!==undefined){ui.priority=String(ui.fields.priority);if(ui.provider==='linear'&&!/^\d+$/.test(ui.priority)){ui.priority=({urgent:'1',high:'2',normal:'3',low:'4'})[ui.priority.toLowerCase()]||'3';ui.fields.priority=ui.priority;}}
              if(ui.fields.assigneeId!==undefined)ui.assigneeId=ui.fields.assigneeId;
              if(ui.fields.projectId2!==undefined)ui.projectId2=ui.fields.projectId2;
              if(ui.fields.stateId!==undefined)ui.stateId=ui.fields.stateId;
              if(Array.isArray(ui.fields.labelIds))ui.labelIds=ui.fields.labelIds;else if(typeof ui.fields.labelIds==='string'){ui.labelIds=ui.fields.labelIds.split(',').map(function(x){return x.trim();}).filter(Boolean);ui.fields.labelIds=ui.labelIds;}
            }
          }
          if(ui.projectId)loadOptions(ui.projectId,ui.issueTypeId||'').then(redraw).catch(function(e){ui.error=e.message;redraw();});else redraw();
        };
        var templateField=function(id){return ui.template?(ui.template.form_config?.fields||[]).filter(function(x){return x.id===id&&x.visible!==false;})[0]||null:null;};

        var loadCatalog=function(){
          if(ui.catalog&&ui.catalog.provider===ui.provider)return Promise.resolve(ui.catalog);
          ui.catalog=null;ui.options=null;ui.projectId='';ui.projectId2='';ui.stateId='';ui.labelIds=[];ui.issueTypeId='';
          return request('GET','catalog&provider='+ui.provider).then(function(d){ui.catalog={provider:ui.provider,items:d.items||[],cloudId:d.cloudId,siteHost:d.siteHost};if(ui.provider==='github'||ui.provider==='gitlab')ui.options={simple:true};return ui.catalog;});
        };
        var loadOptions=function(project,issueType){
          if(ui.provider==='github'||ui.provider==='gitlab'){ui.options={simple:true};return Promise.resolve(ui.options);}
          ui.options=null;
          return request('GET','issue-options&provider='+ui.provider+'&project='+encodeURIComponent(project||'')+'&issueType='+encodeURIComponent(issueType||'')).then(function(d){ui.options=d;return d;});
        };
        var runSearch=function(){
          if(ui.query.trim().length<2)return;
          ui.busy=true;ui.error='';ui.results=[];redraw();
          request('GET','search&provider='+ui.provider+'&q='+encodeURIComponent(ui.query.trim())).then(function(d){ui.results=d.items||[];ui.busy=false;redraw();}).catch(function(e){ui.busy=false;ui.error=e.message;redraw();});
        };
        var linkExisting=function(issue){
          ui.busy=true;ui.error='';redraw();
          request('POST','link-existing',{provider:ui.provider,ticketNumber:t.number,issueId:issue.id}).then(function(){ui.mode='idle';ui.busy=false;ui.results=[];ui.loaded=false;loadContext();}).catch(function(e){ui.busy=false;ui.error=e.message;redraw();});
        };
        var createIssue=function(){
          if(!ui.projectId||!String(ui.title||'').trim())return;
          ui.busy=true;ui.error='';redraw();
          request('POST','create-issue',{provider:ui.provider,ticketNumber:t.number,templateId:ui.templateId||undefined,projectId:ui.projectId,projectId2:ui.projectId2,stateId:ui.stateId,labelIds:ui.labelIds,issueTypeId:ui.issueTypeId,title:ui.title,description:ui.description,priority:ui.priority,assigneeId:ui.assigneeId,fields:ui.fields}).then(function(){ui.mode='idle';ui.busy=false;ui.loaded=false;ui.catalog=null;loadContext();}).catch(function(e){ui.busy=false;ui.error=e.message;redraw();});
        };
        loadContext();
        var box=el('div',{class:'pcard external-issues'});
        if(!ui.loaded){box.appendChild(el('p',{class:ui.error?'external-issue-error':'m',role:ui.error?'alert':null},ui.loading?'Loading external connections…':ui.error||'Loading…'));if(ui.loadFailed)box.appendChild(el('button',{type:'button',class:'btn l sm',onclick:function(){ui.error='';ui.loadFailed=false;ui.loading=false;redraw();}},'Retry connection'));return box;}
        var connectedProviders=['linear','jira','github','gitlab'].filter(connected);
        var providerLabel=function(p){return p==='linear'?'Linear':p==='jira'?'Jira':p==='github'?'GitHub':'GitLab';};
        var providerIcon=function(p){
          var marks={
            linear:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z"/></svg>',
            jira:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="#0052CC" d="M11.571 11.513H0a5.218 5.218 0 0 0 5.232 5.215h2.13v2.057A5.215 5.215 0 0 0 12.575 24V12.518a1.005 1.005 0 0 0-1.005-1.005zm5.723-5.756H5.736a5.215 5.215 0 0 0 5.215 5.214h2.129v2.058a5.218 5.218 0 0 0 5.215 5.214V6.758a1.001 1.001 0 0 0-1.001-1.001zM23.013 0H11.455a5.215 5.215 0 0 0 5.215 5.215h2.129v2.057A5.215 5.215 0 0 0 24 12.483V1.005A1.001 1.001 0 0 0 23.013 0Z"/></svg>'
          };
          var wrap=el('span',{class:'external-provider-icon','aria-hidden':'true'});
          if(marks[p]){var parsed=new DOMParser().parseFromString(marks[p],'image/svg+xml');if(parsed.documentElement&&String(parsed.documentElement.tagName).toLowerCase()==='svg'&&!parsed.querySelector('parsererror'))wrap.appendChild(document.importNode(parsed.documentElement,true));}
          return wrap;
        };
        if(!connectedProviders.length){
          box.appendChild(el('p',{class:'m'},'No external project tools are connected to this workspace.'));
          box.appendChild(el('a',{class:'btn l sm',href:'https://app.effdesk.com/desk.html?org='+encodeURIComponent(orgId)+'&section=integrations'},'Configure integrations'));
          return box;
        }
        var tabs=el('div',{class:'external-provider-tabs',role:'tablist','aria-label':'External issue provider'});
        connectedProviders.forEach(function(p){tabs.appendChild(el('button',{type:'button',class:'external-provider-tab'+(ui.provider===p?' active':''),'aria-selected':String(ui.provider===p),'aria-label':providerLabel(p),title:providerLabel(p),onclick:function(){ui.provider=p;ui.mode='idle';ui.catalog=null;ui.options=null;ui.results=[];ui.templatesLoadedProvider='';ui.templates=[];ui.templateId='';ui.template=null;ui.error='';redraw();}},providerIcon(p),el('span',{class:'external-provider-name'},providerLabel(p))));});
        box.appendChild(tabs);
        if(connectedProviders.length<4)box.appendChild(el('a',{class:'external-connect-another',href:'https://app.effdesk.com/desk.html?org='+encodeURIComponent(orgId)+'&section=integrations'},'Manage connected issue trackers'));
        var links=ui.links.filter(function(x){return x.provider===ui.provider;});
        if(links.length){
          links.forEach(function(link){
            box.appendChild(el('div',{class:'external-linked-issue'},
              el('div',{class:'external-linked-head'},el('strong',{},link.external_issue_key||'External issue'),el('span',{class:'external-sync-state'},link.last_synced_at?'Synced':'Linked')),
              el('a',{href:link.external_issue_url||'#',target:'_blank',rel:'noopener'},link.external_issue_key||link.external_issue_id),
              el('button',{type:'button',class:'btn l sm',onclick:function(){if(!root.confirm||root.confirm('Unlink this issue from EffDesk? The issue will not be deleted.'))request('POST','unlink',{ticketNumber:t.number,linkId:link.id}).then(function(){ui.loaded=false;loadContext();}).catch(function(e){ui.error=e.message;redraw();});}},'Unlink')
            ));
          });
        } else box.appendChild(el('p',{class:'m'},'No '+providerLabel(ui.provider)+' issues linked to this ticket yet.'));
        var actions=el('div',{class:'external-issue-actions'},
          el('button',{type:'button',class:'btn l sm',onclick:function(){ui.mode=ui.mode==='search'?'idle':'search';ui.error='';ui.results=[];redraw();}},'⌕ Search existing'),
          el('button',{type:'button',class:'btn sm',onclick:function(){ui.mode=ui.mode==='create'?'idle':'create';ui.error='';redraw();if(ui.mode==='create')Promise.all([loadCatalog(),loadTemplates()]).then(redraw).catch(function(e){ui.error=e.message;redraw();});}},'+ Create new'));
        box.appendChild(actions);
        if(ui.error)box.appendChild(el('p',{class:'external-issue-error',role:'alert'},ui.error));
        if(ui.mode==='search'){
          var query=el('input',{type:'search',class:'external-issue-search','aria-label':'Search external issues',placeholder:'Search by issue key or title',value:ui.query});
          query.addEventListener('input',function(){ui.query=query.value;});
          query.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();runSearch();}});
          box.appendChild(el('div',{class:'external-issue-search-row'},query,el('button',{type:'button',class:'btn sm',onclick:runSearch},ui.busy?'Searching…':'Search')));
          if(ui.results.length)ui.results.forEach(function(issue){box.appendChild(el('div',{class:'external-search-result'},el('div',{},el('strong',{},issue.key+' · '+issue.title),el('div',{class:'m'},[issue.team,issue.project,issue.status].filter(Boolean).join(' · '))),el('button',{type:'button',class:'btn l sm',onclick:function(){linkExisting(issue);}},'Link')));});
          else if(!ui.busy&&ui.query.length>=2)box.appendChild(el('p',{class:'m'},'No results yet. Search to find matching issues.'));
        }
        if(ui.mode==='create'){
          if(!ui.catalog){box.appendChild(el('p',{class:'m'},'Loading provider projects…'));return box;}
          var projectItems=ui.catalog.items||[];
          var projectLabel=ui.provider==='linear'?'Linear team':ui.provider==='jira'?'Jira project':ui.provider==='github'?'GitHub repository':'GitLab project';
          if(ui.templates.length){
            var templateSelect=el('select',{'aria-label':'Issue template'},[el('option',{value:''},'Use standard issue form')].concat(ui.templates.map(function(x){return el('option',{value:String(x.id)},x.name+' · '+(x.project_name||x.project_id));})));
            templateSelect.value=ui.templateId||'';
            templateSelect.addEventListener('change',function(){chooseTemplate(templateSelect.value);});
            box.appendChild(el('label',{class:'external-issue-field'},el('span',{},'Saved issue template'),templateSelect));
          }

          var projectSelectProps={'aria-label':projectLabel};if(ui.template)projectSelectProps.disabled='disabled';var projectSelect=el('select',projectSelectProps,[el('option',{value:''},'Choose '+projectLabel.toLowerCase()+'…')].concat(projectItems.map(function(x){return el('option',{value:x.id},x.name+(x.key?' ('+x.key+')':''));})));
          projectSelect.value=ui.projectId||'';
          projectSelect.addEventListener('change',function(){ui.projectId=projectSelect.value;ui.options=null;ui.issueTypeId='';ui.fields={};if(ui.projectId)loadOptions(ui.projectId,'').then(function(d){if(ui.provider==='jira'&&d.issueTypes&&d.issueTypes.length===1){ui.issueTypeId=d.issueTypes[0].id;return loadOptions(ui.projectId,ui.issueTypeId);}}).then(redraw).catch(function(e){ui.error=e.message;redraw();});else redraw();});
          if(ui.template)box.appendChild(el('p',{class:'m'},'This template creates issues in '+(ui.template.project_name||ui.template.project_id)+(ui.template.issue_type_name?' · '+ui.template.issue_type_name:'' )+'.'));else box.appendChild(el('label',{class:'external-issue-field'},el('span',{},projectLabel),projectSelect));
          if(!ui.template&&ui.projectId&&ui.options&&ui.provider==='jira'&&ui.options.issueTypes){
            var types=ui.options.issueTypes;
            var typeSelect=el('select',{'aria-label':'Jira issue type'},[el('option',{value:''},'Choose issue type…')].concat(types.map(function(x){return el('option',{value:x.id},x.name); })));
            typeSelect.value=ui.issueTypeId||'';
            typeSelect.addEventListener('change',function(){ui.issueTypeId=typeSelect.value;ui.fields={};loadOptions(ui.projectId,ui.issueTypeId).then(redraw).catch(function(e){ui.error=e.message;redraw();});});
            box.appendChild(el('label',{class:'external-issue-field'},el('span',{},'Issue type'),typeSelect));
          }
          if(ui.provider==='linear'&&ui.options&&ui.options.team){
            var projects=ui.options.team.projects?.nodes||[];
            if(projects.length){var ps=el('select',{'aria-label':'Linear project'},[el('option',{value:''},'No project')].concat(projects.map(function(x){return el('option',{value:x.id},x.name);})));ps.value=ui.projectId2||'';ps.addEventListener('change',function(){ui.projectId2=ps.value;});box.appendChild(el('label',{class:'external-issue-field'},el('span',{},'Project (optional)'),ps));}
          }
          if(ui.provider==='linear'&&ui.projectId&&!ui.options){box.appendChild(el('p',{class:'m'},'Loading team fields…'));}
          if(ui.provider==='jira'&&ui.issueTypeId&&(!ui.options||!ui.options.fields)){box.appendChild(el('p',{class:'m'},'Loading required fields…'));}
          if(ui.options&&(ui.provider==='linear'?ui.options.team:ui.provider==='jira'?ui.options.fields:ui.options.simple)){
            var titleCfg=templateField('title');
            if(!ui.template||titleCfg){
              var titleInput=el('input',{type:'text',maxlength:'500',value:ui.title,'aria-label':'Issue title'});titleInput.required=titleCfg?!!titleCfg.required:true;titleInput.addEventListener('input',function(){ui.title=titleInput.value;ui.fields.title=titleInput.value;});
              box.appendChild(el('label',{class:'external-issue-field'},el('span',{},'Title'+(titleInput.required?' *':'')),titleInput));
            }
            var descCfg=templateField('description');
            if(!ui.template||descCfg){
              var descInput=el('textarea',{rows:'4','aria-label':'Issue description'});descInput.value=ui.description;descInput.required=!!(descCfg&&descCfg.required);descInput.addEventListener('input',function(){ui.description=descInput.value;ui.fields.description=descInput.value;});
              box.appendChild(el('label',{class:'external-issue-field'},el('span',{},'Description'+(descInput.required?' *':'')),descInput));
            }
            if(ui.provider==='linear'){
              var priorityCfg=templateField('priority');
              if(!ui.template||priorityCfg){
                var priority=el('select',{'aria-label':'Priority'},[['0','No priority'],['1','Urgent'],['2','High'],['3','Normal'],['4','Low']].map(function(x){return el('option',{value:x[0]},x[1]);}));priority.value=ui.priority;priority.required=!!(priorityCfg&&priorityCfg.required);priority.addEventListener('change',function(){ui.priority=priority.value;ui.fields.priority=priority.value;});
                box.appendChild(el('label',{class:'external-issue-field'},el('span',{},'Priority'+(priority.required?' *':'')),priority));
              }
              var stateCfg=templateField('stateId'),states=ui.options.team.states?.nodes||[];
              if(states.length&&(!ui.template||stateCfg)){var stateSelect=el('select',{'aria-label':'Initial status'},[el('option',{value:''},'Use team default')].concat(states.map(function(x){return el('option',{value:x.id},x.name);})));stateSelect.value=ui.stateId||'';stateSelect.required=!!(stateCfg&&stateCfg.required);stateSelect.addEventListener('change',function(){ui.stateId=stateSelect.value;ui.fields.stateId=stateSelect.value;});box.appendChild(el('label',{class:'external-issue-field'},el('span',{},'Initial status'+(stateSelect.required?' *':'')),stateSelect));}
              var labelsCfg=templateField('labelIds'),labels=ui.options.labels||[];
              if(labels.length&&(!ui.template||labelsCfg)){var labelSelect=el('select',{'aria-label':'Labels',multiple:'multiple'},labels.map(function(x){return el('option',{value:x.id},x.name);}));Array.from(labelSelect.options).forEach(function(o){o.selected=ui.labelIds.indexOf(o.value)>=0;});labelSelect.required=!!(labelsCfg&&labelsCfg.required);labelSelect.addEventListener('change',function(){ui.labelIds=Array.from(labelSelect.selectedOptions).map(function(o){return o.value;});ui.fields.labelIds=ui.labelIds;});box.appendChild(el('label',{class:'external-issue-field'},el('span',{},'Labels'+(labelSelect.required?' *':'')),labelSelect));}
              var assigneeCfg=templateField('assigneeId'),users=ui.options.users||[];
              if(users.length&&(!ui.template||assigneeCfg)){var assignee=el('select',{'aria-label':'Assignee'},[el('option',{value:''},'Unassigned')].concat(users.map(function(x){return el('option',{value:x.id},x.name||x.email||'User');})));assignee.value=ui.assigneeId||'';assignee.required=!!(assigneeCfg&&assigneeCfg.required);assignee.addEventListener('change',function(){ui.assigneeId=assignee.value;ui.fields.assigneeId=assignee.value;});box.appendChild(el('label',{class:'external-issue-field'},el('span',{},'Assignee'+(assignee.required?' *':'')),assignee));}
              var projectCfg=templateField('projectId2'),projects=ui.options.team.projects?.nodes||[];
              if(projects.length&&(!ui.template||projectCfg)){var ps=el('select',{'aria-label':'Linear project'},[el('option',{value:''},'No project')].concat(projects.map(function(x){return el('option',{value:x.id},x.name);})));ps.value=ui.projectId2||'';ps.required=!!(projectCfg&&projectCfg.required);ps.addEventListener('change',function(){ui.projectId2=ps.value;ui.fields.projectId2=ps.value;});box.appendChild(el('label',{class:'external-issue-field'},el('span',{},'Project'+(ps.required?' *':'')),ps));}
            }
            if(ui.provider==='jira'&&ui.options.fields){
              ui.options.fields.forEach(function(field){
                var cfg=templateField(field.id);if(ui.template&&!cfg)return;
                var val=ui.fields[field.id];if(field.type==='array'&&typeof val==='string')val=val.split(',').map(function(x){return x.trim();}).filter(Boolean);if(val===undefined){val=field.defaultValue&&typeof field.defaultValue==='object'?(field.defaultValue.id||field.defaultValue.name||''):(field.defaultValue||'');if(!val&&field.id==='priority'&&field.allowedValues&&field.allowedValues.length){var wanted=t.priority==='urgent'?/highest|urgent/i:t.priority==='high'?/^high/i:t.priority==='low'?/low/i:/medium|normal/i;var pickedPriority=field.allowedValues.filter(function(v){return wanted.test(v.name);})[0];if(pickedPriority)val=pickedPriority.id||pickedPriority.name;}}if(field.type==='array'&&typeof val==='string')val=val.split(',').map(function(x){return x.trim();}).filter(Boolean);if(field.id==='priority'&&typeof val==='string'&&field.allowedValues&&field.allowedValues.length&&!field.allowedValues.some(function(v){return String(v.id)===val||String(v.name).toLowerCase()===val.toLowerCase();})){var wanted=t.priority==='urgent'?/highest|urgent/i:t.priority==='high'?/^high/i:t.priority==='low'?/low/i:/medium|normal/i;var matched=field.allowedValues.filter(function(v){return wanted.test(v.name);})[0];if(matched){val=matched.id||matched.name;ui.fields[field.id]=val;}}
                var control;
                if(field.allowedValues&&field.allowedValues.length){
                  control=el('select',{'aria-label':field.name,'multiple':field.type==='array'},(field.type==='array'?[]:[el('option',{value:''},'— Select —')]).concat(field.allowedValues.map(function(v){return el('option',{value:v.id||v.name},v.name);})));
                  if(field.type==='array'&&Array.isArray(val))Array.from(control.options).forEach(function(o){o.selected=val.indexOf(o.value)>=0;});
                  else control.value=String(val);
                  control.addEventListener('change',function(){ui.fields[field.id]=field.type==='array'?Array.from(control.selectedOptions).map(function(o){return o.value;}):control.value;});
                }else{
                  control=el('input',{type:field.type==='number'?'number':field.type==='date'?'date':'text',value:val,'aria-label':field.name});
                  control.addEventListener('input',function(){ui.fields[field.id]=control.value;});
                }
                control.required=!!field.required||!!(cfg&&cfg.required);
                box.appendChild(el('label',{class:'external-issue-field'},el('span',{},field.name+(control.required?' *':'')),control));
              });
            }
            box.appendChild(el('button',{type:'button',class:'btn sm external-create-submit',onclick:createIssue},ui.busy?'Creating…':'Create and link issue'));
          }else if(ui.provider==='jira'&&!ui.issueTypeId&&ui.options)box.appendChild(el('p',{class:'m'},'Choose an issue type to load the fields required by this Jira project.'));
          else if(ui.provider==='linear'&&ui.projectId&&!ui.options)box.appendChild(el('p',{class:'m'},'Loading team fields…'));
        }
        return box;
      }
      cards.push(el('h3', {}, 'Service request approval'));
      if (ticketApprovals[t.number] === undefined) {
        ticketApprovals[t.number] = null;
        api('approval-get', { number: t.number }).then(function (r) { ticketApprovals[t.number] = r.ok && r.body && r.body.approval ? r.body.approval : null; if (current && current.ticket.number === t.number) draw(); });
      }
      var ticketApproval = ticketApprovals[t.number];
      if (ticketApproval === null) cards.push(el('div', { class: 'pcard m' }, 'Checking approval status…'));
      else if (!ticketApproval) cards.push(el('div', { class: 'pcard m' }, 'No approval is required for this ticket.'));
      else {
        var myApproval = (ticketApproval.approver_ids || []).indexOf(meId) >= 0;
        var approvalStageIndex = Number(ticketApproval.current_stage) || 0, approvalStage = (ticketApproval.stages || [])[approvalStageIndex], hasResponded = (ticketApproval.decisions || []).some(function (d) { return Number(d.stageIndex || 0) === approvalStageIndex && d.approverId === meId; });
        var approvalComment = el('textarea', { rows: '2', maxlength: '2000', 'aria-label': 'Approval comment', placeholder: 'Add a decision comment (optional)…' });
        cards.push(el('div', { class: 'pcard ticket-approval', 'data-ticket-approval': String(ticketApproval.id) },
          el('div', { class: 'approval-status-row' }, el('strong', {}, ticketApproval.title || 'Request approval'), el('span', { class: 'approval-status ' + ticketApproval.status }, cap(ticketApproval.status))),
          el('p', { class: 'm' }, (approvalStage && approvalStage.name ? approvalStage.name + ' · ' : '') + (ticketApproval.mode === 'any' ? 'Any one approver' : 'All selected approvers') + ' · Stage ' + (approvalStageIndex + 1) + ' of ' + Math.max(1, (ticketApproval.stages || []).length) + ' · ' + (ticketApproval.approver_ids || []).length + ' approver(s)'),
          (ticketApproval.decisions || []).map(function (d) { var ag = agents.filter(function (a) { return a.id === d.approverId; })[0]; return el('div', { class: 'approval-decision ' + d.decision }, (ag ? ag.name || ag.email : 'Approver') + ' · ' + cap(d.decision) + (d.comment ? ' — ' + d.comment : '')); }),
          ticketApproval.status === 'pending' && myApproval && !hasResponded ? el('div', { class: 'approval-actions' }, approvalComment, el('div', { class: 'bar' },
            el('button', { type: 'button', class: 'btn', onclick: function () { api('approval-decide', { id: ticketApproval.id, decision: 'approved', comment: approvalComment.value }).then(function (r) { if (!r.ok) return say(r.body.error || 'Could not approve this request.', true); ticketApprovals[t.number] = undefined; open(t.number); say(r.body.status === 'approved' ? 'Request approved.' : 'Approval recorded.'); }); } }, 'Approve'),
            el('button', { type: 'button', class: 'btn danger', onclick: function () { if (!approvalComment.value.trim() && !root.confirm('Reject this request without a comment?')) return; api('approval-decide', { id: ticketApproval.id, decision: 'rejected', comment: approvalComment.value }).then(function (r) { if (!r.ok) return say(r.body.error || 'Could not reject this request.', true); ticketApprovals[t.number] = undefined; open(t.number); say('Request rejected.'); }); } }, 'Reject'))) :
          ticketApproval.status === 'pending' && myApproval && hasResponded ? el('p', { class: 'm' }, 'Your decision has been recorded.') : null));
      }
      cards.push(el('h3', {}, 'Fulfillment tasks'));
      if (ticketTasks[t.number] === undefined) {
        ticketTasks[t.number] = null;
        api('tasks-list', { number: t.number }).then(function (r) { ticketTasks[t.number] = r.ok ? (r.body.tasks || []) : []; if (current && current.ticket.number === t.number) draw(); });
      }
      var tasks = ticketTasks[t.number];
      if (tasks === null) cards.push(el('div', { class: 'pcard m' }, 'Loading fulfillment tasks…'));
      else if (!tasks || !tasks.length) cards.push(el('div', { class: 'pcard m' }, 'No fulfillment tasks are attached to this request.'));
      else cards.push(el('div', { class: 'pcard fulfillment-list' }, tasks.map(function (task) {
        var assignee = agents.filter(function (a) { return a.id === task.assignee_id; })[0];
        var status = sel('Task status', task.status, [['open','Open'],['in_progress','In progress'],['done','Done'],['cancelled','Cancelled']], function (v) {
          api('task-update', { id: task.id, status: v }).then(function (r) { if (!r.ok) return say(r.body.error || 'Could not update task.', true); ticketTasks[t.number] = null; open(t.number); });
        });
        return el('div', { class: 'fulfillment-task', 'data-task': String(task.id) }, el('div', { class: 'fulfillment-task-copy' }, el('strong', {}, task.title), task.description ? el('p', { class: 'm' }, task.description) : null, el('span', { class: 'm' }, assignee ? 'Assigned to ' + (assignee.name || assignee.email) : 'Unassigned')), status);
      })));
      cards.push(el('h3', {}, 'External issues'));
      cards.push(has('integrations')?externalIssuePanel():el('div',{class:'pcard'},lock('integrations')));

      cards.push(el('h3', {}, 'Side conversations'));
      if (!has('side_conversations')) cards.push(el('div', { class: 'pcard' }, lock('side_conversations')));
      else {
        x.sides.forEach(function (s) {
          var rep = el('textarea', { 'aria-label': 'Reply in the side conversation', placeholder: 'Reply to ' + s.to_email });
          cards.push(el('div', { class: 'side-c', 'data-side': String(s.id) }, el('strong', {}, s.subject), el('div', { class: 'm' }, s.to_email + (s.status === 'closed' ? ' · closed' : '')), s.messages.map(function (m) { return el('div', { class: 'sm-msg ' + m.direction }, el('b', {}, m.direction === 'in' ? s.to_email : m.author_name), ': ' + m.body); }),
            s.status === 'open' ? el('div', {}, rep, el('button', { type: 'button', class: 'btn l sm', 'data-side-reply': String(s.id), onclick: function () { act('side-send', { sideId: s.id, body: rep.value }); } }, 'Send'), ' ', el('button', { type: 'button', class: 'btn l sm', 'data-side-close': String(s.id), onclick: function () { act('side-close', { sideId: s.id }); } }, 'Close')) : null));
        });
        var st = el('input', { 'aria-label': 'Side conversation to', placeholder: 'Their email address', type: 'email' }), ss = el('input', { 'aria-label': 'Side conversation subject', placeholder: 'Subject', maxlength: '200' }), sb = el('textarea', { 'aria-label': 'Side conversation message', placeholder: 'Ask someone outside your team, like a vendor. They reply by email and the answer appears here.' });
        cards.push(el('div', { class: 'side-c' }, st, ss, sb, el('button', { type: 'button', class: 'btn l sm', 'data-side-start': '1', onclick: function () { act('side-send', { to: st.value, subject: ss.value, body: sb.value }); } }, 'Start a side conversation')));
      }
      if (!has('translation')) { cards.push(el('h3', {}, 'Translation')); cards.push(el('div', { class: 'pcard' }, lock('translation'))); }
      if (x.followers.length) { cards.push(el('h3', {}, 'Followers')); cards.push(el('div', { class: 'pcard m' }, x.followers.map(function (f) { return el('div', {}, f.name || f.email); }))); }
      cards.push(el('h3', {}, 'Timeline')); cards.push(el('ul', { class: 'timeline' }, x.events.map(function (e) { return el('li', { 'data-event': e.kind }, el('b', {}, e.actor_name || 'Someone'), ' ' + e.detail + ' · ' + ago(e.created_at)); })));
      if (current.lifecycleLinks && (current.lifecycleLinks.parent || current.lifecycleLinks.followUps.length)) {
        cards.push(el('h3', {}, 'Related follow-up tickets'));
        if (current.lifecycleLinks.parent) cards.push(el('button',{type:'button',class:'btn l sm',onclick:function(){open(current.lifecycleLinks.parent.number);}},'Parent ticket #'+current.lifecycleLinks.parent.number+' · '+current.lifecycleLinks.parent.subject));
        current.lifecycleLinks.followUps.forEach(function(link){cards.push(el('button',{type:'button',class:'btn l sm',onclick:function(){open(link.number);}},'Follow-up #'+link.number+' · '+link.subject+' · '+cap(link.status)));});
      }
      return chatConversationOpen ? el('div',{class:'chat-agent-workspace'},chatWorkspaceSidebar(),el('div',{class:'ticket chat-agent-conversation'+(t.visitor_ended || t.status==='closed'?' is-ended':'')},props,center,el('aside',{class:'col info','aria-label':'Requester and context','data-ticket-number':String(t.number)},cards))) : el('div',{class:'ticket'},props,center,el('aside',{class:'col info','aria-label':'Requester and context','data-ticket-number':String(t.number)},cards));
    }
    // translation happens in the browser (Chrome's on-device translator): the text never goes to a server
    function translate(m) {
      var T = root.Translator, D = root.LanguageDetector, target = String((root.navigator && root.navigator.language) || 'en').slice(0, 2).toLowerCase();
      if (!T) return say('Your browser cannot translate on the device. Chrome on a computer can; nothing is sent to a server.', true);
      var detect = D ? Promise.resolve(D.create()).then(function (d) { return d.detect(m.body); }).then(function (rs) { return rs && rs[0] && rs[0].detectedLanguage || 'en'; }) : Promise.resolve('en');
      return detect.then(function (src) {
        if (src === target) { translated[m.id] = { note: 'Already in ' + target + '.', text: '' }; return draw(); }
        return Promise.resolve(T.create({ sourceLanguage: src, targetLanguage: target })).then(function (t) { return t.translate(m.body); }).then(function (out) { translated[m.id] = { note: 'Translated from ' + src + ' to ' + target + ' on this device.', text: String(out) }; draw(); });
      }).catch(function () { say('That message could not be translated here.', true); });
    }
    // reports
    function loadReport() { return api('report', { days: reportDays }).then(function (r) { if (r.status === 402) { closePanes(); report = { locked: true }; return draw(); } if (!r.ok) return say(r.body.error, true); closePanes(); report = r.body; draw(); }); }
    function hlist(title, rows) { var max = Math.max.apply(null, [1].concat(rows.map(function (r) { return r.n; }))); return el('div', { class: 'rcard' }, el('h3', {}, title), rows.length ? rows.map(function (r) { return el('div', { class: 'hbar' }, el('span', { class: 'hn' }, cap(r.name)), el('span', { class: 'ht' }, el('span', { class: 'hf', style: 'width:' + Math.max(2, Math.round(100 * r.n / max)) + '%' })), el('span', { class: 'hv' }, String(r.n))); }) : el('p', { class: 'm' }, 'Nothing yet.')); }
    function homePane() {
      if (!dash) return el('div', { class: 'page wide dash-page' }, el('h2', {}, 'Workspace overview'), dashError ? el('div', { class: 'msg err', role: 'alert' }, dashError, el('button', { type: 'button', class: 'btn l sm', 'data-dashboard-retry': '1', onclick: function () { goHome(); } }, 'Retry')) : el('p', { class: 'm', role: 'status' }, 'Loading your workspace…'));
      var c = dash.counts || {}, first = (meName || '').split(' ')[0] || 'there', hr = new Date().getHours();
      var hello = (hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening') + ', ' + first;
      var go = function (f) { return function () { closePanes(); var next = Object.assign({}, f); if (!next.columnFilters) next.columnFilters = Object.assign({}, filter.columnFilters || {}); filter = next; refresh(); }; };
      var metric = function (label, value, sub, f, tone, data) {
        var node = f ? el('button', { type: 'button', class: 'dash-metric ' + (tone || ''), onclick: go(f) },
          el('span', { class: 'dash-metric-label' }, label),
          el('strong', { class: 'dash-metric-value' }, String(value)),
          el('span', { class: 'dash-metric-sub' }, sub || 'View matching tickets'),
          el('span', { class: 'dash-metric-arrow', 'aria-hidden': 'true' }, '↗')) :
          el('div', { class: 'dash-metric ' + (tone || '') },
            el('span', { class: 'dash-metric-label' }, label),
            el('strong', { class: 'dash-metric-value' }, String(value)),
            el('span', { class: 'dash-metric-sub' }, sub || ''));
        if (data) node.setAttribute(data, '1');
        return node;
      };
      var hero = el('section', { class: 'dash-hero' },
        el('div', { class: 'dash-hero-copy' },
          el('span', { class: 'dash-eyebrow' }, 'EFFDESK · WORKSPACE OVERVIEW'),
          el('h2', {}, hello),
          el('p', {}, 'Here is what needs attention across your support operation today.'),
          el('div', { class: 'dash-hero-actions' },
            el('button', { type: 'button', class: 'btn', 'data-new-home': '1', onclick: function () { closePanes(); creating = true; newf = blankNew(); pending = []; draw(); } }, '＋ New ticket'),
            el('button', { type: 'button', class: 'btn l', onclick: function () { goViews(); } }, 'View all tickets'))),
        el('div', { class: 'dash-hero-pulse' },
          el('span', { class: 'dash-pulse-label' }, 'TODAY SO FAR'),
          el('div', { class: 'dash-pulse-row' }, el('span', { class: 'dash-pulse-icon created' }, '＋'), el('span', {}, 'New tickets'), el('strong', {}, String(c.newToday || 0))),
          el('div', { class: 'dash-pulse-row' }, el('span', { class: 'dash-pulse-icon solved' }, '✓'), el('span', {}, 'Solved'), el('strong', {}, String(c.solvedToday || 0))),
          el('div', { class: 'dash-pulse-foot' }, String(c.solvedWeek || 0) + ' solved in the last 7 days')));
      var cards = [
        metric('Open tickets', c.open || 0, 'Currently awaiting resolution', { status: 'open', assignee: '', q: '' }, 'blue', 'data-stat-open'),
        metric('Pending', c.pending || 0, 'Waiting for a customer', { status: 'pending', assignee: '', q: '' }, 'violet', 'data-stat-pending'),
        metric('Needs an owner', c.unassigned || 0, 'Active tickets without an assignee', { status: 'active', assignee: 'none', q: '' }, 'amber', 'data-stat-unassigned'),
        metric('Urgent priority', c.urgent || 0, 'Active urgent tickets', { status: 'active', assignee: '', q: '', columnFilters: { priority: 'urgent' } }, 'rose', 'data-stat-urgent'),
        metric('Assigned to you', c.mine || 0, 'Your active workload', { status: 'active', assignee: 'me', q: '' }, 'green', 'data-stat-mine')
      ];
      if (c.breached !== null && c.breached !== undefined) cards.push(metric('SLA breached', c.breached, 'Tickets outside their SLA target', { status: '', assignee: '', q: '', sla: 'breached' }, 'rose', 'data-stat-breached'));
      var daily = Array.isArray(dash.daily) ? dash.daily : [], maxDaily = Math.max(1, ...daily.map(function (d) { return Math.max(Number(d.created) || 0, Number(d.solved) || 0); }));
      var createdTotal = daily.reduce(function (n, d) { return n + (Number(d.created) || 0); }, 0);
      var solvedTotal = daily.reduce(function (n, d) { return n + (Number(d.solved) || 0); }, 0);
      var trend = el('section', { class: 'dash-panel dash-trend' },
        el('div', { class: 'dash-panel-head' },
          el('div', {}, el('span', { class: 'dash-eyebrow' }, 'LAST 7 DAYS'), el('h3', {}, 'Ticket activity'), el('p', { class: 'm' }, 'New tickets compared with tickets solved')),
          el('div', { class: 'dash-trend-totals' }, el('span', {}, el('b', { class: 'dash-dot created' }), createdTotal + ' created'), el('span', {}, el('b', { class: 'dash-dot solved' }), solvedTotal + ' solved'))),
        el('div', { class: 'dash-chart', role: 'img', 'aria-label': 'Last seven days: ' + createdTotal + ' tickets created and ' + solvedTotal + ' solved' },
          daily.map(function (d) { var a = Number(d.created) || 0, b = Number(d.solved) || 0; return el('div', { class: 'dash-day', title: d.label + ': ' + a + ' created, ' + b + ' solved' },
            el('div', { class: 'dash-day-bars' }, el('span', { class: 'dash-bar created', style: 'height:' + Math.max(a ? 5 : 2, Math.round(100 * a / maxDaily)) + '%' }), el('span', { class: 'dash-bar solved', style: 'height:' + Math.max(b ? 5 : 2, Math.round(100 * b / maxDaily)) + '%' })),
            el('span', { class: 'dash-day-label' }, d.label)); })));
      var ticketList = function (title, rows, empty, eyebrow, showStatus) {
        rows = Array.isArray(rows) ? rows : [];
        var box = el('section', { class: 'dash-panel dash-ticket-panel' },
          el('div', { class: 'dash-panel-head' }, el('div', {}, el('span', { class: 'dash-eyebrow' }, eyebrow), el('h3', {}, title)), el('span', { class: 'dash-count' }, String(rows.length))));
        if (!rows.length) box.appendChild(el('div', { class: 'dash-empty' }, el('span', { class: 'dash-empty-mark' }, '✓'), el('strong', {}, 'All clear'), el('p', {}, empty)));
        rows.forEach(function (t) {
          box.appendChild(el('button', { type: 'button', class: 'dash-ticket-row', 'data-open': String(t.number), onclick: function () { open(t.number); } },
            el('span', { class: 'dash-ticket-main' }, el('span', { class: 'dash-ticket-title' }, '#' + t.number + ' · ' + t.subject), el('span', { class: 'dash-ticket-meta' }, (t.requester || 'Unknown requester') + ' · ' + ago(t.updatedAt))),
            el('span', { class: 'dash-ticket-tags' }, showStatus ? el('span', { class: 'badge s-' + t.status }, statusName(t)) : null, el('span', { class: 'dash-priority ' + (t.priority || 'normal') }, cap(t.priority || 'normal')))));
        });
        return box;
      };
      var st = dash.setup || {}, steps = [
        [st.inbox, 'Connect your support inbox', 'Route customer emails directly into EffDesk', function () { api('mail-get').then(function (r) { if (!r.ok) return say(r.body.error, true); closePanes(); settings = r.body; draw(); }); }],
        [st.articles, 'Publish your first help article', 'Give customers a self-service answer', loadArticles],
        [st.team, 'Invite your team', 'Bring agents into the workspace', function () { location_go('/app.html'); }],
        [st.firstTicket, 'Create your first ticket', 'Try the full agent workflow', function () { closePanes(); creating = true; newf = blankNew(); draw(); }]
      ];
      var todo = steps.filter(function (x) { return !x[0]; }), setup = null;
      if (todo.length) {
        setup = el('section', { class: 'dash-panel dash-setup', 'data-setup': '1' },
          el('div', { class: 'dash-panel-head' }, el('div', {}, el('span', { class: 'dash-eyebrow' }, 'GETTING STARTED'), el('h3', {}, 'Make EffDesk yours')), el('span', { class: 'dash-count' }, (steps.length - todo.length) + ' / ' + steps.length)),
          el('div', { class: 'dash-setup-track' }, el('span', { style: 'width:' + Math.round(100 * (steps.length - todo.length) / steps.length) + '%' })));
        todo.forEach(function (x) { setup.appendChild(el('button', { type: 'button', class: 'dash-setup-row', onclick: x[3] }, el('span', { class: 'dash-setup-check' }, '＋'), el('span', { class: 'dash-setup-copy' }, el('strong', {}, x[1]), el('span', {}, x[2])), el('span', { class: 'dash-setup-arrow' }, '→'))); });
      }
      var portal = dash.portal ? el('section', { class: 'dash-portal', 'data-portal': '1' }, el('span', { class: 'dash-portal-mark' }, '↗'), el('span', { class: 'dash-portal-copy' }, el('strong', {}, 'Your customer portal is ready'), el('span', {}, 'Share your self-service support experience with customers')), el('a', { href: dash.portal, target: '_blank', rel: 'noopener' }, 'Open portal')) : null;
      return el('div', { class: 'page wide dash-page' }, hero, el('div', { class: 'dash-metrics' }, cards),
        el('div', { class: 'dash-content-grid' }, trend, ticketList('Needs attention', dash.unassigned, 'No active tickets are waiting for an owner.', 'PRIORITY QUEUE', true)),
        el('div', { class: 'dash-lower-grid' }, ticketList('Assigned to you', dash.mine, 'Your queue is clear. Nice work.', 'MY WORK', true), ticketList('Recently updated', dash.recent, 'There is no ticket activity yet.', 'LATEST ACTIVITY', true)),
        setup, portal);
    }
    function location_go(u) { nav.go(u); }
    function reportPane() {
      if (report.locked) return el('div', { class: 'page' }, el('h2', {}, 'Reports'), el('div', { class: 'pcard' }, el('p', {}, 'See volume, response times, who solved what and SLA results, and download the tickets as a spreadsheet.'), lock('reports')));
      var r = report, top = Math.max.apply(null, [1].concat(r.perDay.map(function (d) { return Math.max(d.created, d.solved); })));
      var stat = function (label, value, sub) { return el('div', { class: 'stat' }, el('div', { class: 'sv' }, value), el('div', { class: 'sl' }, label), sub ? el('div', { class: 'm' }, sub) : null); };
      var range = sel('Report range', String(reportDays), [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']], function (v) { reportDays = Number(v); loadReport(); });
      var chart = el('div', { class: 'chart', role: 'img', 'aria-label': 'Tickets created and solved per day: ' + r.perDay.reduce(function (a, d) { return a + d.created; }, 0) + ' created, ' + r.perDay.reduce(function (a, d) { return a + d.solved; }, 0) + ' solved' }, r.perDay.map(function (d) { return el('span', { class: 'day', title: d.day + ': ' + d.created + ' created, ' + d.solved + ' solved' }, el('i', { class: 'c', style: 'height:' + Math.round(100 * d.created / top) + '%' }), el('i', { class: 's', style: 'height:' + Math.round(100 * d.solved / top) + '%' })); }));
      return el('div', { class: 'page wide' }, el('div', { class: 'bar' }, el('h2', {}, 'Reports'), el('span', { class: 'grow' }), range, el('button', { type: 'button', class: 'btn l', 'data-report-csv': '1', onclick: function () { api('report-csv', { days: reportDays }).then(function (x) { if (!x.ok) return say(x.body.error, true); var u = root.URL.createObjectURL(new root.Blob([x.body.csv], { type: 'text/csv' })), a = doc.createElement('a'); a.href = u; a.download = x.body.filename; doc.body.appendChild(a); a.click(); doc.body.removeChild(a); setTimeout(function () { root.URL.revokeObjectURL(u); }, 1000); }); } }, 'Download CSV')),
        el('div', { class: 'stats' }, stat('Tickets created', String(r.total), r.truncated ? 'Showing the latest 5,000' : ''), stat('Customer satisfaction', r.csat && r.csat.rate !== null ? r.csat.rate + '%' : 'No ratings yet', r.csat ? r.csat.good + ' positive of ' + r.csat.rated + ' rated · average ' + (r.csat.average == null ? '—' : r.csat.average + '/5') + ' · ' + r.csat.sent + ' asked' : ''), stat('First reply, average', minsText(r.firstReply.avgMin), 'median ' + minsText(r.firstReply.medianMin) + ' · ' + r.firstReply.answered + ' answered'), stat('Time to solve, average', minsText(r.resolution.avgMin), 'median ' + minsText(r.resolution.medianMin) + ' · ' + r.resolution.solved + ' solved'), r.sla ? stat('SLA met', r.sla.rate === null ? '—' : r.sla.rate + '%', r.sla.breached + ' breached or missed') : null),
        el('div', { class: 'rcard' }, el('h3', {}, 'Created and solved per day'), chart, el('div', { class: 'legend m' }, el('span', { class: 'k c' }), ' Created ', el('span', { class: 'k s' }), ' Solved')),
        r.chatPerformance ? el('section', { class: 'chat-performance', 'aria-label': 'Live Chat performance' },
          el('div', { class: 'bar' }, el('div', {}, el('h3', {}, 'Live Chat performance'), el('p', { class: 'm' }, 'Chat response and resolution metrics for the selected period, plus the current queue.')), el('span', { class: 'grow' })),
          el('div', { class: 'stats' },
            stat('Chats started', String(r.chatPerformance.total), r.chatPerformance.truncated ? 'Showing the latest 5,000' : 'In selected period'),
            stat('Active now', String(r.chatPerformance.active), 'Across all open conversations'),
            stat('Waiting for an agent', String(r.chatPerformance.waiting), 'Currently unassigned'),
            stat('Answered', String(r.chatPerformance.answered), 'Chats with a first reply'),
            stat('First reply, average', minsText(r.chatPerformance.firstReply.avgMin), 'Median ' + minsText(r.chatPerformance.firstReply.medianMin)),
            stat('Resolved', String(r.chatPerformance.resolved), 'In selected period'),
            stat('Time to resolve, average', minsText(r.chatPerformance.resolution.avgMin), 'Median ' + minsText(r.chatPerformance.resolution.medianMin))),
          el('div', { class: 'rgrid' }, hlist('Current active chats by agent', r.chatPerformance.activeByAgent || []))
        ) : null,
        el('div', { class: 'rgrid' }, hlist('By status', r.byStatus), hlist('By priority', r.byPriority), hlist('By channel', r.byChannel), hlist('By type', r.byType), hlist('By queue', r.byQueue), hlist('Solved by', r.solvedBy), hlist('Busiest labels', r.labels)));
    }
    function field(k, ph) { return el('input', { 'aria-label': k, placeholder: ph, maxlength: '200' }); }
    var blankNew = function () { return { subject: '', requesterName: '', requesterEmail: '', body: '', bodyHtml: '', firstKind: 'agent', status: 'open', assigneeId: '', queueId: '', clientId: '', type: 'question', priority: 'normal', tags: '', cc: '', follow: false, custom: {}, lifecycleParentTicketNumber: null }; };
    var newf = blankNew();
    // the New ticket form: properties on the left, the subject and the first message on the right, and a choice of how it is sent
    function newPane() {
      var inp = function (key, label, ph, type) { var i = el('input', { 'aria-label': label || key, placeholder: ph || '', maxlength: '200', type: type || 'text' }); i.value = newf[key]; i.addEventListener('input', function () { newf[key] = i.value; }); return i; };
      var f = { subject: inp('subject', 'subject', 'Subject'), requesterName: inp('requesterName', 'requesterName', 'Name (optional)'), requesterEmail: inp('requesterEmail', 'requesterEmail', 'name@example.com', 'email') };
      f.subject.className = 'newsubj'; f.subject.setAttribute('maxlength', '200');
      var kk = { agent: ['Public reply', 'placeholder-agent'], note: ['Internal note', ''], requester: ['Customer message', ''] };
      var PH = { agent: 'Write the first reply. The requester is emailed.', note: 'Write an internal note. Only your team sees it.', requester: 'What is the request? Paste a picture here or attach files.' };
      var body = el('textarea', { 'aria-label': 'First message', placeholder: PH[newf.firstKind] }); body.value = newf.body;
      body.addEventListener('input', function () { newf.body = body.value; if (newf.lifecycleParentTicketNumber) { draft = newf.body; draftHtml = newf.bodyHtml || ''; saveTicketDraft(newf.lifecycleParentTicketNumber); } }); body.addEventListener('paste', pasteFiles(null));
      var richNewEditor = root.EffArticleEditor ? root.EffArticleEditor.create(doc, { html: newf.bodyHtml || (newf.body ? '<p>' + htmlEsc(newf.body).replace(/\n/g, '<br>') + '</p>' : ''), canSource: has('article_import'), canImport: has('article_import'), hideVideo: true, say: say, upload: uploadHelpImage, importPdf: uploadHelpPdf }) : null;
      if (richNewEditor) { richNewEditor.area.addEventListener('paste', pasteFiles(null)); richNewEditor.area.addEventListener('input', function () { newf.bodyHtml = richNewEditor.getHtml(); newf.body = htmlPlain(newf.bodyHtml); body.value = newf.body; if (newf.lifecycleParentTicketNumber) { draft = newf.body; draftHtml = newf.bodyHtml; saveTicketDraft(newf.lifecycleParentTicketNumber); } }); }
      var bodyBox = richNewEditor ? richNewEditor.el : editor(body, null);
      var put = function (k) { return function (v) { newf[k] = v; }; };
      var reset = function () { newf = blankNew(); pending = []; };
      var tags = inp('tags', 'Labels', 'Labels, separated by commas'), cc = inp('cc', 'CC', 'Copy these people on replies');
      var dl = el('datalist', { id: 'dl-new-labels' }, labels.map(function (l) { return el('option', { value: l.name }); })); tags.setAttribute('list', 'dl-new-labels');
      var fieldIn = function (fd) {
        var v = newf.custom[fd.key], set = function (x) { newf.custom[fd.key] = x; };
        if (fd.type === 'dropdown') return sel(fd.label, v === undefined ? '' : String(v), [['', '—']].concat(fd.options.map(function (o) { return [o, o]; })), function (x) { if (x === '') delete newf.custom[fd.key]; else set(x); });
        if (fd.type === 'checkbox') { var cb = el('input', { type: 'checkbox', 'aria-label': fd.label, 'data-field': fd.key }); cb.checked = v === true; cb.addEventListener('change', function () { set(cb.checked); }); return cb; }
        var i = el('input', { type: fd.type === 'number' ? 'number' : fd.type === 'date' ? 'date' : 'text', 'aria-label': fd.label, 'data-field': fd.key, value: v === undefined ? '' : String(v), maxlength: '500' }); i.addEventListener('input', function () { if (i.value === '') delete newf.custom[fd.key]; else set(i.value); }); return i;
      };
      var follow = el('input', { type: 'checkbox', 'aria-label': 'Follow this ticket' }); follow.checked = !!newf.follow; follow.addEventListener('change', function () { newf.follow = follow.checked; });
      var side = el('aside', { class: 'col props newside', 'aria-label': 'New ticket properties' },
        prop('Requester', el('div', {}, f.requesterEmail, f.requesterName)),
        prop('Assignee', el('div', {}, sel('Assignee', newf.assigneeId, [['', 'Unassigned'], [meId, 'Me (take it)']].concat(agents.filter(function (a) { return a.id !== meId; }).map(function (a) { return [a.id, a.name || a.email]; })), put('assigneeId')))),
        prop('Followers', el('label', { class: 'chk' }, follow, ' Follow this ticket')),
        prop('Priority', sel('Priority', newf.priority, [['low', 'Low'], ['normal', 'Normal'], ['high', 'High'], ['urgent', 'Urgent']], put('priority'))),
        prop('Type', sel('Type', newf.type, [['question', 'Question'], ['incident', 'Incident'], ['problem', 'Problem'], ['task', 'Task']], put('type'))),
        has('queues') ? prop('Queue', sel('Queue', newf.queueId, [['', 'No queue']].concat(queues.map(function (q) { return [String(q.id), q.name]; })), put('queueId'))) : null,
        has('clients') ? prop('Client', sel('Client', newf.clientId, [['', 'No client']].concat(clients.map(function (k) { return [String(k.id), k.name]; })), put('clientId'))) : null,
        prop('Labels', el('div', {}, tags, dl)), prop('CC', cc),
        has('custom_fields') ? fields.map(function (fd) { return prop(fd.label, fieldIn(fd)); }) : null);
      var modeTab = function (k) { return el('button', { type: 'button', role: 'tab', 'data-new-kind': k, 'aria-selected': String(newf.firstKind === k), onclick: function () { newf.firstKind = k; if (k === 'requester') newf.status = newf.status; draw(); } }, kk[k][0]); };
      var macroSel = macros.length ? sel('Apply macro', '', [['', 'Apply macro']].concat(macros.map(function (m) { return [String(m.id), m.name]; })), function (v) { var m = macros.filter(function (y) { return String(y.id) === v; })[0]; if (!m) return; var first = String(newf.requesterName || '').split(' ')[0] || 'there'; var oldBody = newf.body, macroBody = m.body.replace(/\{\{\s*name\s*\}\}/g, first).replace(/\{\{\s*agent\s*\}\}/g, meName); newf.body = (oldBody ? oldBody + '\n\n' : '') + macroBody; newf.bodyHtml = (newf.bodyHtml || (oldBody ? '<p>' + htmlEsc(oldBody).replace(/\n/g, '<br>') + '</p>' : '')) + (macroBody ? '<p>' + htmlEsc(macroBody).replace(/\n/g, '<br>') + '</p>' : ''); if (m.status) newf.status = m.status; if (m.priority) newf.priority = m.priority; if (m.add_tags) newf.tags = [newf.tags, m.add_tags].filter(Boolean).join(', '); draw(); }) : null;
      var statusSel = sel('Submit as', newf.status, [['open', 'Open'], ['pending', 'Pending'], ['on_hold', 'On hold'], ['solved', 'Solved']], function (v) { newf.status = v; draw(); });
      var submit = function () {
        var patch = { status: newf.status }; if (newf.assigneeId) patch.assigneeId = newf.assigneeId; if (newf.queueId) patch.queueId = newf.queueId; if (newf.clientId) patch.clientId = newf.clientId; if (newf.type !== 'question') patch.type = newf.type; if (newf.priority !== 'normal') patch.priority = newf.priority; if (newf.cc.trim()) patch.cc = newf.cc; if (Object.keys(newf.custom).length) patch.custom = newf.custom;
        if (newf.status === 'open') delete patch.status;
        var htmlBody = richNewEditor ? richNewEditor.getHtml() : undefined, bodyText = richNewEditor ? htmlPlain(htmlBody) : body.value;
        newf.body = bodyText;
        api('create', { subject: f.subject.value, requesterName: f.requesterName.value, requesterEmail: f.requesterEmail.value, body: bodyText, htmlBody: htmlBody, firstKind: newf.firstKind, tags: newf.tags, priority: newf.priority, patch: patch, follow: newf.follow, attachmentIds: pending.map(function (p) { return p.id; }), channel: newf.lifecycleParentTicketNumber ? 'email' : undefined, lifecycleParentTicketNumber: newf.lifecycleParentTicketNumber || undefined }).then(function (r) {
          if (!r.ok) return say(r.body.error, true); note = ''; var warn = r.body.warning; if (newf.lifecycleParentTicketNumber) clearTicketDraft(newf.lifecycleParentTicketNumber); reset(); creating = false;
          return Promise.all([open(r.body.ticket.number), refresh(), loadInit()]).then(function () { if (warn) say('Created, but some properties were not saved: ' + warn, true); });
        });
      };
      var main1 = el('div', { class: 'col newmain' }, f.subject,
        el('div', { class: 'compose' }, el('div', { class: 'modes', role: 'tablist' }, modeTab('agent'), modeTab('note'), modeTab('requester'), macroSel), bodyBox, el('div', { class: 'bar' }, picker(null))),
        el('div', { class: 'bar newsubmit' }, el('button', { class: 'btn l', type: 'button', onclick: function () { if (!newf.lifecycleParentTicketNumber) pending.forEach(function (p) { api('delete-file', { id: p.id }); }); reset(); creating = false; draw(); } }, 'Cancel'), statusSel, el('button', { class: 'btn', type: 'button', 'data-create': '1', onclick: submit }, 'Submit as ' + cap(newf.status))));
      return el('div', { class: 'page newt' }, el('h2', {}, 'New ticket'), el('div', { class: 'newgrid' }, side, main1));
    }

    // ── Manage: queues, clients and macros ──
    // business hours for the SLA clock
    var DAYN = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
    function hoursPane() {
      var box = el('div', { class: 'pcard', 'data-hours': '1' }, el('h3', {}, 'Business hours'));
      if (!hoursCfg) { api('sla-hours-get').then(function (r) { hoursCfg = r.ok ? r.body.hours : { enabled: false, tz: 'UTC', schedule: {} }; draw(); }); box.appendChild(el('p', { class: 'm' }, 'Loading…')); return box; }
      var h = hoursCfg, on = el('input', { type: 'checkbox', 'aria-label': 'Count only business hours' }); on.checked = !!h.enabled;
      var tz = el('input', { 'aria-label': 'Time zone', value: h.tz && h.tz !== 'UTC' ? h.tz : (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } })(), placeholder: 'America/Los_Angeles' });
      var rows = DAYN.map(function (d) { var x = h.schedule[d[0]] || {}, a = el('input', { type: 'time', 'aria-label': d[1] + ' opens', value: x.start || '' }), b = el('input', { type: 'time', 'aria-label': d[1] + ' closes', value: x.end || '' }); return { d: d[0], a: a, b: b, row: el('div', { class: 'bar' }, el('span', { style: 'width:90px' }, d[1]), a, ' to ', b) }; });
      box.appendChild(el('p', { class: 'm' }, 'When this is on, the SLA clock only runs during these hours in this time zone, so a ticket that comes in on Friday evening is not late on Saturday. Leave a day blank for closed.'));
      box.appendChild(el('label', { class: 'm' }, on, ' Count only business hours')); box.appendChild(el('div', { class: 'bar' }, tz));
      rows.forEach(function (r) { box.appendChild(r.row); });
      if (isAdmin) box.appendChild(el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-hours-save': '1', onclick: function () { var sch = {}; rows.forEach(function (r) { if (r.a.value || r.b.value) sch[r.d] = { start: r.a.value, end: r.b.value }; }); api('sla-hours-save', { enabled: on.checked, tz: tz.value.trim(), schedule: sch }).then(function (r) { if (!r.ok) return say(r.body.error, true); hoursCfg = r.body.hours; say(on.checked ? 'Business hours saved. SLA clocks now count only these hours.' : 'Business hours are off: SLA clocks run around the clock.'); }); } }, 'Save business hours')));
      return box;
    }
    var RULE_FIELDS = { priority: ['is', 'is_not'], status: ['is', 'is_not'], channel: ['is', 'is_not'], type: ['is', 'is_not'], tag: ['is', 'is_not'], subject: ['contains'], message: ['contains'], sender_domain: ['is'], hours_idle: ['gte'] };
    var RULE_ENUM = { priority: ['low', 'normal', 'high', 'urgent'], status: ['open', 'pending', 'on_hold', 'solved', 'closed'], channel: ['web', 'email', 'api', 'portal', 'chat', 'whatsapp'], type: ['question', 'incident', 'problem', 'task'] };
    var RULE_ACTIONS = [['set_priority', 'Set priority'], ['set_status', 'Set status'], ['set_type', 'Set type'], ['add_tag', 'Add label'], ['assign', 'Assign to'], ['set_queue', 'Move to queue'], ['add_note', 'Add internal note'], ['auto_reply', 'Send public reply']];
    function ruleEditor() {
      var again = function () { draw(); };
      var txt = function (label, value, on, ph) { var i = el('input', { 'aria-label': label, value: value || '', placeholder: ph || '', maxlength: '2000' }); i.addEventListener('input', function () { on(i.value); }); return i; };
      var name = txt('Rule name', rd.name, function (v) { rd.name = v; }, 'Rule name, for example Refunds are urgent');
      var ev = sel('When', rd.event, [['created', 'When a ticket is created'], ['customer_reply', 'When the customer replies'], ['time', 'Every hour, for idle tickets']], function (v) { rd.event = v; if (v === 'time' && !rd.conditions.some(function (c) { return c.field === 'hours_idle'; })) rd.conditions.push({ field: 'hours_idle', op: 'gte', value: '168' }); again(); });
      var conds = rd.conditions.map(function (c, i) {
        var f = sel('Condition field', c.field, Object.keys(RULE_FIELDS).map(function (k) { return [k, k.replace('_', ' ')]; }), function (v) { c.field = v; c.op = RULE_FIELDS[v][0]; c.value = RULE_ENUM[v] ? RULE_ENUM[v][0] : ''; again(); });
        var o = sel('Condition operator', c.op, RULE_FIELDS[c.field].map(function (x) { return [x, x.replace('_', ' ')]; }), function (v) { c.op = v; });
        var v = RULE_ENUM[c.field] ? sel('Condition value', c.value, RULE_ENUM[c.field].map(function (x) { return [x, x]; }), function (x) { c.value = x; }) : txt('Condition value', c.value, function (x) { c.value = x; }, c.field === 'hours_idle' ? 'hours' : 'text');
        return el('div', { class: 'bar', 'data-cond': String(i) }, f, o, v, el('button', { type: 'button', class: 'btn l sm', 'aria-label': 'Remove condition', onclick: function () { rd.conditions.splice(i, 1); again(); } }, '×'));
      });
      var acts = rd.actions.map(function (a, i) {
        var t = sel('Action', a.type, RULE_ACTIONS, function (v) { a.type = v; a.value = ''; again(); });
        var v = RULE_ENUM[a.type.replace('set_', '')] ? sel('Action value', a.value, [['', 'Choose…']].concat(RULE_ENUM[a.type.replace('set_', '')].map(function (x) { return [x, x]; })), function (x) { a.value = x; })
          : a.type === 'assign' ? sel('Action value', a.value, [['', 'Choose…'], ['none', 'Nobody']].concat([['round_robin', 'Next available agent']].concat(agents.map(function (x) { return [x.id, x.name || x.email]; }))), function (x) { a.value = x; })
          : a.type === 'set_queue' ? sel('Action value', a.value, [['', 'Choose…'], ['none', 'No queue']].concat(queues.map(function (x) { return [String(x.id), x.name]; })), function (x) { a.value = x; })
          : a.type === 'auto_reply' ? (function() {
              var rich = root.EffArticleEditor ? root.EffArticleEditor.create(doc, { html: a.value || '', canSource: has('article_import'), canImport: has('article_import'), hideVideo: true, emailMode: true, say: say, upload: uploadHelpImage, importPdf: uploadHelpPdf }) : null;
              var box = el('div', { style: 'width:100%;margin-top:8px;margin-bottom:8px;' },
                el('p', { class: 'm' }, 'Compose a formatted public reply or edit its HTML source. Variables such as {{name}}, {{ticket_number}} and {{ticket_subject}} are supported.'),
                rich ? rich.el : el('textarea', { 'aria-label': 'Action value', rows: '14', placeholder: 'Write the automated reply or paste HTML.' }));
              if (rich) {
                rich.area.addEventListener('input', function () { a.value = rich.getHtml(); });
                var source = rich.el.querySelector('.ae-src'); if (source) source.addEventListener('input', function () { a.value = source.value; });
                if (has('ai_assist')) {
                  var aiMode = sel('AI rewrite', '', [['', '✦ Rewrite with AI…'], ['friendlier', 'Friendlier'], ['shorter', 'Shorter'], ['clearer', 'Clearer'], ['formal', 'More formal'], ['fix', 'Fix spelling and grammar']], function (v) {
                    if (!v) return;
                    var text = htmlPlain(rich.getHtml()); if (!text) return say('Write a message first, then choose how to rewrite it.', true);
                    aiBusy = 'automation'; draw();
                    api('ai-rewrite', { mode: v, text: text }).then(function (r) { aiBusy = ''; if (!r.ok) return say(r.body.error || 'The AI could not answer.', true); rich.setHtml('<p>' + htmlEsc(r.body.text).replace(/\n/g, '<br>') + '</p>'); a.value = rich.getHtml(); draw(); });
                  });
                  box.insertBefore(el('div', { class: 'bar', style: 'margin:6px 0;' }, aiMode, el('span', { class: 'm' }, 'AI tools are included with Suite and Pro. Review the result before saving.')), rich.el);
                }
              } else { var ta = box.querySelector('textarea'); ta.value = a.value || ''; ta.addEventListener('input', function () { a.value = ta.value; }); }
              return box;
          })()
          : txt('Action value', a.value, function (x) { a.value = x; }, a.type === 'add_tag' ? 'label' : 'text');
        
        var isRich = a.type === 'auto_reply';
        return el('div', { class: 'bar', 'data-act': String(i), style: isRich ? 'flex-wrap: wrap; align-items: flex-start;' : '' }, 
            t, 
            el('div', { style: isRich ? 'flex: 1 1 100%;' : 'flex: 1;' }, v), 
            el('button', { type: 'button', class: 'btn l sm', 'aria-label': 'Remove action', onclick: function () { rd.actions.splice(i, 1); again(); } }, '×')
        );
      }); // <-- This closing bracket was missing!
      
      var once = el('input', { type: 'checkbox', 'aria-label': 'Run once per ticket' }); once.checked = rd.once !== false; once.addEventListener('change', function () { rd.once = once.checked; });
      var on = el('input', { type: 'checkbox', 'aria-label': 'Rule is on' }); on.checked = rd.active !== false; on.addEventListener('change', function () { rd.active = on.checked; });
      return el('div', { class: 'mlist' }, el('div', { class: 'page', style: 'padding:12px 0' }, name, ev,
        el('h3', {}, 'If all of these are true'), conds, el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn l sm', 'data-cond-add': '1', onclick: function () { if (rd.conditions.length < 8) rd.conditions.push({ field: 'priority', op: 'is', value: 'normal' }); again(); } }, 'Add condition')),
        el('h3', {}, 'Then do'), acts, el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn l sm', 'data-act-add': '1', onclick: function () { if (rd.actions.length < 6) rd.actions.push({ type: 'add_tag', value: '' }); again(); } }, 'Add action')),
        el('label', { class: 'm' }, once, ' Run only once per ticket'), el('label', { class: 'm' }, on, ' Rule is on'),
        el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-rule-save': '1', onclick: function () { api('rule-save', rd).then(function (r) { if (!r.ok) return say(r.body.error, true); rd = null; rules = null; say('Automation saved.'); }); } }, 'Save automation'), el('button', { type: 'button', class: 'btn l', onclick: function () { rd = null; again(); } }, 'Cancel'))));
    }
    function loadDeletionStatus() {
      if (role !== 'owner') return Promise.resolve();
      deletionLoading = true; deletionStatus = null;
      return fetchFn('/api/account-deletion?orgId=' + encodeURIComponent(orgId), { method: 'GET', credentials: 'same-origin', cache: 'no-store' }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          deletionLoading = false;
          deletionStatus = res.ok ? data : { error: data.error || 'Could not load workspace deletion status.' };
          if (manage === 'deletion') draw();
        });
      }).catch(function () {
        deletionLoading = false; deletionStatus = { error: 'Could not reach the server. Check your connection and try again.' };
        if (manage === 'deletion') draw();
      });
    }
    function managePane() {
      // the settings are grouped by what they are for; each entry: id, name, what it does, the plan feature it needs (if any)
      var groups = [
        ['Agents and access', [['team', 'Agents', 'Your team: roles, permissions, recent activity and tickets.'], ['sso', 'Single sign-on', 'Let people sign in with your company identity provider.', 'sso'], ['roles', 'Custom roles', 'Decide exactly what each agent may change.', 'custom_roles'], ['support', 'Support visits', 'See when EffDesk support looked at this workspace.']]],
        ['Tickets', [['routing', 'Routing', 'Hand new tickets to the right agent automatically.', 'routing'], ['queues', 'Queues', 'Split work between teams and send tickets to the right one.', 'queues'], ['statuses', 'Ticket statuses', 'Add your own statuses, like Waiting on vendor.', 'queues'], ['helplook', 'Help center look', 'Pick a theme, colours and the headline of your help center.', 'help_center_basic'], ['wstatus', 'Status page', 'A public page where your customers see outages and planned work.', 'queues'], ['fields', 'Ticket fields', 'Add your own fields to every ticket.', 'custom_fields'], ['ticket-layout', 'Ticket sidebar layout', 'Choose which ticket properties appear and how they are ordered.'], ['macros', 'Macros', 'Saved replies that also set status, priority and labels.'], ['triggers', 'Automations', 'Rules that act on tickets by themselves.', 'triggers'], ['sla', 'SLA and hours', 'Reply and solve targets, and business hours.', 'sla']]],
        ['Customers', [['contacts', 'Contacts', 'Requester profiles, contact details and company relationships.', 'clients'], ['clients', 'Companies', 'Manage the companies your customers belong to.', 'clients']]],
        ['Channels', [['helpwidget', 'Help center and search widget', 'Your public help center, request page and a search box for your website.'], ['forms', 'Request forms', 'Forms customers fill in on the help center.', 'request_forms'], ['chat', 'Live chat', 'A chat button for your website.', 'live_chat'], ['whatsapp', 'WhatsApp', 'Answer customers who message your WhatsApp number.', 'whatsapp']]],
        ['Data and compliance', [['environments', 'Environments', 'Create and manage an isolated sandbox for safe testing.', 'sandbox'], ['migrate', 'Import from Zendesk or Freshdesk', 'Bring your tickets and help articles over. Customers are not emailed.'], ['audit', 'Audit log', 'Who changed what, and when.', 'audit_log'], ['export', 'Export your data', 'Download your tickets, clients, macros and articles.', 'data_export'], ['deletion', 'Workspace deletion', 'Review or cancel a scheduled deletion of this workspace.']]],
        ['Developers', [['integrations', 'Developer webhooks', 'Manage signed outbound webhooks for Zapier, Make, CRMs and custom systems.'], ['api', 'API', 'Tokens for your own systems.', 'api']]]
      ];
      var flat = []; groups.forEach(function (g) { g[1].forEach(function (t) { if (!(support && t[0] === 'support') && !(t[0] === 'deletion' && role !== 'owner')) flat.push(t); }); });
      var cur = flat.filter(function (t) { return t[0] === manage; })[0] || flat[0];
      var head = el('nav', { class: 'mnav', 'aria-label': 'Manage' }, groups.map(function (g) {
        var items = g[1].filter(function (t) { return !(support && t[0] === 'support') && !(t[0] === 'deletion' && role !== 'owner'); }); if (!items.length) return null;
        var open1 = !mClosed[g[0]];
        return el('div', { class: 'mgroup' }, el('button', { type: 'button', class: 'mgh', 'data-group': g[0], 'aria-expanded': String(open1), onclick: function () { mClosed[g[0]] = open1; draw(); } }, el('span', {}, g[0]), el('span', { class: 'chev', 'aria-hidden': 'true' }, open1 ? '▾' : '▸')), !open1 ? null : items.map(function (t) {
          var locked = t[3] && !has(t[3]);
          return el('button', { type: 'button', class: 'mnav-i', 'data-manage-tab': t[0], 'aria-current': String(manage === t[0]), onclick: function () { manage = t[0]; mEdit = null; if(t[0]==='contacts'){contactProfile=null;contactRows=null;} if(t[0]==='deletion'){deletionStatus=null;loadDeletionStatus();} mDetail = true; draw(); if(t[0]==='contacts')loadContacts(); } }, el('span', {}, t[1]), locked ? el('span', { class: 'mplan' }, PLAN_OF[t[3]] || 'Upgrade') : null);
        }));
      }));
      var body, afterSave = function (msg) { return loadInit().then(function () { mEdit = null; say(msg); }); };
      var guardAdmin = !isAdmin ? el('p', { class: 'm' }, 'Only an owner or an admin can change these.') : null;
      if (manage === 'deletion') {
        if (role !== 'owner') body = el('p', { class: 'm' }, 'Only a workspace owner can view or manage deletion requests.');
        else if (deletionLoading || deletionStatus === null) body = el('div', { class: 'mlist' }, el('p', { class: 'm' }, 'Loading workspace deletion status…'));
        else if (deletionStatus.error) body = el('div', { class: 'mlist' }, el('p', { class: 'msg err', role: 'alert' }, deletionStatus.error), el('button', { type: 'button', class: 'btn l', onclick: loadDeletionStatus }, 'Try again'));
        else {
          var request = deletionStatus.request, status = request && request.status, dateText = function (value) { return value ? new Date(value).toLocaleString() : 'Not available'; };
          var statusCard = request ? el('div', { class: 'mitem' }, el('span', { class: 't' }, 'Request status: ' + cap(status)), el('span', { class: 'm' }, status === 'requested' ? 'Scheduled for ' + dateText(request.scheduledFor) : status === 'processing' ? 'Deletion has started. It can no longer be cancelled.' : status === 'failed' ? 'The last cleanup attempt failed. The scheduled worker will retry; contact support if this persists.' : status === 'completed' ? 'Live workspace data and workspace-prefixed files were deleted.' : status === 'cancelled' ? 'The previous request was cancelled on ' + dateText(request.cancelledAt) + '.' : 'Status updated.'), request.hasError ? el('span', { class: 'm' }, 'A cleanup error is recorded for operator review; technical details are not exposed here.') : null) : null;
          var canCancel = status === 'requested';
          var confirmSlug = el('input', { 'aria-label': 'Type the exact workspace address to confirm', placeholder: slug, autocomplete: 'off', maxlength: '100' });
          var requestForm = !request || status === 'cancelled' ? el('div', { class: 'workspace-deletion-card' }, el('h3', {}, 'Delete this workspace'), el('p', { class: 'm' }, 'This permanently deletes this workspace and its tenant data from EffDesk live systems after a 30-day grace period. Your EffDesk user account and any other workspaces you belong to are not deleted.'), el('p', { class: 'm' }, 'Before requesting deletion, cancel any paid subscription and disconnect integrations or revoke credentials at their providers.'), el('label', { class: 'fld' }, 'Type the exact workspace address: ' + slug, confirmSlug), el('button', { type: 'button', class: 'btn danger', 'data-workspace-delete-request': '1', onclick: function (ev) { var btn = ev.currentTarget; if (confirmSlug.value !== slug) return say('Enter the exact workspace address to continue.', true); if (!root.confirm || !root.confirm('Schedule deletion of this workspace after the 30-day grace period?')) return; btn.disabled = true; fetchFn('/api/account-deletion', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orgId: orgId, confirmSlug: confirmSlug.value }) }).then(function (res) { return res.json().catch(function () { return {}; }).then(function (data) { if (!res.ok) throw new Error(data.error || 'The deletion request could not be submitted.'); deletionStatus = { request: data.request || null }; say(data.existing ? 'A deletion request is already active.' : 'Deletion scheduled. You can cancel during the 30-day grace period.'); return loadDeletionStatus(); }); }).catch(function (error) { btn.disabled = false; say(error.message || 'Could not reach the server. Try again.', true); }); } }, 'Schedule workspace deletion')) : null;
          var cancelButton = canCancel ? el('button', { type: 'button', class: 'btn l', 'data-workspace-delete-cancel': '1', onclick: function (ev) { var btn = ev.currentTarget; if (!root.confirm || !root.confirm('Cancel the scheduled workspace deletion?')) return; btn.disabled = true; fetchFn('/api/account-deletion', { method: 'DELETE', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orgId: orgId }) }).then(function (res) { return res.json().catch(function () { return {}; }).then(function (data) { if (!res.ok) throw new Error(data.error || 'The request could not be cancelled.'); say('Workspace deletion cancelled.'); return loadDeletionStatus(); }); }).catch(function (error) { btn.disabled = false; say(error.message || 'Could not reach the server. Try again.', true); }); } }, 'Cancel scheduled deletion') : null;
          body = el('div', { class: 'mlist workspace-deletion' }, statusCard, requestForm, cancelButton, el('p', { class: 'm' }, 'Important: completion confirms deletion from the live database and workspace file store, not immediate expiry from historical encrypted backups or Neon point-in-time recovery. Backup expiry follows the retention settings configured with those providers; see the deletion and recovery runbooks.'));
        }
      } else if (manage === 'contacts') {
        if(!has('clients')) body=lock('clients');
        else if(contactProfile){
          var cp=contactProfile.contact||{},cpTickets=contactProfile.tickets||[];
          var nm=el('input',{value:cp.name||'',maxlength:'100','aria-label':'Contact name'}),em=el('input',{type:'email',value:cp.email||'',disabled:true,'aria-label':'Contact email'}),ph=el('input',{value:cp.phone||'',maxlength:'60','aria-label':'Phone'}),ttl=el('input',{value:cp.title||'',maxlength:'100','aria-label':'Job title'}),co=el('select',{'aria-label':'Company'},[el('option',{value:''},'No company')].concat(clients.map(function(k){return el('option',{value:String(k.id)},k.name+(k.domain?' · '+k.domain:''));}))),nt=el('textarea',{rows:'4','aria-label':'Internal contact notes',placeholder:'Internal notes about this contact'});co.value=cp.company_id?String(cp.company_id):'';nt.value=cp.notes||'';
          body=el('div',{class:'contact-workspace'},el('div',{class:'contact-page-head'},el('button',{type:'button',class:'btn l sm',onclick:function(){contactProfile=null;contactRows=null;loadContacts();draw();}},'← All contacts'),el('span',{class:'contact-record-type'},'CONTACT PROFILE')),
            el('div',{class:'contact-profile-card'},el('div',{class:'contact-avatar'},initial(cp.name||cp.email)),el('div',{},el('h2',{},cp.name||cp.email),el('p',{class:'m'},cp.email+(cp.company_name?' · '+cp.company_name:'')))),
            el('div',{class:'contact-form-grid'},el('label',{},'Full name',nm),el('label',{},'Email address',em),el('label',{},'Phone',ph),el('label',{},'Job title',ttl),el('label',{},'Company',co),el('label',{class:'contact-notes'},'Internal notes',nt)),
            el('div',{class:'bar'},el('button',{type:'button',class:'btn',onclick:function(){api('contact-save',{email:cp.email,name:nm.value,phone:ph.value,title:ttl.value,companyId:co.value||null,notes:nt.value}).then(function(r){if(!r.ok)return say(r.body.error,true);return api('contact-get',{email:cp.email}).then(function(x){if(x.ok)contactProfile=x.body;say('Contact saved.');draw();});});}},'Save contact'),el('span',{class:'m'},'Last seen '+(cp.last_seen_at?new Date(cp.last_seen_at).toLocaleDateString():'—'))),
            el('h3',{},'Recent tickets'),cpTickets.length?el('div',{class:'contact-ticket-list'},cpTickets.map(function(tk){return el('button',{type:'button',class:'contact-ticket-row',onclick:function(){open(tk.number);}},el('strong',{},'#'+tk.number+' '+tk.subject),el('span',{class:'badge s-'+tk.status},cap(tk.status)),el('small',{},'Updated '+new Date(tk.updated_at).toLocaleDateString()));})):el('p',{class:'m'},'No tickets have been associated with this contact yet.'));
        }else{
          if(contactRows===null){loadContacts();body=el('p',{class:'m'},'Loading contacts…');}
          else{
            var cs=el('input',{type:'search',value:contactSearch,placeholder:'Search contacts by name, email or company…','aria-label':'Search contacts'});cs.addEventListener('input',function(){contactSearch=cs.value;contactOffset=0;root.clearTimeout(contactTimer);contactTimer=root.setTimeout(loadContacts,250);});
            body=el('div',{class:'contact-workspace'},el('div',{class:'contact-page-head contact-page-head-compact'},el('span',{class:'contact-record-type'},contactTotal+' CONTACTS')),
              el('div',{class:'contact-toolbar'},cs,el('button',{type:'button',class:'btn',onclick:function(){var address=root.prompt('Contact email address');if(!address)return;openContact(address.trim());}},'+ Add contact')),
              el('div',{class:'contact-list'},contactRows.map(function(p){return el('button',{type:'button',class:'contact-list-row',onclick:function(){openContact(p.email);}},el('span',{class:'contact-avatar sm'},initial(p.name||p.email)),el('span',{class:'contact-list-copy'},el('strong',{},p.name||p.email),el('span',{class:'m'},p.email),el('small',{},(p.company_name||'No company')+' · '+p.tickets+' tickets')),el('span',{class:'contact-list-arrow'},'›'));})),
              !contactRows.length?el('p',{class:'m'},'No contacts yet. Requester profiles will appear here automatically as tickets arrive.'):null,
              el('div',{class:'contact-pagination'},el('span',{class:'m'},contactTotal?'Showing '+(contactOffset+1)+'–'+Math.min(contactOffset+contactRows.length,contactTotal)+' of '+contactTotal+' contacts':'No contacts found'),el('button',{type:'button',class:'btn l sm',disabled:contactOffset<=0,onclick:function(){contactOffset=Math.max(0,contactOffset-contactLimit);loadContacts();}},'Previous'),el('button',{type:'button',class:'btn l sm',disabled:contactOffset+contactLimit>=contactTotal,onclick:function(){contactOffset+=contactLimit;loadContacts();}},'Next')));
          }
        }
      } else if (manage === 'environments') {
        if (!has('sandbox')) body = lock('sandbox');
        else if (!isAdmin) body = guardAdmin;
        else if (sandboxInfo === null) {
          if (!sandboxLoading) { sandboxLoading = true; api('sandbox-get').then(function(r) { sandboxLoading = false; sandboxInfo = r.ok ? r.body : { error: r.body.error || 'Could not load environment details.' }; draw(); }); }
          body = el('div', { class: 'mlist sandbox-workspace' }, el('p', { class: 'm' }, 'Loading environment details…'));
        } else if (sandboxInfo.error) body = el('div', { class: 'mlist sandbox-workspace' }, el('p', { class: 'm' }, sandboxInfo.error));
        else {
          var isSandboxWorkspace = sandboxInfo.environment === 'sandbox', linked = sandboxInfo.sandbox;
          var envCard = function(kind, title, desc, state) { return el('div', { class: 'sandbox-env-card ' + kind }, el('div', { class: 'sandbox-env-top' }, el('strong', {}, title), el('span', { class: 'sandbox-env-state' }, state)), el('p', { class: 'm' }, desc)); };
          body = el('div', { class: 'mlist sandbox-workspace' },
            el('div', { class: 'sandbox-page-head' }, el('div', {}, el('span', { class: 'sandbox-eyebrow' }, 'WORKSPACE ENVIRONMENTS'), el('h2', {}, 'Production and sandbox'), el('p', { class: 'm' }, 'Keep experiments, workflow changes and integration tests separate from your live customer operations.'))),
            isSandboxWorkspace ? envCard('sandbox', 'Sandbox workspace', 'You are currently working in a sandbox. Changes here do not belong to your production workspace.', 'SANDBOX') : envCard('production', 'Production workspace', 'Your live workspace and customer operations.', 'LIVE'),
            isSandboxWorkspace ? el('p', { class: 'm' }, 'Production workspace: ' + ((sandboxInfo.parent && sandboxInfo.parent.name) || 'Linked production workspace')) :
            linked ? el('div', { class: 'sandbox-existing' }, envCard('sandbox', linked.name, 'Your isolated testing workspace is ready. Team members use their normal EffDesk sign-in.', 'READY'),
              el('p', { class: 'm' }, 'Sandbox address: ' + linked.slug + '. Select it from the workspace switcher in the top bar.')) :
            el('div', { class: 'sandbox-create-card' }, el('div', { class: 'sandbox-create-icon' }, '✳'), el('div', {}, el('h3', {}, 'Create your sandbox'), el('p', { class: 'm' }, 'Provision a separate workspace and copy your current team roles. Production tickets, contacts, integrations, credentials and billing are not copied.')),
              el('button', { type: 'button', class: 'btn', 'data-sandbox-create': '1', onclick: function(ev) {
                var btn = ev.currentTarget;
                if (root.confirm && !root.confirm('Create an isolated sandbox for this workspace?')) return;
                btn.disabled = true; btn.textContent = 'Creating sandbox…';
                api('sandbox-create').then(function(r) {
                  if (!r.ok) { btn.disabled = false; btn.textContent = 'Create sandbox'; return say(r.body.error || 'Could not create the sandbox.', true); }
                  sandboxInfo = { ok: true, environment: 'production', sandbox: r.body.sandbox };
                  post('/api/me').then(function(m) { if (m.ok) orgs = m.body.organizations || orgs; draw(); say(r.body.existing ? 'Your sandbox already exists.' : 'Sandbox created. It is ready in your workspace switcher.'); });
                }).catch(function() { btn.disabled = false; btn.textContent = 'Create sandbox'; say('The server could not be reached.', true); });
              } }, 'Create sandbox')),
            el('p', { class: 'm sandbox-footnote' }, 'Sandbox access is included with the Pro plan. Each environment has its own tickets, contacts, settings and integration connections.'));
        }
      } else if (manage === 'queues') {
        if (!has('queues')) body = lock('queues');
        else { var qn = el('input', { 'aria-label': 'Queue name', placeholder: 'Queue name, for example Billing', maxlength: '60', value: mEdit && mEdit.name || '' });
          body = el('div', { class: 'mlist' }, el('p', { class: 'm' }, 'Queues sort tickets by team or topic. Tickets can sit in one queue, and the Tickets tab filters by it.'), queues.map(function (q) { return el('div', { class: 'mitem', 'data-queue-item': String(q.id) }, el('span', { class: 't' }, q.name + ' · ' + q.active + ' active'), isAdmin ? el('span', { class: 'acts' }, el('button', { type: 'button', class: 'btn l sm', onclick: function () { mEdit = { id: q.id, name: q.name }; draw(); } }, 'Rename'), el('button', { type: 'button', class: 'btn l sm', 'data-queue-delete': String(q.id), onclick: function () { api('queue-delete', { id: q.id }).then(function (r) { if (!r.ok) return noteFrom(r); return afterSave('Queue deleted.'); }); } }, 'Delete')) : null); }),
            guardAdmin || el('div', { class: 'bar' }, qn, el('button', { type: 'button', class: 'btn', 'data-queue-save': '1', onclick: function () { api('queue-save', { id: mEdit && mEdit.id, name: qn.value }).then(function (r) { if (!r.ok) return noteFrom(r); return afterSave('Queue saved.'); }); } }, mEdit ? 'Save name' : 'Add queue'))); }
      } else if (manage === 'helplook') {
        if (!isAdmin) body = guardAdmin;
        else if (hlook === null) { api('help-settings-get').then(function (r) { hlook = r.ok ? r.body : { settings: { theme: 'classic', accent: '', hero_title: '', hero_subtitle: '' }, paid: false }; draw(); }); body = el('p', { class: 'm' }, 'Loading…'); }
        else {
          var hs = hlook.settings, HTHEMES = [['classic', 'Classic', '#e8890c', '#fff3de'], ['midnight', 'Midnight', '#6ea8ff', '#1d2e55'], ['mint', 'Mint', '#1f9d6b', '#d8f5e8'], ['aurora', 'Aurora', '#7c4dff', '#22c1c3'], ['sunset', 'Sunset', '#e4572e', '#c2185b'], ['forest', 'Forest', '#2e7d4f', '#163f29'], ['ocean', 'Ocean', '#0a78c2', '#12b5cb'], ['orchid', 'Orchid', '#b0399f', '#6a2c91'], ['obsidian', 'Obsidian', '#d4af37', '#0b0b0d'], ['champagne', 'Champagne', '#b8893a', '#e8cf9a']];
          var ht = el('input', { 'aria-label': 'Headline', placeholder: 'How can we help?', maxlength: '100', value: hs.hero_title || '' }), hsub = el('input', { 'aria-label': 'Subheading', placeholder: 'Search our articles or browse by topic.', maxlength: '200', value: hs.hero_subtitle || '' }), hac = el('input', { 'aria-label': 'Accent colour', placeholder: '#2f6fed', maxlength: '7', value: hs.accent || '' });
          var chosen = hs.theme;
          var swatches = HTHEMES.map(function (t) { var locked = t[0] !== 'classic' && !hlook.paid; return el('button', { type: 'button', class: 'swatch' + (t[0] === chosen ? ' on' : '') + (locked ? ' locked' : ''), 'data-help-theme': t[0], 'aria-pressed': t[0] === chosen ? 'true' : 'false', title: locked ? t[1] + ' is part of the Team plan' : t[1], onclick: function () { if (locked) return say(t[1] + ' is part of the Team plan. Classic is free.', true); chosen = t[0]; [].slice.call(body.querySelectorAll('[data-help-theme]')).forEach(function (b) { var on = b.getAttribute('data-help-theme') === chosen; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('on', on); }); } }, el('span', { class: 'sw', style: 'background:linear-gradient(135deg,' + t[3] + ',' + t[2] + ')' }), el('span', {}, t[1] + (locked ? ' · Team' : ''))); });
          body = el('div', { class: 'mlist', 'data-help-look': '1' }, el('p', { class: 'm' }, 'How your public help center looks. Classic is free; the other themes, a custom accent colour and your own headline come with the Team plan.'),
            el('div', { class: 'swatches' }, swatches), el('label', { class: 'fld' }, 'Headline', ht), el('label', { class: 'fld' }, 'Subheading', hsub), el('label', { class: 'fld' }, 'Accent colour (hex)', hac),
            el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-help-look-save': '1', onclick: function () { api('help-settings-save', { theme: chosen, accent: hac.value.trim(), heroTitle: ht.value, heroSubtitle: hsub.value }).then(function (r) { if (!r.ok) return noteFrom(r); hlook = null; return afterSave('Saved. Your help center has the new look.'); }); } }, 'Save'), el('a', { class: 'btn l', href: '/help/' + encodeURIComponent(slug), target: '_blank', rel: 'noopener' }, 'View the help center')));
          if (hdomains === null) {
            api('custom-domain-get').then(function (r) { hdomains = r.ok ? r.body : { error: r.body.error || 'Custom-domain settings could not be loaded.' }; if (manage === 'helplook') draw(); });
            body.appendChild(el('p', { class: 'm' }, 'Loading custom-domain settings…'));
          } else {
            var domainInput = el('input', { 'aria-label': 'Custom Help Center domain', placeholder: 'help.example.com', maxlength: '253', autocomplete: 'off' });
            var domainRows = (hdomains.domains || []).map(function (d) {
              var ready = d.status === 'active' && d.sslStatus === 'active';
              var failed = d.status === 'failed' || d.sslStatus === 'failed';
              var stateText = ready ? 'Live and secure' : failed ? 'Needs attention' : 'Setup in progress';
              var stateClass = ready ? 'is-ready' : failed ? 'is-error' : 'is-pending';
              var dns = [];
              var own = d.ownershipVerification || {};
              if (own.name && own.value) dns.push(el('div', { class: 'domain-record' },
                el('span', { class: 'domain-record-kind' }, 'Ownership verification'),
                el('strong', { class: 'domain-record-name' }, own.name),
                el('code', { class: 'domain-record-value' }, own.value),
                el('span', { class: 'domain-record-help' }, 'Add this TXT record at your DNS provider to prove you own the domain.')
              ));
              (d.sslValidationRecords || []).forEach(function (v, i) {
                if (v.txt_name && v.txt_value) dns.push(el('div', { class: 'domain-record' },
                  el('span', { class: 'domain-record-kind' }, 'HTTPS certificate' + (d.sslValidationRecords.length > 1 ? ' · ' + (i + 1) : '')),
                  el('strong', { class: 'domain-record-name' }, v.txt_name),
                  el('code', { class: 'domain-record-value' }, v.txt_value),
                  el('span', { class: 'domain-record-help' }, 'Add this TXT record so browsers can connect securely.')
                ));
              });
              return el('article', { class: 'domain-card' },
                el('div', { class: 'domain-card-top' },
                  el('div', { class: 'domain-card-identity' },
                    el('span', { class: 'domain-card-icon', 'aria-hidden': 'true' }, '↗'),
                    el('div', { class: 'domain-card-title' },
                      el('strong', {}, d.hostname),
                      el('span', { class: 'domain-card-caption' }, 'Custom Help Center address')
                    )
                  ),
                  el('span', { class: 'domain-status ' + stateClass }, stateText)
                ),
                el('div', { class: 'domain-progress' },
                  el('div', { class: 'domain-progress-step ' + (d.status === 'active' ? 'is-complete' : failed ? 'is-failed' : 'is-current') },
                    el('span', { class: 'domain-step-dot' }, d.status === 'active' ? '✓' : '1'),
                    el('span', {}, 'Domain ownership')
                  ),
                  el('div', { class: 'domain-progress-line ' + (d.status === 'active' ? 'is-complete' : '') }),
                  el('div', { class: 'domain-progress-step ' + (d.sslStatus === 'active' ? 'is-complete' : failed ? 'is-failed' : 'is-current') },
                    el('span', { class: 'domain-step-dot' }, d.sslStatus === 'active' ? '✓' : '2'),
                    el('span', {}, 'HTTPS certificate')
                  )
                ),
                el('p', { class: 'domain-card-detail' }, ready
                  ? 'Your custom address is verified and ready to use.'
                  : failed ? 'One or more checks need attention. Review the details below and refresh after making changes.'
                  : 'Complete the DNS records below. EffDesk will automatically recheck your domain.'),
                hdomains.dnsTarget ? el('section', { class: 'domain-dns-section' },
                  el('div', { class: 'domain-section-heading' },
                    el('strong', {}, 'DNS records'),
                    el('span', {}, 'Add these at your domain provider')
                  ),
                  el('div', { class: 'domain-record domain-record-cname' },
                    el('span', { class: 'domain-record-kind' }, 'Traffic · CNAME'),
                    el('strong', { class: 'domain-record-name' }, d.hostname),
                    el('code', { class: 'domain-record-value' }, hdomains.dnsTarget),
                    el('span', { class: 'domain-record-help' }, 'Directs visitors to the EffDesk Help Center. Add this after verification and HTTPS are active.')
                  ),
                  dns.length ? el('div', { class: 'domain-validation-records' }, dns) : el('p', { class: 'domain-empty-hint' }, 'No TXT validation records are needed right now. Refresh status if Cloudflare is still checking your domain.')
                ) : el('p', { class: 'msg err' }, 'The custom-domain DNS target is not configured yet.'),
                d.verificationErrors && d.verificationErrors.length ? el('div', { class: 'domain-errors', role: 'alert' }, d.verificationErrors.join(' · ')) : null,
                el('div', { class: 'domain-card-footer' },
                  el('span', { class: 'domain-provider-state' }, 'Domain: ' + (d.cloudflareStatus || 'pending') + ' · TLS: ' + (d.cloudflareSslStatus || 'pending')),
                  el('div', { class: 'domain-card-actions' },
                    el('button', { type: 'button', class: 'btn l sm', onclick: function () { api('custom-domain-refresh', { id: d.id }).then(function (r) { if (!r.ok) return noteFrom(r); hdomains = null; draw(); say('Domain status refreshed.'); }); } }, '↻ Refresh'),
                    el('button', { type: 'button', class: 'btn l sm', onclick: function () { if (root.confirm && !root.confirm('Remove ' + d.hostname + '? This also removes its Cloudflare hostname and certificate.')) return; api('custom-domain-delete', { id: d.id }).then(function (r) { if (!r.ok) return noteFrom(r); hdomains = null; draw(); say('Custom domain removed. The standard EffDesk address remains available.'); }); } }, 'Remove')
                  )
                )
              );
            });
            body.appendChild(el('div', { class: 'domain-settings', 'data-custom-domains': '1' },
              el('div', { class: 'domain-settings-heading' }, el('div', {}, el('span', { class: 'domain-eyebrow' }, 'HELP CENTER · DOMAINS'), el('h3', {}, 'Your branded domain'), el('p', { class: 'm' }, 'Give customers a familiar, on-brand place to get support. Your standard ' + slug + '.effdesk.com address always stays available.')), el('span', { class: 'domain-heading-mark', 'aria-hidden': 'true' }, '✦')),
              el('p', { class: 'domain-input-label' }, 'Connect a domain you own'),
              hdomains.error ? el('p', { class: 'msg err', role: 'alert' }, hdomains.error) : null,
              !hdomains.configured ? el('p', { class: 'msg' }, 'Custom-domain provisioning is not configured yet. EffDesk must finish the Cloudflare SaaS connection before domains can be added.') : null,
              hdomains.configured ? el('div', { class: 'domain-add-row' }, domainInput, el('button', { type: 'button', class: 'btn', onclick: function () { if (!domainInput.value.trim()) return say('Enter a hostname first.', true); api('custom-domain-add', { hostname: domainInput.value.trim() }).then(function (r) { if (!r.ok) return noteFrom(r); hdomains = null; draw(); say('Domain registered. Add the DNS records shown below, then refresh its status.'); }); } }, 'Add domain')) : null,
              domainRows.length ? el('div', { class: 'domain-card-list' }, domainRows) : el('div', { class: 'domain-empty' }, el('strong', {}, 'No custom domains yet'), el('span', {}, 'Add a domain above whenever you are ready. Your Help Center remains available at ' + slug + '.effdesk.com.'))
            ));
          }
        }
      } else if (manage === 'wstatus') {
        if (!has('queues')) body = lock('queues');
        else if (!isAdmin) body = guardAdmin;
        else if (wst === null) { api('wstatus-list').then(function (r) { wst = r.ok ? r.body : { components: [], incidents: [] }; draw(); }); body = el('p', { class: 'm' }, 'Loading…'); }
        else {
          var reload = function (msg) { return api('wstatus-list').then(function (r) { if (r.ok) wst = r.body; say(msg); }); }, fail2 = function (r) { return noteFrom(r); };
          var LV = [['operational', 'Operational'], ['degraded', 'Degraded performance'], ['partial_outage', 'Partial outage'], ['major_outage', 'Major outage'], ['maintenance', 'Under maintenance']], page = '/help/' + slug + '/status';
          var comps = wst.components.map(function (c) { var nm = el('input', { 'aria-label': 'System name', value: c.name, maxlength: '80' }), st = sel('System status', c.status, LV, function () { });
            return el('div', { class: 'mitem', 'data-wcomp': String(c.id) }, nm, st, el('span', { class: 'acts' }, el('button', { type: 'button', class: 'btn l sm', onclick: function () { api('wstatus-component-save', { id: c.id, name: nm.value, description: c.description, status: st.value, position: c.position, visible: c.visible }).then(function (r) { if (!r.ok) return fail2(r); return reload('Saved.'); }); } }, 'Save'), el('button', { type: 'button', class: 'btn l sm', onclick: function () { api('wstatus-component-delete', { id: c.id }).then(function (r) { if (!r.ok) return fail2(r); return reload('Removed.'); }); } }, 'Delete'))); });
          var cn = el('input', { 'aria-label': 'New system name', placeholder: 'A system customers rely on, for example Customer portal', maxlength: '80' });
          var it = el('input', { 'aria-label': 'Incident title', placeholder: 'What is wrong, in plain words', maxlength: '140' }), ib = el('textarea', { 'aria-label': 'First update', rows: '3', placeholder: 'What you know and what happens next', maxlength: '4000' }), ii = sel('Impact', 'minor', [['minor', 'Minor: degraded'], ['major', 'Major: partial outage'], ['critical', 'Critical: major outage'], ['none', 'No impact']], function () { });
          var checks = wst.components.map(function (c) { var cb = el('input', { type: 'checkbox', value: String(c.id), 'aria-label': c.name }); return el('label', { class: 'chk' }, cb, ' ' + c.name); });
          var incs = wst.incidents.map(function (i) { var live = i.status !== 'resolved' && i.status !== 'completed'; var ub = el('input', { 'aria-label': 'Update text', placeholder: 'Write an update', maxlength: '4000' }), us = sel('New status', i.status, [['investigating', 'Investigating'], ['identified', 'Identified'], ['monitoring', 'Monitoring'], ['resolved', 'Resolved']], function () { });
            return el('div', { class: 'mitem col', 'data-wincident': String(i.id) }, el('span', { class: 't' }, i.title + ' · ' + i.status), live ? el('div', { class: 'bar' }, us, ub, el('button', { type: 'button', class: 'btn sm', 'data-wpost': String(i.id), onclick: function () { api('wstatus-incident-update', { id: i.id, status: us.value, body: ub.value }).then(function (r) { if (!r.ok) return fail2(r); return reload(us.value === 'resolved' ? 'Resolved.' : 'Update posted.'); }); } }, 'Post update')) : null, el('button', { type: 'button', class: 'btn l sm', onclick: function () { api('wstatus-incident-delete', { id: i.id }).then(function (r) { if (!r.ok) return fail2(r); return reload('Deleted.'); }); } }, 'Delete')); });
          body = el('div', { class: 'mlist', 'data-wstatus': '1' }, el('p', { class: 'm' }, 'Your own public status page, separate from EffDesk\u2019s. Customers see it at ', el('a', { href: page, target: '_blank', rel: 'noopener' }, page), ' and can follow the feed. It shows what you post here.'),
            el('h4', {}, 'Systems'), comps.length ? comps : el('p', { class: 'm' }, 'No systems yet. Add the things your customers depend on.'),
            el('div', { class: 'bar' }, cn, el('button', { type: 'button', class: 'btn', 'data-wcomp-add': '1', onclick: function () { api('wstatus-component-save', { name: cn.value, status: 'operational' }).then(function (r) { if (!r.ok) return fail2(r); return reload('System added.'); }); } }, 'Add system')),
            el('h4', {}, 'Post an incident'), it, ii, ib, el('div', { class: 'checks' }, checks),
            el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-wincident-post': '1', onclick: function () { var ids = [].slice.call(body.querySelectorAll('.checks input')).filter(function (c) { return c.checked; }).map(function (c) { return Number(c.value); }); api('wstatus-incident-create', { title: it.value, impact: ii.value, body: ib.value, status: 'investigating', componentIds: ids }).then(function (r) { if (!r.ok) return fail2(r); return reload('Posted. It is on your status page now.'); }); } }, 'Post')),
            el('h4', {}, 'Incidents'), incs.length ? incs : el('p', { class: 'm' }, 'Nothing posted.')); }
      } else if (manage === 'statuses') {
        if (!has('queues')) body = lock('queues');
        else { var sn = el('input', { 'aria-label': 'Status name', placeholder: 'Status name, for example Waiting on vendor', maxlength: '40', value: mEdit && mEdit.name || '' }), sc = sel('Counts as', mEdit && mEdit.category || 'pending', [['open', 'Open'], ['pending', 'Pending'], ['on_hold', 'On hold'], ['solved', 'Solved'], ['closed', 'Closed']], function () { });
          body = el('div', { class: 'mlist' }, el('p', { class: 'm' }, 'Every status counts as one of the built-in statuses, so reports, reply deadlines and automations keep working. “Open”, “Pending” and “On hold” tickets are active; “Solved” and “Closed” are done.'),
            statuses.length ? statuses.map(function (x) { return el('div', { class: 'mitem', 'data-status-item': String(x.id) }, el('span', { class: 't' }, x.name + ' · counts as ' + x.category + ' · ' + x.tickets + ' ticket' + (x.tickets === 1 ? '' : 's')), isAdmin ? el('span', { class: 'acts' }, el('button', { type: 'button', class: 'btn l sm', onclick: function () { mEdit = { id: x.id, name: x.name, category: x.category }; draw(); } }, 'Edit'), el('button', { type: 'button', class: 'btn l sm', 'data-status-delete': String(x.id), onclick: function () { api('status-delete', { id: x.id }).then(function (r) { if (!r.ok) return noteFrom(r); return afterSave('Status deleted. Its tickets keep the built-in status they counted as.'); }); } }, 'Delete')) : null); }) : el('p', { class: 'm' }, 'No custom statuses yet. The four built-in ones are always there.'),
            guardAdmin || el('div', { class: 'bar' }, sn, sc, el('button', { type: 'button', class: 'btn', 'data-status-save': '1', onclick: function () { api('status-save', { id: mEdit && mEdit.id, name: sn.value, category: sc.value }).then(function (r) { if (!r.ok) return noteFrom(r); return afterSave('Status saved.'); }); } }, mEdit ? 'Save status' : 'Add status'))); }
      } else if (manage === 'clients') {
        if (!has('clients')) body = lock('clients');
        else {
          if(contactRows===null)loadContacts();
          var e=mEdit||{}, companyCount=clients.length, linkedTotal=contactRows?contactRows.filter(function(p){return !!p.company_id;}).length:0, ticketTotal=clients.reduce(function(n,k){return n+(Number(k.tickets)||0);},0);
          var cn=el('input',{'aria-label':'Company name',placeholder:'e.g. Acme Corporation',maxlength:'100',value:e.name||''}),
              cd=el('input',{'aria-label':'Company email domain',placeholder:'acme.com',maxlength:'100',value:e.domain||''}),
              cnotes=el('textarea',{rows:'4','aria-label':'Company internal notes',placeholder:'Account context, support preferences, important relationships…'});
          cnotes.value=e.notes||'';
          var companyForm=el('section',{class:'company-editor-card'},
            el('div',{class:'company-editor-heading'},el('div',{},el('span',{class:'company-eyebrow'},e.id?'COMPANY PROFILE':'NEW ACCOUNT'),el('h3',{},e.id?'Edit company':'Add a company'),el('p',{class:'m'},'Keep customer account details and support context in one place.')),e.id?el('button',{type:'button',class:'btn l sm',onclick:function(){mEdit=null;draw();}},'Cancel edit'):null),
            el('div',{class:'company-form-grid'},
              el('label',{},el('span',{},'Company name'),cn),
              el('label',{},el('span',{},'Email domain'),cd),
              el('label',{class:'company-notes-field'},el('span',{},'Internal account notes'),cnotes)),
            el('div',{class:'company-form-foot'},el('span',{class:'m'},'Matching email domains can help associate new requesters automatically.'),el('button',{type:'button',class:'btn','data-client-save':'1',onclick:function(){api('client-save',{id:e.id,name:cn.value,domain:cd.value,notes:cnotes.value,shareTickets:!!e.shareTickets}).then(function(r){if(!r.ok)return noteFrom(r);return afterSave('Company saved.');});}},e.id?'Save changes':'Create company')));
          var companyCards=clients.map(function(k){
            var linked=contactRows?(contactRows.filter(function(p){return String(p.company_id)===String(k.id);})):[], initials=(k.name||'C').trim().split(' ').filter(Boolean).slice(0,2).map(function(w){return w.charAt(0);}).join('').toUpperCase();
            return el('article',{class:'company-record-card','data-client-item':String(k.id)},
              el('div',{class:'company-record-top'},el('span',{class:'company-monogram'},initials),el('span',{class:'company-record-actions'},el('button',{type:'button',class:'btn l sm',onclick:function(){mEdit={id:k.id,name:k.name,domain:k.domain,notes:k.notes||'',shareTickets:k.share_tickets};draw();}},'Edit'),isAdmin?el('button',{type:'button',class:'btn l sm company-delete','data-client-delete':String(k.id),onclick:function(){api('client-delete',{id:k.id}).then(function(r){if(!r.ok)return noteFrom(r);return afterSave('Company deleted.');});}},'Delete'):null)),
              el('h3',{class:'company-record-name'},k.name),
              el('div',{class:'company-domain'},el('span',{class:'company-domain-icon'},'@'),k.domain||'No email domain added'),
              el('div',{class:'company-metrics'},el('div',{},el('strong',{},String(k.tickets||0)),el('span',{},'Tickets')),el('div',{},el('strong',{},String(linked.length)),el('span',{},'Contacts'))),
              el('div',{class:'company-card-section'},el('span',{class:'company-section-label'},'LINKED CONTACTS'),linked.length?el('div',{class:'company-contact-chips'},linked.slice(0,5).map(function(p){return el('button',{type:'button',class:'company-contact-link',onclick:function(){openContact(p.email);}},el('span',{class:'company-contact-dot'},initial(p.name||p.email)),p.name||p.email);})):el('p',{class:'company-empty-copy'},contactRows===null?'Loading contacts…':'No contacts linked yet')),
              el('div',{class:'company-card-notes'},el('span',{class:'company-section-label'},'ACCOUNT NOTES'),el('p',{},k.notes||'No internal notes have been added.')));
          });
          body=el('div',{class:'company-workspace'},
            el('section',{class:'company-hero'},el('div',{class:'company-hero-copy'},el('span',{class:'company-eyebrow'},'CUSTOMER DIRECTORY'),el('h2',{},'Companies'),el('p',{},'A clear view of every customer organization, its people, and its support activity.')),el('div',{class:'company-hero-count'},el('strong',{},String(companyCount)),el('span',{},'Organizations'))),
            el('div',{class:'company-summary-grid'},el('div',{class:'company-summary-card'},el('span',{class:'company-summary-icon'},'▦'),el('strong',{},String(companyCount)),el('span',{},'Total companies')),el('div',{class:'company-summary-card'},el('span',{class:'company-summary-icon'},'◎'),el('strong',{},String(linkedTotal)),el('span',{},'Linked contacts')),el('div',{class:'company-summary-card'},el('span',{class:'company-summary-icon'},'#'),el('strong',{},String(ticketTotal)),el('span',{},'Associated tickets'))),
            companyForm,
            el('div',{class:'company-directory-head'},el('div',{},el('h3',{},'Company directory'),el('p',{class:'m'},'Select a contact to open their profile, or edit a company to update its account details.')),el('span',{class:'company-directory-count'},companyCount+' '+(companyCount===1?'company':'companies'))),
            companyCards.length?el('div',{class:'company-record-grid'},companyCards):el('div',{class:'company-empty-state'},el('span',{class:'company-empty-icon'},'▦'),el('h3',{},'Your company directory is ready'),el('p',{},'Create your first company to organize customer contacts, track support activity, and keep important account notes together.')));
        }
      } else if (manage === 'triggers') {
        if (!has('triggers')) body = lock('triggers');
        else if ((isAdmin && rules === null) || lifecyclePolicy === null) {
          if (isAdmin && rules === null && !rulesLoading) { rulesLoading = true; api('rules-list').then(function (r) { rulesLoading = false; rules = r.ok ? r.body.rules : []; draw(); }); }
          if (lifecyclePolicy === null && !lifecyclePolicyLoading) { lifecyclePolicyLoading = true; api('lifecycle-get').then(function (r) { lifecyclePolicyLoading = false; lifecyclePolicy = r.ok ? r.body.policy : { _error: r.body.error || 'You do not have permission to manage ticket lifecycle policies.' }; lifecycleQueues = r.ok && Array.isArray(r.body.queues) ? r.body.queues : []; draw(); }); }
          body = el('p', { class: 'm' }, 'Loading automation settings…');
        }
        else if (lifecyclePolicy && lifecyclePolicy._error) body = el('div', { class: 'pcard', role: 'status' }, el('strong', {}, 'Permission required'), el('p', { class: 'm' }, lifecyclePolicy._error + ' Ask a workspace owner or admin to grant the “Manage ticket lifecycle policies” permission in Manage → Custom roles.'));
        else if (rd && isAdmin) body = ruleEditor();
        else {
          var EVN = { created: 'a ticket is created', customer_reply: 'the customer replies', time: 'every hour, for idle tickets' };
          var lifeToggle = function (key,label,description) { var input=el('input',{type:'checkbox','aria-label':label}); input.checked=!!lifecyclePolicy[key]; input.addEventListener('change',function(){lifecyclePolicy[key]=input.checked;}); return el('div',{class:'mitem'},el('label',{class:'m'},input,' ',el('strong',{},label)),el('div',{class:'m'},description)); };
          var lifeNumber = function (key,label,min,max) { var input=el('input',{type:'number',min:String(min),max:String(max),value:String(lifecyclePolicy[key]),'aria-label':label,style:'max-width:120px'}); input.addEventListener('change',function(){lifecyclePolicy[key]=Math.max(min,Math.min(max,Number(input.value)||min));input.value=String(lifecyclePolicy[key]);}); return el('label',{class:'bar'},el('span',{class:'grow'},label),input); };
          var lifecyclePanel = el('section',{class:'mitem',style:'display:block;padding:18px;margin-bottom:18px'},
            el('div',{},el('h3',{},'Ticket lifecycle policies'),el('p',{class:'m'},'Configure scheduled closures, customer and agent reminders, idle-ticket reopening, and permanent closure. Policies run hourly and apply only to this workspace.')),
            el('div',{class:'bar',style:'flex-wrap:wrap;gap:12px'},lifeToggle('autoCloseEnabled','Automatically close solved tickets','Close solved tickets after the selected number of days without a new reply.'),lifeNumber('autoCloseDays','Close after (days)',1,365)),
            el('div',{class:'bar',style:'flex-wrap:wrap;gap:12px'},lifeToggle('customerReminderEnabled','Remind customers','Send a public email reminder while a ticket is waiting for the customer.'),lifeNumber('customerReminderHours','First reminder after (hours)',1,8760),lifeNumber('customerReminderRepeatHours','Repeat every (hours)',1,8760)),
            el('div',{class:'bar',style:'flex-wrap:wrap;gap:12px'},lifeToggle('agentReminderEnabled','Remind agents','Add an internal timeline reminder on unattended open or on-hold tickets.'),lifeNumber('agentReminderHours','First reminder after (hours)',1,8760),lifeNumber('agentReminderRepeatHours','Repeat every (hours)',1,8760)),
            el('div',{class:'bar',style:'flex-wrap:wrap;gap:12px'},lifeToggle('reopenEnabled','Reopen solved tickets after inactivity','Return an idle pending or on-hold ticket to open after the selected period.'),lifeNumber('reopenAfterDays','Reopen after (days)',1,365)),
            el('div',{class:'bar',style:'flex-wrap:wrap;gap:12px'},lifeToggle('permanentCloseEnabled','Permanently close old tickets','After the selected period, agents cannot reopen the ticket. Customer replies create a linked follow-up ticket.'),lifeNumber('permanentCloseDays','Lock after (days)',1,3650)),
            el('div',{class:'mitem',style:'display:block'},el('strong',{},'Where should customer replies to permanently closed tickets go?'),el('p',{class:'m'},'A reply creates a new linked follow-up ticket and keeps the original ticket unchanged.'),
              sel('Follow-up assignment',''+(lifecyclePolicy.closedReplyAssignment||'main_queue'),[['original_assignee','Original assignee'],['main_queue','Main new-ticket queue'],['specific_queue','A specific queue']],function(v){lifecyclePolicy.closedReplyAssignment=v;draw();}),
              lifecyclePolicy.closedReplyAssignment==='specific_queue'?sel('Follow-up queue',String(lifecyclePolicy.closedReplyQueueId||''),[['','Choose a queue…']].concat(lifecycleQueues.map(function(q){return [String(q.id),q.name];})),function(v){lifecyclePolicy.closedReplyQueueId=v?Number(v):null;}):null),
              lifecyclePolicy.closedReplyAssignment==='original_assignee'?el('div',{class:'mitem',style:'display:block;margin-top:12px'},el('strong',{},'If the original assignee is unavailable'),el('p',{class:'m'},'Unavailable means the agent is no longer a workspace member, is not an eligible full agent, or their custom role no longer allows customer replies. Away status does not by itself remove ownership.'),
                sel('Fallback routing',''+(lifecyclePolicy.closedReplyAssigneeFallback||'main_queue'),[['main_queue','Main new-ticket queue'],['specific_queue','A specific queue'],['auto_assign','Use automatic assignment'],['unassigned','Leave unassigned']],function(v){lifecyclePolicy.closedReplyAssigneeFallback=v;draw();}),
                lifecyclePolicy.closedReplyAssigneeFallback==='specific_queue'?sel('Fallback queue',String(lifecyclePolicy.closedReplyFallbackQueueId||''),[['','Choose a queue…']].concat(lifecycleQueues.map(function(q){return [String(q.id),q.name];})),function(v){lifecyclePolicy.closedReplyFallbackQueueId=v?Number(v):null;}):null):null,
            el('div',{class:'bar'},el('button',{type:'button',class:'btn',onclick:function(){api('lifecycle-save',{policy:lifecyclePolicy}).then(function(r){if(!r.ok)return say(r.body.error||'Could not save lifecycle policies.',true);lifecyclePolicy=r.body.policy;say('Ticket lifecycle policies saved.');});}},'Save lifecycle policies')));
          body = el('div', { class: 'mlist' }, lifecyclePanel,
            isAdmin ? el('p', { class: 'm' }, 'Event-based automations run when a ticket is created or a customer replies. Time-based rules and lifecycle policies are checked hourly.') : el('p', { class: 'm' }, 'You can manage ticket lifecycle policies here. Event-based automation rules remain restricted to workspace owners and admins.'),
            isAdmin ? rules.map(function (x) { return el('div', { class: 'mitem', 'data-rule': String(x.id) }, el('span', { class: 'grow' }, el('strong', {}, x.name), x.active ? '' : ' (off)', el('div', { class: 'm' }, 'When ' + EVN[x.event] + ' · ' + x.conditions.length + ' condition(s) · ' + x.actions.map(function (a) { return a.type.replace('_', ' '); }).join(', '))),
              el('button', { type: 'button', class: 'btn l sm', 'data-rule-edit': String(x.id), onclick: function () { rd = JSON.parse(JSON.stringify(x)); draw(); } }, 'Edit'),
              el('button', { type: 'button', class: 'btn l sm', 'data-rule-delete': String(x.id), onclick: function () { api('rule-delete', { id: x.id }).then(function (r) { if (!r.ok) return say(r.body.error, true); rules = null; say('Rule deleted.'); }); } }, 'Delete')); }) : null,
            isAdmin ? el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-rule-new': '1', onclick: function () { rd = { name: '', event: 'created', conditions: [], actions: [], once: true, active: true }; draw(); } }, 'New automation')) : null);
        }
      } else if (manage === 'team') {
        if (!isAdmin) body = guardAdmin;
        else if (team === null) { api('team-list').then(function (r) { team = r.ok ? r.body : { people: [], invites: [], seats: {} }; draw(); }); body = el('p', { class: 'm' }, 'Loading…'); }
        else {
          var ie = el('input', { 'aria-label': 'Invite email', type: 'email', placeholder: 'teammate@company.com', maxlength: '254' }), ir = sel('Invite role', 'member', [['member', 'Agent'], ['admin', 'Admin']], function () {});
          var sm = team.seats || {}, seatText = sm.allowed ? sm.used + ' of ' + sm.allowed + ' seats used' : sm.used + ' seats used (no limit)';
          var reload = function (msg) { team = null; say(msg); };
          var cnt = function (f) { return team.people.filter(f).length; };
          var agentPanel = function (p) {
            var d = agentInfo[p.userId];
            if (!d) { api('agent-detail', { userId: p.userId }).then(function (r) { agentInfo[p.userId] = r.ok ? r.body : { error: r.body.error }; draw(); }); return el('div', { class: 'apanel' }, el('p', { class: 'm' }, 'Loading…')); }
            if (d.error) return el('div', { class: 'apanel' }, el('p', { class: 'm' }, d.error));
            var tile = function (v, l) { return el('div', { class: 'stat' }, el('div', { class: 'sv' }, String(v)), el('div', { class: 'sl' }, l)); };
            return el('div', { class: 'apanel', 'data-agent-panel': p.email },
              el('div', { class: 'stats' }, tile(d.counts.open, 'open'), tile(d.counts.pending, 'pending'), tile(d.counts.solved30, 'solved in 30 days'), tile(d.week.replies, 'replies this week'), tile(d.week.notes, 'notes this week')),
              el('h4', {}, 'What they can do'), el('p', { class: 'm' }, d.can.text), d.can.perms && d.can.perms.length ? el('div', {}, d.can.perms.map(function (x) { return el('span', { class: 'chip' }, x); })) : null,
              el('h4', {}, 'Their open tickets'), d.tickets.length ? d.tickets.map(function (t) { return el('button', { type: 'button', class: 'arow', onclick: function () { open(t.number); } }, el('strong', {}, '#' + t.number), ' ' + t.subject, el('span', { class: 'badge s-' + t.status }, cap(t.status))); }) : el('p', { class: 'm' }, 'None right now.'),
              el('h4', {}, 'Recent activity'), d.activity.length ? d.activity.map(function (a) { return el('div', { class: 'arow plain' }, el('span', { class: 'm' }, (a.kind === 'note' ? 'Noted on ' : 'Replied on ') + '#' + a.number + ' · ' + ago(a.at)), el('div', {}, a.snippet)); }) : el('p', { class: 'm' }, 'Nothing yet.'),
              d.changes && d.changes.length ? [el('h4', {}, 'Recent changes to settings'), d.changes.map(function (c) { return el('div', { class: 'arow plain' }, el('strong', {}, c.action), c.target ? ' · ' + c.target : '', el('span', { class: 'm' }, ' · ' + ago(c.at))); })] : null);
          };
          body = el('div', { class: 'mlist' }, el('div', { class: 'stats top', 'data-team-stats': '1' }, [[team.people.length, 'people'], [cnt(function (x) { return x.role === 'owner' || x.role === 'admin'; }), 'owners and admins'], [cnt(function (x) { return x.role === 'member'; }), 'full agents'], [cnt(function (x) { return x.role === 'light'; }), 'light agents'], [team.invites.length, 'invitations waiting']].map(function (x) { return el('div', { class: 'stat' }, el('div', { class: 'sv' }, String(x[0])), el('div', { class: 'sl' }, x[1])); })), el('p', { class: 'm', 'data-seats': '1' }, seatText + ' · ' + (sm.plan ? cap(sm.plan) + ' plan' : '') + (sm.allowed && sm.used >= sm.allowed ? ' · ' : ''), sm.allowed && sm.used >= sm.allowed ? el('a', { href: '/app.html' }, 'Add seats') : null),
            team.people.map(function (p) {
              var mine = p.userId === meId, rs = sel('Role of ' + (p.name || p.email), p.role, team.roles.map(function (x) { return [x, x === 'member' ? 'Agent' : x === 'light' ? 'Light agent (notes only)' : cap(x)]; }), function (v) { api('team-role', { memberId: p.memberId, role: v }).then(function (r) { if (!r.ok) { team = null; return say(r.body.error, true); } reload((p.name || p.email) + ' is now ' + (v === 'member' ? 'an agent' : 'an ' + v) + '.'); }); });
              if (mine) rs.disabled = true;
              var others = team.people.filter(function (x) { return x.userId !== p.userId; });
              var rmBtn = mine ? null : el('button', { type: 'button', class: 'btn l sm', 'data-remove': String(p.memberId), onclick: function () { var to = others.length ? others[0].memberId : ''; var pick = sel('Hand ' + (p.name || p.email) + "'s open tickets to", to, [['', 'Leave them unassigned']].concat(others.map(function (x) { return [x.memberId, x.name || x.email]; })), function (v) { to = v; }); var box = el('div', { class: 'pcard', 'data-remove-box': String(p.memberId) }, el('strong', {}, 'Remove ' + (p.name || p.email) + '?'), el('p', { class: 'm' }, 'They lose access right away. Their ' + p.openTickets + ' open ticket(s) go to:'), pick, el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-remove-confirm': '1', onclick: function () { api('team-remove', { memberId: p.memberId, reassignTo: to }).then(function (r) { if (!r.ok) { team = null; return say(r.body.error, true); } reload(p.email + ' was removed.'); }); } }, 'Remove'), el('button', { type: 'button', class: 'btn l', onclick: function () { draw(); } }, 'Cancel'))); var row = main.querySelector('[data-person="' + p.memberId + '"]'); if (row) row.appendChild(box); } }, 'Remove');
              var chatAccessBtn = has('live_chat') && p.role !== 'light' ? el('button', { type: 'button', class: 'btn l sm chat-access-toggle' + (p.chatAccess ? ' is-enabled' : ''), 'data-chat-access': p.userId, onclick: function () { api('chat-access-set', { userId: p.userId, enabled: !p.chatAccess }).then(function (r) { if (!r.ok) return say(r.body.error || 'Could not update chat access.', true); team = null; reload((p.name || p.email) + (r.body.access ? ' can now access Live Chat.' : ' no longer has Live Chat access.')); }); } }, p.chatAccess ? 'Live Chat enabled' : 'Enable Live Chat') : null;
              var more = el('button', { type: 'button', class: 'btn l sm', 'data-agent-detail': p.email, 'aria-expanded': String(agentOpen === p.userId), onclick: function () { if (agentOpen === p.userId) { agentOpen = ''; return draw(); } agentOpen = p.userId; delete agentInfo[p.userId]; draw(); } }, agentOpen === p.userId ? 'Hide details' : 'Details');
              var row = el('div', { class: 'mitem', 'data-person': String(p.memberId), style: 'flex-wrap:wrap' }, avatarEl('', p.name || p.email, null), el('span', { class: 'grow' }, el('strong', {}, (p.name || p.email) + (mine ? ' (you)' : '')), el('div', { class: 'm' }, p.email + ' · ' + p.openTickets + ' open · ' + (p.solved30 || 0) + ' solved in 30 days · last active ' + (p.lastActive ? ago(p.lastActive) : 'never')), p.customRole ? el('span', { class: 'chip' }, p.customRole) : null, p.available === false ? el('span', { class: 'chip off' }, 'Away') : null, p.chatAvailable ? el('span', { class: 'chip' }, 'Accepting chats') : null), rs, chatAccessBtn, more, rmBtn);
              return el('div', { class: 'agent' }, row, agentOpen === p.userId ? agentPanel(p) : null);
            }),
            team.invites.length ? el('h3', {}, 'Waiting for an answer') : null,
            team.invites.map(function (i) { return el('div', { class: 'mitem', 'data-invite': i.id }, el('span', { class: 'grow' }, i.email, el('div', { class: 'm' }, (i.role === 'admin' ? 'Admin' : 'Agent') + ' · expires ' + when(i.expires_at))), el('button', { type: 'button', class: 'btn l sm', 'data-invite-resend': i.id, onclick: function () { api('team-invite-resend', { id: i.id }).then(function (r) { if (!r.ok) return say(r.body.error, true); reload('Invitation sent again to ' + i.email + '.'); }); } }, 'Resend'), el('button', { type: 'button', class: 'btn l sm', 'data-invite-cancel': i.id, onclick: function () { api('team-invite-cancel', { id: i.id }).then(function (r) { if (!r.ok) return say(r.body.error, true); reload('Invitation cancelled.'); }); } }, 'Cancel')); }),
            el('h3', {}, 'Invite someone'), el('div', { class: 'bar' }, ie, ir, el('button', { type: 'button', class: 'btn', 'data-invite-send': '1', onclick: function () { api('team-invite', { email: ie.value, role: ir.value }).then(function (r) { if (!r.ok) return say(r.body.error, true); reload('Invitation sent to ' + r.body.email + '.'); }); } }, 'Send invitation')));
        }
      } else if (manage === 'fields') {
        if (!has('custom_fields')) body = lock('custom_fields');
        else if (!isAdmin) body = guardAdmin;
        else {
          var fn = el('input', { 'aria-label': 'Field name', placeholder: 'Field name, for example Order number', maxlength: '60', value: mEdit && mEdit.label || '' }), ft = sel('Field type', mEdit && mEdit.type || 'text', [['text', 'Text'], ['number', 'Number'], ['dropdown', 'Dropdown'], ['checkbox', 'Yes / no'], ['date', 'Date']], function (v) { mEdit = { id: mEdit && mEdit.id, label: fn.value, type: v, options: mEdit && mEdit.options }; draw(); });
          var fo = el('textarea', { 'aria-label': 'Dropdown choices', placeholder: 'One choice per line', maxlength: '2000' }); fo.value = mEdit && mEdit.options ? mEdit.options.join('\n') : '';
          var ftype = mEdit && mEdit.type || 'text';
          body = el('div', { class: 'mlist' }, el('p', { class: 'm' }, 'Extra fields agents fill in on each ticket, such as an order number, a product or a due date. The type of a field cannot change once it is made.'),
            fields.map(function (f) { return el('div', { class: 'mitem', 'data-field-row': f.key }, el('span', { class: 'grow' }, el('strong', {}, f.label), el('div', { class: 'm' }, f.type + (f.options && f.options.length ? ': ' + f.options.join(', ') : ''))), el('button', { type: 'button', class: 'btn l sm', onclick: function () { mEdit = { id: f.id, label: f.label, type: f.type, options: f.options }; draw(); } }, 'Edit'), el('button', { type: 'button', class: 'btn l sm', 'data-field-delete': f.key, onclick: function () { api('field-delete', { id: f.id }).then(function (r) { if (!r.ok) return say(r.body.error, true); afterSave('Field deleted.'); }); } }, 'Delete')); }),
            el('div', { class: 'page', style: 'padding:12px 0' }, fn, mEdit && mEdit.id ? null : ft, ftype === 'dropdown' ? fo : null, el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-field-save': '1', onclick: function () { api('field-save', { id: mEdit && mEdit.id, label: fn.value, type: ftype, options: fo.value }).then(function (r) { if (!r.ok) return say(r.body.error, true); afterSave('Field saved.'); }); } }, mEdit && mEdit.id ? 'Save field' : 'Add field'), mEdit ? el('button', { type: 'button', class: 'btn l', onclick: function () { mEdit = null; draw(); } }, 'Cancel') : null)));
        }
      } else if (manage === 'ticket-layout') {
        if (!isAdmin) body = guardAdmin;
        else {
          var layoutOptions = [
            ['requester','Requester'],['assignee','Assignee'],['priority','Priority'],['status','Status'],['type','Type'],
            ['queue','Queue'],['client','Client'],['tags','Labels'],['cc','CC'],['followers','Followers'],['created','Created'],['updated','Last update']
          ].concat((has('custom_fields') ? fields : []).map(function (f) { return ['custom:' + f.key, f.label]; }));
          var working = ticketSidebarFields.filter(function (k) { return layoutOptions.some(function (o) { return o[0] === k; }); });
          layoutOptions.forEach(function (o) { if (working.indexOf(o[0]) < 0) working.push(o[0]); });
          var layoutRows = layoutOptions.filter(function (o) { return working.indexOf(o[0]) >= 0; }).map(function (o) {
            var key = o[0], enabled = ticketSidebarFields.indexOf(key) >= 0;
            var cb = el('input', { type: 'checkbox', 'aria-label': 'Show ' + o[1], disabled: key === 'requester' }); cb.checked = enabled;
            cb.addEventListener('change', function () { if (cb.checked) { if (ticketSidebarFields.indexOf(key) < 0) ticketSidebarFields.push(key); } else ticketSidebarFields = ticketSidebarFields.filter(function (x) { return x !== key; }); draw(); });
            var pos = ticketSidebarFields.indexOf(key);
            return el('div', { class: 'mitem' }, el('label', { class: 'grow chk' }, cb, el('span', {}, o[1])), el('button', { type: 'button', class: 'btn l sm', disabled: !enabled || pos <= 0, onclick: function () { var a = ticketSidebarFields.slice(), i = a.indexOf(key); if (i > 0) { var tmp = a[i-1]; a[i-1] = a[i]; a[i] = tmp; ticketSidebarFields = a; draw(); } } }, '↑'), el('button', { type: 'button', class: 'btn l sm', disabled: !enabled || pos < 0 || pos >= ticketSidebarFields.length-1, onclick: function () { var a = ticketSidebarFields.slice(), i = a.indexOf(key); if (i >= 0 && i < a.length-1) { var tmp = a[i+1]; a[i+1] = a[i]; a[i] = tmp; ticketSidebarFields = a; draw(); } } }, '↓'));
          });
          body = el('div', { class: 'mlist' }, el('p', { class: 'm' }, 'This layout is shared by everyone in the workspace. Turn properties on or off and use the arrows to change their order. Requester is always required.'),
            layoutRows,
            el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', onclick: function () { api('ticket-sidebar-layout-save', { fields: ticketSidebarFields }).then(function (r) { if (!r.ok) return say(r.body.error, true); ticketSidebarFields = r.body.ticketSidebarFields || ticketSidebarFields; say('Ticket sidebar layout saved for the workspace.'); draw(); }); } }, 'Save workspace layout'),
              el('button', { type: 'button', class: 'btn l', onclick: function () { ticketSidebarFields = ['requester','assignee','priority','status','type','queue','client','tags','cc','followers','created','updated'].concat((has('custom_fields') ? fields : []).map(function (f) { return 'custom:' + f.key; })); draw(); } }, 'Restore defaults')));
        }
      } else if (manage === 'support') {
        if (!isAdmin) body = guardAdmin;
        else if (supportAcc === null) { api('support-access-get').then(function (r) { supportAcc = r.ok ? r.body : { active: false, entries: [] }; draw(); }); body = el('p', { class: 'm' }, 'Loading…'); }
        else {
          var what = { 'support.entered': 'Looked in', 'support.access-granted': 'Access switched on', 'support.access-revoked': 'Access switched off' };
          body = el('div', { class: 'mlist' }, el('p', { class: 'm' }, 'The EffDesk support team can open this workspace to help you. They see the desk the way an admin does, read-only: they cannot change anything, reply to customers or see your password. Every visit is recorded in your audit log and listed here.'),
            el('h3', {}, 'Recent visits'), (supportAcc.entries || []).length ? (supportAcc.entries || []).map(function (e) { return el('div', { class: 'mitem', 'data-support-entry': e.action }, el('span', { class: 'grow' }, (what[e.action] || e.action) + ' · ' + (e.who || '')), el('span', { class: 'm' }, ago(e.at))); }) : el('p', { class: 'm', 'data-support-none': '1' }, 'No visits yet.'));
        }
      } else if (manage === 'api') {
        if (!has('api')) body = lock('api');
        else if (!isAdmin) body = guardAdmin;
        else if (tokens === null) { api('tokens-list').then(function (r) { tokens = r.ok ? r.body.tokens : []; draw(); }); body = el('p', { class: 'm' }, 'Loading…'); }
        else {
          var tn = el('input', { 'aria-label': 'Token name', placeholder: 'Token name, for example Zapier', maxlength: '60' });
          body = el('div', { class: 'mlist' }, el('p', { class: 'm' }, 'API tokens let your own systems read and create tickets. Send the token as Authorization: Bearer <token>. The address is ' + root.location.origin + '/api/v1/tickets (see docs/API.md in the repository).'),
            newToken ? el('div', { class: 'pcard', 'data-token': '1' }, el('strong', {}, 'Your new token (shown once, copy it now)'), el('code', {}, newToken), el('button', { type: 'button', class: 'btn l sm', onclick: function () { newToken = ''; draw(); } }, 'I have copied it')) : null,
            tokens.map(function (t) { return el('div', { class: 'mitem', 'data-token-row': String(t.id) }, el('span', { class: 'grow' }, el('strong', {}, t.name), el('div', { class: 'm' }, 'Starts with ' + t.prefix + '… · last used: ' + (t.last_used_at ? ago(t.last_used_at) : 'never'))), el('button', { type: 'button', class: 'btn l sm', 'data-token-delete': String(t.id), onclick: function () { api('token-delete', { id: t.id }).then(function (r) { if (!r.ok) return say(r.body.error, true); tokens = null; say('Token revoked. Anything using it stops working now.'); }); } }, 'Revoke')); }),
            el('div', { class: 'bar' }, tn, el('button', { type: 'button', class: 'btn', 'data-token-create': '1', onclick: function () { api('token-create', { name: tn.value }).then(function (r) { if (!r.ok) return say(r.body.error, true); newToken = r.body.token; tokens = null; say('Token created.'); }); } }, 'Create token')));
        }
      } else if (manage === 'integrations') {
        if (!has('integrations')) body = lock('integrations');
        else if (!isAdmin) body = guardAdmin;
        else if (hooks === null) { api('webhooks-list').then(function (r) { hooks = r.ok ? r.body : { webhooks: [], events: [] }; draw(); }); body = el('p', { class: 'm' }, 'Loading…'); }
        else {
          var hk = sel('Webhook type', 'json', [['json', 'Signed JSON (your own system, Zapier, Make)']], function () {});
          var hu = el('input', { 'aria-label': 'Webhook address', placeholder: 'https://hooks.example.com/effdesk', maxlength: '300', type: 'url' }), picks = {};
          var evs = el('div', { class: 'bar', role: 'group', 'aria-label': 'Events' }, hooks.events.map(function (e) { var cb = el('input', { type: 'checkbox', 'aria-label': e, 'data-event': e }); cb.checked = e !== 'ticket.mentioned'; picks[e] = cb; return el('label', { class: 'm' }, cb, ' ' + e); }));
          body = el('div', { class: 'mlist' }, el('p', { class: 'm' }, 'A signed webhook sends ticket events to Zapier, Make, a CRM, or your own system. Configure Slack, Zoho Cliq, and Microsoft Teams channel destinations in External Integrations. Signed JSON messages carry X-EffDesk-Signature: sha256= plus an HMAC of the timestamp, a dot and the body, made with the secret shown once when you add it.'),
            newSecret ? el('div', { class: 'pcard', 'data-secret': '1' }, el('strong', {}, 'Signing secret (shown once, copy it now)'), el('code', {}, newSecret), el('button', { type: 'button', class: 'btn l sm', onclick: function () { newSecret = ''; draw(); } }, 'I have copied it')) : null,
            hooks.webhooks.map(function (h) { return el('div', { class: 'mitem', 'data-hook': String(h.id) }, el('span', { class: 'grow' }, h.url, el('div', { class: 'm' }, ({ json: 'Signed JSON', slack: 'Slack', teams: 'Teams' })[h.kind || 'json'] + ' · ' + h.events.join(', ') + ' · last delivery: ' + (h.last_status || 'none yet') + (h.last_at ? ' (' + ago(h.last_at) + ')' : ''))), el('button', { type: 'button', class: 'btn l sm', 'data-hook-delete': String(h.id), onclick: function () { api('webhook-delete', { id: h.id }).then(function (r) { if (!r.ok) return say(r.body.error, true); hooks = null; say('Webhook removed.'); }); } }, 'Delete')); }),
            el('div', { class: 'page', style: 'padding:12px 0' }, hk, hu, evs, el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-hook-save': '1', onclick: function () { api('webhook-save', { kind: hk.value, url: hu.value, events: Object.keys(picks).filter(function (e) { return picks[e].checked; }) }).then(function (r) { if (!r.ok) return say(r.body.error, true); newSecret = r.body.secret || ''; hooks = null; say('Webhook added.'); }); } }, 'Add webhook'))));
        }
      } else if (manage === 'roles') {
        if (!has('custom_roles')) body = lock('custom_roles');
        else if (!isAdmin) body = guardAdmin;
        else if (rolesCfg === null) { api('roles-list').then(function (r) { rolesCfg = r.ok ? r.body : { roles: [], people: [], perms: [] }; draw(); }); body = el('p', { class: 'm' }, 'Loading…'); }
        else {
          var re = roleEdit || { name: '', permissions: [] }, rn = el('input', { 'aria-label': 'Role name', placeholder: 'Role name, for example Tier 1', maxlength: '40', value: re.name }), rp = {};
          var rbox = el('div', { class: 'perms', role: 'group', 'aria-label': 'What this role may do' }, rolesCfg.perms.map(function (pm) { var cb = el('input', { type: 'checkbox', 'aria-label': pm.label, 'data-perm': pm.id }); cb.checked = re.permissions.indexOf(pm.id) >= 0; rp[pm.id] = cb; return el('label', { class: 'chk' }, cb, ' ' + pm.label); }));
          var reload = function () { rolesCfg = null; loadInit().then(draw); };
          body = el('div', { class: 'mlist' }, el('p', { class: 'm' }, 'A custom role limits what a full agent may change. Everyone can still read tickets, add internal notes and follow tickets. Owners and admins are never limited.'),
            rolesCfg.roles.map(function (ro) { return el('div', { class: 'mitem', 'data-role-item': String(ro.id) }, el('span', { class: 'grow' }, el('strong', {}, ro.name), el('div', { class: 'm' }, ro.people + (ro.people === 1 ? ' person · ' : ' people · ') + (ro.permissions.length ? ro.permissions.length + ' permissions' : 'read-only'))), el('button', { type: 'button', class: 'btn l sm', onclick: function () { roleEdit = ro; draw(); } }, 'Edit'), ' ', el('button', { type: 'button', class: 'btn l sm', 'data-role-delete': String(ro.id), onclick: function () { api('role-delete', { id: ro.id }).then(function (r) { if (!r.ok) return say(r.body.error, true); roleEdit = null; say('Role deleted.'); reload(); }); } }, 'Delete')); }),
            el('h3', {}, roleEdit && roleEdit.id ? 'Edit role' : 'New role'), rn, rbox,
            el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-role-save': '1', onclick: function () { api('role-save', { id: roleEdit && roleEdit.id, name: rn.value, permissions: Object.keys(rp).filter(function (k) { return rp[k].checked; }) }).then(function (r) { if (!r.ok) return say(r.body.error, true); roleEdit = null; say('Role saved.'); reload(); }); } }, 'Save role'), roleEdit ? el('button', { type: 'button', class: 'btn l', onclick: function () { roleEdit = null; draw(); } }, 'Cancel') : null),
            el('h3', {}, 'Who has which role'),
            rolesCfg.people.filter(function (pp) { return pp.role === 'member'; }).map(function (pp) { return el('div', { class: 'mitem', 'data-role-person': pp.email }, el('span', { class: 'grow' }, pp.name || pp.email, el('div', { class: 'm' }, pp.email)), sel('Custom role for ' + pp.email, pp.customRoleId ? String(pp.customRoleId) : '', [['', 'No custom role (full agent)']].concat(rolesCfg.roles.map(function (ro) { return [String(ro.id), ro.name]; })), function (v) { api('role-assign', { userId: pp.userId, roleId: v || null }).then(function (r) { if (!r.ok) return say(r.body.error, true); say('Saved.'); reload(); }); })); }),
            rolesCfg.people.some(function (pp) { return pp.role === 'member'; }) ? null : el('p', { class: 'm' }, 'No full agents yet. Invite agents under Team first.'));
        }
      } else if (manage === 'audit') {
        if (!has('audit_log')) body = lock('audit_log');
        else if (!isAdmin) body = guardAdmin;
        else if (auditCfg === null) { api('audit-list', { filter: auditFilter, actor: auditWho }).then(function (r) { auditCfg = r.ok ? r.body : { entries: [], next: null }; draw(); }); body = el('p', { class: 'm' }, 'Loading…'); }
        else {
          var af = el('input', { 'aria-label': 'Filter by action', placeholder: 'Action, for example role- or sso-', value: auditFilter, maxlength: '60' }), aw = el('input', { 'aria-label': 'Filter by person', placeholder: 'Person, name or email', value: auditWho, maxlength: '100' });
          body = el('div', { class: 'mlist' }, el('p', { class: 'm' }, 'Every change to settings, roles, people and data, newest first.'),
            el('div', { class: 'bar' }, af, aw, el('button', { type: 'button', class: 'btn l', 'data-audit-filter': '1', onclick: function () { auditFilter = af.value; auditWho = aw.value; auditCfg = null; draw(); } }, 'Filter'), el('button', { type: 'button', class: 'btn l', 'data-audit-csv': '1', onclick: function () { api('audit-csv', { filter: auditFilter, actor: auditWho }).then(function (x) { if (!x.ok) return say(x.body.error, true); saveFile(x.body.filename, x.body.csv, 'text/csv'); }); } }, 'Download CSV')),
            auditCfg.entries.length ? auditCfg.entries.map(function (e) { return el('div', { class: 'mitem', 'data-audit-row': e.action }, el('span', { class: 'grow' }, el('strong', {}, e.action), e.target ? ' · ' + e.target : '', el('div', { class: 'm' }, (e.actorName || e.actor) + ' · ' + when(e.at)))); }) : el('p', { class: 'm' }, 'Nothing matches.'),
            auditCfg.next ? el('button', { type: 'button', class: 'btn l', 'data-audit-more': '1', onclick: function () { api('audit-list', { filter: auditFilter, actor: auditWho, before: auditCfg.next }).then(function (r) { if (!r.ok) return say(r.body.error, true); auditCfg = { entries: auditCfg.entries.concat(r.body.entries), next: r.body.next }; draw(); }); } }, 'Show older') : null);
        }
      } else if (manage === 'export') {
        if (!has('data_export')) body = lock('data_export');
        else if (!isAdmin) body = guardAdmin;
        else if (exportCfg === null) { api('export-info').then(function (r) { exportCfg = r.ok ? r.body : { tickets: 0, parts: 1 }; draw(); }); body = el('p', { class: 'm' }, 'Loading…'); }
        else {
          var parts = []; for (var pi = 1; pi <= exportCfg.parts; pi++) parts.push(pi);
          body = el('div', { class: 'mlist' }, el('p', { class: 'm' }, 'Your data is yours. Download a complete ZIP of workspace-scoped records, Live Chat conversations and messages, and available stored attachments and Help Center images. Credential stores and secret material are intentionally excluded. Every ZIP download is recorded in the audit log. ' + exportCfg.tickets + ' tickets are available in the legacy JSON export below.'),
            el('div', { class: 'bar' }, el('button', Object.assign({ type: 'button', class: 'btn', 'data-workspace-export-button': '1', onclick: downloadWorkspaceZip }, workspaceExportUi.busy ? { disabled: 'disabled' } : {}), workspaceExportUi.busy ? 'Preparing workspace ZIP…' : 'Download complete workspace (ZIP)'), el('button', { type: 'button', class: 'btn l', 'data-export-csv': '1', onclick: function () { api('export-tickets-csv').then(function (x) { if (!x.ok) return say(x.body.error, true); saveFile(x.body.filename, x.body.csv, 'text/csv'); }); } }, 'Ticket list (CSV)')),
            workspaceExportUi.phase ? el('div', { class: 'workspace-export-status', 'data-workspace-export-panel': '1' }, el('div', { class: 'workspace-export-status-head' }, el('span', { 'data-workspace-export-status': '1' }, workspaceExportUi.phase), el('strong', { 'data-workspace-export-percent': '1' }, workspaceExportUi.percent === null ? (workspaceExportUi.busy ? 'Working…' : '') : Math.round(workspaceExportUi.percent) + '%')), el('div', { class: 'workspace-export-track', role: 'progressbar', 'aria-label': 'Workspace ZIP export progress', 'aria-valuemin': '0', 'aria-valuemax': '100', ...(workspaceExportUi.percent === null ? {} : { 'aria-valuenow': String(Math.round(workspaceExportUi.percent)) }), 'data-workspace-export-bar': '1' }, el('div', { class: 'workspace-export-fill' + (workspaceExportUi.percent === null && workspaceExportUi.busy ? ' indeterminate' : ''), style: 'width:' + (workspaceExportUi.percent === null ? '34%' : Math.round(workspaceExportUi.percent) + '%'), 'data-workspace-export-fill': '1' }))) : null,
            el('h3', {}, 'Everything (JSON)'), el('div', { class: 'bar' }, parts.map(function (n) { return el('button', { type: 'button', class: 'btn l', 'data-export-part': String(n), onclick: function () { api('export-data', { part: n }).then(function (x) { if (!x.ok) return say(x.body.error, true); saveFile(x.body.filename, x.body.json, 'application/json'); }); } }, 'Part ' + n); })));
        }
      } else if (manage === 'routing') {
        if (!has('routing')) body = lock('routing');
        else if (!isAdmin) body = guardAdmin;
        else if (routingCfg === null) { api('routing-get').then(function (r) { routingCfg = r.ok ? r.body.settings : { enabled: false, strategy: 'round_robin', max_open: null }; draw(); }); body = el('p', { class: 'm' }, 'Loading…'); }
        else {
          var ron = el('input', { type: 'checkbox', 'aria-label': 'Assign new tickets automatically' }); ron.checked = !!routingCfg.enabled;
          var rst = sel('How to choose', routingCfg.strategy, [['round_robin', 'Round robin: take turns, whoever waited longest'], ['least_busy', 'Least busy: the agent with the fewest open tickets']], function () {});
          var rmax = el('input', { 'aria-label': 'Open tickets limit', type: 'number', min: '1', max: '500', placeholder: 'No limit', value: routingCfg.max_open || '' });
          var rteam = team ? team.people.filter(function (x) { return x.role !== 'light'; }) : null;
          if (!team) api('team-list').then(function (r) { if (r.ok) { team = r.body; draw(); } });
          body = el('div', { class: 'page', style: 'padding:12px 0' }, el('p', { class: 'm' }, 'When a customer starts a ticket (help center, email, chat or API), it is given to a full agent right away. Light agents and agents who are away are skipped. Tickets you create yourself are not routed.'),
            el('label', { class: 'chk' }, ron, ' Assign new tickets automatically'), prop('How to choose', rst), prop('Most open tickets one agent may hold', rmax),
            el('p', { class: 'm' }, 'If everyone is away or at the limit, the ticket waits unassigned.'),
            guardAdmin || el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-routing-save': '1', onclick: function () { api('routing-save', { enabled: ron.checked, strategy: rst.value, maxOpen: rmax.value }).then(function (r) { if (!r.ok) return say(r.body.error, true); routingCfg = r.body.settings; say('Routing saved.'); draw(); }); } }, 'Save')),
            el('h3', {}, 'Who is available now'), rteam ? rteam.map(function (x) { return el('div', { class: 'mitem', 'data-avail': x.email }, avatarEl('', x.name || x.email, null), el('span', { class: 'grow' }, x.name || x.email, el('div', { class: 'm' }, x.openTickets + ' open')), el('span', { class: 'chip' + (x.available === false ? ' off' : '') }, x.available === false ? 'Away' : 'Available')); }) : el('p', { class: 'm' }, 'Loading…'),
            el('p', { class: 'm' }, 'Agents switch themselves away or back from their profile menu (top right).'));
        }
      } else if (manage === 'helpwidget') {
        var slug1 = (orgs.filter(function (o) { return o.id === orgId; })[0] || {}).slug || '', site = (root.location && root.location.origin) || '';
        var wsnip = '<script src="' + site + '/help-widget.js" data-org="' + slug1 + '" async></script>';
        body = el('div', { class: 'page', style: 'padding:12px 0' }, el('p', { class: 'm' }, 'Your customers can search your articles and send requests without signing in. These are the addresses to share or link from your website.'),
          prop('Help center', el('a', { href: site + '/help/' + slug1, target: '_blank', rel: 'noopener', 'data-help-link': '1' }, site + '/help/' + slug1)),
          prop('Send a request page', el('a', { href: site + '/help/' + slug1 + '/requests/new', target: '_blank', rel: 'noopener', 'data-request-link': '1' }, site + '/help/' + slug1 + '/requests/new')),
          prop('Search box for your website: add this line just before </body>', el('pre', { class: 'snip', 'data-help-snippet': '1' }, wsnip)),
          el('p', { class: 'm' }, 'Options on that line: data-lang="es" for Spanish, data-color="#1f73b7" for the button color, data-position="left" to put it on the left, data-label="Support" for the button text, and data-target="#my-box" to draw the search box inside your own page instead of a button.'));
      } else if (manage === 'forms') {
        if (!has('request_forms')) body = lock('request_forms');
        else if (!isAdmin) body = guardAdmin;
        else if (formsCfg === null) { api('forms-list').then(function (r) { formsCfg = r.ok ? r.body : { forms: [] }; draw(); }); body = el('p', { class: 'm' }, 'Loading…'); }
        else {
          var fe = formEdit || { name: '', description: '', subject_hint: '', queue_id: null, type: 'question', priority: 'normal', tags: [], field_keys: [], active: true, approval_config: { enabled: false, mode: 'all', approverIds: [], tasks: [] } };
          var fn = el('input', { 'aria-label': 'Form name', placeholder: 'Form name, for example Billing question', maxlength: '60', value: fe.name }), fd = el('input', { 'aria-label': 'Form description', placeholder: 'Shown above the form', maxlength: '300', value: fe.description }), fh = el('input', { 'aria-label': 'Subject hint', placeholder: 'Hint in the subject box', maxlength: '100', value: fe.subject_hint });
          var fq = sel('Queue for these requests', fe.queue_id ? String(fe.queue_id) : '', [['', 'No queue']].concat(queues.map(function (q) { return [String(q.id), q.name]; })), function () {}), ft = sel('Ticket type', fe.type, [['question', 'Question'], ['incident', 'Incident'], ['problem', 'Problem'], ['task', 'Task']], function () {}), fp = sel('Priority', fe.priority, [['low', 'Low'], ['normal', 'Normal'], ['high', 'High'], ['urgent', 'Urgent']], function () {});
          var fl = el('input', { 'aria-label': 'Labels', placeholder: 'Labels added to every request, separated by commas', maxlength: '200', value: (fe.tags || []).join(', ') }), fk = {};
          var fbox = !has('custom_fields') ? el('p', { class: 'm' }, 'Extra fields come with the Suite plan (Ticket fields).') : fields.length ? el('div', { class: 'perms', role: 'group', 'aria-label': 'Extra fields to ask' }, fields.map(function (f) { var cb = el('input', { type: 'checkbox', 'aria-label': f.label, 'data-form-field': f.key }); cb.checked = (fe.field_keys || []).indexOf(f.key) >= 0; fk[f.key] = cb; return el('label', { class: 'chk' }, cb, ' ' + f.label); })) : el('p', { class: 'm' }, 'Add ticket fields under Manage → Ticket fields to ask for more than the basics.');
          var fa = el('input', { type: 'checkbox', 'aria-label': 'Offer this form to customers' }); fa.checked = fe.active !== false;
           var ac = fe.approval_config || { enabled: false, mode: 'all', approverIds: [], stages: [], tasks: [] }, ae = el('input', { type: 'checkbox', 'aria-label': 'Require approval before fulfillment' }); ae.checked = ac.enabled === true;
           var stageDrafts = (ac.stages && ac.stages.length ? ac.stages : (ac.approverIds || []).length ? [{ name: 'Approval', mode: ac.mode === 'any' ? 'any' : 'all', approverIds: ac.approverIds }] : []).map(function (s, i) { return { name: s.name || 'Stage ' + (i + 1), mode: s.mode === 'any' ? 'any' : 'all', approverIds: (s.approverIds || []).slice() }; });
           var stageEditor = el('div', { class: 'form-task-editor' });
           var drawStageEditor = function () {
             while (stageEditor.firstChild) stageEditor.removeChild(stageEditor.firstChild);
             if (!stageDrafts.length) stageEditor.appendChild(el('p', { class: 'm' }, 'Add at least one approval stage and choose its approvers.'));
             stageDrafts.forEach(function (stage, index) {
               var name = el('input', { maxlength: '80', 'aria-label': 'Approval stage ' + (index + 1) + ' name', placeholder: 'Stage name', value: stage.name });
               name.addEventListener('input', function () { stage.name = name.value; });
               var mode = sel('Decision rule', stage.mode, [['all', 'All selected approvers'], ['any', 'Any one approver']], function (v) { stage.mode = v; });
               var checks = el('div', { class: 'perms', role: 'group', 'aria-label': 'Approvers for ' + stage.name });
               agents.forEach(function (agent) { var cb = el('input', { type: 'checkbox', 'aria-label': agent.name || agent.email }); cb.checked = stage.approverIds.indexOf(agent.id) >= 0; cb.addEventListener('change', function () { if (cb.checked && stage.approverIds.indexOf(agent.id) < 0) stage.approverIds.push(agent.id); else if (!cb.checked) stage.approverIds = stage.approverIds.filter(function (id) { return id !== agent.id; }); }); checks.appendChild(el('label', { class: 'chk' }, cb, ' ' + (agent.name || agent.email))); });
               stageEditor.appendChild(el('div', { class: 'form-task-row' }, el('div', { class: 'form-task-fields' }, el('strong', {}, 'Stage ' + (index + 1)), name, mode, checks), index ? el('button', { type: 'button', class: 'btn l sm', onclick: function () { stageDrafts.splice(index, 1); drawStageEditor(); } }, 'Remove') : null));
             });
             stageEditor.appendChild(el('button', { type: 'button', class: 'btn l sm', onclick: function () { if (stageDrafts.length >= 10) return say('A workflow can have up to 10 approval stages.', true); stageDrafts.push({ name: 'Stage ' + (stageDrafts.length + 1), mode: 'all', approverIds: [] }); drawStageEditor(); } }, '+ Add sequential stage'));
           };
           drawStageEditor();
           var reminderHours = el('input', { type: 'number', min: '1', max: '720', step: '1', 'aria-label': 'Hours between approval reminders', value: String(ac.reminderHours || 24) });
           var maxReminders = el('input', { type: 'number', min: '0', max: '20', step: '1', 'aria-label': 'Maximum approval reminders', value: String(ac.maxReminders === undefined ? 3 : ac.maxReminders) });
           var taskDrafts = (ac.tasks || []).map(function (t) { return { title: t.title || '', description: t.description || '', assigneeId: t.assigneeId || '' }; });
           var taskEditor = el('div', { class: 'form-task-editor' });
           var drawTaskEditor = function () {
             while (taskEditor.firstChild) taskEditor.removeChild(taskEditor.firstChild);
             if (!taskDrafts.length) taskEditor.appendChild(el('p', { class: 'm' }, 'No fulfillment tasks yet. Add tasks that should be completed after approval.'));
             taskDrafts.forEach(function (task, index) {
               var title = el('input', { 'aria-label': 'Fulfillment task ' + (index + 1) + ' title', maxlength: '160', placeholder: 'Task title', value: task.title });
               var description = el('textarea', { 'aria-label': 'Fulfillment task ' + (index + 1) + ' instructions', rows: '2', maxlength: '3000', placeholder: 'Instructions (optional)' }); description.value = task.description;
               var assignee = sel('Task assignee', task.assigneeId, [['', 'Unassigned']].concat(agents.map(function (a) { return [a.id, a.name || a.email]; })), function (v) { task.assigneeId = v; });
               title.addEventListener('input', function () { task.title = title.value; });
               description.addEventListener('input', function () { task.description = description.value; });
               taskEditor.appendChild(el('div', { class: 'form-task-row', 'data-form-task': String(index) }, el('div', { class: 'form-task-fields' }, title, description, assignee), el('button', { type: 'button', class: 'btn l sm', 'aria-label': 'Remove fulfillment task ' + (index + 1), onclick: function () { taskDrafts.splice(index, 1); drawTaskEditor(); } }, 'Remove')));
             });
             taskEditor.appendChild(el('button', { type: 'button', class: 'btn l sm', onclick: function () { if (taskDrafts.length >= 20) return say('A request form can have up to 20 fulfillment tasks.', true); taskDrafts.push({ title: '', description: '', assigneeId: '' }); drawTaskEditor(); } }, '+ Add fulfillment task'));
           };
           drawTaskEditor();
          var freload = function () { formsCfg = null; draw(); };
          body = el('div', { class: 'mlist' }, el('p', { class: 'm' }, 'Customers always have the plain "Submit a request" page. Forms let them pick what their request is about, and each form sets the queue, type, priority and labels for you.'),
            formsCfg.forms.map(function (f) { return el('div', { class: 'mitem', 'data-form-item': String(f.id) }, el('span', { class: 'grow' }, el('strong', {}, f.name), f.active ? '' : el('span', { class: 'chip' }, 'Off'), el('div', { class: 'm' }, f.tickets + (f.tickets === 1 ? ' request' : ' requests') + (f.description ? ' · ' + f.description : ''))), el('button', { type: 'button', class: 'btn l sm', onclick: function () { formEdit = f; draw(); } }, 'Edit'), ' ', el('button', { type: 'button', class: 'btn l sm', 'data-form-delete': String(f.id), onclick: function () { api('form-delete', { id: f.id }).then(function (r) { if (!r.ok) return say(r.body.error, true); formEdit = null; say('Form deleted.'); freload(); }); } }, 'Delete')); }),
            formsCfg.forms.length ? null : el('p', { class: 'm' }, 'No forms yet.'),
            el('h3', {}, formEdit && formEdit.id ? 'Edit form' : 'New form'), prop('Name', fn), prop('Description', fd), prop('Subject hint', fh), prop('Queue', fq), prop('Type', ft), prop('Priority', fp), prop('Labels', fl), el('h4', {}, 'Extra fields to ask'), fbox,
            el('label', { class: 'chk' }, fa, ' Offer this form to customers'),
            el('h4', {}, 'Approval workflow'), el('label', { class: 'chk' }, ae, ' Require approval before fulfillment'), el('p', { class: 'm' }, 'Stages run in order. Each stage can require every selected approver or any one approver. The next stage is notified only after the current stage is complete.'), stageEditor,
            prop('Remind approvers every (hours)', reminderHours), prop('Maximum reminders per stage (0 disables reminders)', maxReminders), el('p', { class: 'm' }, 'Reminders are checked hourly. The first reminder is sent after the selected interval; the count resets when the next approval stage begins. Email notification preferences are respected.'),
            el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-form-save': '1', onclick: function () { api('form-save', { id: formEdit && formEdit.id, name: fn.value, description: fd.value, subjectHint: fh.value, queueId: fq.value, type: ft.value, priority: fp.value, tags: fl.value, fieldKeys: Object.keys(fk).filter(function (k) { return fk[k].checked; }), active: fa.checked, approvalConfig: { enabled: ae.checked, mode: stageDrafts.length > 1 ? 'sequential' : (stageDrafts[0] ? stageDrafts[0].mode : 'all'), stages: stageDrafts.map(function (stage) { return { name: stage.name, mode: stage.mode, approverIds: stage.approverIds }; }), reminderHours: Number(reminderHours.value), maxReminders: Number(maxReminders.value), tasks: taskDrafts.filter(function (task) { return task.title.trim(); }).map(function (task) { return { title: task.title, description: task.description, assigneeId: task.assigneeId }; }) } }).then(function (r) { if (!r.ok) return say(r.body.error, true); formEdit = null; say('Form saved.'); freload(); }); } }, 'Save form'), formEdit ? el('button', { type: 'button', class: 'btn l', onclick: function () { formEdit = null; draw(); } }, 'Cancel') : null));
        }
      } else if (manage === 'chat') {
        if (!has('live_chat')) body = lock('live_chat');
        else if (!chatCfg) { api('chat-get').then(function (r) { chatCfg = r.ok ? r.body.settings : { enabled: false, title: 'Chat with us', greeting: '', color: '#1f73b7', max_concurrent: 3 }; draw(); }); body = el('p', { class: 'm' }, 'Loading…'); }
        else {
          var cc = chatCfg, on = el('input', { type: 'checkbox', 'aria-label': 'Show the chat button on your website' }); on.checked = !!cc.enabled;
          var ct = el('input', { 'aria-label': 'Chat title', value: cc.title, maxlength: '60' }), cg = el('textarea', { 'aria-label': 'Chat greeting', maxlength: '300' }), ck = el('input', { 'aria-label': 'Chat color', type: 'color', value: cc.color }), cl = el('input', { 'aria-label': 'Chat logo HTTPS URL', type: 'url', value: /^\/help\/[a-z0-9-]+\/img\/[a-f0-9-]{36}$/.test(cc.logo_url || '') ? '' : cc.logo_url || '', maxlength: '500', placeholder: 'https://your-site.com/logo.png' }), cm = el('input', { 'aria-label': 'Maximum simultaneous chats per agent', type: 'number', min: '1', max: '10', step: '1', value: String(cc.max_concurrent || 3) }), cah = el('input', { 'aria-label': 'Resolve inactive chats after hours', type: 'number', min: '0', max: '720', step: '1', value: String(cc.auto_resolve_hours === undefined ? 24 : cc.auto_resolve_hours) }), crd = el('input', { 'aria-label': 'Reuse conversations within days', type: 'number', min: '0', max: '30', step: '1', value: String(cc.reuse_days === undefined ? 7 : cc.reuse_days) }), crc = el('input', { 'aria-label': 'Visitor restart cooldown in seconds', type: 'number', min: '0', max: '3600', step: '1', value: String(cc.restart_cooldown_seconds === undefined ? 15 : cc.restart_cooldown_seconds) }); var autoConvert = el('input', { type: 'checkbox', 'aria-label': 'Automatically create a support ticket for every new chat' }); autoConvert.checked = cc.auto_convert_to_ticket === true; cg.value = cc.greeting;
          var hoursEnabled = el('input', { type: 'checkbox', 'aria-label': 'Restrict Live Chat to scheduled business hours' }); hoursEnabled.checked = cc.availability_enabled === true;
          var timezone = el('input', { type: 'text', 'aria-label': 'Business hours time zone', value: cc.availability_timezone || 'America/Los_Angeles', maxlength: '80', placeholder: 'America/Los_Angeles' });
          var weeklyDraft = JSON.parse(JSON.stringify(cc.weekly_hours || { mon:{enabled:true,start:'09:00',end:'17:00'},tue:{enabled:true,start:'09:00',end:'17:00'},wed:{enabled:true,start:'09:00',end:'17:00'},thu:{enabled:true,start:'09:00',end:'17:00'},fri:{enabled:true,start:'09:00',end:'17:00'},sat:{enabled:false,start:'09:00',end:'17:00'},sun:{enabled:false,start:'09:00',end:'17:00'} }));
          var dayNames = [['mon','Monday'],['tue','Tuesday'],['wed','Wednesday'],['thu','Thursday'],['fri','Friday'],['sat','Saturday'],['sun','Sunday']], hoursRows = el('div', { class: 'chat-hours-grid' });
          dayNames.forEach(function (day) { var row = weeklyDraft[day[0]] || { enabled:false,start:'09:00',end:'17:00' }, active = el('input', { type:'checkbox', 'aria-label':day[1]+' enabled' }), from = el('input', { type:'time', 'aria-label':day[1]+' opens', value:row.start || '09:00' }), to = el('input', { type:'time', 'aria-label':day[1]+' closes', value:row.end || '17:00' }); active.checked = row.enabled === true; active.addEventListener('change',function(){weeklyDraft[day[0]].enabled=active.checked;}); from.addEventListener('change',function(){weeklyDraft[day[0]].start=from.value;}); to.addEventListener('change',function(){weeklyDraft[day[0]].end=to.value;}); weeklyDraft[day[0]] = { enabled:active.checked,start:from.value,end:to.value }; hoursRows.appendChild(el('div',{class:'chat-hours-row','data-chat-hours-day':day[0]},el('label',{class:'chk'},active,day[1]),from,to)); });
          var holidayLines = (cc.availability_holidays || []).map(function(h){return h.date+' | '+h.label;}).join('\n'), holidays = el('textarea', { 'aria-label':'Holiday and closure dates', rows:'5', maxlength:'12000', placeholder:'2026-12-25 | Christmas Day\n2027-01-01 | New Year’s Day' }); holidays.value = holidayLines;
          var afterMode = el('select', { 'aria-label':'When chat is closed' }, el('option',{value:'contact_form'},'Show an after-hours contact form'),el('option',{value:'hide'},'Hide the chat button')); afterMode.value = cc.after_hours_mode || 'contact_form';
          var afterMessage = el('textarea', { 'aria-label':'After-hours message', rows:'2', maxlength:'300' }); afterMessage.value = cc.after_hours_message || 'We are currently closed. Leave a message and our team will get back to you.';

          var widgetOrigin = appBase ? 'https://app.' + appBase : (root.location && root.location.origin || ''), logoMatch = /^\/help\/[a-z0-9-]+\/img\/([a-f0-9-]{36})$/.exec(cc.logo_url || ''), logoAssetId = logoMatch ? logoMatch[1] : '', logoAssetUrl = logoMatch ? widgetOrigin + cc.logo_url : '', snippet = '<script src="' + widgetOrigin + '/widget.js" data-org="' + (orgs.filter(function (o) { return o.id === orgId; })[0] || {}).slug + '" async></script>';
          var previewLogo = el('img', { class: 'chat-settings-preview-logo', src: logoAssetUrl || cl.value.trim() || '/brand/mark.svg', alt: '' }), previewTitle = el('strong', { class: 'chat-settings-preview-title' }, ct.value || 'Chat with us'), previewGreeting = el('div', { class: 'chat-settings-preview-greeting' }, cg.value || 'Hi! Ask us anything. We reply here, and by email if you leave.'), previewHeader = el('div', { class: 'chat-settings-preview-header' }, previewLogo, previewTitle, el('span', { class: 'chat-settings-preview-close' }, '×'));
          var preview = el('div', { class: 'chat-settings-preview' }, el('div', { class: 'chat-settings-preview-heading' }, el('strong', {}, 'Chat preview'), el('span', {}, 'Updates as you edit')), el('div', { class: 'chat-settings-preview-window' }, previewHeader, el('div', { class: 'chat-settings-preview-content' }, previewGreeting), el('div', { class: 'chat-settings-preview-compose' }, el('span', {}, 'Write a message…'), el('span', { class: 'chat-settings-preview-send' }, 'Send'))), el('p', { class: 'm' }, 'Preview only — messages sent from your website will create independent chat conversations.'));
          var logoFile = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', 'aria-label': 'Upload customer chat logo' });
          logoFile.addEventListener('change', function () { var file = logoFile.files && logoFile.files[0]; if (!file) return; if (file.size > 4 * 1024 * 1024) { say('Chat logos must be 4 MB or smaller.', true); logoFile.value = ''; return; } uploadHelpImage(file).then(function (url) { var match = /\/img\/([a-f0-9-]{36})$/.exec(url); if (!match) throw new Error('The uploaded image address was not recognized.'); logoAssetId = match[1]; logoAssetUrl = widgetOrigin + url; cl.value = ''; updateChatPreview(); say('Logo uploaded. Save your chat settings to publish it.'); }).catch(function (error) { say(error.message || 'The logo could not be uploaded.', true); }).then(function () { logoFile.value = ''; }); });
          var logoUpload = el('label', { class: 'btn l sm chat-logo-upload' }, 'Upload logo', logoFile), logoClear = el('button', { type: 'button', class: 'btn l sm', onclick: function () { logoAssetId = ''; logoAssetUrl = ''; cl.value = ''; updateChatPreview(); } }, 'Use EffDesk logo');
          function updateChatPreview() { previewTitle.textContent = ct.value.trim() || 'Chat with us'; previewGreeting.textContent = cg.value.trim() || 'Hi! Ask us anything. We reply here, and by email if you leave.'; previewHeader.style.background = ck.value; preview.querySelector('.chat-settings-preview-send').style.background = ck.value; previewLogo.hidden = false; previewLogo.src = logoAssetUrl || cl.value.trim() || '/brand/mark.svg'; previewLogo.onerror = function () { if (previewLogo.getAttribute('src') !== '/brand/mark.svg') previewLogo.src = '/brand/mark.svg'; else previewLogo.hidden = true; }; }
          ct.addEventListener('input', updateChatPreview); cg.addEventListener('input', updateChatPreview); ck.addEventListener('input', updateChatPreview); cl.addEventListener('input', function () { logoAssetId = ''; logoAssetUrl = ''; updateChatPreview(); });
          updateChatPreview();
          body = el('div', { class: 'page', style: 'padding:12px 0' }, el('p', { class: 'm' }, 'Visitors chat from a button on your website. Each chat is a ticket in this desk. While their chat window is open your replies appear there; after they leave, replies are emailed.'),
            el('label', { class: 'chk' }, on, ' Show the chat button on your website'), prop('Title', ct), prop('Greeting', cg), prop('Button color', ck), prop('Logo image URL (optional)', cl), el('div', { class: 'chat-logo-controls' }, logoUpload, logoClear, el('span', { class: 'm' }, 'PNG, JPEG, GIF or WebP · up to 4 MB. Upload a logo or enter a secure HTTPS image URL.')), prop('Maximum simultaneous chats per agent (1–10)', cm), el('p', { class: 'm' }, 'When an agent reaches this limit, new conversations stay in the waiting queue.'), prop('Resolve inactive chats after (hours; 0 disables)', cah), el('p', { class: 'm' }, 'Chats with no recent activity are marked solved after this period. A visitor actively polling the chat is protected.'), prop('Reuse the same conversation for returning visitors within (days; 0 disables)', crd), el('p', { class: 'm' }, 'The same browser and email can continue its recent conversation. Other visitors and browsers get separate conversations.'), prop('Wait after a visitor ends a chat before they can start another (seconds; 0 disables)', crc), el('p', { class: 'm' }, 'The default is 15 seconds. The server enforces this pause even if the visitor reloads the widget.'), prop('Ticket creation', el('label', { class: 'checkline' }, autoConvert, ' Automatically create a support ticket for every new chat')), el('p', { class: 'm' }, 'Off by default. When enabled, each conversation remains separate and its transcript is copied into a linked ticket.'),
            el('h3', {}, 'Business hours and holidays'), el('p', { class:'m' }, 'Use the workspace time zone. When enabled, the server checks this schedule and holiday list before accepting a live chat.'),
            el('label', { class:'chk' }, hoursEnabled, ' Only accept live chats during scheduled hours'), prop('Time zone (IANA name)',timezone), hoursRows,
            prop('Holiday and closure dates (one per line: YYYY-MM-DD | Name)',holidays), prop('When visitors arrive outside hours',afterMode), prop('After-hours message',afterMessage),
            el('p', { class:'m' }, 'Contact-form submissions are saved in the Live Chat inbox as pending contact requests and are not auto-assigned to an agent. Hiding the button also blocks after-hours submissions at the server.'),
            preview,
            guardAdmin || el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-chat-save': '1', onclick: function () { api('chat-save', { enabled: on.checked, title: ct.value, greeting: cg.value, color: ck.value, logoUrl: cl.value.trim(), logoAssetId: logoAssetId || undefined, maxConcurrent: Number(cm.value), autoResolveHours: Number(cah.value), reuseDays: Number(crd.value), restartCooldownSeconds: Number(crc.value), autoConvertToTicket: autoConvert.checked, availabilityEnabled: hoursEnabled.checked, availabilityTimezone: timezone.value.trim(), weeklyHours: weeklyDraft, availabilityHolidays: holidays.value.split(/\r?\n/).map(function(line){var p=line.split('|');return {date:(p.shift()||'').trim(),label:p.join('|').trim()};}).filter(function(h){return h.date||h.label;}), afterHoursMode: afterMode.value, afterHoursMessage: afterMessage.value }).then(function (r) { if (!r.ok) return noteFrom(r); chatCfg = r.body.settings; say('Chat settings saved.'); draw(); }); } }, 'Save')),
            prop('Add this line to your website, just before </body>', el('pre', { class: 'snip', 'data-chat-snippet': '1' }, snippet)));
        }
      } else if (manage === 'whatsapp') {
        if (!has('whatsapp')) body = lock('whatsapp');
        else if (!waCfg) { api('whatsapp-templates').then(function (x) { waTpls = x.ok ? x.body.templates : []; }); api('whatsapp-get').then(function (r) { waCfg = r.ok ? r.body.settings : { enabled: false, phoneNumberId: '', displayPhone: '', verifyToken: '', hasToken: false, webhookUrl: '' }; draw(); }); body = el('p', { class: 'm' }, 'Loading…'); }
        else {
          var wc = waCfg, won = el('input', { type: 'checkbox', 'aria-label': 'Receive and send WhatsApp messages' }); won.checked = !!wc.enabled;
          var wpid = el('input', { 'aria-label': 'Phone number ID', value: wc.phoneNumberId, maxlength: '30', inputmode: 'numeric' }), wdp = el('input', { 'aria-label': 'Number shown to customers', value: wc.displayPhone, maxlength: '40', placeholder: '+1 555 0100' });
          var wtok = el('input', { 'aria-label': 'Access token', type: 'password', autocomplete: 'off', placeholder: wc.hasToken ? 'Saved. Leave empty to keep it.' : 'Paste the permanent access token' }), wsec = el('input', { 'aria-label': 'App secret', type: 'password', autocomplete: 'off', placeholder: wc.hasToken ? 'Saved. Leave empty to keep it.' : 'Paste the app secret' });
          body = el('div', { class: 'page', style: 'padding:12px 0' }, el('p', { class: 'm' }, 'Customers message your WhatsApp Business number and each conversation is a ticket here. Agents reply from the desk. WhatsApp only allows free-text replies within 24 hours of the customer\'s last message; after that the desk tells you and keeps your text. After that you can send an approved template (below) to start the conversation again. Every message you send shows whether it was sent, delivered or read. Photos, voice messages and documents the customer sends are saved on the ticket.'),
            el('ol', { class: 'steps' }, el('li', {}, 'In Meta for Developers, open your app\'s WhatsApp setup and copy the phone number ID, a permanent access token and the app secret (Settings, Basic).'), el('li', {}, 'Save them here. Then paste the webhook address and verify token below into WhatsApp, Configuration, Webhook, and subscribe to "messages".')),
            el('label', { class: 'chk' }, won, ' Receive and send WhatsApp messages'), prop('Phone number ID', wpid), prop('Number shown to customers', wdp), prop('Access token', wtok), prop('App secret', wsec),
            guardAdmin || el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-wa-save': '1', onclick: function () { api('whatsapp-save', { enabled: won.checked, phoneNumberId: wpid.value, displayPhone: wdp.value, accessToken: wtok.value, appSecret: wsec.value }).then(function (r) { if (!r.ok) return noteFrom(r); waCfg = r.body.settings; say('WhatsApp settings saved.'); draw(); }); } }, 'Save')),
            el('h3', {}, 'Message templates'), el('p', { class: 'm' }, 'Templates are texts WhatsApp has approved for your number. They are the only thing you can send after 24 hours of silence. Create and approve them in Meta first, then list each one here exactly as approved, with {{1}}, {{2}} where the variables go.'),
            (waTpls || []).length ? el('ul', { class: 'tpls' }, (waTpls || []).map(function (x) { return el('li', { 'data-wa-template': x.name }, el('strong', {}, x.name + ' (' + x.language + ')'), ' ', el('span', { class: 'm' }, x.body), ' ', guardAdmin || el('button', { type: 'button', class: 'edit', 'data-wa-template-delete': x.name, onclick: function () { api('whatsapp-template-delete', { name: x.name, language: x.language }).then(function (r) { if (!r.ok) return noteFrom(r); waTpls = r.body.templates; say('Template removed.'); draw(); }); } }, 'Remove')); })) : el('p', { class: 'm' }, 'No templates yet.'),
            guardAdmin || (function () { var tn = el('input', { 'aria-label': 'Template name', maxlength: '100', placeholder: 'order_update' }), tl2 = el('input', { 'aria-label': 'Template language', maxlength: '12', value: 'en_US' }), tb = el('textarea', { 'aria-label': 'Template text', maxlength: '1024', placeholder: 'Hi {{1}}, your visit is {{2}}.' });
              return el('div', {}, prop('Name in Meta', tn), prop('Language code', tl2), prop('Text as approved', tb), el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-wa-template-save': '1', onclick: function () { api('whatsapp-template-save', { name: tn.value, language: tl2.value, body: tb.value }).then(function (r) { if (!r.ok) return noteFrom(r); waTpls = r.body.templates; say('Template saved.'); draw(); }); } }, 'Add template'))); })(),
            wc.verifyToken ? prop('Webhook address', el('pre', { class: 'snip', 'data-wa-url': '1' }, wc.webhookUrl)) : null, wc.verifyToken ? prop('Verify token', el('pre', { class: 'snip', 'data-wa-verify': '1' }, wc.verifyToken)) : null);
        }
      } else if (manage === 'sso') {
        if (!has('sso')) body = lock('sso');
        else if (guardAdmin) body = guardAdmin;
        else if (!ssoCfg) { api('sso-get').then(function (r) { ssoCfg = r.ok ? r.body : { sso: { configured: false, enabled: false, issuer: '', clientId: '', domains: [], defaultRole: 'member', enforce: false }, callback: '' }; draw(); }); body = el('p', { class: 'm' }, 'Loading…'); }
        else {
          var so = ssoCfg.sso, sOn = el('input', { type: 'checkbox', 'aria-label': 'Turn on single sign-on' }), sEnf = el('input', { type: 'checkbox', 'aria-label': 'Require single sign-on for these domains' }); sOn.checked = !!so.enabled; sEnf.checked = !!so.enforce;
          var sIss = el('input', { 'aria-label': 'Issuer', value: so.issuer, placeholder: 'https://your-company.okta.com', maxlength: '300' }), sCid = el('input', { 'aria-label': 'Client ID', value: so.clientId, maxlength: '300' }), sSec = el('input', { 'aria-label': 'Client secret', type: 'password', placeholder: so.hasSecret ? 'Saved. Leave empty to keep it.' : '', maxlength: '500', autocomplete: 'off' });
          var sDom = el('input', { 'aria-label': 'Company email domains', value: (so.domains || []).join(', '), placeholder: 'acme.com, acme.co.uk', maxlength: '300' }), sRole = sel('Role for new people', so.defaultRole, [['member', 'Agent'], ['admin', 'Admin']], function () { });
          body = el('div', { class: 'page', style: 'padding:12px 0' }, el('p', { class: 'm' }, 'Let people sign in with your company identity provider (Okta, Microsoft Entra, Google Workspace, Auth0, Keycloak or any OpenID Connect provider). People with a company email address are added to this workspace the first time they sign in. Someone who already has an EffDesk account must be invited first.'),
            prop('Redirect address to give your identity provider', el('pre', { class: 'snip', 'data-sso-callback': '1' }, ssoCfg.callback)),
            prop('Issuer', sIss), prop('Client ID', sCid), prop('Client secret', sSec), prop('Company email domains', sDom), prop('Role for new people', sRole),
            el('label', { class: 'chk' }, sOn, ' Turn on single sign-on'), el('label', { class: 'chk' }, sEnf, ' Require it for these domains (the password form refuses them)'),
            el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-sso-save': '1', onclick: function () { api('sso-save', { issuer: sIss.value, clientId: sCid.value, clientSecret: sSec.value, domains: sDom.value, defaultRole: sRole.value, enabled: sOn.checked, enforce: sEnf.checked }).then(function (r) { if (!r.ok) return noteFrom(r); ssoCfg.sso = r.body.sso; say('Single sign-on saved.'); draw(); }); } }, 'Save'),
              so.configured ? el('button', { type: 'button', class: 'btn l', 'data-sso-delete': '1', onclick: function () { api('sso-delete').then(function (r) { if (!r.ok) return noteFrom(r); ssoCfg = null; say('Single sign-on removed.'); draw(); }); } }, 'Remove') : null));
        }
      } else if (manage === 'migrate') {
        if (guardAdmin) body = guardAdmin;
        else {
          var zd = mig.provider === 'zendesk', mp = sel('Move from', mig.provider, [['zendesk', 'Zendesk'], ['freshdesk', 'Freshdesk']], function (v) { mig.provider = v; mig.state = 'idle'; mig.note = ''; draw(); });
          var ma = el('input', { 'aria-label': 'Account address', value: mig.sub, placeholder: 'acme (from acme.' + (zd ? 'zendesk' : 'freshdesk') + '.com)', maxlength: '80', autocomplete: 'off' }), me2 = el('input', { 'aria-label': 'Admin email', value: mig.email, placeholder: 'you@company.com', maxlength: '254', autocomplete: 'off', type: 'email' }), mt = el('input', { 'aria-label': zd ? 'API token' : 'API key', type: 'password', value: mig.token, maxlength: '200', autocomplete: 'off' });
          ma.addEventListener('input', function () { mig.sub = ma.value; }); me2.addEventListener('input', function () { mig.email = me2.value; }); mt.addEventListener('input', function () { mig.token = mt.value; });
          var creds = function () { return zd ? { provider: 'zendesk', creds: { subdomain: ma.value, email: me2.value, token: mt.value } } : { provider: 'freshdesk', creds: { domain: ma.value, token: mt.value } }; };
          var step = function (cursor) {
            if (mig.state !== 'running') return;
            api('migrate-run', Object.assign(creds(), { cursor: cursor })).then(function (r) {
              if (r.status === 429) { mig.note = r.body.error; draw(); return root.setTimeout(function () { step(cursor); }, (r.body.retryAfter || 30) * 1000); }
              if (!r.ok) { mig.state = 'failed'; mig.note = r.body.error || 'The move stopped.'; return draw(); }
              mig.tickets += r.body.tickets.added; mig.skipped += r.body.tickets.existing + r.body.tickets.skipped + r.body.articles.skipped; mig.messages += r.body.messages; mig.articles += r.body.articles.added; mig.note = '';
              if (!r.body.next) { mig.state = 'done'; return draw(); }
              draw(); step(r.body.next);
            }).catch(function () { mig.state = 'failed'; mig.note = 'The connection dropped. Start again; what was moved is kept and nothing is copied twice.'; draw(); });
          };
          var start = function () { mig.tickets = mig.messages = mig.articles = mig.skipped = 0; mig.note = ''; api('migrate-check', creds()).then(function (r) { if (!r.ok) return say(r.body.error, true); mig.state = 'running'; draw(); step(null); }); };
          var help = zd ? ['In Zendesk, open Admin Center, then Apps and integrations, then APIs, then Zendesk API.', 'Turn on Token access and add an API token. Copy it now; Zendesk shows it once.', 'Use the email of an admin and the part of your address before .zendesk.com.'] : ['In Freshdesk, click your profile picture, then Profile settings.', 'Copy your API key from the right-hand side.', 'Use the part of your address before .freshdesk.com. The key must belong to an admin.'];
          body = el('div', { class: 'page', style: 'padding:0' },
            el('ol', { class: 'mhelp' }, help.map(function (h) { return el('li', {}, h); })),
            prop('Move from', mp), prop('Account address', ma), zd ? prop('Admin email', me2) : null, prop(zd ? 'API token' : 'API key', mt),
            el('p', { class: 'm' }, 'Tickets keep their numbers, messages, internal notes, labels, status and dates. Files are listed but not copied. Running it again never makes copies. Your token is used only while this page is moving data and is not saved.'),
            mig.state === 'running' ? el('div', { class: 'pcard', 'data-migrate-progress': '1', role: 'status' }, el('strong', {}, 'Moving… keep this page open'), el('div', { class: 'm' }, mig.tickets + ' tickets, ' + mig.messages + ' messages, ' + mig.articles + ' articles so far'), mig.note ? el('div', { class: 'm' }, mig.note) : null) : null,
            mig.state === 'done' ? el('div', { class: 'pcard', 'data-migrate-done': '1', role: 'status' }, el('strong', {}, 'Done'), el('div', { class: 'm' }, mig.tickets + ' tickets, ' + mig.messages + ' messages and ' + mig.articles + ' articles moved' + (mig.skipped ? ', ' + mig.skipped + ' already there or skipped' : '') + '.')) : null,
            mig.state === 'failed' ? el('div', { class: 'pcard', 'data-migrate-failed': '1', role: 'alert' }, el('strong', {}, 'The move stopped'), el('div', { class: 'm' }, mig.note), el('div', { class: 'm' }, 'So far: ' + mig.tickets + ' tickets, ' + mig.articles + ' articles.')) : null,
            el('div', { class: 'bar' }, el('button', Object.assign({ type: 'button', class: 'btn', 'data-migrate-start': '1', onclick: start }, mig.state === 'running' ? { disabled: 'disabled' } : {}), mig.state === 'running' ? 'Moving…' : mig.state === 'idle' ? 'Check and start' : 'Start again')));
        }
      } else if (manage === 'sla') {
        if (!has('sla')) body = lock('sla');
        else { var P = ['low', 'normal', 'high', 'urgent'], inputs = {}, hrs = function (v) { return v ? String(Math.round(v / 6) / 10) : ''; };
          P.forEach(function (p) { var cur = (sla || {})[p] || {}; inputs[p] = { f: el('input', { 'aria-label': cap(p) + ' first reply in hours', inputmode: 'decimal', placeholder: 'none', value: hrs(cur.firstResponseMin) }), r: el('input', { 'aria-label': cap(p) + ' solve in hours', inputmode: 'decimal', placeholder: 'none', value: hrs(cur.resolveMin) }) }; });
          var toMin = function (v) { var n = parseFloat(String(v).replace(',', '.')); return String(v).trim() === '' ? null : Math.round(n * 60); };
          body = el('div', { class: 'mlist' }, el('p', { class: 'm' }, 'Set how many hours the team has, counted around the clock from when a ticket is created, unless you set business hours below. A ticket is at risk when 80% of the time is used, and breached when it runs out. Leave a box empty for no target.'),
            el('table', { class: 'slatable' }, el('thead', {}, el('tr', {}, el('th', {}, 'Priority'), el('th', {}, 'First reply within (hours)'), el('th', {}, 'Solved within (hours)'))), el('tbody', {}, P.map(function (p) { return el('tr', {}, el('td', {}, cap(p)), el('td', {}, inputs[p].f), el('td', {}, inputs[p].r)); }))),
            guardAdmin || el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-sla-save': '1', onclick: function () { var pol = {}; P.forEach(function (p) { pol[p] = { firstResponseMin: toMin(inputs[p].f.value), resolveMin: toMin(inputs[p].r.value) }; }); api('sla-save', { policies: pol }).then(function (r) { if (!r.ok) return noteFrom(r); return afterSave('SLA targets saved.'); }); } }, 'Save targets'))); body.appendChild(hoursPane()); }
      } else {
        var m = mEdit || {}, mn = el('input', { 'aria-label': 'Macro name', placeholder: 'Macro name, for example Thanks and solve', maxlength: '80', value: m.name || '' }), mb = el('textarea', { 'aria-label': 'Macro text', placeholder: 'The reply. Use {{name}} for the requester\'s first name and {{agent}} for you.' }); mb.value = m.body || '';
        var ms = sel('Macro status', m.status || '', [['', 'Do not change the status'], ['open', 'Set to open'], ['pending', 'Set to pending'], ['on_hold', 'Set to on hold'], ['solved', 'Set to solved'], ['closed', 'Set to closed']], function () {}), mp = sel('Macro priority', m.priority || '', [['', 'Do not change the priority'], ['low', 'Set to low'], ['normal', 'Set to normal'], ['high', 'Set to high'], ['urgent', 'Set to urgent']], function () {}), mt = el('input', { 'aria-label': 'Macro labels', placeholder: 'Labels to add, comma separated', value: (m.add_tags || []).join(', ') });
        body = el('div', { class: 'mlist' }, el('p', { class: 'm' }, 'A macro is a canned reply. Pick it in the reply box; it can also set the status, priority and labels when you send.'), macros.map(function (y) { return el('div', { class: 'mitem', 'data-macro-item': String(y.id) }, el('span', { class: 't' }, y.name), isAdmin ? el('span', { class: 'acts' }, el('button', { type: 'button', class: 'btn l sm', onclick: function () { mEdit = y; draw(); } }, 'Edit'), el('button', { type: 'button', class: 'btn l sm', 'data-macro-delete': String(y.id), onclick: function () { api('macro-delete', { id: y.id }).then(function (r) { if (!r.ok) return noteFrom(r); return afterSave('Macro deleted.'); }); } }, 'Delete')) : null); }),
          guardAdmin || el('div', { class: 'page', style: 'padding:12px 0' }, mn, mb, ms, mp, mt, el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', 'data-macro-save': '1', onclick: function () { api('macro-save', { id: m.id, name: mn.value, body: mb.value, status: ms.value, priority: mp.value, addTags: mt.value }).then(function (r) { if (!r.ok) return noteFrom(r); return afterSave('Macro saved.'); }); } }, m.id ? 'Save macro' : 'Add macro'), m.id ? el('button', { type: 'button', class: 'btn l', onclick: function () { mEdit = null; draw(); } }, 'Cancel') : null)));
      }
      return el('div', { class: 'page mgr' }, el('h2', {}, 'Manage'), el('div', { class: 'mgrid' + (mDetail ? ' m-detail' : '') }, head, el('section', { class: 'mmain', 'aria-label': cur[1] }, el('button', { type: 'button', class: 'mback', 'data-mback': '1', onclick: function () { mDetail = false; draw(); } }, '\u2039 All settings'), el('h3', { class: 'mtitle' }, cur[1]), el('p', { class: 'm mdesc' }, cur[2]), body)));
    }

    // ── profile and themes ──
    // a picture is cut to a centred 128 x 128 square on the device before it is sent
    function shrink(file) {
      if (nav.shrink) return nav.shrink(file);
      return new Promise(function (ok, no) { var url = (root.URL || URL).createObjectURL(file), img = new root.Image(); img.onload = function () { var c = doc.createElement('canvas'); c.width = c.height = 128; var side = Math.min(img.width, img.height); c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 128, 128); (root.URL || URL).revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.85)); }; img.onerror = no; img.src = url; });
    }
    function saveAvatar(data) { return api('prefs-save', { avatar: data }).then(function (r) { if (!r.ok) return say(r.body.error, true); myAvatar = r.body.avatar || null; paintMe(); loadInit().then(function () { say(myAvatar ? 'Profile picture saved.' : 'Profile picture removed.'); }); }); }
    function profilePane() {
      var avFile = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', 'aria-label': 'Upload a profile picture', 'data-avatar-file': '1' });
      avFile.addEventListener('change', function () { var f = avFile.files && avFile.files[0]; if (!f) return; if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return say('Choose a PNG, JPEG or WebP picture.', true); shrink(f).then(saveAvatar, function () { say('That picture could not be read.', true); }); });
      var nb = el('input', { type: 'checkbox', 'aria-label': 'Email me about my tickets', 'data-notify': '1' }); nb.checked = notify; nb.addEventListener('change', function () { var want = nb.checked; api('prefs-save', { notify: want }).then(function (r) { if (!r.ok) { nb.checked = notify; return say(r.body.error, true); } notify = want; say(want ? 'Notification emails on.' : 'Notification emails off.'); }); });
      var cards = THEMES.map(function (t) {
        var locked = !!t.pro && !has('themes');
        var b = el('button', { type: 'button', class: 'theme', 'data-theme-id': t.id, 'aria-pressed': String(theme === t.id), 'aria-disabled': String(locked), 'aria-label': t.name + ' theme' + (locked ? ' (paid plans)' : '') },
          el('span', { class: 'sw' }, el('i', { style: 'background:' + t.sw[0] }), el('b', { style: 'background:' + t.sw[1] }, el('em', { style: 'background:' + t.sw[2] + ';width:80%;border:1px solid rgba(127,127,127,.3)' }), el('em', { style: 'background:' + t.sw[2] + ';width:60%;border:1px solid rgba(127,127,127,.3)' }), el('em', { style: 'background:' + t.sw[3] + ';width:34%' }))),
          el('span', { class: 'nm' }, t.name), el('span', { class: 'm', style: 'display:block' }, t.blurb), t.pro ? el('span', { class: 'pro' }, 'PRO') : null);
        b.addEventListener('click', function () { if (locked) return say('The ' + t.name + ' theme comes with the ' + PLAN_OF.themes + ' plan and above. Upgrade on the account page to use it.', true); var prev = theme; applyTheme(t.id); api('prefs-save', { theme: t.id }).then(function (r) { if (!r.ok) { applyTheme(prev); return say(r.body.error, true); } note = t.name + ' theme on.'; bad = false; draw(); }); });
        return b;
      });
      var chatCards = CHAT_THEMES.map(function (t) {
        var b = el('button', { type: 'button', class: 'theme chat-theme', 'data-chat-theme-id': t.id, 'aria-pressed': String(chatTheme === t.id), 'aria-label': t.name + ' Live Chat theme' },
          el('span', { class: 'sw' }, el('i', { style: 'background:' + t.sw[0] }), el('b', { style: 'background:' + t.sw[1] }, el('em', { style: 'background:' + t.sw[2] + ';width:80%;border:1px solid rgba(127,127,127,.3)' }), el('em', { style: 'background:' + t.sw[2] + ';width:60%;border:1px solid rgba(127,127,127,.3)' }), el('em', { style: 'background:' + t.sw[3] + ';width:34%' }))),
          el('span', { class: 'nm' }, t.name), el('span', { class: 'm', style: 'display:block' }, t.blurb));
        b.addEventListener('click', function () {
          var prev = chatTheme; applyChatTheme(t.id);
          api('prefs-save', { chatTheme: t.id }).then(function (r) {
            if (!r.ok) { applyChatTheme(prev); return say(r.body.error || 'Could not save your Live Chat theme.', true); }
            note = t.name + ' Live Chat theme saved.'; bad = false; draw();
          }).catch(function () { applyChatTheme(prev); say('Could not save your Live Chat theme. Try again.', true); });
        });
        return b;
      });
      var chatPreview = el('div', { class: 'chat-theme-preview', 'aria-label': 'Live Chat theme preview' },
        el('div', { class: 'chat-theme-preview-header' }, el('span', {}, 'EFFDESK LIVE CHAT'), el('b', {}, 'Visitor conversation')),
        el('div', { class: 'chat-theme-preview-body' },
          el('div', { class: 'chat-theme-preview-message' }, el('b', {}, 'Website visitor'), el('span', {}, 'Hi, could you help me with my order?')),
          el('div', { class: 'chat-theme-preview-message agent' }, el('b', {}, 'You'), el('span', {}, 'Of course! I’d be happy to help.'))),
        el('div', { class: 'chat-theme-preview-compose' }, 'Write a reply…', el('span', {}, 'Send')));
      return el('div', { class: 'page' }, el('h2', {}, 'Profile and themes'), el('div', { class: 'pcard', style: 'width:100%;max-width:520px' }, el('div', { class: 'row1' }, avatarEl('', meName, myAvatar), el('div', {}, el('strong', {}, meName), el('div', { class: 'm' }, me)))), el('h3', {}, 'Profile picture'), el('div', { class: 'bar' }, avFile, myAvatar ? el('button', { type: 'button', class: 'btn l sm', 'data-avatar-remove': '1', onclick: function () { saveAvatar(null); } }, 'Remove') : null), el('p', { class: 'm' }, 'PNG, JPEG or WebP. It is shrunk on your device and shown to your teammates.'), el('h3', {}, 'Email notifications'), el('label', { class: 'bar' }, nb, ' Email me when a customer replies on a ticket I own or follow, and when a ticket is assigned to me'), el('h3', {}, 'Theme'), el('p', { class: 'm' }, 'Pick how your desk looks. It follows you on every device. Classic and Midnight are on every plan' + (has('themes') ? '; the PRO themes are yours too.' : '; the PRO themes come with paid plans.')), el('div', { class: 'themes' }, cards), !has('themes') ? lock('themes') : null, el('h3', {}, 'Live Chat appearance'), el('p', { class: 'm' }, 'Choose your personal colors for the Live Chat inbox and conversation workspace. This setting is private to your agent account and does not change the customer-facing widget or your teammates’ themes.'), chatPreview, el('div', { class: 'themes chat-themes' }, chatCards));
    }
    function mailPane() {
      var m = settings, f = {};
      f.inbox = el('input', { 'aria-label': 'Support address', value: m.inbox || m.suggestedInbox, maxlength: '32' });
      f.mode = sel('Replies', m.replyMode, [['ticket', 'Customer replies come back into the ticket'], ['custom', 'Customer replies go to my own address'], ['none', 'No-reply: customers cannot reply']], function (v) { m.replyMode = v; m.inbox = f.inbox.value; m.fromName = f.fromName.value; m.signature = f.sig.value; m.replyTo = f.replyTo.value; draw(); });
      f.replyTo = el('input', { 'aria-label': 'Reply-to address', type: 'email', placeholder: 'support@yourcompany.com', value: m.replyTo || '' });
      f.fromName = el('input', { 'aria-label': 'Sender name', placeholder: 'Sender name (for example Acme Support)', value: m.fromName || '', maxlength: '100' });
      f.sig = el('textarea', { 'aria-label': 'Signature', placeholder: 'Signature added to every reply', maxlength: '1000' }); f.sig.value = m.signature || '';
      var ro = role === 'owner' || role === 'admin';
      var csatBox = el('input', { type: 'checkbox', 'aria-label': 'Ask customers to rate their support', 'data-csat-on': '1' }); csatBox.checked = m.csatOn !== false; csatBox.addEventListener('change', function () { var on = csatBox.checked; api('csat-set', { on: on }).then(function (r) { if (!r.ok) { csatBox.checked = !on; return say(r.body.error, true); } m.csatOn = on; say(on ? 'Customers will be asked to rate solved tickets.' : 'Rating requests are off.'); }); });
      var cs = m.csatSettings || { delayHours: 0, message: '' };
      f.csatDelay = sel('Survey timing', String(cs.delayHours || 0), [['0', 'When the ticket is solved'], ['24', '24 hours after the ticket is solved'], ['72', '72 hours after the ticket is solved']], function (v) { cs.delayHours = Number(v); });
      f.csatMessage = el('textarea', { 'aria-label': 'Custom survey invitation message', placeholder: 'Optional message included in the survey email', maxlength: '500', rows: '3' }); f.csatMessage.value = cs.message || '';
      return el('div', { class: 'page' }, el('h2', {}, 'Email settings'),
        el('p', { class: 'm' }, 'Customers write to ' + (m.inbox || m.suggestedInbox) + '@' + m.domain + '. Forward your existing support mailbox there to bring that mail in too.'),
        el('div', { class: 'bar' }, f.inbox, el('span', { class: 'm' }, '@' + m.domain)), el('div', { class: 'bar' }, f.mode), m.replyMode === 'custom' ? el('div', { class: 'bar' }, f.replyTo) : null,
        el('div', { class: 'bar' }, f.fromName), f.sig,
        ro ? el('label', { class: 'bar m' }, csatBox, ' Ask customers to rate their support when a ticket is solved') : null,
        ro ? el('h3', {}, 'Customer satisfaction surveys') : null,
        ro ? el('p', { class: 'm' }, 'Surveys use a fixed five-point scale. Timing and invitation copy apply to new surveys; previously queued surveys keep their scheduled delivery time.') : null,
        ro ? el('div', { class: 'bar' }, f.csatDelay) : null,
        ro ? f.csatMessage : null,
        ro ? el('div', { class: 'bar' }, el('button', { class: 'btn l', type: 'button', 'data-csat-settings-save': '1', onclick: function () { api('csat-settings-save', { delayHours: Number(f.csatDelay.value), message: f.csatMessage.value }).then(function (r) { if (!r.ok || !r.body.ok) return say((r.body && r.body.error) || 'Could not save survey settings.', true); m.csatSettings = r.body.settings; say('Customer satisfaction settings saved.'); }); } }, 'Save survey settings')) : null,
        ro ? el('div', { class: 'bar' }, el('button', { class: 'btn', type: 'button', 'data-mail-save': '1', onclick: function () { api('mail-save', { inbox: f.inbox.value, replyMode: m.replyMode, replyTo: f.replyTo.value, fromName: f.fromName.value, signature: f.sig.value }).then(function (r) { if (!r.ok) return say(r.body.error, true); settings = r.body; say('Email settings saved.'); }); } }, 'Save'), el('button', { class: 'btn l', type: 'button', onclick: function () { settings = null; draw(); } }, 'Close')) : el('p', { class: 'm' }, 'Only an owner or an admin can change these.'));
    }
    function articlesPane() {
      if (editing) {
        var e = editing, isNew = !e.id, f = {};
        f.title = el('input', { 'aria-label': 'Title', placeholder: 'Title', maxlength: '200', value: e.title || '' });
        f.lang = sel('Language', e.lang || 'en', [['en', 'English'], ['es', 'Español']], function (v) { e.lang = v; });
        if (!isNew) f.lang.setAttribute('disabled', 'disabled');
        var others = articles.filter(function (a) { return a.id !== e.id; });
        f.tr = isNew ? sel('Translation of', e.translationOf || '', [['', 'A new article (not a translation)']].concat(others.map(function (a) { return [a.id, 'Translation of: ' + a.title + ' (' + a.lang + ')']; })), function (v) { e.translationOf = v; }) : null;
        f.cat = el('input', { 'aria-label': 'Category', placeholder: 'Category, for example Getting started', maxlength: '60', value: e.category || '', list: 'article-cats' });
        f.cats = el('datalist', { id: 'article-cats' }, [...new Set((articles || []).map(function (a) { return a.category; }).filter(Boolean))].map(function (c) { return el('option', { value: c }); }));
        var upBytes = function (kind, file) { return fetchFn('/api/help-assets/' + kind + '?org=' + encodeURIComponent(orgId), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'That file could not be uploaded.'); return j; }); }); };
        f.ed = root.EffArticleEditor ? root.EffArticleEditor.create(doc, { html: e.editHtml || '', canSource: has('article_import'), canImport: has('article_import'), say: say, upload: function (file) { return upBytes('image', file).then(function (j) { return j.url; }); }, importPdf: function (file) { return upBytes('pdf', file); }, onTitle: function (t) { if (!f.title.value.trim()) f.title.value = t; } }) : null;
        f.body = f.ed ? f.ed.el : el('textarea', { 'aria-label': 'Article text', rows: '12' });
        f.pub = el('input', { type: 'checkbox', 'aria-label': 'Published' }); if (e.status === 'published') f.pub.checked = true;
        return el('div', { class: 'page' }, el('h2', {}, isNew ? 'New article' : 'Edit article'), f.title, el('div', { class: 'bar' }, f.lang, f.tr, f.cat, f.cats), f.body,
          el('label', { class: 'bar' }, f.pub, ' Published (visible to customers)'),
          el('div', { class: 'bar' }, el('button', { class: 'btn', type: 'button', 'data-article-save': '1', onclick: function () { api('article-save', { id: e.id, title: f.title.value, body: f.ed ? f.ed.getHtml() : f.body.value, format: f.ed ? 'html' : 'text', category: f.cat.value, lang: e.lang || 'en', translationOf: e.translationOf || undefined, status: f.pub.checked ? 'published' : 'draft' }).then(function (r) { if (!r.ok) return say(r.body.error, true); editing = null; return loadArticles(function () { say('Article saved.'); }); }); } }, 'Save'),
            !isNew ? el('button', { class: 'btn l', type: 'button', 'data-article-delete': '1', onclick: function () { api('article-delete', { id: e.id }).then(function () { editing = null; return loadArticles(); }); } }, 'Delete') : null,
            el('button', { class: 'btn l', type: 'button', onclick: function () { editing = null; draw(); } }, 'Cancel')));
      }
      return el('div', { class: 'page' }, el('h2', {}, 'Help center'), el('p', { class: 'm' }, 'Public address: /help/' + slug), el('div', { class: 'bar' }, el('a', { class: 'btn l', href: '/help/' + encodeURIComponent(slug), target: '_blank', rel: 'noopener', 'data-view-help': '1' }, 'View the help center'), el('button', { class: 'btn', type: 'button', 'data-article-new': '1', onclick: function () { editing = { lang: 'en' }; draw(); } }, 'New article'), el('button', { class: 'btn l', type: 'button', onclick: function () { articles = null; draw(); } }, 'Close')),
        articles.length ? articles.map(function (a) { return el('button', { class: 'row art', type: 'button', 'data-article': a.id, onclick: function () { api('article-get', { id: a.id }).then(function (r) { if (!r.ok) return say(r.body.error, true); editing = r.body.article; draw(); }); } }, el('b', {}, a.title), el('span', { class: 'm' }, (a.status === 'published' ? 'Published' : 'Draft') + ' · ' + (a.lang === 'es' ? 'Español' : 'English') + ' · ' + a.views + ' views · ' + a.helpful_yes + ' helpful, ' + a.helpful_no + ' not')); }) : el('p', { class: 'm' }, 'No articles yet.'));
    }
    function loadArticles(afterLoad) { return api('article-list').then(function (r) { if (!r.ok) return say(r.body.error, true); closePanes(); articles = r.body.articles; draw(); if (typeof afterLoad === 'function') afterLoad(); }); }
    function loadAiWorkspace() {
      closePanes();
      if (!has('ai_assist') || role === 'light') return say('EffDesk Intelligence is not available for this role or plan.', true);
      aiWorkspaceOpen = true; aiPreparation = null; aiPrepareError = ''; aiPrepareNumber = '';
      draw();
      if (qBox) qBox.blur();
    }
    function prepareAiInvestigation() {
      var number = Number(aiPrepareNumber);
      if (!Number.isSafeInteger(number) || number < 1) { aiPrepareError = 'Enter a valid ticket number.'; aiPreparation = null; draw(); return; }
      aiPreparing = true; aiPrepareError = ''; aiPreparation = null; draw();
      api('ai-investigate-prepare', { number: number }).then(function (r) {
        if (!aiWorkspaceOpen) return;
        aiPreparing = false;
        if (!r.ok) { aiPrepareError = r.body.error || 'Investigation preparation could not be completed.'; aiPreparation = null; }
        else { aiPreparation = r.body; aiPrepareError = ''; }
        draw();
      }).catch(function () {
        if (!aiWorkspaceOpen) return;
        aiPreparing = false; aiPreparation = null;
        aiPrepareError = 'The request could not reach EffDesk. Check your connection and try again.';
        draw();
      });
    }
    function aiWorkspacePane() {
      var field = el('input', { type: 'number', min: '1', step: '1', value: aiPrepareNumber, placeholder: 'e.g. 1042', 'aria-label': 'Ticket number', oninput: function (e) { aiPrepareNumber = e.target.value; } });
      var run = el('button', { type: 'button', class: 'btn primary', onclick: prepareAiInvestigation }, aiPreparing ? 'Preparing…' : 'Prepare investigation'); run.disabled = aiPreparing;
      var content = el('section', { class: 'ai-workspace' },
        el('header', { class: 'ai-workspace-head' },
          el('div', {}, el('span', { class: 'ai-eyebrow' }, 'EFFDESK INTELLIGENCE'), el('h1', {}, 'AI Investigator'), el('p', { class: 'm' }, 'Prepare a secure, tenant-scoped investigation for a ticket.')),
          el('span', { class: 'ai-state-pill' }, 'Preparation only')),
        el('div', { class: 'ai-workspace-card' },
          el('h2', {}, 'Start with a ticket'),
          el('p', { class: 'm' }, 'Enter a ticket number you are authorized to access in this workspace. EffDesk will verify access before preparing the investigation context.'),
          el('div', { class: 'ai-workspace-form' }, field, run),
          aiPrepareError ? el('p', { class: 'msg err', role: 'alert' }, aiPrepareError) : null),
        aiPreparation ? el('div', { class: 'ai-workspace-card', role: 'status' },
          el('div', { class: 'ai-result-head' }, el('h2', {}, 'Investigation prepared'), el('span', { class: 'ai-state-pill' }, 'No analysis generated')),
          el('p', {}, 'The ticket context and bounded prompt were prepared in memory. No model was called and no ticket content was sent to an AI provider.'),
          el('div', { class: 'ai-metrics' },
            el('div', {}, el('strong', {}, String(aiPreparation.evidenceCounts && aiPreparation.evidenceCounts.conversationMessages || 0)), el('span', {}, 'Conversation messages')),
            el('div', {}, el('strong', {}, String(aiPreparation.evidenceCounts && aiPreparation.evidenceCounts.similarCases || 0)), el('span', {}, 'Similar tickets')),
            el('div', {}, el('strong', {}, String(aiPreparation.messageCount || 0)), el('span', {}, 'Prompt messages'))),
          el('p', { class: 'ai-notice' }, 'Analysis is currently unavailable while the private inference runtime is not deployed and security-reviewed. This preparation step is read-only; it does not change the ticket or take actions.')) : null,
        el('div', { class: 'ai-workspace-card ai-workspace-boundary' },
          el('h2', {}, 'Privacy and approval boundary'),
          el('ul', {}, el('li', {}, 'Ticket access and organization membership are checked server-side.'), el('li', {}, 'Historical ticket matching is restricted to this organization.'), el('li', {}, 'Customer content, prompt text, and raw database identifiers are not returned to this page.'), el('li', {}, 'AI output will remain advisory; a person must approve every consequential action.'))));
      return content;
    }

    function draw() {
      drawChrome(); drawMenu();
      if (root.EffI18n) { root.EffI18n.setLocale(locale, { persist: false }); }

      var oldInfo = main.querySelector('.ticket > .info[data-ticket-number]');
      if (oldInfo) infoScrollPositions[oldInfo.getAttribute('data-ticket-number')] = oldInfo.scrollTop;
      var oldThread = main.querySelector('.thread');
      if (oldThread) {
        var oldNumber = oldThread.getAttribute('data-ticket-number');
        if (oldNumber) threadScrollPositions[oldNumber] = {
          top: oldThread.scrollTop,
          atBottom: oldThread.scrollHeight - oldThread.scrollTop - oldThread.clientHeight < 80
        };
      }
      while (main.firstChild) main.removeChild(main.firstChild);
      if (note) main.appendChild(el('p', { class: 'msg toast' + (bad ? ' err' : ''), role: bad ? 'alert' : 'status' }, note, el('button', { type: 'button', class: 'toast-x', 'aria-label': 'Dismiss', onclick: function () { note = ''; draw(); } }, '×')));
      main.appendChild(el('div', { class: 'desk' }, aiWorkspaceOpen ? aiWorkspacePane() : supervisorOpen ? supervisorPane() : chatLandingOpen ? chatLandingPane() : chatInboxOpen ? chatInboxPane() : integrationsOpen ? integrationsPane() : ciOpen ? configurationItemsPane() : changesOpen ? changesPane() : problemsOpen ? problemsPane() : incidentsOpen ? itsmPane() : approvalInbox ? approvalsPane() : home ? homePane() : profile ? profilePane() : report ? reportPane() : articles ? articlesPane() : settings ? mailPane() : manage ? managePane() : creating ? newPane() : current ? ticketPane() : viewsPane()));
      var nextInfo = main.querySelector('.ticket > .info[data-ticket-number]');
      if (nextInfo) {
        var infoNumber = nextInfo.getAttribute('data-ticket-number');
        nextInfo.scrollTop = infoScrollPositions[infoNumber] || 0;
        nextInfo.addEventListener('scroll', function () { infoScrollPositions[infoNumber] = nextInfo.scrollTop; });
      }
      var nextThread = main.querySelector('.thread');
      if (nextThread) {
        var threadNumber = nextThread.getAttribute('data-ticket-number');
        var savedPosition = threadScrollPositions[threadNumber];
        var forceBottom = threadScrollToBottom === Number(threadNumber);
        if (forceBottom || !savedPosition || savedPosition.atBottom) nextThread.scrollTop = nextThread.scrollHeight;
        else nextThread.scrollTop = savedPosition.top;
        threadScrollPositions[threadNumber] = {
          top: nextThread.scrollTop,
          atBottom: nextThread.scrollHeight - nextThread.scrollTop - nextThread.clientHeight < 80
        };
        nextThread.addEventListener('scroll', function () {
          threadScrollPositions[threadNumber] = {
            top: nextThread.scrollTop,
            atBottom: nextThread.scrollHeight - nextThread.scrollTop - nextThread.clientHeight < 80
          };
        });
        if (forceBottom) threadScrollToBottom = 0;
      }
    }
    return boot();
  }
  root.EffDeskDesk = { start: start };
  if (root.document && root.document.getElementById('main') && !root.__EFFDESK_TEST__) start(root.document, root.fetch.bind(root), { search: root.location.search, go: function (u) { root.location.assign(u); }, path: root.location.pathname, host: root.location.hostname, replace: function (u) { root.history.replaceState(null, '', u); } });
})(typeof window !== 'undefined' ? window : this);
