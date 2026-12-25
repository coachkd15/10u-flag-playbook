/* Play list and the single-play view. */
(function (FP) {
  'use strict';
  FP.views = FP.views || {};
  var esc = FP.esc;
  var speed = 1; /* kept while the app is open */

  /* Two or three versions get buttons. The full tag list gets the phone's own picker. */
  FP.versionPicker = function (labels) {
    if (labels.length < 2) return '';
    if (labels.length <= 3) {
      return '<div class="segment" role="group" aria-label="Version">' + labels.map(function (l, i) {
        return '<button type="button" data-version="' + i + '">' + esc(l) + '</button>';
      }).join('') + '</div>';
    }
    return '<label class="tag-pick"><span>Backfield tag</span><select id="version">' + labels.map(function (l, i) {
      return '<option value="' + i + '">' + esc(l === 'Base' ? 'No tag' : l) + '</option>';
    }).join('') + '</select></label>';
  };
  FP.showVersion = function (el, version) {
    var pick = el.querySelector('#version');
    if (pick) pick.value = String(version);
    el.querySelectorAll('[data-version]').forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.version) === version)); });
  };

  FP.views.plays = function (el) {
    el.innerHTML = '<div class="page-head"><h1>10U Plays</h1><a class="btn small primary" href="#/edit/new">Add play</a></div>' +
      '<div class="play-grid">' + FP.store.plays().map(function (p) {
        var tag = p.goalLine ? 'Goal line: ' + FP.versionLabels(p).join(', ') : FP.isReverse(p.action) ? 'F throws or runs, no tags' : p.versions.length ? 'All backfield tags' : 'Pass';
        return '<a class="play-card" href="#/play/' + esc(p.id) + '">' + FP.drawPlay(p, { mini: true }) +
          '<span class="play-card-text"><strong>' + esc(p.name) + '</strong><small>' + esc(tag) + '</small></span></a>';
      }).join('') + '</div>';
  };

  function list(title, items) {
    if (!items.length) return '';
    return '<h3>' + title + '</h3><ul>' + items.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>';
  }

  /* Sideline coaches take the receivers whose routes finish on their side. */
  function playersFor(play, key) {
    return play.players.filter(function (q) {
      var backfield = q.id === 'QB' || q.id === 'C' || q.id === 'F';
      if (key === 'kd') return backfield;
      var r = FP.routeOf(q), end = r[r.length - 1];
      return !backfield && (key === 'left' ? end.x < 15 : end.x >= 15);
    });
  }

  function openCoach(play, key) {
    var c = play.coaches[key];
    var who = playersFor(play, key).map(function (q) {
      return '<li><b>' + q.id + '</b> ' + esc(q.routeName || 'Route') + '</li>';
    }).join('');
    var empty = !c.watch.length && !c.cues.length && !c.mistakes.length;
    FP.sheet('<p class="sheet-play">' + esc(play.call) + '</p><h2>' + FP.COACH_NAMES[key] + '</h2>' +
      '<p class="muted">' + FP.COACH_JOBS[key] + '</p><ul class="who">' + who + '</ul>' +
      list('Watch for', c.watch) +
      (c.cues.length ? '<h3>Say this</h3><ul class="say">' + c.cues.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>' : '') +
      list('Common 10U mistakes and fixes', c.mistakes) +
      (empty ? '<p>No cues saved for this coach yet. Add them with Edit Play.</p>' : '') +
      '<button type="button" class="btn primary wide" data-close="">Done</button>', FP.COACH_NAMES[key]);
  }

  FP.views.play = function (el, id) {
    var base = FP.store.play(id);
    if (!base) {
      el.innerHTML = '<h1>Play not found</h1><p>It may have been deleted.</p><a class="btn primary" href="#/plays">Back to plays</a>';
      return null;
    }
    var version = 0, throwTo = null, scramble = false, anim = null, play = base, labels = FP.versionLabels(base);

    el.innerHTML = '<div class="page-head"><a class="btn small" href="#/plays">All plays</a><h1 id="call"></h1></div>' +
      FP.versionPicker(labels) +
      '<div class="field-wrap" id="field"></div>' +
      '<p class="caption" id="caption"></p>' +
      '<div class="controls"><button type="button" class="btn primary big" id="pp">Play</button>' +
      '<button type="button" class="btn big" id="replay">Replay</button>' +
      '<div class="segment tight" role="group" aria-label="Speed"><button type="button" data-speed="0.5">0.5x</button><button type="button" data-speed="1">1x</button></div></div>' +
      '<button type="button" class="btn wide toggle" id="scr"></button>' +
      '<h2>Coach stations</h2><div class="coach-row">' +
      '<button type="button" class="coach-btn" data-coach="left"><b>Left</b><small>Sideline</small></button>' +
      '<button type="button" class="coach-btn" data-coach="kd"><b>Coach KD</b><small>Backfield</small></button>' +
      '<button type="button" class="coach-btn" data-coach="right"><b>Right</b><small>Sideline</small></button></div>' +
      '<div id="info"></div>' +
      '<div class="stack"><a class="btn wide" href="#/edit/' + esc(base.id) + '">Edit play</a></div>';

    var pp = el.querySelector('#pp'), cap = el.querySelector('#caption'), scr = el.querySelector('#scr');

    function draw() {
      if (anim) anim.stop();
      play = Object.assign({}, FP.resolvePlay(base, version), { call: FP.callFor(base, version) });
      if (throwTo) play.reads = [throwTo].concat(base.reads.filter(function (r) { return r !== throwTo; }));
      el.querySelector('#call').textContent = play.call;
      var noScramble = FP.isRun(play.action);
      var show = scramble && !noScramble;
      el.querySelector('#field').innerHTML = FP.drawPlay(play, { scramble: show });
      anim = FP.createAnimator(el.querySelector('#field svg'), play, show, speed, function (state, text) {
        pp.textContent = state === 'playing' ? 'Pause' : 'Play';
        if (cap.textContent !== text) cap.textContent = text;
      });
      FP.showVersion(el, version);
      el.querySelectorAll('[data-speed]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === speed));
      });
      scr.setAttribute('aria-pressed', String(show));
      scr.disabled = noScramble;
      scr.textContent = noScramble ? 'Scramble rules: pass plays only' : 'Scramble rules: ' + (show ? 'ON' : 'OFF');
      info(show);
    }

    function info(show) {
      var find = function (pid) { return play.players.find(function (q) { return q.id === pid; }); };
      el.querySelector('#info').innerHTML =
        (show ? '<section class="panel"><h2>Scramble rules</h2>' + '<dl class="rules">' + FP.SCRAMBLE_RULES.map(function (r) {
          return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>';
        }).join('') + '</dl><h3>On this play</h3><p class="muted">F is the new QB, on the ' + (FP.scrambles(play).F.path[1].x >= 15 ? 'right' : 'left') + '.</p><ul class="who">' + play.players.map(function (q) {
          var r = FP.scrambles(play)[q.id].rule;
          return r && q.id !== 'F' ? '<li><b>' + q.id + '</b> ' + r + '</li>' : '';
        }).join('') + '</ul></section>' : '') +
        '<section class="panel">' + (play.summary ? '<p>' + esc(play.summary) + '</p>' : '') +
        (FP.isRun(play.action) ? '<p><b>Ball goes to F.</b></p>' : '<h3>Reads</h3><p class="muted">Tap a receiver to see the throw go there.</p><div class="read-list">' + base.reads.map(function (r, i) {
          return '<button type="button" class="btn" data-throw="' + r + '" aria-pressed="' + (r === play.reads[0]) + '"><b>' + (i + 1) + '. ' + r + '</b> ' + esc(find(r).routeName || 'Route') + '</button>';
        }).join('') + '</div>') +
        (play.notes ? '<h3>Notes</h3><p class="pre">' + esc(play.notes) + '</p>' : '') + '</section>' +
        (base.versions.length > 2 ? '<section class="panel"><h2>Backfield tags</h2><dl class="rules">' + FP.TAG_HELP.map(function (r) {
          return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>';
        }).join('') + '</dl></section>' : '');
    }

    el.onclick = function (e) {
      var t = e.target.closest('[data-coach],[data-version],[data-throw],[data-speed],#pp,#replay,#scr');
      if (!t) return;
      if (t.dataset.coach) { anim.pause(); openCoach(play, t.dataset.coach); }
      else if (t.dataset.version) { version = Number(t.dataset.version); draw(); }
      else if (t.dataset.throw) { throwTo = t.dataset.throw; draw(); el.querySelector('#field').scrollIntoView({ block: 'center' }); anim.play(); }
      else if (t.dataset.speed) {
        speed = Number(t.dataset.speed);
        anim.setSpeed(speed);
        el.querySelectorAll('[data-speed]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === t)); });
      }
      else if (t.id === 'pp') anim.toggle();
      else if (t.id === 'replay') anim.replay();
      else if (t.id === 'scr') { scramble = !scramble; draw(); }
    };
    el.onchange = function (e) {
      if (e.target.id === 'version') { version = Number(e.target.value); draw(); }
    };
    el.onkeydown = function (e) {
      var b = e.target.closest('.coach-badge');
      if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); anim.pause(); openCoach(play, b.dataset.coach); }
    };
    draw();
    return { leave: function () { anim.stop(); } };
  };
})(window.FP);
