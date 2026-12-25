/* Play list and the single-play view. */
(function (FP) {
  'use strict';
  FP.views = FP.views || {};
  var esc = FP.esc;
  var TYPES = { pass: 'Pass', give: 'Run', fake: 'Fake + pass' };
  var speed = 1; /* kept while the app is open */

  FP.views.plays = function (el) {
    el.innerHTML = '<div class="page-head"><h1>10U Plays</h1><a class="btn small primary" href="#/edit/new">Add play</a></div>' +
      '<div class="play-grid">' + FP.store.plays().map(function (p) {
        var tag = p.goalLine ? 'Red zone' : p.alt && p.alt.action !== p.action ? 'Give or fake' : TYPES[p.action];
        return '<a class="play-card" href="#/play/' + esc(p.id) + '">' + FP.drawPlay(p, { mini: true }) +
          '<span class="play-card-text"><strong>' + esc(p.name) + '</strong><small>' + esc(tag) + '</small></span></a>';
      }).join('') + '</div>';
  };

  function list(title, items) {
    if (!items.length) return '';
    return '<h3>' + title + '</h3><ul>' + items.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>';
  }

  /* Who a sideline coach has depends on where the receivers actually line up. */
  function playersFor(play, key) {
    return play.players.filter(function (q) {
      if (key === 'kd') return q.id === 'QB' || q.id === 'C' || (q.id === 'F' && Math.abs(q.x - 15) <= 6);
      if (q.id === 'QB' || q.id === 'C') return false;
      return key === 'left' ? q.x < 15 : q.x > 15;
    });
  }

  function openCoach(play, key) {
    var c = play.coaches[key];
    var who = playersFor(play, key).map(function (q) {
      return '<li><b>' + q.id + '</b> ' + esc(q.routeName || 'Route') + '</li>';
    }).join('');
    var empty = !c.watch.length && !c.cues.length && !c.mistakes.length;
    FP.sheet('<p class="sheet-play">' + esc(play.name) + '</p><h2>' + FP.COACH_NAMES[key] + '</h2>' +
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
    var useAlt = false, scramble = false, anim = null, play = base;

    el.innerHTML = '<div class="page-head"><a class="btn small" href="#/plays">All plays</a><h1>' + esc(base.name) + '</h1></div>' +
      (base.alt ? '<div class="segment" role="group" aria-label="Version"><button type="button" data-alt="0">' + esc(base.alt.baseLabel) +
        '</button><button type="button" data-alt="1">' + esc(base.alt.label) + '</button></div>' : '') +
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
      play = FP.resolvePlay(base, useAlt);
      var noScramble = play.action === 'give';
      var show = scramble && !noScramble;
      el.querySelector('#field').innerHTML = FP.drawPlay(play, { scramble: show });
      anim = FP.createAnimator(el.querySelector('#field svg'), play, show, speed, function (state, text) {
        pp.textContent = state === 'playing' ? 'Pause' : 'Play';
        if (cap.textContent !== text) cap.textContent = text;
      });
      el.querySelectorAll('[data-alt]').forEach(function (b) {
        b.setAttribute('aria-pressed', String((b.dataset.alt === '1') === useAlt));
      });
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
        (show ? '<section class="panel"><h2>Scramble rules</h2><dl class="rules">' + FP.SCRAMBLE_RULES.map(function (r) {
          return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>';
        }).join('') + '</dl></section>' : '') +
        '<section class="panel">' + (play.summary ? '<p>' + esc(play.summary) + '</p>' : '') +
        (play.action === 'give' ? '<p><b>Ball goes to F.</b></p>' : '<h3>QB reads</h3><ol class="reads">' + play.reads.map(function (r) {
          return '<li><b>' + r + '</b> ' + esc(find(r).routeName || 'Route') + '</li>';
        }).join('') + '</ol>') +
        (play.notes ? '<h3>Notes</h3><p class="pre">' + esc(play.notes) + '</p>' : '') + '</section>';
    }

    el.onclick = function (e) {
      var t = e.target.closest('[data-coach],[data-alt],[data-speed],#pp,#replay,#scr');
      if (!t) return;
      if (t.dataset.coach) { anim.pause(); openCoach(play, t.dataset.coach); }
      else if (t.dataset.alt) { useAlt = t.dataset.alt === '1'; draw(); }
      else if (t.dataset.speed) {
        speed = Number(t.dataset.speed);
        anim.setSpeed(speed);
        el.querySelectorAll('[data-speed]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === t)); });
      }
      else if (t.id === 'pp') anim.toggle();
      else if (t.id === 'replay') anim.replay();
      else if (t.id === 'scr') { scramble = !scramble; draw(); }
    };
    el.onkeydown = function (e) {
      var b = e.target.closest('.coach-badge');
      if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); anim.pause(); openCoach(play, b.dataset.coach); }
    };
    draw();
    return { leave: function () { anim.stop(); } };
  };
})(window.FP);
