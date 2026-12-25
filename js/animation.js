/* Moves the player markers and the ball along the drawn routes. */
(function (FP) {
  'use strict';

  var SPEED = 5.5, SNAP = 0.45, FLIGHT = 0.75;

  function length(pts) {
    var n = 0;
    for (var i = 1; i < pts.length; i++) n += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    return n;
  }
  function along(pts, dist) {
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], d = Math.hypot(b.x - a.x, b.y - a.y);
      if (dist <= d && d > 0) return { x: a.x + (b.x - a.x) * dist / d, y: a.y + (b.y - a.y) * dist / d };
      dist -= d;
    }
    return pts[pts.length - 1];
  }

  /* Works out who is where at time t (seconds). Pure, so it can be checked without a screen. */
  FP.buildTimeline = function (play, scramble) {
    var isGive = play.action === 'give';
    var useScramble = scramble && !isGive;
    var tracks = {}, routesDone = 0;

    play.players.forEach(function (q) {
      var route = FP.routeOf(q);
      var t = { route: route, start: q.delay, end: q.delay + length(route) / SPEED, scramble: FP.scrambleOf(q) };
      tracks[q.id] = t;
      routesDone = Math.max(routesDone, t.end);
    });

    var breakAt = routesDone + 0.4, end = routesDone;
    if (useScramble) {
      Object.keys(tracks).forEach(function (id) {
        end = Math.max(end, breakAt + length(tracks[id].scramble) / SPEED);
      });
    }

    function pos(id, t) {
      var k = tracks[id];
      if (useScramble && t > breakAt && k.scramble.length) return along(k.scramble, (t - breakAt) * SPEED);
      return along(k.route, FP.clamp(t - k.start, 0, k.end - k.start) * SPEED);
    }

    /* The exchange happens when F is closest to the QB. */
    var meshAt = null;
    if (play.action !== 'pass') {
      var best = Infinity;
      for (var t = SNAP; t <= tracks.F.end; t += 0.05) {
        var a = pos('F', t), b = pos('QB', t), d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < best - 0.001) { best = d; meshAt = t; }
      }
    }

    var target = play.reads[0], catchAt = null, throwAt = null;
    if (!isGive) {
      var k = tracks[target];
      if (useScramble) catchAt = Math.max(breakAt + FLIGHT + 0.2, breakAt + length(k.scramble) / SPEED);
      else catchAt = k.start + (k.end - k.start) * 0.92;
      throwAt = Math.max(catchAt - FLIGHT, SNAP + 0.3, meshAt ? meshAt + 0.5 : 0);
      catchAt = throwAt + FLIGHT;
      end = Math.max(end, catchAt);
    }

    function ball(t) {
      if (t < SNAP) {
        var c = play.players.find(function (q) { return q.id === 'C'; }), qb = pos('QB', t);
        return { x: c.x + (qb.x - c.x) * t / SNAP, y: c.y + (qb.y - c.y) * t / SNAP, held: false, lift: 0 };
      }
      if (isGive && t >= meshAt) return Object.assign({ held: true, lift: 0 }, pos('F', t));
      if (throwAt !== null && t >= catchAt) return Object.assign({ held: true, lift: 0 }, pos(target, t));
      if (throwAt !== null && t >= throwAt) {
        var f = (t - throwAt) / FLIGHT, from = pos('QB', throwAt), to = pos(target, catchAt);
        return { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f, held: false, lift: Math.sin(Math.PI * f) };
      }
      return Object.assign({ held: true, lift: 0 }, pos('QB', t));
    }

    function caption(t) {
      if (t < SNAP) return 'Snap';
      if (meshAt !== null && t >= meshAt - 0.15 && t < meshAt + 0.6) return isGive ? 'Give to F' : 'Fake to F';
      if (isGive) return t < meshAt ? 'Mesh with F' : 'F turns upfield';
      if (t >= catchAt) return target + ' makes the catch';
      if (t >= throwAt) return 'Throw to ' + target;
      if (useScramble && t >= breakAt) return 'SCRAMBLE! Follow your rule';
      if (useScramble && t >= routesDone - 0.3) return 'Nobody open...';
      return 'Routes past the line';
    }

    return { total: end + 0.5, pos: pos, ball: ball, caption: caption, meshAt: meshAt, throwAt: throwAt, catchAt: catchAt };
  };

  /* onChange(state, caption) where state is 'idle', 'playing', 'paused' or 'done'. */
  FP.createAnimator = function (svg, play, scramble, speed, onChange) {
    var tl = FP.buildTimeline(play, scramble);
    var ballEl = svg.querySelector('[data-ball]');
    var els = play.players.map(function (q) { return [q.id, svg.querySelector('[data-player="' + q.id + '"]')]; });
    var t = 0, state = 'idle', last = 0, raf = 0;

    function draw() {
      els.forEach(function (e) {
        var q = tl.pos(e[0], t);
        e[1].setAttribute('transform', 'translate(' + FP.fieldX(q.x).toFixed(1) + ' ' + FP.fieldY(q.y).toFixed(1) + ')');
      });
      var b = tl.ball(t);
      ballEl.setAttribute('visibility', state === 'idle' ? 'hidden' : 'visible');
      ballEl.setAttribute('transform', 'translate(' + (FP.fieldX(b.x) + (b.held ? 11 : 0)).toFixed(1) + ' ' +
        (FP.fieldY(b.y) + (b.held ? 7 : 0)).toFixed(1) + ') scale(' + (1 + b.lift * 0.8).toFixed(2) + ')');
    }
    function set(next) {
      state = next;
      onChange(state, state === 'idle' ? 'Tap Play to run it' : tl.caption(t));
    }
    function frame(now) {
      if (state !== 'playing') return;
      t = Math.min(tl.total, t + Math.min(0.1, (now - last) / 1000) * speed);
      last = now;
      if (t >= tl.total) { set('done'); draw(); return; }
      draw();
      onChange(state, tl.caption(t));
      raf = requestAnimationFrame(frame);
    }
    var api = {
      play: function () {
        if (state === 'playing') return;
        if (state === 'done') t = 0;
        set('playing');
        last = performance.now();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
      },
      pause: function () { if (state === 'playing') { cancelAnimationFrame(raf); set('paused'); } },
      toggle: function () { if (state === 'playing') api.pause(); else api.play(); },
      replay: function () { cancelAnimationFrame(raf); state = 'idle'; t = 0; api.play(); },
      setSpeed: function (s) { speed = s; },
      stop: function () { cancelAnimationFrame(raf); state = 'stopped'; }
    };
    set('idle');
    return api;
  };
})(window.FP);
