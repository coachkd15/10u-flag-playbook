/* Router, theme, season line and startup. */
(function (FP) {
  'use strict';
  var view = document.getElementById('view');
  var active = null, shownHash = null, checking = false;
  var TAB = { plays: 'plays', play: 'plays', edit: 'plays', defense: 'plays', timer: 'timer', join: 'timer', rotate: 'rotate', lineup: 'rotate', practice: 'plan', plan: 'plan', setup: 'setup' };

  function show() {
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    var name = TAB[parts[0]] ? parts[0] : 'plays';
    if (active && active.leave) active.leave();
    FP.closeSheet();
    view.onclick = view.oninput = view.onchange = view.onkeydown = null;
    active = FP.views[name](view, parts[1], parts[2]) || null;
    shownHash = location.hash;
    document.querySelectorAll('.tabs a').forEach(function (a) {
      if (a.dataset.tab === TAB[name]) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
  }
  function route() {
    if (checking || location.hash === shownHash) return;
    if (!active || !active.canLeave) { show(); return; }
    var wanted = location.hash;
    checking = true;
    active.canLeave().then(function (ok) {
      checking = false;
      if (ok) show();
      else if (location.hash === wanted) history.replaceState(null, '', shownHash);
      else route();
    });
  }

  function theme() {
    var t = FP.store.settings.theme;
    document.documentElement.dataset.theme = t;
    document.getElementById('theme-btn').textContent = t === 'dark' ? 'Sun mode' : 'Night mode';
  }
  document.getElementById('theme-btn').addEventListener('click', function () {
    FP.store.settings.theme = FP.store.settings.theme === 'dark' ? 'light' : 'dark';
    FP.store.saveSettings();
    theme();
  });

  /* Season: Dec 8, 2026 to Feb 25, 2027 (12 weeks). */
  (function season() {
    var start = new Date(2026, 11, 8), end = new Date(2027, 1, 25, 23, 59), now = new Date(), text;
    if (now < start) text = 'Winter 2026–27, starts Dec 8';
    else if (now > end) text = 'Winter 2026–27, Dec 8 – Feb 25';
    else text = 'Winter 2026–27, week ' + (Math.floor((now - start) / 604800000) + 1) + ' of 12';
    document.getElementById('season-line').textContent = text;
  })();

  window.addEventListener('hashchange', route);
  theme();
  show();
  FP.startTimerLoop();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function (err) { console.warn('Offline mode is not available:', err); });
  }
})(window.FP);
