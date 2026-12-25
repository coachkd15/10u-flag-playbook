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
    var gives = FP.fHasBall(play.action), isGive = FP.isRun(play.action) && !play.fThrows, isReverse = FP.isReverse(play.action);
    var hasF = play.action !== 'pass', passer = isReverse || gives ? 'F' : 'QB', newQb = FP.newQb(play), oldQb = newQb === 'F' ? 'QB' : 'F';
    /* On Jet and Flash, F is already moving when the ball is snapped. */
    var snapAt = play.action === 'jet' || play.action === 'flash' ? 0.8 : 0, snapped = snapAt + SNAP;
    var useScramble = scramble && !isGive;
    var tracks = {}, routesDone = 0, paths = FP.scrambles(play);
    if (useScramble) passer = newQb;

    play.players.forEach(function (q) {
      var route = FP.routeOf(q);
      var t = { route: route, start: q.delay + (q.id === 'F' ? 0 : snapAt), scramble: paths[q.id].path };
      /* A hesitation is covered at half speed. */
      t.slowFrom = q.zig >= 0 && route[q.zig + 1] ? length(route.slice(0, q.zig + 1)) : Infinity;
      t.slowLen = t.slowFrom < Infinity ? length(route.slice(q.zig, q.zig + 2)) : 0;
      t.end = t.start + (length(route) + t.slowLen) / SPEED;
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
      var d = FP.clamp(t - k.start, 0, k.end - k.start) * SPEED;
      if (d > k.slowFrom) d -= Math.min(k.slowLen, (d - k.slowFrom) / 2);
      return along(k.route, d);
    }

    /* An exchange happens when the two players are closest. */
    function closest(a, b, from, to) {
      var best = Infinity, at = from;
      for (var t = from; t <= to; t += 0.05) {
        var m = pos(a, t), n = pos(b, t), d = Math.hypot(m.x - n.x, m.y - n.y);
        if (d < best - 0.001) { best = d; at = t; }
      }
      return at;
    }
    /* First exchange: QB to F, or QB to Z on a reverse. */
    var first = isReverse ? 'Z' : 'F';
    var meshAt = hasF ? closest(first, 'QB', snapped, Math.max(snapped, tracks[first].end)) : null;
    var reverseAt = isReverse ? closest('F', 'Z', meshAt + 0.15, tracks.Z.end) : null;

    /* The first QB throws to the other QB. On a reverse, F already has the ball. */
    var switchAt = useScramble && !isReverse ? breakAt : null, switched = breakAt + FLIGHT;
    var target = play.reads.find(function (id) { return id !== passer; }) || 'X', catchAt = null, throwAt = null;
    if (!isGive) {
      var k = tracks[target];
      if (useScramble) catchAt = Math.max((switchAt ? switched : breakAt) + FLIGHT + 0.5, breakAt + length(k.scramble) / SPEED);
      else catchAt = k.start + (k.end - k.start) * 0.92;
      throwAt = Math.max(catchAt - FLIGHT, snapped + 0.3, meshAt ? meshAt + 0.5 : 0, isReverse || (gives && !useScramble) ? tracks.F.end - 0.3 : 0);
      catchAt = throwAt + FLIGHT;
      end = Math.max(end, catchAt);
    }

    function ball(t) {
      var held = function (id) { return Object.assign({ held: true, lift: 0, by: id }, pos(id, t)); };
      if (t < snapped) {
        var c = play.players.find(function (q) { return q.id === 'C'; }), qb = pos('QB', t), u = Math.max(0, t - snapAt) / SNAP;
        return { x: c.x + (qb.x - c.x) * u, y: c.y + (qb.y - c.y) * u, held: false, lift: 0, part: u, from: 'C', to: 'QB' };
      }
      if (throwAt !== null && t >= catchAt) return held(target);
      if (throwAt !== null && t >= throwAt) {
        var f = (t - throwAt) / FLIGHT, from = pos(passer, throwAt), to = pos(target, catchAt);
        return { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f, held: false, lift: Math.sin(Math.PI * f), from: passer, to: target };
      }
      if (switchAt && t >= switched) return held(newQb);
      if (switchAt && t >= switchAt) {
        var g = (t - switchAt) / FLIGHT, a = pos(oldQb, switchAt), b = pos(newQb, switched);
        return { x: a.x + (b.x - a.x) * g, y: a.y + (b.y - a.y) * g, held: false, lift: Math.sin(Math.PI * g), from: oldQb, to: newQb };
      }
      if (isReverse && t >= reverseAt) return held('F');
      if (isReverse && t >= meshAt) return held('Z');
      if ((isGive || gives) && t >= meshAt) return held('F');
      return held('QB');
    }

    function caption(t) {
      if (t < snapAt) return 'F in motion';
      if (t < snapped) return 'Snap';
      if (isReverse && (isGive || t < throwAt) && !(useScramble && t >= breakAt)) {
        if (t < meshAt) return 'Z comes across';
        if (t < reverseAt) return 'QB gives to Z';
        if (t < reverseAt + 0.7) return 'Z gives to F';
        return isGive ? 'F runs it' : 'F looks to throw';
      }
      if (hasF && !isReverse && t >= meshAt - 0.15 && t < meshAt + 0.6) return gives ? 'Give to F' : 'Fake to F';
      if (isGive) return t < meshAt ? 'Mesh with F' : 'F carries it across';
      if (t >= catchAt) return target + ' makes the catch';
      if (t >= throwAt) return 'Throw to ' + target;
      if (switchAt && t >= switchAt && t < switched) return gives ? 'SCRAMBLE! F throws back to QB' : 'SCRAMBLE! QB throws to F';
      if (useScramble && t >= breakAt) return newQb + ' is the new QB. Follow your rule';
      if (useScramble && t >= routesDone - 0.3) return 'Nobody open...';
      if (gives && t > meshAt) return 'F has it. Run, throw or throw back';
      return 'Routes past the line';
    }

    return { switchAt: switchAt, reverseAt: reverseAt, target: target, total: end + 0.5, pos: pos, ball: ball, caption: caption, meshAt: meshAt, throwAt: throwAt, catchAt: catchAt };
  };

  /* svg is the 2D drawing, or a function(timeline, t) that draws the 3D view.
     onChange(state, caption) where state is 'idle', 'playing', 'paused' or 'done'. */
  FP.createAnimator = function (svg, play, scramble, speed, onChange) {
    var tl = play.timeline ? play.timeline() : FP.buildTimeline(play, scramble);
    var flat = typeof svg !== 'function';
    var ballEl = flat && svg.querySelector('[data-ball]');
    var els = !flat ? [] : play.players.map(function (q) { return [q.id, svg.querySelector('[data-player="' + q.id + '"]')]; });
    var t = 0, state = 'idle', last = 0, raf = 0;

    function draw() {
      if (!flat) { svg(tl, t, state === 'idle'); return; }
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
    draw();
    return api;
  };
})(window.FP);
