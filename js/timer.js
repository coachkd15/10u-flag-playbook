/* Practice timer. It runs off the clock time, so a locked phone does not make it drift. */
(function (FP) {
  'use strict';
  FP.views = FP.views || {};
  var esc = FP.esc, store = FP.store;

  /* ---------- session ---------- */
  function fromPlan(plan) {
    var blocks = plan.blocks.map(function (b) { return { name: b.name, notes: b.notes, total: b.min * 60 }; });
    return { planName: plan.name, blocks: blocks, idx: 0, remaining: blocks[0].total, running: false, endAt: 0, started: false, expired: false, done: false };
  }
  function restore(raw) {
    if (!raw || !Array.isArray(raw.blocks) || !raw.blocks.length) return null;
    var ok = raw.blocks.every(function (b) { return b && typeof b.name === 'string' && b.total > 0; });
    if (!ok || !raw.blocks[raw.idx] || typeof raw.remaining !== 'number' || (raw.running && !(raw.endAt > 0))) return null;
    return raw;
  }
  var root = null;
  var s = restore(store.read('session')) || fromPlan(store.plans()[0]);
  function save() { store.write('session', s); }
  /* A rescan can open the app in a second tab, so take the newest saved timer before acting. */
  function reload() {
    var saved = restore(store.read('session'));
    if (saved && JSON.stringify(saved) !== JSON.stringify(s)) { s = saved; if (root) drawAll(); }
  }
  function left() { return s.running ? Math.max(0, (s.endAt - Date.now()) / 1000) : s.remaining; }
  function run(seconds) { s.remaining = seconds; s.endAt = Date.now() + seconds * 1000; s.running = true; s.started = true; s.expired = false; }

  /* ---------- sound, flash, screen ---------- */
  var audio = null, wake = null;
  function unlockAudio() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      if (!audio) audio = new Ctx();
      if (audio.state !== 'running') audio.resume().catch(function () { /* needs another tap */ });
    } catch (e) { audio = null; }
  }
  FP.beep = function () {
    unlockAudio();
    if (!audio) return;
    [0, 0.3, 0.6].forEach(function (offset, i) {
      var osc = audio.createOscillator(), gain = audio.createGain(), at = audio.currentTime + 0.02 + offset;
      osc.type = 'square';
      osc.frequency.value = i === 2 ? 1320 : 990;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.5, at + 0.015);
      gain.gain.setValueAtTime(0.5, at + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.24);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + 0.26);
    });
  };
  document.addEventListener('pointerup', function () { if (s.running || audio) unlockAudio(); });

  function alarm(next) {
    if (store.settings.sound) FP.beep();
    if (navigator.vibrate) navigator.vibrate([250, 120, 250]);
    var f = document.getElementById('flash');
    document.getElementById('flash-next').textContent = next;
    f.classList.remove('on');
    void f.offsetWidth; /* restart the CSS animation */
    f.classList.add('on');
  }

  function keepAwake() {
    if (!('wakeLock' in navigator)) return;
    if (s.running && !wake && document.visibilityState === 'visible') {
      wake = navigator.wakeLock.request('screen').then(function (lock) {
        lock.addEventListener('release', function () { wake = null; });
        if (!s.running) lock.release();
        return lock;
      }).catch(function () { wake = null; });
    } else if (!s.running && wake) {
      wake.then(function (lock) { if (lock) lock.release(); });
    }
  }

  /* ---------- actions ---------- */
  var actions = {
    startPause: function () {
      unlockAudio();
      if (s.done) { s.idx = 0; s.done = false; run(s.blocks[0].total); }
      else if (s.running) { s.remaining = left(); s.running = false; }
      else if (s.expired) { go(s.idx + 1, true); return; }
      else run(s.remaining);
      changed();
    },
    next: function () { unlockAudio(); go(s.idx + 1, s.running || s.expired); },
    prev: function () { if (s.idx > 0) go(s.idx - 1, s.running); },
    addMinute: function () {
      if (s.done) return;
      s.blocks[s.idx].total += 60;
      if (s.running) s.endAt += 60000;
      else if (s.expired) run(60);
      else s.remaining += 60;
      changed();
    },
    reset: function () {
      FP.confirm('Restart this practice?', 'The timer goes back to the first block.', 'Restart practice', true).then(function (ok) {
        if (!ok) return;
        s.idx = 0; s.running = s.started = s.expired = s.done = false;
        s.remaining = s.blocks[0].total;
        changed();
      });
    }
  };
  function finish() { s.done = true; s.running = false; s.expired = false; s.remaining = 0; }
  function go(i, running) {
    if (i >= s.blocks.length) finish();
    else {
      s.idx = i; s.done = false; s.expired = false;
      if (running) run(s.blocks[i].total);
      else { s.running = false; s.remaining = s.blocks[i].total; }
    }
    changed();
  }

  FP.loadPractice = function (plan) {
    var load = function () { s = fromPlan(plan); changed(); location.hash = '#/timer'; };
    if (!s.started || s.done) { load(); return; }
    FP.confirm('Replace the current practice?', '"' + s.planName + '" is in progress. Loading "' + plan.name + '" resets the timer.', 'Load new practice', true)
      .then(function (ok) { if (ok) load(); });
  };

  function tick() {
    if (s.running && Date.now() >= s.endAt) reload();
    if (s.running && Date.now() >= s.endAt) {
      if (store.settings.autoNext) {
        /* Catches up through several blocks if the phone was asleep. */
        while (Date.now() >= s.endAt && s.idx < s.blocks.length - 1) {
          s.idx += 1;
          s.endAt += s.blocks[s.idx].total * 1000;
        }
        if (Date.now() >= s.endAt) { finish(); alarm('Practice complete'); }
        else alarm('Next: ' + s.blocks[s.idx].name);
      } else if (s.idx === s.blocks.length - 1) { finish(); alarm('Practice complete'); }
      else { s.running = false; s.remaining = 0; s.expired = true; alarm('Up next: ' + s.blocks[s.idx + 1].name); }
      changed();
    } else paint();
  }

  /* ---------- drawing ---------- */
  function changed() {
    save();
    keepAwake();
    if (root) drawAll();
    paint();
    if (FP.onTimerChange) FP.onTimerChange();
  }

  FP.timerSession = function () { return Object.assign(FP.clone(s), { remaining: left() }); };
  FP.adoptTimer = function (next) { unlockAudio(); s = next; changed(); };

  function paint() {
    var chip = document.getElementById('mini-timer'), now = FP.clock(left());
    chip.hidden = !!root || !s.started || s.done;
    chip.textContent = s.expired ? 'TIME!' : now;
    chip.setAttribute('aria-label', 'Practice timer ' + now);
    chip.classList.toggle('paused', !s.running);
    if (!root) return;
    var digits = root.querySelector('#digits');
    if (digits.textContent !== now) digits.textContent = now;
    var total = s.blocks[s.idx].total;
    root.querySelector('#bar').style.transform = 'scaleX(' + (s.done ? 1 : FP.clamp(1 - left() / total, 0, 1)).toFixed(4) + ')';
    root.querySelector('#clock-card').classList.toggle('low', s.running && left() <= 30);
    var rest = left();
    for (var i = s.idx + 1; i < s.blocks.length; i++) rest += s.blocks[i].total;
    var ends = new Date(Date.now() + rest * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    var line = s.done ? 'Great work today.' : FP.clock(rest) + ' left in practice' + (s.running ? ', ends ' + ends : '');
    var restEl = root.querySelector('#rest');
    if (restEl.textContent !== line) restEl.textContent = line;
  }

  function drawAll() {
    var b = s.blocks[s.idx], q = function (sel) { return root.querySelector(sel); };
    q('#plan-name').textContent = s.planName;
    q('#step').textContent = s.done ? 'Finished' : 'Block ' + (s.idx + 1) + ' of ' + s.blocks.length;
    q('#block-name').textContent = s.done ? 'Practice complete' : b.name;
    q('#notes').textContent = s.done ? '' : b.notes;
    q('#clock-card').classList.toggle('expired', s.expired);
    q('#sp').textContent = s.done ? 'Start again' : s.running ? 'Pause' : s.expired ? 'Start next block' : s.started ? 'Resume' : 'Start';
    q('#sp').classList.toggle('running', s.running);
    q('#next').textContent = s.idx === s.blocks.length - 1 ? 'Finish' : 'Next block';
    q('#next').disabled = s.done;
    q('#plus').disabled = s.done;
    q('#share').disabled = s.done;
    q('#prev').disabled = s.idx === 0 || s.done;
    q('#blocks').innerHTML = s.blocks.map(function (o, i) {
      var state = s.done || i < s.idx ? 'past' : i === s.idx ? 'now' : '';
      return '<li><button type="button" class="block-row ' + state + '" data-jump="' + i + '"' + (state === 'now' ? ' aria-current="step"' : '') + '><span>' +
        esc(o.name) + '</span><b>' + FP.clock(o.total) + '</b></button></li>';
    }).join('');
  }

  FP.views.timer = function (el) {
    root = el;
    el.innerHTML = '<div class="timer-screen"><p class="plan-line"><span id="plan-name"></span><a href="#/plan">Change plan</a></p>' +
      '<section class="clock-card" id="clock-card"><p id="step"></p><h1 id="block-name"></h1><div id="digits" role="timer"></div>' +
      '<div class="track"><i id="bar"></i></div><p id="rest"></p></section>' +
      '<div class="timer-buttons"><button type="button" class="btn primary huge" id="sp"></button>' +
      '<button type="button" class="btn huge2" id="plus">+1 min</button><button type="button" class="btn huge2 blue" id="next"></button></div></div>' +
      '<div class="stack"><button type="button" class="btn wide" id="share">Share timer with coaches</button></div>' +
      '<section class="panel"><h2>Coaching notes</h2><p class="pre" id="notes"></p></section>' +
      '<section class="panel"><h2>Practice script</h2><ol class="block-list" id="blocks"></ol>' +
      '<div class="pair"><button type="button" class="btn" id="prev">Previous block</button><button type="button" class="btn" id="reset">Restart practice</button></div></section>' +
      '<section class="panel"><label class="check"><input type="checkbox" id="opt-sound"' + (store.settings.sound ? ' checked' : '') + '><span>Beep at 0:00</span></label>' +
      '<label class="check"><input type="checkbox" id="opt-auto"' + (store.settings.autoNext ? ' checked' : '') + '><span>Start the next block automatically</span></label>' +
      '<button type="button" class="btn wide" id="test">Test beep and flash</button></section>';

    el.onclick = function (e) {
      var t = e.target.closest('button');
      if (!t) return;
      if (t.id === 'sp') actions.startPause();
      else if (t.id === 'next') actions.next();
      else if (t.id === 'plus') actions.addMinute();
      else if (t.id === 'prev') actions.prev();
      else if (t.id === 'reset') actions.reset();
      else if (t.id === 'share') { unlockAudio(); FP.openShare(); }
      else if (t.id === 'test') { FP.beep(); var on = store.settings.sound; store.settings.sound = false; alarm('This is a test'); store.settings.sound = on; }
      else if (t.dataset.jump) {
        var i = Number(t.dataset.jump);
        if (i === s.idx && !s.done) return;
        FP.confirm('Jump to ' + s.blocks[i].name + '?', 'That block starts from its full time.', 'Jump to block').then(function (ok) { if (ok) go(i, s.running); });
      }
    };
    el.onchange = function (e) {
      if (e.target.id === 'opt-sound') store.settings.sound = e.target.checked;
      if (e.target.id === 'opt-auto') store.settings.autoNext = e.target.checked;
      store.saveSettings();
    };
    drawAll();
    paint();
    return { leave: function () { root = null; } };
  };

  FP.startTimerLoop = function () {
    setInterval(tick, 200);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') { reload(); tick(); keepAwake(); }
    });
    window.addEventListener('storage', function (e) { if (e.key === 'fp10u.session') { reload(); keepAwake(); paint(); } });
    tick();
    keepAwake();
  };
})(window.FP);
