/* Backup, restore and install help. */
(function (FP) {
  'use strict';
  FP.views = FP.views || {};
  var store = FP.store;

  function exportFile() {
    var name = '10u-playbook-' + new Date().toISOString().slice(0, 10) + '.json';
    var blob = new Blob([JSON.stringify(store.exportData(), null, 2)], { type: 'application/json' });
    var file = null;
    try { file = new File([blob], name, { type: 'application/json' }); } catch (e) { /* old browser: download instead */ }
    var touch = window.matchMedia('(pointer: coarse)').matches;
    if (touch && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).catch(function (err) { if (err.name !== 'AbortError') download(blob, name); });
    } else download(blob, name);
  }
  function download(blob, name) {
    var a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
    FP.toast('Backup file created');
  }

  function importText(raw) {
    var data;
    try { data = store.parseBackup(raw); } catch (err) { FP.toast(err.message); return; }
    FP.choose('Import this backup?', 'It holds ' + data.plays.length + ' plays and ' + data.plans.length +
      ' practice templates. Merge updates matching items and keeps the rest. Replace removes what is on this phone now.' +
      (data.skipped ? ' ' + data.skipped + ' plays will be skipped because they do not have all 7 players.' : '') +
      (data.rotation ? ' It also has a roster of ' + data.rotation.players.length + ' players. Merge uses it only if this phone has no roster yet.' : ''),
      [{ id: 'merge', label: 'Merge', kind: 'primary' }, { id: 'replace', label: 'Replace everything', kind: 'danger' }]
    ).then(function (mode) {
      if (mode && store.applyBackup(data, mode === 'replace')) {
        store.write('planDraft', null);
        FP.toast('Backup imported');
      }
    });
  }

  FP.views.setup = function (el) {
    el.innerHTML = '<h1>Backup and setup</h1>' +
      '<section class="panel"><h2>Backup</h2><p>Plays, practice templates and your roster live only on this phone. Export a file to keep them safe or to share them with your other coaches. The file includes player names.</p>' +
      '<div class="stack"><button type="button" class="btn primary wide" id="export">Export JSON</button>' +
      '<label class="btn wide file-btn">Import JSON<input type="file" id="import" accept=".json,application/json"></label></div></section>' +
      '<section class="panel"><h2>Add to Home Screen</h2><p><b>iPhone:</b> open this page in Safari, tap Share, then Add to Home Screen.</p>' +
      '<p><b>Android:</b> open it in Chrome, tap the three-dot menu, then Add to Home screen or Install app.</p>' +
      '<p>Do this before you edit plays. On iPhone the Home Screen app keeps its own storage, separate from Safari.</p><p class="muted" id="offline"></p></section>' +
      '<section class="panel"><h2>Built-in plays and plans</h2><p>Put the original five plays and three practice templates back. Anything you added stays.</p>' +
      '<button type="button" class="btn danger wide" id="restore">Restore built-ins</button></section>';

    var off = el.querySelector('#offline');
    if (location.protocol === 'file:') off.textContent = 'Opened from a file, so no internet is needed.';
    else if (!('serviceWorker' in navigator)) off.textContent = 'This browser cannot save the app for offline use.';
    else {
      off.textContent = 'Saving for offline use...';
      navigator.serviceWorker.ready.then(function () { off.textContent = 'Ready to use offline.'; });
    }

    el.onclick = function (e) {
      if (e.target.id === 'export') exportFile();
      if (e.target.id === 'restore') {
        FP.confirm('Restore the built-ins?', 'Your edits to the five original plays and three original templates will be replaced.', 'Restore built-ins', true).then(function (ok) {
          if (ok && store.restoreBuiltIns()) { store.write('planDraft', null); FP.toast('Built-ins restored'); }
        });
      }
    };
    el.onchange = function (e) {
      if (e.target.id !== 'import' || !e.target.files[0]) return;
      var file = e.target.files[0];
      e.target.value = '';
      if (file.size > 3000000) { FP.toast('That file is too big to be a playbook backup.'); return; }
      file.text().then(importText, function () { FP.toast('Could not read that file.'); });
    };
    return null;
  };
})(window.FP);
