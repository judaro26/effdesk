// public/js/chat.js: THE CHAT WINDOW (inside the widget's frame): a short form to start, then the conversation. It asks for new messages every few seconds while it is open.
(function (root) {
  'use strict';
  var doc = root.document, q = new URLSearchParams(root.location.search), org = q.get('org') || '', PAGE_URL = q.get('page') || doc.referrer || '', PAGE_TITLE = q.get('pageTitle') || '', KEY = 'effdesk_chat_' + org, VISITOR_KEY = KEY + '_visitor';
  var main = doc.getElementById('main'), state = { number: 0, token: '', last: 0, ended: false }, timer = null, seen = {};
  var el = function (tag, attrs) { var e = doc.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }); [].slice.call(arguments, 2).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); }); return e; };
  var store = { get: function () { try { return JSON.parse(root.localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }, set: function (v) { try { if (v) root.localStorage.setItem(KEY, JSON.stringify(v)); else root.localStorage.removeItem(KEY); } catch (e) { } } };
  function visitorId() {
    try {
      var saved = root.localStorage.getItem(VISITOR_KEY);
      if (/^[a-f0-9]{64}$/i.test(saved || '')) return saved;
      if (!root.crypto || !root.crypto.getRandomValues) return '';
      var bytes = new Uint8Array(32); root.crypto.getRandomValues(bytes);
      var id = Array.prototype.map.call(bytes, function (v) { return v.toString(16).padStart(2, '0'); }).join('');
      root.localStorage.setItem(VISITOR_KEY, id); return id;
    } catch (e) { return ''; }
  }
  var reported = {}, safeDiagnostic = function (value, max) { return String(value || '').replace(/https?:\/\/[^\s)]+/g, '[url]').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]').replace(/\b[a-f0-9]{32,}\b/gi, '[redacted]').slice(0, max); }, reportFailure = function (name, message, stack, page) {
    var key = String(name || 'Error') + '|' + String(message || '').slice(0, 180);
    if (reported[key] || !message) return; reported[key] = 1;
    try { root.fetch('/api/client-log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: String(name || 'ChatError').slice(0, 80), message: safeDiagnostic(message, 300), stack: safeDiagnostic(stack, 1200), page: String(page || root.location.pathname).split('?')[0].slice(0, 200) }), keepalive: true }).catch(function () {}); } catch (e) {}
  };
  root.addEventListener('error', function (e) { reportFailure(e.error && e.error.name || 'BrowserError', e.message || 'Chat widget script error', e.error && e.error.stack, root.location.pathname); });
  root.addEventListener('unhandledrejection', function (e) { var reason = e.reason || {}; reportFailure(reason.name || 'UnhandledRejection', reason.message || String(reason), reason.stack, root.location.pathname); });
  var api = function (path, body) {
    var endpoint = '/api/chat/' + path, operation = String(path).split('?')[0];
    return root.fetch(endpoint, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({}, body)) } : undefined).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status >= 500) reportFailure('ChatHttp' + r.status, 'Live Chat ' + operation + ' returned HTTP ' + r.status, '', endpoint);
        return { ok: r.ok, status: r.status, requestId: r.headers && r.headers.get('x-request-id'), body: j };
      });
    }).catch(function (e) {
      reportFailure(e && e.name || 'NetworkError', 'Live Chat ' + operation + ' request failed: ' + String(e && e.message || e), e && e.stack, endpoint);
      throw e;
    });
  };
  var lastContext = '';
  root.addEventListener('message', function (event) {
    if (event.source !== root.parent || !event.data || event.data.type !== 'effdesk:visitor-page') return;
    var pageUrl = String(event.data.url || '').slice(0, 2048), pageTitle = String(event.data.title || '').slice(0, 200), parsed;
    try { parsed = new URL(pageUrl); } catch (e) { return; }
    if (!/^https?:$/.test(parsed.protocol) || parsed.username || parsed.password) return;
    parsed.search = ''; parsed.hash = '';
    var key = parsed.href + '|' + pageTitle;
    if (key === lastContext) return;
    lastContext = key; PAGE_URL = parsed.href; PAGE_TITLE = pageTitle;
    if (state.number && state.token && !state.ended) api('context?org=' + encodeURIComponent(org), { number: state.number, token: state.token, pageUrl: PAGE_URL, pageTitle: pageTitle }).catch(function () {});
  });
  var clear = function (n) { while (n.firstChild) n.removeChild(n.firstChild); };
  var cfg = null;
  function start() {
    clear(main); stop();
    var name = el('input', { 'aria-label': 'Your name', placeholder: 'Your name', maxlength: '100', autocomplete: 'name' }), email = el('input', { 'aria-label': 'Your email', placeholder: 'you@example.com', type: 'email', maxlength: '254', autocomplete: 'email' });
    var afterHours = cfg.scheduleEnabled === true && cfg.scheduleOpen === false, msg = el('textarea', { spellcheck: 'true', 'aria-label': 'Your message', placeholder: afterHours ? 'How can we help? Leave a message for our team.' : 'How can we help?', maxlength: '2000', rows: '3' }), err = el('div', { class: 'err', role: 'alert' }), go = el('button', { type: 'submit', text: afterHours ? 'Send contact request' : (cfg.accepting ? 'Start chat' : 'Send message') });
    var intro = afterHours ? (cfg.afterHoursMessage || 'We are currently closed. Leave a message and our team will get back to you.') : (cfg.accepting ? cfg.greeting : 'We’re not accepting live chats right now. Leave a message and we’ll reply here, or by email if you leave.');
    var form = el('form', {}, el('div', { class: 'note' + (cfg.accepting ? '' : ' offline'), text: intro }), afterHours ? el('strong', { class:'chat-contact-heading', text:'After-hours contact form' }) : null, name, email, msg, err, go);
    form.addEventListener('submit', function (e) {
      e.preventDefault(); err.textContent = ''; go.disabled = true;
      api('start?org=' + encodeURIComponent(org), { name: name.value, email: email.value, message: msg.value, visitorId: visitorId(), pageUrl: PAGE_URL, pageTitle: PAGE_TITLE || doc.title || '' }).then(function (r) {
        go.disabled = false; if (!r.ok) { err.textContent = (r.body.error || 'The chat could not start.') + (r.requestId ? ' Reference: ' + r.requestId : ''); return; }
        state = { number: r.body.number, token: r.body.token, last: 0, ended: false }; seen = {}; store.set({ number: state.number, token: state.token }); conversation();
      }).catch(function () { go.disabled = false; err.textContent = 'No connection. Your message was not sent. Please try again.'; });
    });
    main.appendChild(form); name.focus();
  }
  function bubble(m) {
    if (seen[m.id]) return null; seen[m.id] = 1;
    var b = el('div', { class: 'b ' + m.from, 'data-id': String(m.id) });
    if (m.from === 'agent') b.appendChild(el('div', { class: 'who', text: m.name || 'Support team' }));
    if (m.body) { if (root.EffFormat) root.EffFormat.toDom(doc, m.body, b); else b.appendChild(el('p', { text: m.body })); }
    if (m.attachments && m.attachments.length) { var files = el('div', { class: 'chat-files' }); m.attachments.forEach(function (file) { var href = '/api/chat/file?org=' + encodeURIComponent(org) + '&n=' + encodeURIComponent(state.number) + '&t=' + encodeURIComponent(state.token) + '&id=' + encodeURIComponent(file.id); var item=el('div',{class:'chat-file-item'}); if(/^image\/(png|jpeg|gif|webp)$/.test(file.content_type||'')) item.appendChild(el('img',{class:'chat-file-thumb',src:href+'&inline=1',alt:file.filename,loading:'lazy'})); item.appendChild(el('a', { class: 'chat-file', href: href, download: file.filename }, '📎 ' + file.filename + ' (' + Math.ceil((Number(file.size)||0)/1024) + ' KB)')); files.appendChild(item); }); b.appendChild(files); }
    if (m.at) { var d = new Date(m.at); if (!isNaN(d.getTime())) { var today = new Date(), sameDay = d.toDateString() === today.toDateString(), stamp = sameDay ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); b.appendChild(el('time', { class: 'b-time', datetime: d.toISOString(), title: d.toLocaleString() }, stamp)); } }
    return b;
  }
  function conversation() {
    clear(main);
    var assignment = el('div', { class: 'chat-assignment', id: 'chat-assignment', role: 'status', 'aria-live': 'polite' }, 'Waiting for an agent to join…'), log = el('div', { class: 'log', id: 'log', role: 'log' }), typing = el('div', { class: 'chat-typing', id: 'chat-typing', role: 'status', 'aria-live': 'polite', hidden: 'hidden' }, el('span', { class: 'chat-typing-dots', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')), el('span', { class: 'chat-typing-label' }, 'An agent is typing…')), note = el('div', { class: 'note', id: 'ended', hidden: 'hidden' });
    var ta = el('textarea', { spellcheck: 'true', 'aria-label': 'Message', placeholder: 'Write a message', rows: '1', maxlength: '2000' }), send = el('button', { type: 'submit', text: 'Send' }), fileInput = el('input', { type: 'file', multiple: 'multiple', 'aria-label': 'Attach files', hidden: 'hidden' }), attach = el('label', { class: 'chat-attach' }, 'Attach', fileInput), pendingBox = el('div', { class: 'chat-pending-files' }), pendingAttachments = [], form = el('form', { class: 'send' }, attach, ta, send);
    var again = el('button', { type: 'button', class: 'link', text: 'Start a new chat' }); again.addEventListener('click', function () { store.set(null); state = { number: 0, token: '', last: 0, ended: false }; start(); });
    var controls = el('div', { class: 'chat-actions' });
    var transcript = el('button', { type: 'button', class: 'chat-action-link', text: 'Email me a transcript' });
    transcript.addEventListener('click', function () {
      transcript.disabled = true;
      api('transcript?org=' + encodeURIComponent(org), { number: state.number, token: state.token }).then(function (r) {
        var notice = doc.getElementById('chat-action-notice');
        if (notice) notice.textContent = r.ok ? 'Transcript sent to the email address you provided.' : (r.body.error || 'The transcript could not be sent.');
      }).catch(function () { var notice = doc.getElementById('chat-action-notice'); if (notice) notice.textContent = 'Connection interrupted. Please try again.'; }).then(function () { transcript.disabled = false; });
    });
    var locationShare = el('button', { type: 'button', class: 'chat-action-link', text: 'Share approximate location', title: 'Share an approximate location with support. Coordinates are rounded to about 1 km.' });
    locationShare.addEventListener('click', function () {
      var notice = doc.getElementById('chat-action-notice');
      if (!root.navigator || !root.navigator.geolocation) { if (notice) notice.textContent = 'Location sharing is not available in this browser.'; return; }
      locationShare.disabled = true;
      root.navigator.geolocation.getCurrentPosition(function (position) {
        api('context?org=' + encodeURIComponent(org), { number: state.number, token: state.token, pageUrl: PAGE_URL || doc.referrer || root.location.href, pageTitle: PAGE_TITLE || doc.title || '', latitude: position.coords.latitude, longitude: position.coords.longitude }).then(function (r) {
          if (!r.ok) { locationShare.disabled = false; if (notice) notice.textContent = r.body.error || 'Your location could not be shared.'; return; }
          locationShare.textContent = 'Location shared'; if (notice) notice.textContent = 'Approximate location shared with the support team (rounded to about 1 km).';
        }).catch(function () { locationShare.disabled = false; if (notice) notice.textContent = 'Connection interrupted. Your location was not shared.'; });
      }, function () {
        locationShare.disabled = false; if (notice) notice.textContent = 'Location was not shared. You can allow it in your browser settings and try again.';
      }, { maximumAge: 60000, timeout: 10000, enableHighAccuracy: false });
    });
    var end = el('button', { type: 'button', class: 'chat-action-link danger', text: 'End chat' });
    end.addEventListener('click', function () {
      if (typeof root.confirm === 'function' && !root.confirm('End this conversation? You will no longer be able to send messages in it.')) return;
      end.disabled = true;
      api('end?org=' + encodeURIComponent(org), { number: state.number, token: state.token }).then(function (r) {
        if (!r.ok) { end.disabled = false; var notice = doc.getElementById('chat-action-notice'); if (notice) notice.textContent = r.body.error || 'The chat could not be ended.'; return; }
        state.ended = true; poll();
      }).catch(function () { end.disabled = false; var notice = doc.getElementById('chat-action-notice'); if (notice) notice.textContent = 'Connection interrupted. Please try again.'; });
    });
    controls.appendChild(transcript); controls.appendChild(locationShare); controls.appendChild(end);
    var actionNotice = el('div', { class: 'note chat-action-notice', id: 'chat-action-notice', role: 'status', 'aria-live': 'polite' });
    note.appendChild(doc.createTextNode('This chat has ended. ')); note.appendChild(again);
    main.appendChild(assignment); main.appendChild(controls); main.appendChild(actionNotice); main.appendChild(log); main.appendChild(typing); main.appendChild(note); main.appendChild(pendingBox); main.appendChild(form);
    function drawPending() { clear(pendingBox); pendingAttachments.forEach(function (file) { var chip = el('span', { class: 'chat-file-chip' }, file.filename + ' ', el('button', { type: 'button', 'aria-label': 'Remove ' + file.filename, text: '×' })); chip.lastChild.addEventListener('click', function () { pendingAttachments = pendingAttachments.filter(function (x) { return x.id !== file.id; }); drawPending(); }); pendingBox.appendChild(chip); }); }
    function uploadVisitorFiles(files) { var selected = [].slice.call(files || []).slice(0, Math.max(0, 5 - pendingAttachments.length)), chain = Promise.resolve(); selected.forEach(function (file) { chain = chain.then(function () { if (file.size > 5 * 1024 * 1024) { log.appendChild(el('div', { class: 'note', role: 'alert', text: file.name + ' is over 5 MB.' })); return; } var url = '/api/chat/upload?org=' + encodeURIComponent(org) + '&n=' + encodeURIComponent(state.number) + '&t=' + encodeURIComponent(state.token) + '&name=' + encodeURIComponent(file.name || 'file') + '&type=' + encodeURIComponent(file.type || 'application/octet-stream'); return root.fetch(url, { method: 'POST', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file }).then(function (response) { return response.json().catch(function () { return {}; }).then(function (result) { if (!response.ok) { log.appendChild(el('div', { class: 'note', role: 'alert', text: result.error || 'That file could not be uploaded.' })); return; } pendingAttachments.push(result.attachment); drawPending(); }); }); }); }); return chain.catch(function () { log.appendChild(el('div', { class: 'note', role: 'alert', text: 'Connection interrupted while uploading. Please try again.' })); }); }
    fileInput.addEventListener('change', function () { uploadVisitorFiles(fileInput.files).then(function () { fileInput.value = ''; }); });
    var post = function () { var text = ta.value.trim(), ids = pendingAttachments.map(function (file) { return file.id; }); if (!text && !ids.length) return; sendTyping(false); send.disabled = true; api('send?org=' + encodeURIComponent(org), { number: state.number, token: state.token, message: text, attachmentIds: ids }).then(function (r) { send.disabled = false; if (!r.ok) { log.appendChild(el('div', { class: 'note', role: 'alert', text: (r.body.error || 'Not sent.') + (r.requestId ? ' Reference: ' + r.requestId : '') })); if (r.status === 409) { store.set(null); } else { ta.value = text; ta.focus(); } return; } ta.value = ''; pendingAttachments.length = 0; drawPending(); poll(); }).catch(function () { send.disabled = false; ta.value = text; ta.focus(); log.appendChild(el('div', { class: 'note', role: 'alert', text: 'Connection interrupted. Your message is still here; please try sending it again.' })); }); };
    var typingActive = false, typingRefresh = null, typingDebounce = null, typingIdle = null;
    function sendTyping(active) {
      if (state.ended || !state.number || !state.token) return;
      if (!active) { if (typingDebounce) { root.clearTimeout(typingDebounce); typingDebounce = null; } if (typingIdle) { root.clearTimeout(typingIdle); typingIdle = null; } }
      else if (typingDebounce) { root.clearTimeout(typingDebounce); typingDebounce = null; }
      typingActive = active === true;
      if (typingRefresh) { root.clearInterval(typingRefresh); typingRefresh = null; }
      var signal = function () { api('typing?org=' + encodeURIComponent(org), { number: state.number, token: state.token, typing: typingActive }).catch(function () {}); };
      signal();
      if (typingActive) typingRefresh = root.setInterval(function () { if (typingActive && !state.ended) signal(); else { root.clearInterval(typingRefresh); typingRefresh = null; } }, 5000);
    }
    ta.addEventListener('input', function () {
      if (typingDebounce) { root.clearTimeout(typingDebounce); typingDebounce = null; }
      if (typingIdle) root.clearTimeout(typingIdle);
      if (!ta.value.trim()) { sendTyping(false); return; }
      if (!typingActive) typingDebounce = root.setTimeout(function () { sendTyping(true); }, 250);
      typingIdle = root.setTimeout(function () { sendTyping(false); }, 3000);
    });
    ta.addEventListener('blur', function () { sendTyping(false); });
    form.addEventListener('submit', function (e) { e.preventDefault(); sendTyping(false); post(); });
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); post(); } });
    poll();
  }
  function stop() { if (timer) { root.clearTimeout(timer); timer = null; } }
  function poll() {
    stop();
    api('poll?org=' + encodeURIComponent(org) + '&n=' + state.number + '&t=' + encodeURIComponent(state.token) + '&after=' + state.last).then(function (r) {
      if (r.status === 403 || r.status === 404) { store.set(null); return start(); }
      if (r.ok) {
        var warning = doc.getElementById('chat-connection-warning'); if (warning) warning.remove();
        var log = doc.getElementById('log'); if (!log) return;
        r.body.messages.forEach(function (m) { state.last = Math.max(state.last, m.id); var b = bubble(m); if (b) log.appendChild(b); });
        if (r.body.messages.length) log.scrollTop = log.scrollHeight;
        var ended = doc.getElementById('ended'), form = main.querySelector('form.send'), controls = main.querySelector('.chat-actions'), typing = doc.getElementById('chat-typing'), assignment = doc.getElementById('chat-assignment');
        if (assignment) { assignment.textContent = r.body.assigned ? 'You’re chatting with ' + (r.body.agentName || 'a support agent') : 'Waiting for an agent to join…'; assignment.classList.toggle('is-assigned', r.body.assigned === true); }
        if (typing) { if (r.body.agentTyping) typing.removeAttribute('hidden'); else typing.setAttribute('hidden', 'hidden'); }
        if (ended) { if (r.body.ended) ended.removeAttribute('hidden'); else ended.setAttribute('hidden', 'hidden'); }
        if (form) form.style.display = r.body.ended ? 'none' : ''; if (controls) controls.style.display = r.body.ended ? 'none' : ''; if (r.body.ended && ended) ended.firstChild.textContent = 'This chat has ended. ';
      }
      timer = root.setTimeout(poll, doc.hidden ? 15000 : 3000);
    }).catch(function (e) { reportFailure('ChatPollNetworkError', e && e.message || 'Unable to refresh chat', e && e.stack, '/api/chat/poll'); var log = doc.getElementById('log'); if (log && !doc.getElementById('chat-connection-warning')) log.appendChild(el('div', { class: 'note', id: 'chat-connection-warning', role: 'status', text: 'Connection interrupted. Reconnecting…' })); timer = root.setTimeout(poll, 8000); });
  }
  api('config?org=' + encodeURIComponent(org)).then(function (r) {
    if (!r.ok || !r.body.enabled) { main.appendChild(el('div', { class: 'note', text: 'Chat is not available right now.' })); return; }
    cfg = r.body; doc.documentElement.style.setProperty('--c', cfg.color); var head = doc.getElementById('head'), brand = el('img', { class: 'chat-brand', src: cfg.logo || '/brand/mark.svg', alt: '' }); brand.addEventListener('error', function () { if (brand.getAttribute('src') !== '/brand/mark.svg') brand.setAttribute('src', '/brand/mark.svg'); else brand.hidden = true; }); head.insertBefore(brand, doc.getElementById('title')); doc.getElementById('title').textContent = cfg.title; doc.title = cfg.title;
    var saved = store.get(); if (saved && saved.number && saved.token) { state = { number: saved.number, token: saved.token, last: 0, ended: false }; conversation(); } else start();
  }).catch(function () { main.appendChild(el('div', { class: 'note', text: 'Chat is not available right now.' })); });
})(typeof window !== 'undefined' ? window : globalThis);
