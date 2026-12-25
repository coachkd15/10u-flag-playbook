/* Draws a play as an SVG string. Yards in, SVG units out. */
(function (FP) {
  'use strict';

  var TOP = 18, BOTTOM = -12, SX = 10, SY = 12, PAD = 50, W = 400, H = (TOP - BOTTOM) * SY;
  var GOLD = '#ffd11a', WHITE = '#ffffff';

  function X(x) { return +(PAD + x * SX).toFixed(1); }
  function Y(y) { return +((TOP - y) * SY).toFixed(1); }

  /* Rounds the bends, but keeps sharp turns such as a hitch sharp. */
  function path(pts) {
    var d = 'M' + X(pts[0].x) + ' ' + Y(pts[0].y);
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], n = pts[i + 1];
      if (!n) { d += 'L' + X(b.x) + ' ' + Y(b.y); break; }
      var l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(n.x - b.x, n.y - b.y);
      var cos = l1 && l2 ? ((b.x - a.x) * (n.x - b.x) + (b.y - a.y) * (n.y - b.y)) / (l1 * l2) : -1;
      if (cos < -0.45) { d += 'L' + X(b.x) + ' ' + Y(b.y); continue; }
      var r = Math.min(1.4, l1 / 2, l2 / 2);
      d += 'L' + X(b.x - (b.x - a.x) / l1 * r) + ' ' + Y(b.y - (b.y - a.y) / l1 * r) +
        'Q' + X(b.x) + ' ' + Y(b.y) + ' ' + X(b.x + (n.x - b.x) / l2 * r) + ' ' + Y(b.y + (n.y - b.y) / l2 * r);
    }
    return d;
  }
  /* Swaps one straight piece for a zigzag, the way the cards show a delay or hesitation. */
  function zigzag(pts, at) {
    var a = pts[at], b = pts[at + 1];
    if (at < 0 || !b) return pts;
    var len = Math.hypot(b.x - a.x, b.y - a.y), out = pts.slice(0, at + 1), n = 6;
    if (len < 0.5) return pts;
    for (var i = 1; i < n; i++) {
      var side = i % 2 ? 0.5 : -0.5;
      out.push({ x: a.x + (b.x - a.x) * i / n - (b.y - a.y) / len * side, y: a.y + (b.y - a.y) * i / n + (b.x - a.x) / len * side });
    }
    return out.concat(pts.slice(at + 1));
  }
  function arrow(pts, color, size, sit) {
    var b = pts[pts.length - 1], a = null, i;
    for (i = pts.length - 2; i >= 0 && !a; i--) {
      if (Math.hypot(pts[i].x - b.x, pts[i].y - b.y) > 0.05) a = pts[i];
    }
    if (!a) return '';
    var deg = Math.atan2(Y(b.y) - Y(a.y), X(b.x) - X(a.x)) * 180 / Math.PI;
    if (sit) {
      return '<path d="M0 -9V9" stroke="#0a3317" stroke-width="7" transform="translate(' + X(b.x) + ' ' + Y(b.y) + ') rotate(' + deg.toFixed(1) + ')"/>' +
        '<path d="M0 -8V8" stroke="' + color + '" stroke-width="4" transform="translate(' + X(b.x) + ' ' + Y(b.y) + ') rotate(' + deg.toFixed(1) + ')"/>';
    }
    return '<path d="M' + size + ' 0L' + (-size * 0.7) + ' ' + (-size * 0.8) + 'L' + (-size * 0.7) + ' ' + (size * 0.8) +
      'Z" fill="' + color + '" stroke="#0a3317" stroke-width="1" transform="translate(' + X(b.x) + ' ' + Y(b.y) +
      ') rotate(' + deg.toFixed(1) + ')"/>';
  }
  function line(pts, color, width, dashed, sit) {
    if (pts.length < 2) return '';
    var d = path(pts);
    return '<path d="' + d + '" fill="none" stroke="#0a3317" stroke-opacity=".55" stroke-width="' + (width + 3) +
      '" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + width +
      '" stroke-linecap="' + (dashed ? 'butt' : 'round') + '" stroke-linejoin="round"' +
      (dashed ? ' stroke-dasharray="7 5"' : '') + '/>' + arrow(pts, color, width * 2.3, sit);
  }

  function turf(play, flat) {
    var s = '<rect width="' + W + '" height="' + H + '" fill="#145c2c"/>', y, i;
    for (y = TOP, i = 0; y > BOTTOM; y -= 5, i++) {
      s += '<rect x="' + PAD + '" y="' + Y(y) + '" width="300" height="' + Math.min(5 * SY, H - Y(y)) +
        '" fill="' + (i % 2 ? '#1f8a43' : '#1b7d3b') + '"/>';
    }
    if (play.goalLine) {
      var g = play.goalLine;
      s += '<rect x="' + PAD + '" y="0" width="300" height="' + Y(g + 10) + '" fill="#145c2c"/>' +
        '<rect x="' + PAD + '" y="' + Y(g + 10) + '" width="300" height="' + (10 * SY) + '" fill="#1740b8"/>' +
        '<text x="200" y="' + (Y(g + 5) + 10) + '" text-anchor="middle" font-size="30" font-weight="900" letter-spacing="8" fill="#ffd11a" opacity=".28">END ZONE</text>' +
        '<path d="M' + PAD + ' ' + Y(g) + 'h300" stroke="#fff" stroke-width="4"/>' +
        '<path d="M' + PAD + ' ' + Y(g + 10) + 'h300" stroke="#fff" stroke-width="3"/>';
    }
    [-10, -5, 5, 10, 15].forEach(function (n) {
      if (play.goalLine && n > play.goalLine - 2) return;
      s += '<path d="M' + PAD + ' ' + Y(n) + 'h300" stroke="#fff" stroke-opacity=".5" stroke-width="1.3"/>';
      if (n > 0) s += '<text x="' + (PAD + 5) + '" y="' + (Y(n) - 4) + '" font-size="10" font-weight="700" fill="#fff" opacity=".8">+' + n + '</text>';
    });
    for (y = -11; y < (play.goalLine || TOP); y++) {
      if (y % 5) s += '<path d="M' + X(10) + ' ' + Y(y) + 'h5M' + X(19.5) + ' ' + Y(y) + 'h5" stroke="#fff" stroke-opacity=".4"/>';
    }
    s += '<path d="M' + PAD + ' 0v' + H + 'M' + (PAD + 300) + ' 0v' + H + '" stroke="#fff" stroke-width="3"/>';
    if (play.goalLine && !flat) {
      [play.goalLine, play.goalLine + 10].forEach(function (n) {
        [0, 30].forEach(function (x) {
          s += '<rect x="' + (X(x) - 4) + '" y="' + (Y(n) - 8) + '" width="8" height="14" rx="1.500" fill="#ff7a1a" stroke="#fff"/>';
        });
      });
    }
    return s;
  }

  function los() {
    return '<path d="M' + PAD + ' ' + Y(0) + 'h300" stroke="#0a3317" stroke-opacity=".5" stroke-width="6"/>' +
      '<path d="M' + PAD + ' ' + Y(0) + 'h300" stroke="#ffd11a" stroke-width="3.500"/>';
  }

  /* Coverage zones, the 7-yard line, and the dashed "peel" line on the defense screen. */
  function defense(play) {
    var s = '<path d="M' + PAD + ' ' + Y(7) + 'h300" stroke="#ffd11a" stroke-width="2" stroke-dasharray="8 6"/>' +
      '<text x="' + (PAD + 296) + '" y="' + (Y(7) + 13) + '" text-anchor="end" font-size="11" font-weight="800" fill="#ffd11a">7 yd</text>';
    s += play.zones.map(function (z) {
      return '<ellipse cx="' + X(z[0]) + '" cy="' + Y(z[1]) + '" rx="' + z[2] * SX / 2 + '" ry="' + z[3] * SY / 2 + '" fill="#ffd11a" fill-opacity=".2" stroke="#fff" stroke-opacity=".85" stroke-width="2"/>';
    }).join('');
    return s + (play.hint ? line(play.hint, WHITE, 3, true) : '');
  }

  function marker(q) {
    if (q.id === 'BALL') return '<g data-player="BALL" transform="translate(' + X(q.x) + ' ' + Y(q.y) + ')"><rect x="-8" y="-8" width="16" height="16" fill="#fff" stroke="#0b1f5c" stroke-width="2.500"/></g>';
    var fill = q.off ? '#fff' : '#1237a8', ink = q.off ? '#0b1f5c' : '#fff', label = q.label || q.id;
    return '<g data-player="' + q.id + '" transform="translate(' + X(q.x) + ' ' + Y(q.y) + ')">' +
      '<circle r="11" fill="' + fill + '" stroke="' + (q.off ? '#0b1f5c' : q.white ? WHITE : GOLD) + '" stroke-width="2.500"/>' +
      '<text y="4.200" text-anchor="middle" font-size="' + (label.length > 1 ? 10.5 : 12.5) +
      '" font-weight="900" fill="' + ink + '">' + label + '</text></g>';
  }

  function badge(key, cx, cy, w, h, big, small) {
    var hw = Math.max(w, 50), hh = Math.max(h, 50);
    return '<g class="coach-badge" data-coach="' + key + '" role="button" tabindex="0" aria-label="' +
      FP.COACH_NAMES[key] + ' cues" transform="translate(' + cx + ' ' + cy + ')">' +
      '<rect x="' + (-hw / 2) + '" y="' + (-hh / 2) + '" width="' + hw + '" height="' + hh + '" fill="transparent"/>' +
      '<rect x="' + (-w / 2) + '" y="' + (-h / 2) + '" width="' + w + '" height="' + h +
      '" rx="9" fill="#ffd11a" stroke="#0b1f5c" stroke-width="2.500"/>' +
      '<text text-anchor="middle" y="' + (small ? -4 : 5) + '" font-size="' + (small ? 11.5 : 14) + '" font-weight="900" fill="#0b1f5c">' + big + '</text>' +
      (small ? '<text text-anchor="middle" y="11" font-size="9.5" font-weight="800" fill="#0b1f5c">' + small + '</text>' : '') + '</g>';
  }

  FP.COACH_NAMES = { kd: 'Coach KD', left: 'Left Sideline Coach', right: 'Right Sideline Coach' };
  FP.COACH_JOBS = {
    kd: 'Behind the offense: QB, backfield fakes and gives, center',
    left: 'Left sideline: left-side receivers, routes past the line, scramble rules',
    right: 'Right sideline: right-side receivers, routes past the line, scramble rules'
  };

  FP.routeOf = function (q) { return [{ x: q.x, y: q.y }].concat(q.route); };

  /* Whoever does not have the ball is the new QB: F on most plays, QB after a Give or Jet. */
  FP.newQb = function (play) { return FP.fHasBall(play.action) ? 'QB' : 'F'; };

  /* Two-QB scramble. F is the new QB on whichever side F ends up. After a Give or Jet, QB has slid
     away from F and is the new QB on that side.
     Returns { id: { path, rule } }. A path drawn by hand in the editor wins over the rule. */
  FP.scrambles = function (play) {
    var out = {}, goal = play.goalLine, groups = { away: [], post: [], up: [], back: [] };
    var ends = {};
    play.players.forEach(function (q) { var r = FP.routeOf(q); ends[q.id] = r[r.length - 1]; });
    var back = FP.newQb(play) === 'QB', right = back ? ends.F.x < 15 : ends.F.x >= 15;
    /* Work as if the new QB is on the right, then flip back. */
    function flip(x) { return right ? x : 30 - x; }
    var fx = Math.max(22, Math.min(25, flip(ends.F.x) + 2));

    play.players.forEach(function (q) {
      if (back && q.id === 'F') out.F = { rule: '', path: [] };
      else if (back && q.id === 'QB') out.QB = { rule: 'New QB', path: [{ x: flip(Math.min(25, flip(ends.QB.x) + 1.5)), y: Math.max(-8.5, Math.min(ends.QB.y, ends.F.y) - 1) }] };
      else if (q.id === 'F') {
        /* Drifts a little deeper than the first QB, so the throw goes backward. */
        out.F = { rule: 'New QB', path: [{ x: flip(fx), y: Math.max(-8.5, Math.min(ends.F.y, ends.QB.y < 0 ? ends.QB.y - 0.5 : ends.F.y)) }] };
      } else if (ends[q.id].y < 0) {
        out[q.id] = { rule: '', path: [] };
      } else {
        var deepest = Math.max.apply(null, q.route.map(function (o) { return o.y; }));
        var short = deepest <= (goal ? goal + 2.5 : 5.5), same = flip(ends[q.id].x) >= 15;
        groups[same ? (short ? 'up' : 'back') : (short ? 'away' : 'post')].push(q.id);
      }
    });
    var spot = out[FP.newQb(play)].path[0], nx = flip(spot.x);
    /* Leave room along the sideline when two short routes are turning up it. */
    var edge = groups.up.length > 1 && !goal ? 24 : 29;
    /* Players with the same rule get their own lane, closest to the new QB's sideline first. */
    Object.keys(groups).forEach(function (g) {
      groups[g].sort(function (a, b) { return flip(ends[b].x) - flip(ends[a].x); }).forEach(function (id, i) {
        var e = ends[id], ex = flip(e.x), path, rule;
        if (g === 'up') {
          var lane = 28.3 - i * 2.2;
          rule = 'Sideline, then up the field';
          path = [{ x: lane, y: e.y + (goal ? 2.5 : 1) }, { x: lane, y: (goal ? goal + 7.5 : 12) - i * 1.8 }];
        } else if (g === 'back') {
          rule = 'Come back to the new QB, or match them';
          /* Straight at the new QB. Near the goal line they stay in the end zone and slide toward them. */
          var stop = goal ? FP.clamp(e.y, goal + 1, goal + 5.5) : Math.min(6.5, e.y - 1);
          var bx = Math.min((ex + nx) / 2, edge - i * 3);
          path = [{ x: bx, y: stop }];
        } else if (g === 'away') {
          rule = 'Get where the new QB can see you';
          path = [{ x: Math.max(ex + 3, 17 - i * 4.5), y: goal ? goal + 2 : 4.6 - i * 2 }];
        } else {
          rule = 'Run to the post';
          path = [{ x: 16 - i * 4, y: (goal ? goal + 7.5 : 12.5) - i * 2.5 }];
        }
        out[id] = { rule: rule, path: path.map(function (o) { return { x: flip(o.x), y: o.y }; }) };
      });
    });
    play.players.forEach(function (q) {
      if (q.scramble.length) out[q.id] = { rule: out[q.id].rule ? 'Drawn by hand' : '', path: q.scramble };
      if (out[q.id].path.length) out[q.id].path = [ends[q.id]].concat(out[q.id].path);
    });
    return out;
  };

  /* Turf and route lines only, for the ground in the 3D view. */
  FP.groundSvg = function (play, scramble) {
    var s = turf(play, true) + los() + (play.defense ? defense(play) : ''), paths = scramble && FP.scrambles(play);
    s += '<g' + (scramble ? ' opacity=".5"' : '') + '>' + play.players.map(function (q) {
      return line(zigzag(FP.routeOf(q), q.zig), q.white ? WHITE : GOLD, 3.5, false, q.sit);
    }).join('') + '</g>';
    if (scramble) s += play.players.map(function (q) { return line(paths[q.id].path, q.white ? WHITE : GOLD, 3.5, true); }).join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1536" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" font-family="sans-serif">' + s + '</svg>';
  };

  /* opts: mini, scramble, names: { X: 'Sam' }, edit: { id, layer } */
  FP.drawPlay = function (play, opts) {
    opts = opts || {};
    var edit = opts.edit;
    var s = turf(play);
    s += los();
    if (play.defense) s += defense(play);
    s += '<g' + (opts.scramble ? ' opacity=".5"' : '') + '>' + play.players.map(function (q) {
      var dim = edit && edit.id !== q.id;
      return '<g' + (dim ? ' opacity=".4"' : '') + '>' + line(zigzag(FP.routeOf(q), q.zig), q.white ? WHITE : GOLD, 4, false, q.sit) + '</g>';
    }).join('') + '</g>';
    if (opts.scramble) {
      var paths = FP.scrambles(play);
      s += '<g data-layer="scramble">' + play.players.map(function (q) {
        var dim = edit && edit.id !== q.id;
        return '<g' + (dim ? ' opacity=".4"' : '') + '>' + line(paths[q.id].path, q.white ? WHITE : GOLD, 3.5, true) + '</g>';
      }).join('') + '</g>';
    }
    if (!opts.mini && !play.defense) {
      s += '<text x="' + (PAD + 296) + '" y="' + (Y(0) - 6) + '" text-anchor="end" font-size="9" font-weight="800" fill="#ffd11a" stroke="#0a3317" stroke-width="2.500" paint-order="stroke">LINE OF SCRIMMAGE</text>';
    }
    var word = { give: 'GIVE', jet: 'JET: GIVE', fake: 'FAKE', flash: 'FLASH: FAKE' }[play.action];
    if (word && !opts.mini && !opts.scramble && !opts.names) {
      var f = play.players.find(function (q) { return q.id === 'F'; });
      s += '<text x="' + X(f.x) + '" y="' + (Y(f.y) + 30) + '" text-anchor="middle" font-size="12" font-weight="900" fill="#ffd11a" stroke="#0a3317" stroke-width="3" paint-order="stroke">' + word + '</text>';
    }
    if (opts.scramble && !opts.mini && !edit) {
      var nq = FP.scrambles(play)[FP.newQb(play)].path, spot = nq[nq.length - 1];
      s += '<text x="' + X(spot.x) + '" y="' + (Y(spot.y) + 20) + '" text-anchor="middle" font-size="12" font-weight="900" fill="#ffd11a" stroke="#0a3317" stroke-width="3" paint-order="stroke">NEW QB</text>';
    }
    s += play.players.map(marker).join('');
    if (edit) {
      var sel = play.players.find(function (q) { return q.id === edit.id; });
      s += '<circle cx="' + X(sel.x) + '" cy="' + Y(sel.y) + '" r="16" fill="none" stroke="#ffd11a" stroke-width="2.500" stroke-dasharray="4 3"/>';
      s += sel[edit.layer].map(function (q, i) {
        return '<g data-point="' + i + '"><circle cx="' + X(q.x) + '" cy="' + Y(q.y) + '" r="18" fill="transparent"/>' +
          '<circle cx="' + X(q.x) + '" cy="' + Y(q.y) + '" r="8" fill="#ffd11a" stroke="#0b1f5c" stroke-width="2.500"/>' +
          '<text x="' + X(q.x) + '" y="' + (Y(q.y) + 3.5) + '" text-anchor="middle" font-size="10" font-weight="900" fill="#0b1f5c">' + (i + 1) + '</text></g>';
      }).join('');
    } else if (opts.names) {
      /* C's name goes above the marker, since the QB is right below. */
      s += play.players.map(function (q) {
        return '<text x="' + X(q.x) + '" y="' + (Y(q.y) + (q.id === 'C' ? -15 : 23)) + '" text-anchor="middle" font-size="12" font-weight="900" fill="#fff" stroke="#0a3317" stroke-width="3.5" paint-order="stroke">' + FP.esc((opts.names[q.id] || '').slice(0, 9)) + '</text>';
      }).join('');
    } else if (!opts.mini) {
      s += '<g data-ball visibility="hidden"><ellipse rx="7" ry="4.500" fill="#8a4a1f" stroke="#fff" stroke-width="1.600"/><path d="M-3 0h6" stroke="#fff" stroke-width="1.300"/></g>';
      if (!play.defense) s += badge('left', 25, Y(-1), 44, 48, 'LEFT', 'COACH');
      if (!play.defense) s += badge('right', 375, Y(-1), 44, 48, 'RIGHT', 'COACH');
      if (!play.defense) s += badge('kd', 200, Y(-10.3), 104, 32, 'COACH KD');
    }
    var top = play.goalLine || play.defense ? Y(17.6) : Y(13.8); /* no need to show empty grass */
    var box = opts.mini || opts.names ? PAD + ' ' + top + ' 300 ' + (Y(-8.5) - top) : '0 ' + top + ' ' + W + ' ' + (H - top);
    return '<svg class="field" viewBox="' + box + '" ' + (opts.mini ? 'aria-hidden="true"' :
      'role="group" aria-label="' + FP.esc(play.name) + ' field diagram"') + '>' + s + '</svg>';
  };

  FP.fieldX = X;
  FP.fieldY = Y;
  FP.toYards = function (svg, clientX, clientY) {
    var pt = new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM().inverse());
    return { x: Math.round((pt.x - PAD) / SX * 2) / 2, y: Math.round((TOP - pt.y / SY) * 2) / 2 };
  };
})(window.FP);
