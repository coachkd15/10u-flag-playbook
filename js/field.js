/* Draws a play as an SVG string. Yards in, SVG units out. */
(function (FP) {
  'use strict';

  var TOP = 18, BOTTOM = -12, SX = 10, SY = 12, PAD = 50, W = 400, H = (TOP - BOTTOM) * SY;
  var COLORS = { QB: '#ffffff', C: '#8fe3ff', X: '#ffd11a', Z: '#ffffff', F: '#ffa15c' };

  function X(x) { return +(PAD + x * SX).toFixed(1); }
  function Y(y) { return +((TOP - y) * SY).toFixed(1); }

  function path(pts) {
    return pts.map(function (q, i) { return (i ? 'L' : 'M') + X(q.x) + ' ' + Y(q.y); }).join('');
  }
  function arrow(pts, color, size) {
    var b = pts[pts.length - 1], a = null, i;
    for (i = pts.length - 2; i >= 0 && !a; i--) {
      if (Math.hypot(pts[i].x - b.x, pts[i].y - b.y) > 0.05) a = pts[i];
    }
    if (!a) return '';
    var deg = Math.atan2(Y(b.y) - Y(a.y), X(b.x) - X(a.x)) * 180 / Math.PI;
    return '<path d="M' + size + ' 0L' + (-size * 0.7) + ' ' + (-size * 0.8) + 'L' + (-size * 0.7) + ' ' + (size * 0.8) +
      'Z" fill="' + color + '" stroke="#0a3317" stroke-width="1" transform="translate(' + X(b.x) + ' ' + Y(b.y) +
      ') rotate(' + deg.toFixed(1) + ')"/>';
  }
  function line(pts, color, width, dashed) {
    if (pts.length < 2) return '';
    var d = path(pts);
    return '<path d="' + d + '" fill="none" stroke="#0a3317" stroke-opacity=".55" stroke-width="' + (width + 3) +
      '" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + width +
      '" stroke-linecap="' + (dashed ? 'butt' : 'round') + '" stroke-linejoin="round"' +
      (dashed ? ' stroke-dasharray="7 5"' : '') + '/>' + arrow(pts, color, width * 2.3);
  }

  function turf(play) {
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
      if (play.goalLine && n >= play.goalLine) return;
      s += '<path d="M' + PAD + ' ' + Y(n) + 'h300" stroke="#fff" stroke-opacity=".5" stroke-width="1.3"/>';
      if (n > 0) s += '<text x="' + (PAD + 5) + '" y="' + (Y(n) - 4) + '" font-size="10" font-weight="700" fill="#fff" opacity=".8">+' + n + '</text>';
    });
    for (y = -11; y < (play.goalLine || TOP); y++) {
      if (y % 5) s += '<path d="M' + X(10) + ' ' + Y(y) + 'h5M' + X(19.5) + ' ' + Y(y) + 'h5" stroke="#fff" stroke-opacity=".4"/>';
    }
    s += '<path d="M' + PAD + ' 0v' + H + 'M' + (PAD + 300) + ' 0v' + H + '" stroke="#fff" stroke-width="3"/>';
    if (play.goalLine) {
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

  function marker(q) {
    return '<g data-player="' + q.id + '" transform="translate(' + X(q.x) + ' ' + Y(q.y) + ')">' +
      '<circle r="11" fill="#1237a8" stroke="' + COLORS[q.id] + '" stroke-width="2.500"/>' +
      '<text y="4.200" text-anchor="middle" font-size="' + (q.id.length > 1 ? 10.5 : 12.5) +
      '" font-weight="900" fill="#fff">' + q.id + '</text></g>';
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
  FP.scrambleOf = function (q) {
    var r = FP.routeOf(q);
    return q.scramble.length ? [r[r.length - 1]].concat(q.scramble) : [];
  };

  /* opts: mini, scramble, edit: { id, layer } */
  FP.drawPlay = function (play, opts) {
    opts = opts || {};
    var edit = opts.edit;
    var s = turf(play);
    s += los();
    s += '<g' + (opts.scramble ? ' opacity=".5"' : '') + '>' + play.players.map(function (q) {
      var dim = edit && edit.id !== q.id;
      return '<g' + (dim ? ' opacity=".4"' : '') + '>' + line(FP.routeOf(q), COLORS[q.id], q.id === 'QB' ? 2.5 : 4) + '</g>';
    }).join('') + '</g>';
    if (opts.scramble) {
      s += '<g data-layer="scramble">' + play.players.map(function (q) {
        var dim = edit && edit.id !== q.id;
        return '<g' + (dim ? ' opacity=".4"' : '') + '>' + line(FP.scrambleOf(q), COLORS[q.id], 3.5, true) + '</g>';
      }).join('') + '</g>';
    }
    if (!opts.mini) {
      s += '<text x="' + (PAD + 296) + '" y="' + (Y(0) - 6) + '" text-anchor="end" font-size="9" font-weight="800" fill="#ffd11a" stroke="#0a3317" stroke-width="2.500" paint-order="stroke">LINE OF SCRIMMAGE</text>';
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
    } else if (!opts.mini) {
      s += '<g data-ball visibility="hidden"><ellipse rx="7" ry="4.500" fill="#8a4a1f" stroke="#fff" stroke-width="1.600"/><path d="M-3 0h6" stroke="#fff" stroke-width="1.300"/></g>';
      s += badge('left', 25, Y(-1), 44, 48, 'LEFT', 'COACH');
      s += badge('right', 375, Y(-1), 44, 48, 'RIGHT', 'COACH');
      s += badge('kd', 200, Y(-10.3), 104, 32, 'COACH KD');
    }
    var box = opts.mini ? PAD + ' 0 300 ' + Y(-8.5) : '0 0 ' + W + ' ' + H;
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
