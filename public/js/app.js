// public/js/app.js: the account page: your organizations, plan and seats, inviting agents, upgrading (Paddle checkout). Draws text only.
(function (root) {
  'use strict';
  function start(doc, fetchFn, nav, loadPaddle) {
    var main = doc.getElementById('main'), me = null, note = '', bad = false, security = { enrollment: null, backupCodes: [], verified: false };
    var el = function (tag, props) { var e = doc.createElement(tag); Object.keys(props || {}).forEach(function (k) { if (k === 'class') e.className = props[k]; else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), props[k]); else e.setAttribute(k, props[k]); }); [].slice.call(arguments, 2).forEach(function (c) { if (c != null && c !== false) e.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); }); return e; };
    var call = function (method, path, body) { return fetchFn(path, { method: method, headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: body ? JSON.stringify(body) : undefined }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, body: j }; }); }); };
    var say = function (t, isBad) { note = t; bad = !!isBad; draw(); };
    function load() { return call('GET', '/api/me').then(function (r) { if (r.status === 401) return nav.go('/auth.html?mode=signin'); me = r.body; doc.getElementById('who').textContent = me.user.email; draw(); }); }
    function orgCard(o) {
      var email = el('input', { type: 'email', 'aria-label': 'Agent email', placeholder: 'agent@yourcompany.com' });
      var seats = el('input', { type: 'number', min: '1', max: '500', value: String(Math.max(3, o.seatsUsed)), 'aria-label': 'Seats', style: 'width:80px' });
      var plan = el('select', { 'aria-label': 'Plan' }, el('option', { value: 'team' }, 'Team ($6)'), el('option', { value: 'suite' }, 'Suite ($18)'), el('option', { value: 'pro' }, 'Pro ($39)'));
      var iv = el('select', { 'aria-label': 'Billing' }, el('option', { value: 'year' }, 'Billed yearly'), el('option', { value: 'month' }, 'Billed monthly'));
      var canBill = o.role === 'owner' || o.role === 'admin';
      return el('div', { class: 'card', 'data-org': o.id, style: 'margin:16px 0' }, el('h3', {}, o.name), el('p', {}, el('a', { class: 'btn', href: '/desk.html?org=' + encodeURIComponent(o.id), 'data-desk': o.id }, 'Open the desk')),
        el('p', { class: 'm' }, 'Plan: ' + (o.license ? 'Lifetime licence' : o.plan) + ' · Agents: ' + o.seatsUsed + (o.seats == null ? ' (unlimited)' : ' of ' + o.seats) + ' · Your role: ' + o.role),
        o.ticketUsage && o.ticketUsage.limit != null ? el('div', { class: 'ticket-usage', style: 'margin:12px 0;padding:12px;border:1px solid var(--line,#ddd);border-radius:8px' },
          el('div', { style: 'display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap' }, el('strong', {}, 'Monthly ticket usage'), el('span', {}, o.ticketUsage.used + ' of ' + o.ticketUsage.limit + ' tickets')),
          el('div', { style: 'height:7px;background:var(--line,#e5e7eb);border-radius:8px;overflow:hidden;margin:8px 0' }, el('div', { style: 'height:100%;width:' + Math.min(100, Math.round(o.ticketUsage.used / o.ticketUsage.limit * 100)) + '%;background:' + (o.ticketUsage.used >= o.ticketUsage.limit ? '#dc2626' : o.ticketUsage.used >= o.ticketUsage.limit * .8 ? '#d97706' : '#16a34a') + ';border-radius:8px' })),
          el('p', { class: 'm' }, o.ticketUsage.remaining > 0 ? o.ticketUsage.remaining + ' new tickets remaining this month. Replies and ticket updates do not count.' : 'Monthly Free allowance reached. Upgrade to continue creating tickets.'),
          el('p', { class: 'm' }, 'Usage resets at the start of each calendar month. The Free plan includes 2 agent seats.')
        ) : null,
        canBill ? el('div', {}, el('h4', {}, 'Invite an agent'), email, ' ', el('button', { class: 'btn l', type: 'button', 'data-invite': o.id, onclick: function () { call('POST', '/api/auth/organization/invite-member', { email: email.value.trim(), role: 'member', organizationId: o.id }).then(function (r) { if (!r.ok) return say(r.body.message || 'That did not work.', true); say('Invitation sent to ' + email.value.trim() + '.'); load(); }); } }, 'Send invitation')) : null,
        canBill && !o.license ? el('div', {}, el('h4', {}, 'Change plan'), plan, ' ', seats, ' agents ', iv, ' ', el('button', { class: 'btn', type: 'button', 'data-upgrade': o.id, onclick: function () { call('POST', '/api/billing/checkout', { orgId: o.id, plan: plan.value, interval: iv.value, seats: Number(seats.value) }).then(function (r) { if (!r.ok) return say(r.body.error || 'That did not work.', true); loadPaddle(r.body); }); } }, 'Continue to checkout')) : null);
    }
    function securityCard() {
      var card = el('section', { class: 'card account-security', 'aria-labelledby': 'security-title' },
        el('div', { class: 'account-security-head' },
          el('div', {}, el('span', { class: 'security-kicker' }, 'ACCOUNT PROTECTION'), el('h2', { id: 'security-title' }, 'Security'), el('p', { class: 'm' }, 'Protect your EffDesk account with an authenticator app. Platform administrators must have two-factor authentication enabled.')),
          el('span', { class: 'security-state ' + (me.user.twoFactor ? 'is-on' : 'is-off') }, me.user.twoFactor ? 'MFA enabled' : 'MFA not enabled')
        )
      );
      if (me.user.twoFactor) {
        card.appendChild(el('p', { class: 'security-confirmed' }, 'Your authenticator app is connected. Two-factor authentication is active for this account.'));
        if (security.backupCodes.length && security.verified) {
          var list = el('div', { class: 'security-backup' }, el('strong', {}, 'Save your recovery codes'), el('p', { class: 'm' }, 'Store these somewhere safe and private. Each code can be used once if you lose access to your authenticator app.'));
          var codes = el('div', { class: 'security-code-list' });
          security.backupCodes.forEach(function (code) { codes.appendChild(el('code', {}, String(code))); });
          list.appendChild(codes);
          list.appendChild(el('button', { type: 'button', class: 'btn l', onclick: function () {
            var text = security.backupCodes.join('\n');
            if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) root.navigator.clipboard.writeText(text).then(function () { say('Recovery codes copied. Store them somewhere safe.'); }, function () { say('Copy was unavailable. Select and copy the recovery codes manually.', true); });
            else say('Select and copy the recovery codes manually.', true);
          } }, 'Copy recovery codes'));
          card.appendChild(list);
        }
        return card;
      }
      if (security.enrollment) {
        card.appendChild(el('div', { class: 'security-setup' },
          el('h3', {}, '1. Add EffDesk to your authenticator'),
          el('p', { class: 'm' }, 'In your authenticator app, choose Add account or Enter setup key. Use the key below. Keep it private; anyone with this key can generate your sign-in codes.'),
          el('span', { class: 'security-label' }, 'Authenticator setup key'),
          el('code', { class: 'security-secret' }, security.enrollment.secret || 'Open the authenticator URI in a compatible authenticator app.'),
          el('p', { class: 'm' }, 'Account: ' + me.user.email + ' · Issuer: EffDesk'),
          el('h3', {}, '2. Verify the connection'),
          el('p', { class: 'm' }, 'Enter the current 6-digit code shown by your authenticator app to finish enabling MFA.'),
          (function () {
            var code = el('input', { type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', pattern: '[0-9]{6}', placeholder: '000000', 'aria-label': '6-digit authenticator code' });
            return el('div', { class: 'security-verify-row' }, code, el('button', { type: 'button', class: 'btn', onclick: function () {
              var value = code.value.replace(/\s/g, '');
              if (!/^\d{6}$/.test(value)) return say('Enter the 6-digit code from your authenticator app.', true);
              call('POST', '/api/auth/two-factor/verify-totp', { code: value }).then(function (r) {
                if (!r.ok) return say((r.body && (r.body.message || r.body.error)) || 'That code could not be verified. Check your authenticator app and try again.', true);
                security.verified = true;
                return load().then(function () { if (!me.user.twoFactor) say('The code was accepted, but MFA is not yet showing as enabled. Refresh the page before trying the admin portal.', true); else say('Authenticator connected. MFA is now enabled for your account.'); });
              }).catch(function () { say('Could not verify the code. Please try again.', true); });
            } }, 'Verify and enable MFA'));
          })()
        ));
        if (security.backupCodes.length) {
          var backup = el('div', { class: 'security-backup' }, el('strong', {}, 'Recovery codes — save these now'), el('p', { class: 'm' }, 'Each code works once. Keep them in a password manager or another secure place.'));
          var codes = el('div', { class: 'security-code-list' });
          security.backupCodes.forEach(function (code) { codes.appendChild(el('code', {}, String(code))); });
          backup.appendChild(codes);
          card.appendChild(backup);
        }
        return card;
      }
      var password = el('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Confirm your current password', 'aria-label': 'Current password' });
      card.appendChild(el('div', { class: 'security-setup' },
        el('h3', {}, 'Enable authenticator verification'),
        el('p', { class: 'm' }, 'Use an authenticator app such as 1Password, Google Authenticator, Microsoft Authenticator, or Authy. You will confirm your password, add the setup key to the app, then verify a code.'),
        el('label', { class: 'security-label' }, 'Current password'),
        password,
        el('button', { type: 'button', class: 'btn', onclick: function () {
          if (!password.value) return say('Enter your current password to continue.', true);
          call('POST', '/api/auth/two-factor/enable', { password: password.value, method: 'totp', issuer: 'EffDesk' }).then(function (r) {
            if (!r.ok) return say((r.body && (r.body.message || r.body.error)) || 'Could not start authenticator setup. Check your password and try again.', true);
            var data = r.body && r.body.data ? r.body.data : r.body || {};
            var uri = String(data.totpURI || '');
            var secret = '';
            try { secret = new URL(uri).searchParams.get('secret') || ''; } catch (e) { }
            if (!uri || !secret) return say('EffDesk started authenticator setup but did not return a usable setup key. Please contact support before retrying.', true);
            security.enrollment = { secret: secret };
            security.backupCodes = Array.isArray(data.backupCodes) ? data.backupCodes.slice() : [];
            security.verified = false;
            say('Authenticator setup started. Add the key to your app, then verify a code below.');
          }).catch(function () { say('Could not reach the security service. Please try again.', true); });
        } }, 'Set up authenticator')
      ));
      return card;
    }
    function draw() {
      while (main.firstChild) main.removeChild(main.firstChild);
      if (!me) return main.appendChild(el('p', { class: 'm' }, 'Loading…'));
      main.appendChild(el('h1', {}, 'Your account'));
      if (note) main.appendChild(el('p', { class: 'msg' + (bad ? ' err' : ''), role: 'status' }, note));
      main.appendChild(securityCard());
      me.organizations.forEach(function (o) { main.appendChild(orgCard(o)); });
      var name = el('input', { 'aria-label': 'Organization name', placeholder: 'Your company', maxlength: '60' });
      main.appendChild(el('div', { class: 'card' }, el('h3', {}, me.organizations.length ? 'Create another organization' : 'Create your organization'), name, ' ', el('button', { class: 'btn', type: 'button', 'data-create-org': '1', onclick: function () {
        var n = name.value.trim(); if (n.length < 2) return say('Give the organization a name.', true);
        var slug = n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) + '-' + Math.random().toString(36).slice(2, 6);
        call('POST', '/api/auth/organization/create', { name: n, slug: slug }).then(function (r) { if (!r.ok) return say(r.body.message || 'That did not work.', true); say('Organization created.'); load(); });
      } }, 'Create')));
    }
    doc.getElementById('out').addEventListener('click', function () { call('POST', '/api/auth/sign-out', {}).then(function () { nav.go('/'); }); });
    return load();
  }
  // opens Paddle's checkout overlay (the script comes from Paddle only on this page)
  function paddleOverlay(doc, cfg) {
    var open = function () { var P = root.Paddle; if (cfg.sandbox) P.Environment.set('sandbox'); P.Initialize({ token: cfg.clientToken }); P.Checkout.open({ items: [{ priceId: cfg.priceId, quantity: cfg.quantity }], customData: cfg.customData, customer: { email: cfg.customerEmail } }); };
    if (root.Paddle) return open();
    var s = doc.createElement('script'); s.src = 'https://cdn.paddle.com/paddle/v2/paddle.js'; s.onload = open; doc.head.appendChild(s);
  }
  root.EffDeskApp = { start: start };
  if (root.document && root.document.getElementById('main') && !root.__EFFDESK_TEST__) start(root.document, root.fetch.bind(root), { go: function (u) { root.location.assign(u); } }, function (cfg) { paddleOverlay(root.document, cfg); });
})(typeof window !== 'undefined' ? window : this);
