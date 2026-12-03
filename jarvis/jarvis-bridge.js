/* GazeFocus -> Ventuno JARVIS telemetry bridge.
 *
 * Adds local-only academic telemetry: the active tab, all open tabs, the
 * YouTube video being watched, and Shorts-guard events. Everything is POSTed
 * to the board on the LAN; nothing is sent to a cloud service. URLs are
 * scrubbed (query/fragment removed) before leaving the browser.
 *
 * Config: chrome.storage.local['jarvis_board_url'] (default below).
 */
var GazeFocusJarvis = (function () {
  'use strict';

  var DEFAULT_BOARD = 'http://ventunoq.local:8091';
  var STORAGE_KEY = 'jarvis_board_url';
  var lastTabsPost = 0;

  function boardUrl(cb) {
    try {
      chrome.storage.local.get(STORAGE_KEY, function (r) {
        cb((r && r[STORAGE_KEY]) || DEFAULT_BOARD);
      });
    } catch (e) {
      cb(DEFAULT_BOARD);
    }
  }

  // Strip tokens/query strings/fragments — personal data must never leave.
  function scrub(url) {
    try {
      var u = new URL(url);
      return u.origin + u.pathname;
    } catch (e) {
      return String(url || '').split('?')[0].split('#')[0];
    }
  }

  function post(path, payload) {
    boardUrl(function (base) {
      try {
        fetch(base.replace(/\/$/, '') + path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload || {})
        }).catch(function () { /* board offline — drop, never retry forever */ });
      } catch (e) { /* ignore */ }
    });
  }

  function tabs(force) {
    var now = Date.now();
    if (!force && now - lastTabsPost < 15000) return; // rate limit
    lastTabsPost = now;
    try {
      chrome.tabs.query({}, function (found) {
        var list = (found || []).filter(function (t) {
          return t.url && /^https?:/.test(t.url);
        }).map(function (t) {
          return { url: scrub(t.url), title: t.title || '' };
        });
        var actives = (found || []).filter(function (t) {
          return t.active && t.url && /^https?:/.test(t.url);
        });
        var active = actives.length
          ? { url: scrub(actives[0].url), title: actives[0].title || '' }
          : {};
        post('/api/focus/tabs', {
          device: 'chrome', active: active, tabs: list.slice(0, 40), ts: now
        });
      });
    } catch (e) { /* ignore */ }
  }

  function youtube(data) {
    post('/api/focus/youtube', Object.assign({ device: 'chrome', ts: Date.now() }, data || {}));
  }

  function shorts(data) {
    post('/api/focus/shorts', Object.assign({ device: 'chrome', ts: Date.now() }, data || {}));
  }

  return {
    DEFAULT_BOARD: DEFAULT_BOARD,
    STORAGE_KEY: STORAGE_KEY,
    scrub: scrub,
    post: post,
    tabs: tabs,
    youtube: youtube,
    shorts: shorts
  };
})();
