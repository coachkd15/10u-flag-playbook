/* Share the running timer by link or QR code.

   The link carries the whole timer after the "#", so no server sees it. A running timer is
   sent as the clock time its block ends, which is why the phones agree without talking.
   Coaching notes are left out to keep the code easy to scan. */
(function (FP) {
  'use strict';
  FP.views = FP.views || {};
  var esc = FP.esc, VERSION = 1, MAX_QR = 1300, HOUR = 3600;

  function toText(obj) {
    var bytes = new TextEncoder().encode(JSON.stringify(obj)), s = '';
    bytes.forEach(function (b) { s += String.fromCharCode(b); });
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function fromText(text) {
    var s = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(s, function (c) { return c.charCodeAt(0); })));
  }

  FP.toText = toText;
  FP.fromText = fromText;

  FP.encodeTimer = function (s) {
    return toText([VERSION, s.planName, FP.store.settings.autoNext ? 1 : 0, s.idx, s.running ? 1 : 0,
      s.running ? Math.round(s.endAt / 100) : Math.round(s.remaining), s.expired ? 1 : 0, s.started ? 1 : 0,
      s.blocks.map(function (b) { return [b.name, b.total]; })]);
  };

  function whole(n, lo, hi) { return typeof n === 'number' && Math.floor(n) === n && n >= lo && n <= hi; }

  /* Links come from outside, so every value is checked. Returns null if anything is off. */
  FP.decodeTimer = function (text) {
    var d;
    try { d = fromText(String(text || '')); } catch (e) { return null; }
    if (!Array.isArray(d) || d[0] !== VERSION || typeof d[1] !== 'string' || !Array.isArray(d[8])) return null;
    var list = d[8];
    var ok = list.length >= 1 && list.length <= 40 && list.every(function (b) {
      return Array.isArray(b) && typeof b[0] === 'string' && whole(b[1], 1, 10 * HOUR);
    });
    if (!ok || !whole(d[3], 0, list.length - 1)) return null;
    var running = d[4] === 1;
    if (running ? !whole(d[5], 1e10, 1e11) : !whole(d[5], 0, 10 * HOUR)) return null;
    return {
      auto: d[2] === 1,
      session: {
        planName: d[1].slice(0, 60), idx: d[3], running: running, expired: !running && d[6] === 1,
        started: running || d[7] === 1, done: false,
        endAt: running ? d[5] * 100 : 0, remaining: running ? 0 : d[5],
        blocks: list.map(function (b) { return { name: b[0].slice(0, 60), total: b[1], notes: notesFor(d[1], b[0]) }; })
      }
    };
  };

  /* Notes are not in the link, so use this phone's own notes for a block with the same name. */
  function notesFor(planName, blockName) {
    var plans = FP.store.plans().slice().sort(function (a, b) { return (b.name === planName) - (a.name === planName); });
    for (var i = 0; i < plans.length; i++) {
      var hit = plans[i].blocks.find(function (b) { return b.name === blockName; });
      if (hit) return hit.notes;
    }
    return '';
  }

  /* ---------- sending ---------- */
  function linkFor(s) { return location.href.split('#')[0] + '#/join/' + FP.encodeTimer(s); }

  function qrSvg(text) {
    var qr = window.qrcode(0, text.length > 700 ? 'L' : 'M');
    qr.addData(text);
    qr.make();
    var n = qr.getModuleCount(), d = '', size = n + 8;
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (qr.isDark(r, c)) d += 'M' + (c + 4) + ' ' + (r + 4) + 'h1v1h-1z';
    return '<svg class="qr" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="QR code" shape-rendering="crispEdges">' +
      '<rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }

  function copy(text) {
    var fallback = function () {
      var box = document.getElementById('share-link');
      box.hidden = false;
      box.focus();
      box.select();
      FP.toast('Press and hold the link to copy it.');
    };
    if (!navigator.clipboard) { fallback(); return; }
    navigator.clipboard.writeText(text).then(function () {
      var b = document.getElementById('share-copy');
      if (b) b.textContent = 'Link copied';
    }, fallback);
  }

  /* o: title, link, tip, after */
  FP.shareSheet = function (o) {
    FP.sheet('<h2>' + o.title + '</h2><p>' + o.tip + '</p><div id="share-qr">' + (o.link.length <= MAX_QR ? qrSvg(o.link)
      : '<p class="warn">This is too long for a QR code. Send the link instead.</p>') + '</div>' +
      '<div class="stack">' + (navigator.share ? '<button type="button" class="btn primary wide" id="share-send">Send link</button>' : '') +
      '<button type="button" class="btn wide" id="share-copy">Copy link</button>' +
      '<textarea id="share-link" rows="3" readonly hidden aria-label="Link">' + esc(o.link) + '</textarea>' +
      '<p class="muted">' + o.after + '</p><button type="button" class="btn wide" data-close="">Done</button></div>', o.title);
    var send = document.getElementById('share-send');
    if (send) send.onclick = function () {
      navigator.share({ title: o.title, url: o.link }).catch(function (err) { if (err.name !== 'AbortError') copy(o.link); });
    };
    document.getElementById('share-copy').onclick = function () { copy(o.link); };
  };

  /* ---------- a whole practice, with instructions ---------- */
  FP.encodePractice = function (plan) {
    return toText([3, plan.id, plan.name, plan.blocks.map(function (b) {
      var key = FP.drillKey(b.notes);
      return key ? [b.name, b.min, 0, key] : [b.name, b.min, b.notes];
    })]);
  };
  FP.decodePractice = function (text) {
    var d;
    try { d = fromText(String(text || '')); } catch (e) { return null; }
    if (!Array.isArray(d) || d[0] !== 3 || typeof d[1] !== 'string' || typeof d[2] !== 'string' || !Array.isArray(d[3])) return null;
    var good = d[3].length >= 1 && d[3].length <= 40 && d[3].every(function (b) {
      return Array.isArray(b) && typeof b[0] === 'string' && whole(b[1], 1, 60);
    });
    if (!good) return null;
    /* Its own id: it never replaces this coach's templates, but a newer copy replaces an older one. */
    return FP.cleanPlan({
      id: 'shared-' + d[1].replace(/^shared-/, '').replace(/[^\w-]/g, '').slice(0, 40), name: d[2],
      blocks: d[3].map(function (b, i) { return { id: 'b' + i, name: b[0], min: b[1], notes: b[3] ? FP.drillNotes(b[3]) : b[2] }; })
    });
  };
  FP.sharePractice = function (plan) {
    if (location.protocol === 'file:') { FP.toast('Sharing needs the app to be on a web address.'); return; }
    FP.shareSheet({
      title: 'Share practice', link: location.href.split('#')[0] + '#/practice/' + FP.encodePractice(plan),
      tip: 'This sends every drill, its minutes and its notes. Coaches open it, tap Save, and can run it without you.',
      after: 'If you change the practice later, share it again. The new copy replaces the old one on their phones.'
    });
  };
  FP.views.practice = function (el, code) {
    var plan = FP.decodePractice(code);
    if (!plan) {
      el.innerHTML = '<h1>That practice link did not work</h1><p>It may have been cut off. Ask the coach to share the practice again.</p><a class="btn primary wide" href="#/plan">Go to practice plans</a>';
      return null;
    }
    var had = !!FP.store.plan(plan.id);
    el.innerHTML = '<h1>' + esc(plan.name) + '</h1><p>Shared practice, ' + plan.blocks.reduce(function (n, b) { return n + b.min; }, 0) + ' minutes, ' + plan.blocks.length + ' blocks.</p>' +
      '<div class="stack"><button type="button" class="btn primary wide" id="start">Save and open timer</button><button type="button" class="btn wide" id="keep">Save for later</button></div>' +
      '<p class="hint">' + (had ? 'This replaces the older copy of this practice on your phone.' : 'It is added to your Plan tab. Your own practices stay.') + ' The timer does not start until you tap Start.</p>' +
      plan.blocks.map(function (b, i) {
        return '<section class="panel"><h2>' + (i + 1) + '. ' + esc(b.name) + '</h2><p><b>' + b.min + ' min</b></p>' + (b.notes ? '<p class="pre">' + esc(b.notes) + '</p>' : '') + '</section>';
      }).join('');
    el.onclick = function (e) {
      if (e.target.id !== 'start' && e.target.id !== 'keep') return;
      if (!FP.store.savePlan(plan)) return;
      var draft = FP.store.read('planDraft');
      if (!draft || !draft.dirty) FP.store.write('planDraft', { plan: plan, dirty: false });
      FP.toast('Practice saved');
      if (e.target.id === 'start') FP.loadPractice(plan); else location.hash = '#/plan';
    };
    return null;
  };

  FP.openShare = function () {
    if (location.protocol === 'file:') {
      FP.sheet('<h2>Share timer</h2><p>Sharing needs the app to be on a web address, and this copy was opened from a file. The README explains how to host it for free.</p>' +
        '<button type="button" class="btn primary wide" data-close="">Done</button>', 'Share timer');
      return;
    }
    var link = '';
    var closed = FP.sheet('<h2>Share timer</h2><p id="share-tip"></p><div id="share-qr"></div>' +
      '<div class="stack">' + (navigator.share ? '<button type="button" class="btn primary wide" id="share-send">Send link</button>' : '') +
      '<button type="button" class="btn wide" id="share-copy">Copy link</button>' +
      '<textarea id="share-link" rows="3" readonly hidden aria-label="Timer link"></textarea>' +
      '<p class="muted">If you pause, add time or change blocks, the other phones will not know. Share again and have them rescan.</p>' +
      '<button type="button" class="btn wide" data-close="">Done</button></div>', 'Share timer');

    function draw() {
      var s = FP.timerSession();
      link = linkFor(s);
      document.getElementById('share-link').value = link;
      document.getElementById('share-tip').textContent = s.running
        ? 'Other coaches point their phone camera at this code, open the link and tap Join timer.'
        : 'Your timer is not running, so theirs will not be either. Start it first, then share.';
      document.getElementById('share-qr').innerHTML = link.length <= MAX_QR ? qrSvg(link)
        : '<p class="warn">This practice has too many blocks for a QR code. Send the link instead.</p>';
    }
    draw();
    FP.onTimerChange = draw; /* a block can end while the code is on screen */
    closed.then(function () { FP.onTimerChange = null; });
    var send = document.getElementById('share-send');
    if (send) send.onclick = function () {
      navigator.share({ title: '10U practice timer', url: link }).catch(function (err) { if (err.name !== 'AbortError') copy(link); });
    };
    document.getElementById('share-copy').onclick = function () { copy(link); };
  };

  /* ---------- joining ---------- */
  FP.views.join = function (el, code) {
    var got = FP.decodeTimer(code);
    var fail = function (title, text) {
      el.innerHTML = '<h1>' + title + '</h1><p>' + text + '</p><a class="btn primary wide" href="#/timer">Go to timer</a>';
      return null;
    };
    if (!got) return fail('That timer link did not work', 'It may have been cut off. Ask the coach to share the timer again.');

    /* Work out where the practice is right now, since the link may be a few minutes old. */
    function now() {
      var s = FP.clone(got.session);
      if (!s.running) return s;
      while (got.auto && Date.now() >= s.endAt && s.idx < s.blocks.length - 1) {
        s.idx += 1;
        s.endAt += s.blocks[s.idx].total * 1000;
      }
      if (Date.now() >= s.endAt) {
        if (got.auto || s.idx === s.blocks.length - 1 || Date.now() - s.endAt > HOUR * 1000) return null;
        s.running = false; s.remaining = 0; s.expired = true;
      }
      return s;
    }
    var first = now();
    if (!first) return fail('That practice has ended', 'Ask the coach to share the timer again if practice is still going.');

    var mine = FP.timerSession();
    el.innerHTML = '<h1>Join practice timer</h1><section class="clock-card join-card"><p>' + esc(first.planName) + '</p><h2 id="join-block"></h2><div class="join-time" id="join-time"></div></section>' +
      (mine.started && !mine.done ? '<p class="warn">This replaces the timer already on this phone ("' + esc(mine.planName) + '").</p>' : '') +
      '<div class="stack"><button type="button" class="btn primary huge" id="join">Join timer</button><a class="btn wide" href="#/timer">Not now</a></div>' +
      '<p class="hint">If the coach pauses, adds time or changes blocks, scan their new code to catch up.</p>';

    var timer = setInterval(paint, 250);
    function paint() {
      var s = now();
      if (!s) { clearInterval(timer); fail('That practice has ended', 'Ask the coach to share the timer again if practice is still going.'); return; }
      el.querySelector('#join-block').textContent = s.blocks[s.idx].name;
      el.querySelector('#join-time').textContent = FP.clock(s.running ? (s.endAt - Date.now()) / 1000 : s.remaining) + (s.running ? '' : ' paused');
    }
    paint();
    el.onclick = function (e) {
      if (e.target.id !== 'join') return;
      var s = now();
      if (!s) { paint(); return; }
      FP.store.settings.autoNext = got.auto; /* both phones must treat 0:00 the same way */
      FP.store.saveSettings();
      FP.adoptTimer(s);
      location.replace('#/timer');
    };
    return { leave: function () { clearInterval(timer); } };
  };
})(window.FP);
