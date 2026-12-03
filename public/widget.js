// public/widget.js: THE CHAT BUTTON FOR A CUSTOMER'S WEBSITE. One line on their page:
//   <script src="https://app.effdesk.com/widget.js" data-org="their-workspace" async></script>
// It adds a round button; clicking it opens the chat (a small page from EffDesk, in a frame, so nothing from the host page can read the conversation).
(function () {
  'use strict';
  var me = document.currentScript || [].slice.call(document.scripts).filter(function (s) { return /widget\.js/.test(s.src) && s.getAttribute('data-org'); }).pop();
  if (!me || window.__effdeskChat) return; window.__effdeskChat = true;
  var org = me.getAttribute('data-org'), origin = new URL(me.src, location.href).origin;
  if (!org) return;
  fetch(origin + '/api/chat/config?org=' + encodeURIComponent(org)).then(function (r) { return r.json(); }).then(function (cfg) {
    if (!cfg || !cfg.enabled) return;
    var btn = document.createElement('button'), frame = null, open = false, lastPage = '';
    btn.type = 'button'; btn.setAttribute('aria-label', cfg.title || 'Chat with us'); btn.setAttribute('aria-expanded', 'false'); btn.textContent = '💬';
    btn.style.cssText = 'position:fixed;right:20px;bottom:20px;width:58px;height:58px;border-radius:19px;border:1px solid rgba(255,255,255,.3);background:' + (cfg.color || '#1f73b7') + ';color:#fff;font-size:25px;cursor:pointer;box-shadow:0 8px 24px rgba(5,35,40,.28);transition:transform .16s ease,box-shadow .16s ease;z-index:2147483646';
    // on a phone the open chat fills the screen and the button becomes a close button in the corner; otherwise it is a panel above the button
    var small = function () { return window.matchMedia && window.matchMedia('(max-width:520px)').matches; };
    var BTN = btn.style.cssText;
    function layout() {
      if (!frame) return;
      if (open && small()) {
        frame.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;height:100dvh;border:0;border-radius:0;background:#fff;z-index:2147483647;display:block';
        btn.style.cssText = BTN + ';right:12px;top:calc(12px + env(safe-area-inset-top));bottom:auto;width:44px;height:44px;border-radius:14px;font-size:19px;z-index:2147483647';
      } else {
        frame.style.cssText = 'position:fixed;right:20px;bottom:88px;width:380px;max-width:calc(100vw - 24px);height:560px;max-height:calc(100vh - 110px);border:1px solid rgba(20,45,54,.12);border-radius:18px;box-shadow:0 18px 54px rgba(5,35,40,.24);background:#fff;z-index:2147483647;display:' + (open ? 'block' : 'none');
        btn.style.cssText = BTN + (small() ? ';right:16px;bottom:calc(16px + env(safe-area-inset-bottom))' : '');
      }
    }
    function currentPage() {
      try { var page = new URL(window.location.href); page.search = ''; page.hash = ''; return { url: page.href.slice(0, 2048), title: String(document.title || '').slice(0, 200) }; }
      catch (e) { return { url: window.location.origin + window.location.pathname, title: String(document.title || '').slice(0, 200) }; }
    }
    function sendPageContext() {
      if (!frame || !frame.contentWindow) return;
      var page = currentPage(), key = page.url + '|' + page.title;
      if (key === lastPage) return;
      lastPage = key;
      frame.contentWindow.postMessage({ type: 'effdesk:visitor-page', url: page.url, title: page.title }, origin);
    }
    window.addEventListener('popstate', sendPageContext);
    window.addEventListener('hashchange', sendPageContext);
    window.addEventListener('pageshow', sendPageContext);
    ['pushState', 'replaceState'].forEach(function (method) {
      var original = window.history[method];
      if (typeof original !== 'function') return;
      window.history[method] = function () {
        var result = original.apply(this, arguments);
        sendPageContext();
        return result;
      };
    });
    function toggle() {
      open = !open;
      if (!frame) {
        frame = document.createElement('iframe'); frame.title = cfg.title || 'Chat'; frame.setAttribute('allow', 'geolocation'); var pageUrl = ''; try { var page = new URL(window.location.href); page.search = ''; page.hash = ''; pageUrl = page.href.slice(0, 2000); } catch (e) { pageUrl = window.location.origin; } frame.src = origin + '/chat.html?org=' + encodeURIComponent(org) + '&page=' + encodeURIComponent(pageUrl) + '&pageTitle=' + encodeURIComponent(String(document.title || '').slice(0, 200));
        frame.style.cssText = 'position:fixed;right:20px;bottom:88px;width:380px;max-width:calc(100vw - 24px);height:560px;max-height:calc(100vh - 110px);border:1px solid rgba(20,45,54,.12);border-radius:18px;box-shadow:0 18px 54px rgba(5,35,40,.24);background:#fff;z-index:2147483647';
        frame.addEventListener('load', function () { lastPage = ''; sendPageContext(); });
        document.body.appendChild(frame);
      }
      layout(); btn.setAttribute('aria-expanded', String(open)); btn.textContent = open ? '✕' : '💬';
    }
    window.addEventListener('resize', layout); btn.addEventListener('click', toggle); document.body.appendChild(btn);
  }).catch(function () { });
})();
