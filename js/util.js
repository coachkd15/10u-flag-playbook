/* Shared helpers. Every file hangs its public functions off window.FP. */
window.FP = window.FP || {};

(function (FP) {
  'use strict';

  FP.esc = function (value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  FP.clamp = function (n, lo, hi) { return Math.min(hi, Math.max(lo, n)); };
  FP.clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  FP.uid = function (prefix) {
    return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  };
  FP.clock = function (seconds) {
    var s = Math.max(0, Math.ceil(seconds));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };

  /* ---------- toast ---------- */
  var toastTimer;
  FP.toast = function (message) {
    var el = document.getElementById('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  };

  /* ---------- bottom sheet / dialogs ---------- */
  var sheetDone = null;

  function closeSheet(result) {
    var el = document.getElementById('sheet');
    var done = sheetDone;
    sheetDone = null;
    if (el.open) el.close();
    if (done) done(result);
  }

  /* Opens the sheet. Any element with data-close="x" closes it and resolves with "x". */
  FP.sheet = function (html, label) {
    if (sheetDone) closeSheet(null);
    var el = document.getElementById('sheet');
    el.setAttribute('aria-label', label || 'Details');
    el.innerHTML = '<div class="sheet-body">' + html + '</div>';
    return new Promise(function (resolve) {
      sheetDone = resolve;
      el.showModal();
      el.scrollTop = 0;
    });
  };
  FP.closeSheet = function () { if (sheetDone) closeSheet(null); };

  FP.choose = function (title, body, actions) {
    var buttons = actions.map(function (a) {
      return '<button type="button" class="btn ' + (a.kind || '') + '" data-close="' + FP.esc(a.id) + '">' +
        FP.esc(a.label) + '</button>';
    }).join('');
    return FP.sheet('<h2>' + FP.esc(title) + '</h2><p>' + FP.esc(body) + '</p><div class="stack">' + buttons +
      '<button type="button" class="btn" data-close="">Cancel</button></div>', title);
  };
  FP.confirm = function (title, body, yes, danger) {
    return FP.choose(title, body, [{ id: 'yes', label: yes, kind: danger ? 'danger' : 'primary' }])
      .then(function (r) { return r === 'yes'; });
  };

  document.getElementById('sheet').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-close]');
    if (btn) closeSheet(btn.getAttribute('data-close') || null);
    else if (e.target === this) closeSheet(null); /* tap on the backdrop */
  });
  document.getElementById('sheet').addEventListener('cancel', function (e) {
    e.preventDefault();
    closeSheet(null);
  });
  document.getElementById('sheet').addEventListener('close', function () {
    if (sheetDone && !this.open) closeSheet(null);
  });
})(window.FP);
