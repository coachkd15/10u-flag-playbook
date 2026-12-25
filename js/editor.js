/* Quick play editor: drag players and route points, edit text, save. */
(function (FP) {
  'use strict';
  FP.views = FP.views || {};
  var esc = FP.esc;

  function field(label, inner) { return '<label class="field-row"><span>' + label + '</span>' + inner + '</label>'; }
  function option(value, label, current) {
    return '<option value="' + value + '"' + (value === current ? ' selected' : '') + '>' + label + '</option>';
  }

  FP.views.edit = function (el, id) {
    var isNew = id === 'new';
    var source = isNew ? FP.newPlay() : FP.store.play(id);
    if (!source) {
      el.innerHTML = '<h1>Play not found</h1><a class="btn primary" href="#/plays">Back to plays</a>';
      return null;
    }
    var draft = FP.clone(source);
    var ver = 0, sel = 'X', layer = 'route', dirty = false, saved = false;

    function shown() { return FP.resolvePlay(draft, ver); }
    function version() { return ver ? draft.versions[ver - 1] : draft; }
    function current() { return shown().players.find(function (q) { return q.id === sel; }); }
    /* The player to change. In a tagged version, a player is copied there the first time it is edited. */
    function editable(pid) {
      var list = version().players;
      var q = list.find(function (o) { return o.id === pid; });
      if (!q) {
        q = FP.clone(draft.players.find(function (o) { return o.id === pid; }));
        list.push(q);
      }
      dirty = true;
      return q;
    }

    var coachForm = ['left', 'kd', 'right'].map(function (k) {
      var c = draft.coaches[k];
      return '<details class="panel"><summary>' + FP.COACH_NAMES[k] + ' cues</summary><p class="muted">One per line.</p>' +
        [['watch', 'Watch for'], ['cues', 'Say this'], ['mistakes', 'Common mistakes and fixes']].map(function (f) {
          return field(f[1], '<textarea rows="4" data-cue="' + k + '.' + f[0] + '">' + esc(c[f[0]].join('\n')) + '</textarea>');
        }).join('') + '</details>';
    }).join('');

    el.innerHTML = '<div class="page-head"><button type="button" class="btn small" data-act="cancel">Cancel</button><h1>' +
      (isNew ? 'New play' : 'Edit play') + '</h1><button type="button" class="btn small primary" data-act="save">Save</button></div>' +
      field('Play name', '<input type="text" id="f-name" maxlength="40" autocomplete="off" value="' + esc(draft.name) + '">') +
      FP.versionPicker(FP.versionLabels(draft)) +
      (draft.versions.length ? '<p class="hint">Changes to a player here apply to this version. Start with the base to change a route everywhere.</p>' : '') +
      '<div class="segment" role="group" aria-label="Player" id="chips">' + FP.PLAYER_IDS.map(function (p) {
        return '<button type="button" data-sel="' + p + '">' + p + '</button>';
      }).join('') + '</div>' +
      '<div class="segment" role="group" aria-label="Line to edit"><button type="button" data-layer="route">Route</button><button type="button" data-layer="scramble">Scramble</button></div>' +
      '<div class="field-wrap editing" id="canvas"></div>' +
      '<p class="hint" id="how">Drag a player to move them. Drag a yellow point to bend the line. Tap open grass to add a point.</p>' +
      '<div class="pair"><button type="button" class="btn" data-act="undo">Remove last point</button><button type="button" class="btn" data-act="clear">Clear line</button></div>' +
      '<p class="warn" id="warn" hidden></p>' +
      '<div id="version-form"></div>' +
      field('Summary', '<textarea rows="2" id="f-summary" maxlength="300">' + esc(draft.summary) + '</textarea>') +
      field('Notes', '<textarea rows="4" id="f-notes" maxlength="1500">' + esc(draft.notes) + '</textarea>') +
      '<label class="check"><input type="checkbox" id="f-red"' + (draft.goalLine ? ' checked' : '') + '><span>Red-zone play (show the goal line 6 yards out)</span></label>' +
      coachForm +
      '<div class="stack"><button type="button" class="btn primary wide" data-act="save">Save play</button>' +
      (isNew ? '' : '<button type="button" class="btn wide" data-act="copy">Save as a copy</button>' +
        (FP.store.builtInPlay(id) ? '<button type="button" class="btn wide" data-act="reset">Reset to the original</button>' : '') +
        '<button type="button" class="btn danger wide" data-act="delete">Delete play</button>') + '</div>';

    function draw() {
      el.querySelector('#canvas').innerHTML = FP.drawPlay(shown(), { scramble: layer === 'scramble', edit: { id: sel, layer: layer } });
      function press(attr, value) {
        el.querySelectorAll('[data-' + attr + ']').forEach(function (b) {
          if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', String(b.dataset[attr] === value));
        });
      }
      press('sel', sel); press('layer', layer);
      el.querySelector('#how').textContent = layer === 'scramble'
        ? 'Dashed lines follow the team scramble rules. Tap open grass to draw your own line for ' + sel + '. Clear line goes back to the rules.'
        : 'Drag a player to move them. Drag a yellow point to bend the line. Tap open grass to add a point.';
      FP.showVersion(el, ver);
      var short = FP.shortRoutes(shown()), warn = el.querySelector('#warn');
      warn.hidden = !short.length;
      warn.textContent = short.length ? 'Past the line: ' + short.join(', ') + ' must finish at least 1 yard past the line of scrimmage.' : '';
    }

    function drawForm() {
      var v = version(), q = current();
      el.querySelector('#version-form').innerHTML =
        field('Route name for ' + sel, '<input type="text" id="f-route" maxlength="40" autocomplete="off" value="' + esc(q.routeName) + '">') +
        field('Seconds ' + sel + ' waits after the snap', '<input type="number" id="f-delay" min="0" max="5" step="0.1" inputmode="decimal" value="' + q.delay + '">') +
        field('Play type', '<select id="f-action">' + option('pass', 'Pass', v.action) + option('give', 'Give to F (run)', v.action) +
          option('fake', 'Fake to F, then pass', v.action) + option('jet', 'Jet: F in motion, give', v.action) + option('flash', 'Flash: F in motion, fake', v.action) +
          option('reverse', 'Reverse: QB to Z to F, F throws', v.action) + option('reverserun', 'Reverse: QB to Z to F, F runs', v.action) + '</select>') +
        '<label class="check"><input type="checkbox" id="f-sit"' + (q.sit ? ' checked' : '') + '><span>' + sel + ' sits at the end of the route</span></label>' +
        '<div class="triple">' + [0, 1, 2, 3, 4].map(function (i) {
          return field('Read ' + (i + 1), '<select data-read="' + i + '">' + (i ? option('', 'None', draft.reads[i] || '') : '') +
            (FP.isReverse(draft.action) ? ['QB', 'X', 'H', 'C', 'Y', 'Z'] : ['X', 'H', 'C', 'Y', 'Z', 'F']).map(function (p) { return option(p, p, draft.reads[i]); }).join('') + '</select>');
        }).join('') + '</div>';
    }

    /* ---------- drawing on the field ---------- */
    var canvas = el.querySelector('#canvas'), drag = null;

    function limit(pt, isStart, pid) {
      var top = draft.goalLine ? draft.goalLine + 9.5 : 13;
      if (isStart) return { x: FP.clamp(pt.x, 1, 29), y: FP.clamp(pt.y, -9, -1) };
      return { x: FP.clamp(pt.x, 1, 29), y: FP.clamp(pt.y, -9, pid === 'QB' ? -1 : top) };
    }
    canvas.addEventListener('pointerdown', function (e) {
      var svg = canvas.querySelector('svg'), hit = e.target.closest('[data-point],[data-player]');
      if (!svg || drag) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      var at = FP.toYards(svg, e.clientX, e.clientY);
      if (hit && hit.dataset.point) drag = { pointer: e.pointerId, kind: 'point', index: Number(hit.dataset.point) };
      else if (hit) {
        if (hit.dataset.player !== sel) { sel = hit.dataset.player; drawForm(); draw(); }
        drag = { pointer: e.pointerId, kind: 'player', from: at, orig: FP.clone(current()) };
      } else drag = { pointer: e.pointerId, kind: 'tap', x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag || drag.pointer !== e.pointerId || drag.kind === 'tap') return;
      var at = FP.toYards(canvas.querySelector('svg'), e.clientX, e.clientY), q;
      if (drag.kind === 'point') {
        q = editable(sel);
        q[layer][drag.index] = limit(at, false, sel);
      } else {
        if (!drag.moved && at.x === drag.from.x && at.y === drag.from.y) return;
        drag.moved = true;
        q = editable(sel);
        var start = limit({ x: drag.orig.x + at.x - drag.from.x, y: drag.orig.y + at.y - drag.from.y }, true, sel);
        q.x = start.x;
        q.y = start.y;
      }
      draw();
    });
    canvas.addEventListener('pointerup', function (e) {
      if (!drag || drag.pointer !== e.pointerId) return;
      if (drag.kind === 'tap' && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 12) {
        var q = editable(sel);
        if (q[layer].length >= 12) FP.toast('12 points is the most one line can have.');
        else {
          q[layer].push(limit(FP.toYards(canvas.querySelector('svg'), e.clientX, e.clientY), false, sel));
          draw();
        }
      }
      drag = null;
    });
    canvas.addEventListener('pointercancel', function () { drag = null; });

    /* ---------- form ---------- */
    el.oninput = function (e) {
      var t = e.target;
      if (t.id !== 'version') dirty = true;
      if (t.id === 'f-name') draft.name = t.value;
      else if (t.id === 'f-summary') draft.summary = t.value;
      else if (t.id === 'f-notes') draft.notes = t.value;
      else if (t.id === 'f-route') editable(sel).routeName = t.value;
      else if (t.id === 'f-delay') editable(sel).delay = FP.clamp(Number(t.value) || 0, 0, 5);
      else if (t.id === 'f-action') { version().action = t.value; drawForm(); draw(); }
      else if (t.id === 'f-sit') { editable(sel).sit = t.checked; draw(); }
      else if (t.id === 'version') { return; }
      else if (t.id === 'f-red') { draft.goalLine = t.checked ? 6 : null; draw(); }
      else if (t.dataset.read) {
        var picks = Array.prototype.map.call(el.querySelectorAll('[data-read]'), function (s) { return s.value; });
        draft.reads = picks.filter(function (p, i) { return p && picks.indexOf(p) === i; });
      } else if (t.dataset.cue) {
        var k = t.dataset.cue.split('.');
        draft.coaches[k[0]][k[1]] = t.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      }
    };

    el.onchange = function (e) {
      if (e.target.id === 'version') { ver = Number(e.target.value); drawForm(); draw(); }
    };

    function save(asCopy) {
      var name = draft.name.trim();
      if (!name) { FP.toast('Give the play a name first.'); el.querySelector('#f-name').focus(); return; }
      var versions = FP.versionLabels(draft).map(function (l, i) { return i; });
      for (var i = 0; i < versions.length; i++) {
        var short = FP.shortRoutes(FP.resolvePlay(draft, versions[i]));
        if (short.length) {
          ver = versions[i]; sel = short[0]; layer = 'route';
          drawForm(); draw();
          canvas.scrollIntoView({ block: 'center' });
          FP.toast('Not saved. ' + short.join(', ') + ' must finish past the line of scrimmage.');
          return;
        }
      }
      if (draft.callName === source.name && name !== source.name) draft.callName = '';
      var out = FP.clone(draft);
      if (asCopy) {
        out.id = FP.uid('play');
        if (name === source.name) out.name = (name.slice(0, 35) + ' copy');
      }
      if (!FP.store.savePlay(out)) return;
      saved = true;
      FP.toast('Saved "' + out.name.trim() + '"');
      location.hash = '#/play/' + out.id;
    }

    el.onclick = function (e) {
      var t = e.target.closest('[data-act],[data-sel],button[data-layer],[data-version]');
      if (!t) return;
      if (t.dataset.sel) { sel = t.dataset.sel; drawForm(); draw(); }
      else if (t.dataset.layer) { layer = t.dataset.layer; draw(); }
      else if (t.dataset.version) { ver = Number(t.dataset.version); drawForm(); draw(); }
      else if (t.dataset.act === 'undo') { if (current()[layer].length) { editable(sel)[layer].pop(); draw(); } }
      else if (t.dataset.act === 'clear') { editable(sel)[layer] = []; draw(); }
      else if (t.dataset.act === 'save') save(false);
      else if (t.dataset.act === 'copy') save(true);
      else if (t.dataset.act === 'cancel') location.hash = isNew ? '#/plays' : '#/play/' + id;
      else if (t.dataset.act === 'reset') {
        FP.confirm('Reset this play?', 'Your changes to "' + source.name + '" will be replaced with the original version.', 'Reset play', true).then(function (ok) {
          if (ok && FP.store.savePlay(FP.store.builtInPlay(id))) { saved = true; FP.toast('Play reset'); location.hash = '#/play/' + id; }
        });
      } else if (t.dataset.act === 'delete') {
        if (FP.store.plays().length < 2) { FP.toast('Keep at least one play in the book.'); return; }
        FP.confirm('Delete this play?', '"' + source.name + '" will be removed from this phone.', 'Delete play', true).then(function (ok) {
          if (ok && FP.store.deletePlay(id)) { saved = true; FP.toast('Play deleted'); location.hash = '#/plays'; }
        });
      }
    };

    drawForm();
    draw();
    return {
      canLeave: function () {
        if (!dirty || saved) return Promise.resolve(true);
        return FP.confirm('Leave without saving?', 'Your changes to this play will be lost.', 'Leave without saving', true);
      }
    };
  };
})(window.FP);
