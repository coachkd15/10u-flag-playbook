/* Player rotations: who is where on this rep, and who goes in next.
   Names stay on this phone unless a coach shares the lineup. */
(function (FP) {
  'use strict';
  FP.views = FP.views || {};
  var esc = FP.esc, KEY = 'rotation', MAX = 25;
  /* Most important spots first. With fewer than 7 players the last ones stay open. */
  var SPOTS = ['QB', 'C', 'X', 'Z', 'H', 'Y', 'F'];
  var AHEAD = 6;

  function whole(n, lo, hi, or) { return typeof n === 'number' && Math.floor(n) === n && n >= lo && n <= hi ? n : or; }

  /* ---------- saved data ---------- */
  FP.cleanRotation = function (raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    var seen = {};
    var players = (Array.isArray(raw.players) ? raw.players : []).slice(0, MAX).filter(function (p) {
      if (!p || typeof p.name !== 'string' || !p.name.trim() || !/^[a-z0-9]{1,8}$/.test(p.id) || seen['_' + p.id]) return false;
      seen['_' + p.id] = true;
      return true;
    }).map(function (p) {
      return {
        id: p.id, name: p.name.trim().slice(0, 16), here: p.here !== false, credit: whole(p.credit, 0, 9999, 0),
        spots: SPOTS.filter(function (s) { return Array.isArray(p.spots) && p.spots.indexOf(s) >= 0; })
      };
    });
    var groups = (Array.isArray(raw.groups) ? raw.groups : []).slice(0, 2000).map(function (g) {
      var used = {};
      return SPOTS.map(function (s, i) {
        var id = Array.isArray(g) ? g[i] : null;
        if (!seen['_' + id] || used['_' + id]) return null;
        used['_' + id] = true;
        return id;
      });
    });
    var calls = (Array.isArray(raw.calls) ? raw.calls : FP.defaultCalls()).slice(0, 60).filter(function (c) {
      return c && typeof c.id === 'string' && /^[\w-]{1,60}$/.test(c.id);
    }).map(function (c) { return { id: c.id, v: whole(c.v, 0, 12, 0), name: String(c.name || '').slice(0, 80) }; });
    var g = whole(raw.g, 0, Math.max(0, groups.length - 1), 0), reps = whole(raw.reps, 1, 20, 3);
    return {
      players: players, groups: groups, calls: calls, reps: reps, move: raw.move === true,
      g: g, r: whole(raw.r, 0, reps - 1, 0), n: whole(raw.n, 0, 99999, 0)
    };
  };
  FP.defaultCalls = function () {
    return [['miami', 1], ['dolphins', 1], ['panthers', 1], ['hurricanes', 0], ['two-rams', 1]].map(function (c) { return { id: c[0], v: c[1] }; });
  };

  /* ---------- making lineups ---------- */
  /* What each player has done in the lineups before number "upto". */
  function turns(s, upto) {
    var h = {};
    s.players.forEach(function (p) { h[p.id] = { played: p.credit, sat: 0, at: {}, last: null }; });
    s.groups.slice(0, upto).forEach(function (g) {
      s.players.forEach(function (p) {
        var i = g.indexOf(p.id), o = h[p.id];
        if (i < 0) { o.sat += 1; o.last = null; return; }
        o.played += 1; o.sat = 0; o.last = SPOTS[i];
        o.at[SPOTS[i]] = (o.at[SPOTS[i]] || 0) + 1;
      });
    });
    return h;
  }
  /* Lower is better: fewest turns first, then longest wait, then the spot itself. */
  function cost(s, p, spot, o) {
    var c = o.played * 1000 - Math.min(o.sat, 9) * 50 + Math.min(o.at[spot] || 0, 20) * 5;
    if (o.last === spot) c += s.move ? 40 : -120;
    if (p.spots.length && p.spots.indexOf(spot) < 0) c += 1e7;
    return c;
  }
  /* Finds the cheapest way to fill the 7 spots, checking every combination. */
  function lineup(s, upto) {
    var h = turns(s, upto), full = 1 << SPOTS.length, here = s.players.filter(function (p) { return p.here; });
    var best = new Array(full).fill(Infinity), picks = new Array(full).fill(null);
    best[0] = 0; picks[0] = SPOTS.map(function () { return null; });
    here.forEach(function (p, order) {
      for (var m = full - 1; m > 0; m--) { /* high to low, so each player is used once */
        for (var i = 0; i < SPOTS.length; i++) {
          if (!(m & (1 << i))) continue;
          var from = m ^ (1 << i), c = best[from] + cost(s, p, SPOTS[i], h[p.id]) + order * 0.01;
          if (c < best[m]) { best[m] = c; picks[m] = picks[from].slice(); picks[m][i] = p.id; }
        }
      }
    });
    var win = 0, low = Infinity;
    for (var m = 0; m < full; m++) {
      var empty = 0;
      for (var i = 0; i < SPOTS.length; i++) if (!(m & (1 << i))) empty += 1e9 - i * 1e6;
      if (best[m] + empty < low) { low = best[m] + empty; win = m; }
    }
    return picks[win];
  }
  FP.fillRotation = function (s, count) {
    while (s.groups.length < count) s.groups.push(lineup(s, s.groups.length));
    return s;
  };
  /* After any change: keep what already happened, fix the group on the field, redo the rest. */
  function replan(s) {
    if (!s.n && !s.r) { s.groups = []; s.g = 0; }
    s.groups = s.groups.slice(0, s.g + 1);
    var now = s.groups[s.g];
    if (now) {
      var h = turns(s, s.g), here = {};
      s.players.forEach(function (p) { here[p.id] = p.here; });
      SPOTS.forEach(function (spot, i) { if (!here[now[i]]) now[i] = null; });
      SPOTS.forEach(function (spot, i) {
        if (now[i]) return;
        var bench = s.players.filter(function (p) { return p.here && now.indexOf(p.id) < 0; });
        bench.sort(function (a, b) { return cost(s, a, spot, h[a.id]) - cost(s, b, spot, h[b.id]); });
        if (bench.length) now[i] = bench[0].id;
      });
    }
    FP.fillRotation(s, s.g + AHEAD);
  }
  function step(s, dir) {
    if (dir > 0) {
      s.n += 1; s.r += 1;
      if (s.r >= s.reps) { s.r = 0; s.g += 1; }
    } else {
      if (!s.n) return;
      s.n -= 1; s.r -= 1;
      if (s.r < 0) { if (s.g) { s.g -= 1; s.r = s.reps - 1; } else s.r = 0; }
    }
    FP.fillRotation(s, s.g + AHEAD);
  }
  /* What changes between two lineups, in words a coach can call out. */
  function changes(s, a, b) {
    var out = [];
    SPOTS.forEach(function (spot, i) {
      if (a[i] === b[i] || !b[i]) return;
      var was = a.indexOf(b[i]);
      out.push({ spot: spot, name: nameOf(s, b[i]), kind: was < 0 ? 'in' : 'move', text: was < 0 ? (a[i] ? 'for ' + nameOf(s, a[i]) : '') : 'moves from ' + SPOTS[was] });
    });
    out.sort(function (x, y) { return (x.kind === 'move') - (y.kind === 'move'); });
    return { list: out, off: a.filter(function (id) { return id && b.indexOf(id) < 0; }).map(function (id) { return nameOf(s, id); }) };
  }
  FP.rotationTools = { SPOTS: SPOTS, replan: replan, step: step, changes: changes };

  function nameOf(s, id) { var p = s.players.find(function (o) { return o.id === id; }); return p ? p.name : 'Open'; }
  function callAt(s, n) {
    if (!s.calls.length) return null;
    var c = s.calls[n % s.calls.length], play = FP.store.play(c.id);
    if (!play) return { name: c.name || 'Play not on this phone', play: null };
    var v = c.v <= play.versions.length ? c.v : 0, label = FP.versionLabels(play)[v], name = FP.callFor(play, v);
    if (play.versions.length && label !== 'Base' && name === play.name) name += ' (' + label + ')';
    return { name: name, play: FP.resolvePlay(play, v), id: play.id, v: v };
  }

  var state = null;
  function get() { if (!state) state = FP.cleanRotation(FP.store.read(KEY)); return state; }
  function save() {
    /* Fill in play names so a shared lineup still reads right on a phone without that play. */
    state.calls.forEach(function (c, i) { if (FP.store.play(c.id)) c.name = callAt(state, i).name; });
    return FP.store.write(KEY, state);
  }
  FP.rotationData = function () { var s = get(); return s.players.length ? s : null; };
  FP.setRotation = function (raw) { state = FP.cleanRotation(raw); FP.fillRotation(state, state.g + AHEAD); return save(); };

  /* Keeps the screen on while the rotation is showing, where the phone allows it. */
  function stayAwake() {
    var lock = null, over = false;
    function ask() {
      if (over || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
      navigator.wakeLock.request('screen').then(function (l) { if (over) l.release(); else lock = l; }, function () { /* low battery mode refuses */ });
    }
    document.addEventListener('visibilitychange', ask);
    ask();
    return function () { over = true; document.removeEventListener('visibilitychange', ask); if (lock) lock.release(); };
  }

  /* ---------- practice screen ---------- */
  FP.views.rotate = function (el, page) {
    var s = get();
    if (page === 'setup' || !s.players.length) {
      /* First visit: give setup its own address, so its "Go to rotation" button leads somewhere. */
      if (page !== 'setup') history.replaceState(null, '', '#/rotate/setup');
      return setup(el);
    }
    FP.fillRotation(s, s.g + AHEAD);
    var picked = null, sleep = stayAwake();

    function draw() {
      var now = s.groups[s.g], next = s.groups[s.g + 1], left = s.reps - s.r - 1;
      var call = callAt(s, s.n), after = callAt(s, s.n + 1), diff = changes(s, now, next), names = {};
      now.forEach(function (id, i) { names[SPOTS[i]] = nameOf(s, id); });
      var bench = s.players.filter(function (p) { return p.here && now.indexOf(p.id) < 0; });
      var h = turns(s, s.g + 1), out = s.players.filter(function (p) { return !p.here; });
      var wrong = now.map(function (id, i) {
        var p = s.players.find(function (o) { return o.id === id; });
        return p && p.spots.length && p.spots.indexOf(SPOTS[i]) < 0 ? p.name + ' at ' + SPOTS[i] : '';
      }).filter(Boolean);
      function chip(id, spot, note) {
        return '<button type="button" class="chip" data-pick="' + (spot || '') + ':' + (id || '') + '" aria-pressed="' + (picked === (spot || '') + ':' + (id || '')) + '">' +
          (spot ? '<b>' + spot + '</b> ' : '') + esc(id ? nameOf(s, id) : 'Open') + (note ? ' <small>' + note + '</small>' : '') + '</button>';
      }

      el.innerHTML = '<div class="page-head"><h1>Rotation</h1><button type="button" class="btn small" id="send">Share</button><a class="btn small" href="#/rotate/setup">Set up</a></div>' +
        '<section class="clock-card now-card"><p>Rep ' + (s.n + 1) + ', lineup ' + (s.g + 1) + '</p><h2 id="now-call">' + esc(call ? call.name : 'Your call') + '</h2><p class="now-names">' + now.map(function (id, i) { return '<span><b>' + SPOTS[i] + '</b> ' + esc(nameOf(s, id)) + '</span>'; }).join(' ') + '</p></section>' +
        '<section class="panel deck' + (left ? '' : ' hot') + '" id="deck"><p class="deck-top"><b>' + (left ? 'Players change in ' + (left + 1) + ' reps' : 'CHANGE AFTER THIS REP') + '</b></p>' +
        (diff.list.length ? '<ul>' + diff.list.map(function (d) {
          return '<li class="' + d.kind + '"><b>' + d.spot + '</b> <strong>' + esc(d.name) + '</strong> ' + esc(d.text) + '</li>';
        }).join('') + '</ul>' + (diff.off.length && diff.list.some(function (d) { return d.kind === 'move'; }) ? '<p class="muted">Coming off: ' + esc(diff.off.join(', ')) + '</p>' : '') : '<p>Same players stay on.</p>') +
        '<p class="next-call">Next play: <b>' + esc(after ? after.name : 'Your call') + '</b></p></section>' +
        (call && call.play ? '<div class="field-wrap" id="spots">' + FP.drawPlay(call.play, { names: names }) + '</div>' : '') +
        '<div class="controls two"><button type="button" class="btn big" id="back"' + (s.n ? '' : ' disabled') + '>Back</button><button type="button" class="btn primary big" id="next">Next rep</button></div>' +
        (wrong.length ? '<p class="warn">Playing outside their spots: ' + esc(wrong.join(', ')) + '. Not enough players here for those spots.</p>' : '') +
        '<h2>On the field</h2><p class="muted">To swap two players, tap one and then the other.</p><div class="chips">' + now.map(function (id, i) { return chip(id, SPOTS[i]); }).join('') + '</div>' +
        '<h2>Waiting</h2><div class="chips">' + (bench.map(function (p) { return chip(p.id, '', (function (n) { return n + (n === 1 ? ' turn' : ' turns'); })(h[p.id].played - p.credit)); }).join('') || '<p>Nobody. Everyone here is on the field.</p>') + '</div>' +
        (out.length ? '<p class="muted">Not here: ' + esc(out.map(function (p) { return p.name; }).join(', ')) + '</p>' : '') +
        '<details class="panel"><summary>Next ' + (AHEAD - 1) + ' lineups</summary><div class="table-scroll"><table class="sheet-table"><thead><tr><th>Spot</th>' +
        s.groups.slice(s.g, s.g + AHEAD).map(function (g, i) { return '<th>' + (i ? s.g + i + 1 : 'Now') + '</th>'; }).join('') + '</tr></thead><tbody>' +
        SPOTS.map(function (spot, k) {
          return '<tr><th>' + spot + '</th>' + s.groups.slice(s.g, s.g + AHEAD).map(function (g) { return '<td>' + esc(g[k] ? nameOf(s, g[k]) : 'Open') + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table></div></details>' +
        (call && call.id ? '<a class="btn wide" href="#/play/' + esc(call.id) + '/' + call.v + '">Watch this play</a>' : '');
    }

    function swap(a, b) {
      var now = s.groups[s.g], pa = a.split(':'), pb = b.split(':');
      if (!pa[0] && !pb[0]) return false; /* both are waiting */
      if (pa[0]) now[SPOTS.indexOf(pa[0])] = pb[1] || null;
      if (pb[0]) now[SPOTS.indexOf(pb[0])] = pa[1] || null;
      s.groups = s.groups.slice(0, s.g + 1);
      FP.fillRotation(s, s.g + AHEAD);
      return true;
    }

    el.onclick = function (e) {
      var t = e.target.closest('#next,#back,#send,[data-pick]');
      if (!t) return;
      if (t.id === 'send') { shareLineup(s); return; }
      if (t.dataset.pick !== undefined) {
        if (picked === null) picked = t.dataset.pick;
        else {
          if (picked !== t.dataset.pick && swap(picked, t.dataset.pick)) { save(); FP.toast('Swapped. Later lineups were updated.'); }
          picked = null;
        }
        draw();
        return;
      }
      picked = null;
      step(s, t.id === 'next' ? 1 : -1);
      save();
      draw();
      window.scrollTo(0, 0);
      var again = el.querySelector('#' + t.id);
      if (again && !again.disabled) again.focus({ preventScroll: true });
    };
    draw();
    return { leave: sleep };
  };

  /* ---------- setup screen ---------- */
  function setup(el) {
    var s = get();
    function changed() { replan(s); save(); }

    function list() {
      var here = s.players.filter(function (p) { return p.here; }).length;
      el.querySelector('#count').textContent = !s.players.length ? 'No players yet.' : here + ' of ' + s.players.length + ' here today.' + (here < 7 ? ' With fewer than 7, some spots stay open.' : '');
      el.querySelector('#roster').innerHTML = s.players.map(function (p) {
        return '<li><label class="check"><input type="checkbox" data-here="' + p.id + '"' + (p.here ? ' checked' : '') + '><span>' + esc(p.name) + '</span></label>' +
          '<button type="button" class="btn small" data-player="' + p.id + '" aria-label="Spots for ' + esc(p.name) + '">' + (p.spots.length ? p.spots.join(', ') : 'Any spot') + '</button></li>';
      }).join('');
      el.querySelector('#go').hidden = !s.players.length;
    }

    el.innerHTML = '<div class="page-head"><h1>Set up rotation</h1></div>' +
      '<section class="panel"><h2>Players</h2><p id="count"></p><ul class="roster" id="roster"></ul>' +
      '<label class="field-row"><span>Add players</span><textarea id="names" rows="3" placeholder="One name per line"></textarea></label>' +
      '<button type="button" class="btn wide" id="add">Add players</button>' +
      '<p class="muted">First names are enough. They stay on this phone unless you share the lineup or export a backup. Uncheck anyone who is not here. Tap "Any spot" to pick the positions a player can play.</p></section>' +
      '<section class="panel"><h2>How it rotates</h2>' +
      '<label class="field-row"><span>Change players every</span><select id="reps">' + [1, 2, 3, 4, 5, 6, 8, 10].concat(s.reps).filter(function (n, i, a) { return a.indexOf(n) === i; }).sort(function (a, b) { return a - b; }).map(function (n) {
        return '<option value="' + n + '"' + (n === s.reps ? ' selected' : '') + '>' + n + (n === 1 ? ' rep' : ' reps') + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field-row"><span>Players who stay on</span><select id="move"><option value="">Keep the same spot</option><option value="1"' + (s.move ? ' selected' : '') + '>Move to a new spot</option></select></label></section>' +
      '<section class="panel"><h2>Plays to run</h2><p class="muted">One play per rep, in this order, then back to the top.</p>' + FP.store.plays().map(function (play) {
        var labels = FP.versionLabels(play);
        function on(v) { return s.calls.some(function (c) { return c.id === play.id && c.v === v; }); }
        return '<fieldset class="calls"><legend>' + esc(play.name) + '</legend>' + labels.map(function (l, v) {
          return '<label class="check"><input type="checkbox" data-call="' + esc(play.id) + '" data-v="' + v + '"' + (on(v) ? ' checked' : '') + '><span>' + esc(l === 'Base' ? (labels.length > 1 ? 'No tag' : 'Run it') : l) + '</span></label>';
        }).join('') + '</fieldset>';
      }).join('') + '</section>' +
      '<div class="stack" id="go"><a class="btn primary wide" href="#/rotate">Go to rotation</a>' +
      (s.n ? '<button type="button" class="btn wide" id="restart">Start over from rep 1</button>' : '') +
      '</div>';
    list();

    function add() {
      var box = el.querySelector('#names'), added = 0;
      var low = turns(s, s.g), marks = s.players.filter(function (p) { return p.here; }).map(function (p) { return low[p.id].played; });
      box.value.split(/[\n,;]+/).forEach(function (raw) {
        var name = raw.trim().slice(0, 16);
        if (!name || s.players.length >= MAX) return;
        var n = 1;
        while (s.players.some(function (p) { return p.id === 'p' + n; })) n++;
        /* Someone who joins late starts level with the others, so they do not play every rep to catch up. */
        s.players.push({ id: 'p' + n, name: name, here: true, spots: [], credit: marks.length && s.n ? Math.min.apply(null, marks) : 0 });
        added += 1;
      });
      if (!added) { FP.toast(s.players.length >= MAX ? 'The roster is full at ' + MAX + ' players.' : 'Type a name first.'); return; }
      box.value = '';
      changed(); list();
      FP.toast(added === 1 ? '1 player added' : added + ' players added');
    }

    function edit(id) {
      var p = s.players.find(function (o) { return o.id === id; });
      FP.sheet('<h2>' + esc(p.name) + '</h2><label class="field-row"><span>Name</span><input type="text" id="p-name" maxlength="16" autocomplete="off" value="' + esc(p.name) + '"></label>' +
        '<p>Spots this player can play. Leave all of them off for any spot.</p><div class="chips" id="p-spots">' + SPOTS.map(function (spot) {
          return '<button type="button" class="chip" data-spot="' + spot + '" aria-pressed="' + (p.spots.indexOf(spot) >= 0) + '"><b>' + spot + '</b></button>';
        }).join('') + '</div><div class="stack"><button type="button" class="btn primary wide" data-close="save">Save</button><button type="button" class="btn danger wide" data-close="remove">Remove from roster</button></div>', p.name)
        .then(function (r) {
          if (r === 'save') {
            p.name = document.getElementById('p-name').value.trim().slice(0, 16) || p.name;
            p.spots = Array.prototype.filter.call(document.querySelectorAll('#p-spots [aria-pressed="true"]'), function () { return true; }).map(function (b) { return b.dataset.spot; });
          } else if (r === 'remove') {
            s.players = s.players.filter(function (o) { return o !== p; });
          } else return;
          changed(); list();
        });
      document.getElementById('p-spots').onclick = function (e) {
        var b = e.target.closest('[data-spot]');
        if (b) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
      };
    }

    el.onclick = function (e) {
      var t = e.target.closest('#add,#restart,[data-player]');
      if (!t) return;
      if (t.id === 'add') add();
      else if (t.dataset.player) edit(t.dataset.player);
      else FP.confirm('Start over?', 'This goes back to rep 1 and clears the turn counts. Your roster and plays stay.', 'Start over', true).then(function (ok) {
        if (!ok) return;
        s.g = s.r = s.n = 0;
        s.players.forEach(function (p) { p.credit = 0; });
        changed();
        location.hash = '#/rotate';
      });
    };
    el.onchange = function (e) {
      var t = e.target;
      if (t.dataset.here) {
        var p = s.players.find(function (o) { return o.id === t.dataset.here; });
        p.here = t.checked;
        if (p.here && s.n) {
          var h = turns(s, s.g + 1), others = s.players.filter(function (o) { return o.here && o !== p; }).map(function (o) { return h[o.id].played; });
          if (others.length) p.credit += Math.max(0, Math.min.apply(null, others) - h[p.id].played);
        }
        changed(); list();
      } else if (t.id === 'reps') { s.reps = Number(t.value); s.r = Math.min(s.r, s.reps - 1); changed(); }
      else if (t.id === 'move') { s.move = t.value === '1'; changed(); }
      else if (t.dataset.call) {
        s.calls = Array.prototype.map.call(el.querySelectorAll('[data-call]:checked'), function (b) { return { id: b.dataset.call, v: Number(b.dataset.v) }; });
        save();
      }
    };
    return null;
  }

  /* ---------- sharing ---------- */
  /* Everything is in the link after the "#", which is never sent to a server. Both phones use the
     same math, so they show the same lineups as long as each coach taps Next rep. */
  FP.encodeLineup = function (s) {
    var ids = s.players.map(function (p) { return p.id; });
    return FP.toText([2, s.reps, s.move ? 1 : 0, s.g, s.r, s.n,
      s.players.map(function (p) { return [p.name, p.here ? 1 : 0, p.credit, p.spots.reduce(function (m, x) { return m | (1 << SPOTS.indexOf(x)); }, 0)]; }),
      s.groups.slice(0, s.g + 1).map(function (g) { return g.map(function (id) { var i = ids.indexOf(id); return i < 0 ? '-' : i.toString(36); }).join(''); }).join(''),
      s.calls.map(function (c) { return c.id.indexOf('play-') === 0 ? [c.id, c.v, c.name] : [c.id, c.v]; })]);
  };
  FP.decodeLineup = function (code) {
    try {
      var d = FP.fromText(String(code || ''));
      if (!Array.isArray(d) || d[0] !== 2 || !Array.isArray(d[6]) || !d[6].length || typeof d[7] !== 'string' || !Array.isArray(d[8])) return null;
      var players = d[6].map(function (p, i) {
        return { id: 'p' + (i + 1), name: p[0], here: p[1] === 1, credit: p[2], spots: SPOTS.filter(function (x, k) { return p[3] & (1 << k); }) };
      });
      var groups = (d[7].match(/.{7}/g) || []).map(function (g) {
        return g.split('').map(function (ch) { return ch === '-' ? null : 'p' + (parseInt(ch, 36) + 1); });
      });
      if (groups.length !== d[3] + 1) return null;
      var s = FP.cleanRotation({
        players: players, groups: groups, reps: d[1], move: d[2] === 1, g: d[3], r: d[4], n: d[5],
        calls: d[8].map(function (c) { return { id: c[0], v: c[1], name: c[2] }; })
      });
      return s.players.length === players.length ? s : null;
    } catch (e) { return null; }
  };

  function shareLineup(s) {
    if (location.protocol === 'file:') { FP.toast('Sharing needs the app to be on a web address.'); return; }
    FP.shareSheet({
      title: 'Share lineup', link: location.href.split('#')[0] + '#/lineup/' + FP.encodeLineup(s),
      tip: 'Other coaches point their phone camera at this code, open the link and tap Use this lineup.',
      after: 'Each phone moves on when that coach taps Next rep. If you swap players or change who is here, share again. The link holds your players\' names, so send it only to your coaches.'
    });
  }

  FP.views.lineup = function (el, code) {
    var got = FP.decodeLineup(code);
    if (!got) {
      el.innerHTML = '<h1>That lineup link did not work</h1><p>It may have been cut off. Ask the coach to share the lineup again.</p><a class="btn primary wide" href="#/rotate">Go to rotation</a>';
      return null;
    }
    var mine = get();
    el.innerHTML = '<h1>Shared lineup</h1><section class="clock-card now-card"><p>Rep ' + (got.n + 1) + ', ' + got.players.length + ' players</p><h2>' + esc((callAt(got, got.n) || { name: 'Your call' }).name) + '</h2></section>' +
      (mine.players.length ? '<p class="warn">This replaces the roster and rotation already on this phone (' + mine.players.length + ' players).</p>' : '') +
      '<div class="stack"><button type="button" class="btn primary huge" id="use">Use this lineup</button><a class="btn wide" href="#/rotate">Not now</a></div>';
    el.onclick = function (e) {
      if (e.target.id === 'use' && FP.setRotation(got)) location.replace('#/rotate');
    };
    return null;
  };
})(window.FP);
