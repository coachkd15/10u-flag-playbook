/* Coach KD's defense: the lineup, and the coverage kicking to the action.
   Drawn from behind the offense, like the plays, so the defense's right side is on the left. */
(function (FP) {
  'use strict';
  FP.views = FP.views || {};
  var esc = FP.esc, SPEED = 5.5, SNAP = 0.45, READ = 0.5; /* seconds to see which way the ball goes */
  var speed = 1, cam = 'defense';

  function man(id, label, x, y, extra) {
    return Object.assign({ id: id, label: label, def: true, x: x, y: y, delay: SNAP + READ, white: false, sit: false, zig: -1, route: [], scramble: [] }, extra);
  }
  function pts(list) { return list.map(function (o) { return { x: o[0], y: o[1] }; }); }

  /* mode: 'line' (lineup only), 'rush' or 'peel'. Everything is written for action to the left, then mirrored. */
  FP.defenseLook = function (side, mode) {
    var go = mode !== 'line';
    var peel = pts([[22, 4], [22, 1.2], [25.5, 0.6], [27.6, 1]]);
    var list = [
      man('F', 'F', 15, 14, { route: go ? pts([[8, 15]]) : [] }),
      man('CL', 'C', 3.6, 8, { sit: true, route: go ? pts([[3.6, 5.3]]) : [] }),
      man('RB', 'RB', 8, 7, { delay: SNAP, route: go ? pts([[7.8, 4], [8.4, 1], [8, -3.4]]) : [] }),
      man('R', 'R', 11.6, 3.8, { sit: true, route: go ? pts([[11, 5.2]]) : [] }),
      man('L', 'L', 18.4, 3.8, { sit: true, route: go ? pts([[17.7, 5.8]]) : [] }),
      man('LB', 'LB', 22, 7, { delay: SNAP, route: !go ? [] : mode === 'peel' ? peel : pts([[22, 4], [21.7, 1], [18.6, -3.4]]) }),
      man('CR', 'C', 26.4, 8, { route: go ? pts([[22, 14.2]]) : [] }),
      { id: 'BALL', label: '', off: true, x: 15, y: -0.7, delay: 0, sit: false, zig: -1, white: true, route: [], scramble: [] },
      { id: 'Q', label: 'Q', off: true, x: 15, y: -4.8, delay: SNAP, sit: false, zig: -1, white: true, route: go ? pts([[10, -5.4]]) : [], scramble: [] }
    ];
    if (mode === 'peel') list.push({ id: 'OUT', label: 'O', off: true, x: 18.5, y: -4.8, delay: SNAP, sit: false, zig: -1, white: true, route: pts([[23, -3], [28.2, -0.4]]), scramble: [] });
    var zones = !go ? [] : [[6.8, 14.8, 9.5, 3.6], [21.5, 14.3, 10.5, 3.8], [3.7, 5, 4.2, 2], [11, 5.2, 5.4, 2.2], [17.9, 5.8, 3.8, 2.2]];
    var hint = mode === 'rush' ? pts([[21.7, 1], [25, 0.2], [28, 0]]) : null;

    if (side === 'right') {
      var swap = { RB: 'LB', LB: 'RB', R: 'L', L: 'R', CL: 'CR', CR: 'CL' };
      var flip = function (o) { return { x: 30 - o.x, y: o.y }; };
      list.forEach(function (q) {
        if (swap[q.id]) { q.id = swap[q.id]; if (q.label !== 'C') q.label = q.id; }
        q.x = 30 - q.x;
        q.route = q.route.map(flip);
      });
      zones.forEach(function (z) { z[0] = 30 - z[0]; });
      if (hint) hint = hint.map(flip);
    }
    var look = {
      id: 'defense', name: 'Defense', action: 'pass', goalLine: null, reads: [], players: list, zones: zones, hint: hint, defense: true,
      side: side, mode: mode
    };
    look.timeline = function () { return timeline(look); };
    return look;
  };

  function timeline(look) {
    var tracks = {}, end = 1;
    look.players.forEach(function (q) {
      var r = [{ x: q.x, y: q.y }].concat(q.route), n = 0;
      for (var i = 1; i < r.length; i++) n += Math.hypot(r[i].x - r[i - 1].x, r[i].y - r[i - 1].y);
      tracks[q.id] = { route: r, start: q.delay, end: q.delay + n / SPEED };
      end = Math.max(end, tracks[q.id].end);
    });
    function pos(id, t) {
      var k = tracks[id], left = FP.clamp(t - k.start, 0, k.end - k.start) * SPEED;
      for (var i = 1; i < k.route.length; i++) {
        var a = k.route[i - 1], b = k.route[i], d = Math.hypot(b.x - a.x, b.y - a.y);
        if (left <= d && d) return { x: a.x + (b.x - a.x) * left / d, y: a.y + (b.y - a.y) * left / d };
        left -= d;
      }
      return k.route[k.route.length - 1];
    }
    return {
      total: end + 0.8, pos: pos,
      ball: function (t) {
        if (t >= SNAP) return Object.assign({ held: true, lift: 0, by: 'Q' }, pos('Q', t));
        var a = pos('BALL', 0), b = pos('Q', 0), u = t / SNAP;
        return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, held: false, lift: 0, part: u, from: 'BALL', to: 'Q' };
      },
      caption: function (t) {
        if (look.mode === 'line') return 'Line up';
        if (t < SNAP) return 'Snap';
        if (t < SNAP + READ) return 'Read the action';
        if (t < SNAP + READ + 1) return 'Action ' + look.side + '! Kick ' + look.side + '!';
        return look.mode === 'peel' ? (look.side === 'left' ? 'LB' : 'RB') + ' peels with the runner' : 'Two deep, three under, two rushing';
      }
    };
  }

  /* ---------- who does what ---------- */
  FP.defenseJobs = function (side, mode) {
    if (mode === 'line') return [
      ['RB and LB', 'The two rushers. Start on the 7-yard line, about 7 yards to each side of the ball.'],
      ['Both C', 'Wide, just behind the 7-yard line.'],
      ['R and L', 'In the middle, about 4 yards off the ball, one on each side.'],
      ['F', 'Deep middle, about 14 yards back.']
    ];
    var L = side === 'left', near = L ? 'RB' : 'LB', far = L ? 'LB' : 'RB', other = L ? 'right' : 'left', nearMid = L ? 'R' : 'L', farMid = L ? 'L' : 'R';
    return [
      [near, 'Rush straight up the field on the action side.'],
      [far, mode === 'peel' ? 'Someone runs out on your side. Stop the rush and peel out with them.' : 'Rush from the back side. Watch for a fake or a reverse. Peel if someone runs out.'],
      ['C on the ' + side, 'Step up and take the short zone outside.'],
      [nearMid, 'Drop into the short zone in the middle, on the action side.'],
      [farMid, 'Drop into the short zone in the middle, on the back side.'],
      ['F', 'Rotate to the deep zone on the ' + side + '.'],
      ['C on the ' + other, 'Drop back to the deep zone on the ' + other + '.']
    ];
  };

  FP.views.defense = function (el) {
    var side = 'left', mode = 'line', anim = null, sim = null, gone = false;
    var ids = ['F', 'CL', 'CR', 'RB', 'LB', 'R', 'L'], names = { CL: 'left C', CR: 'right C' };
    el.innerHTML = FP.sideTabs('defense') + '<div class="page-head"><h1>Kick to the Action</h1></div>' +
      '<div class="segment" role="group" aria-label="View"><button type="button" data-view="line">Lineup</button><button type="button" data-view="left">Action left</button><button type="button" data-view="right">Action right</button></div>' +
      '<div class="field-wrap"><div id="field"></div><button type="button" class="dim-btn" id="dim"></button>' +
      '<label class="cam-pick" id="cam-row" hidden><select id="cam" aria-label="Camera">' + FP.CAMERAS.slice(0, 5).concat(ids.map(function (id) { return [id, 'Follow ' + (names[id] || id)]; })).map(function (c) {
        return '<option value="' + c[0] + '">' + c[1] + '</option>';
      }).join('') + '</select></label><p class="spin-hint" id="spin-hint" hidden>Swipe sideways to spin. Pinch to zoom.</p></div>' +
      '<p class="caption" id="caption"></p>' +
      '<div class="controls" id="controls"><button type="button" class="btn primary big" id="pp">Play</button><button type="button" class="btn big" id="replay">Replay</button>' +
      '<div class="segment tight" role="group" aria-label="Speed"><button type="button" data-speed="0.5">0.5x</button><button type="button" data-speed="1">1x</button></div></div>' +
      '<div class="segment" role="group" aria-label="Back-side rusher" id="far"><button type="button" data-mode="rush">Rush</button><button type="button" data-mode="peel">Someone runs out</button></div>' +
      '<section class="panel"><h2>Who does what</h2><dl class="rules" id="jobs"></dl><p class="muted">Left and right are from behind the offense, like the picture. The defense faces the other way, so RB and R are on the left.</p></section>';
    var box = el.querySelector('#field'), dim = el.querySelector('#dim'), pp = el.querySelector('#pp'), cap = el.querySelector('#caption');

    function press(attr, value) {
      el.querySelectorAll('[data-' + attr + ']').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset[attr] === String(value))); });
    }
    function draw() {
      if (anim) anim.stop();
      var look = FP.defenseLook(side, mode);
      if (sim) sim.setPlay(look, false); else box.innerHTML = FP.drawPlay(look, {});
      anim = FP.createAnimator(sim ? sim.render : box.querySelector('svg'), look, false, speed, function (state, text) {
        pp.textContent = state === 'playing' ? 'Pause' : 'Play';
        if (mode === 'line') text = 'Where everyone starts';
        if (cap.textContent !== text) cap.textContent = text;
      });
      press('view', mode === 'line' ? 'line' : side); press('mode', mode); press('speed', speed);
      el.querySelector('#controls').hidden = el.querySelector('#far').hidden = mode === 'line';
      el.querySelector('#jobs').innerHTML = FP.defenseJobs(side, mode).map(function (j) { return '<dt>' + esc(j[0]) + '</dt><dd>' + esc(j[1]) + '</dd>'; }).join('');
      dim.textContent = sim ? '2D' : '3D';
      dim.setAttribute('aria-label', sim ? 'Switch to 2D' : 'Switch to 3D');
      dim.disabled = false;
      box.classList.toggle('is-3d', !!sim);
      el.querySelector('#cam-row').hidden = el.querySelector('#spin-hint').hidden = !sim;
      el.querySelector('#cam').value = cam;
    }
    function flat(message) {
      if (sim) sim.destroy();
      sim = null;
      FP.store.write('view3d', false);
      if (message) FP.toast(message);
      draw();
    }
    function solid() {
      dim.disabled = true;
      dim.textContent = '...';
      FP.open3D(box, function () { flat('3D stopped. Tap 3D to start it again.'); }).then(function (made) {
        if (gone) { made.destroy(); return; }
        sim = made;
        FP.store.write('view3d', true);
        draw();
        sim.camera(cam);
      }).catch(function (err) {
        if (!gone) flat(err.message === 'load' ? '3D needs a signal the first time. Try again when you have one.' : 'This phone cannot show 3D. The 2D view still works.');
      });
    }
    el.onclick = function (e) {
      var t = e.target.closest('[data-view],[data-mode],[data-speed],#dim,#pp,#replay');
      if (!t) return;
      if (t.dataset.view) {
        if (t.dataset.view === 'line') mode = 'line';
        else { side = t.dataset.view; if (mode === 'line') mode = 'rush'; }
        draw();
      } else if (t.dataset.mode) { mode = t.dataset.mode; draw(); }
      else if (t.dataset.speed) { speed = Number(t.dataset.speed); anim.setSpeed(speed); press('speed', speed); }
      else if (t.id === 'dim') { if (sim) flat(); else solid(); }
      else if (t.id === 'pp') anim.toggle();
      else anim.replay();
    };
    el.onchange = function (e) {
      if (e.target.id === 'cam') { cam = e.target.value; if (sim) sim.camera(cam); }
    };
    draw();
    if (FP.store.read('view3d') === true) solid();
    return { leave: function () { gone = true; anim.stop(); if (sim) sim.destroy(); } };
  };
})(window.FP);
