/* localStorage, plus the checks that keep saved or imported data safe to draw. */
(function (FP) {
  'use strict';

  var PREFIX = 'fp10u.';
  var IDS = ['X', 'H', 'C', 'Y', 'Z', 'F', 'QB'];
  var COACHES = ['kd', 'left', 'right'];
  FP.PLAYER_IDS = IDS;

  /* reverse: QB to Z to F, F throws. reverserun: the same, and F keeps it. */
  FP.isReverse = function (action) { return action === 'reverse' || action === 'reverserun'; };
  /* The ball stays with F, so there is no throw. */
  FP.isRun = function (action) { return action === 'give' || action === 'jet' || action === 'reverserun'; };

  /* Give and Jet: F takes the ball and is the main QB, and QB is the second QB. */
  FP.fHasBall = function (action) { return action === 'give' || action === 'jet'; };
  /* The same play with F pulling up behind the line to throw instead of running it. */
  FP.fThrows = function (play) {
    return Object.assign({}, play, {
      fThrows: true,
      players: play.players.map(function (q) {
        if (q.id !== 'F') return q;
        var cut = q.route.findIndex(function (o) { return o.y > -2.5; });
        return Object.assign({}, q, { routeName: 'Take the give, then throw', route: cut < 0 ? q.route : q.route.slice(0, cut) });
      })
    });
  };

  function read(key) {
    var raw = null;
    try {
      raw = localStorage.getItem(PREFIX + key);
      return raw == null ? null : JSON.parse(raw);
    } catch (err) {
      /* Unreadable data: keep a copy so nothing is silently lost. */
      try { if (raw) localStorage.setItem(PREFIX + key + '.damaged', raw); } catch (e) { /* storage is off */ }
      return null;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
      return true;
    } catch (err) {
      FP.toast('Could not save. Storage is full or turned off (Private Browsing?).');
      return false;
    }
  }

  /* ---------- cleaning ---------- */
  function text(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function num(v, lo, hi, fallback) {
    return typeof v === 'number' && isFinite(v) ? FP.clamp(v, lo, hi) : fallback;
  }
  function cleanId(v, prefix) {
    return typeof v === 'string' && /^[A-Za-z0-9_-]{1,60}$/.test(v) ? v : FP.uid(prefix);
  }
  function points(list) {
    if (!Array.isArray(list)) return [];
    return list.slice(0, 12).filter(Boolean).map(function (q) {
      return { x: num(q.x, 0.5, 29.5, 15), y: num(q.y, -9, 17, 1) };
    });
  }
  function lines(list) {
    if (!Array.isArray(list)) return [];
    return list.slice(0, 12).map(function (s) { return text(s, 240).trim(); }).filter(Boolean);
  }
  function player(raw) {
    return {
      id: raw.id, x: num(raw.x, 0.5, 29.5, 15), y: num(raw.y, -9, -1, -1),
      routeName: text(raw.routeName, 40), delay: num(raw.delay, 0, 5, 0),
      white: raw.white === true, sit: raw.sit === true,
      zig: typeof raw.zig === 'number' && raw.zig >= 0 && raw.zig < 12 ? Math.floor(raw.zig) : -1,
      route: points(raw.route), scramble: points(raw.scramble)
    };
  }
  function players(list) {
    var seen = {};
    return (Array.isArray(list) ? list : []).filter(function (q) {
      if (!q || IDS.indexOf(q.id) < 0 || seen[q.id]) return false;
      seen[q.id] = true;
      return true;
    }).map(player);
  }
  function reads(list, act) {
    return (Array.isArray(list) ? list : []).filter(function (id, i, a) {
      return (id !== 'QB' || FP.isReverse(act)) && IDS.indexOf(id) >= 0 && a.indexOf(id) === i;
    });
  }
  function action(v) { return ['pass', 'give', 'fake', 'jet', 'flash', 'reverse', 'reverserun'].indexOf(v) >= 0 ? v : 'pass'; }

  FP.cleanPlay = function (raw) {
    if (!raw || typeof raw !== 'object') return null;
    var list = players(raw.players);
    if (list.length !== IDS.length) return null;
    var play = {
      id: cleanId(raw.id, 'play'), name: text(raw.name, 40).trim() || 'Untitled Play',
      action: action(raw.action),
      goalLine: typeof raw.goalLine === 'number' ? num(raw.goalLine, 3, 8, 5) : null,
      summary: text(raw.summary, 300), notes: text(raw.notes, 1500),
      callName: text(raw.callName, 40).trim(), baseLabel: text(raw.baseLabel, 30) || 'Base',
      reads: reads(raw.reads, raw.action), players: list, versions: [], coaches: {}
    };
    if (!play.reads.length) play.reads = ['X'];
    play.rules = 2;
    play.versions = (Array.isArray(raw.versions) ? raw.versions : []).slice(0, 12).filter(Boolean).map(function (v) {
      return { label: text(v.label, 30) || 'Version', action: action(v.action), players: players(v.players) };
    });
    /* Plays saved before the team's scramble rules carry old arrows. Drop those so the rules apply. */
    if (raw.rules !== 2) play.versions.concat(play).forEach(function (v) { v.players.forEach(function (q) { q.scramble = []; }); });
    COACHES.forEach(function (k) {
      var src = (raw.coaches && raw.coaches[k]) || {};
      play.coaches[k] = { watch: lines(src.watch), cues: lines(src.cues), mistakes: lines(src.mistakes) };
    });
    return play;
  };

  FP.cleanPlan = function (raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.blocks)) return null;
    var blocks = raw.blocks.slice(0, 40).filter(Boolean).map(function (b) {
      return {
        id: cleanId(b.id, 'b'), name: text(b.name, 60).trim() || 'Drill',
        min: Math.round(num(b.min, 1, 60, 5)), notes: text(b.notes, 1500)
      };
    });
    if (!blocks.length) return null;
    return { id: cleanId(raw.id, 'plan'), name: text(raw.name, 60).trim() || 'Practice', blocks: blocks };
  };

  function uniqueById(list) {
    var seen = {};
    return list.filter(function (o) {
      if (!o || seen['_' + o.id]) return false;
      seen['_' + o.id] = true;
      return true;
    });
  }
  function cleanList(raw, fn) { return Array.isArray(raw) ? uniqueById(raw.map(fn)) : []; }

  /* ---------- live data ---------- */
  /* 'plays7' holds 7-player plays. The first release saved 5-player plays under 'plays'. */
  var plays = cleanList(read('plays7'), FP.cleanPlay);
  if (!plays.length) plays = FP.defaultPlays().map(FP.cleanPlay);
  var plans = cleanList(read('plans'), FP.cleanPlan);
  if (!plans.length) plans = FP.defaultPlans().map(FP.cleanPlan);
  var savedSettings = read('settings') || {};
  var settings = {
    theme: savedSettings.theme === 'dark' ? 'dark' : 'light',
    sound: savedSettings.sound !== false,
    autoNext: savedSettings.autoNext !== false
  };

  function find(list, id) { return list.find(function (o) { return o.id === id; }) || null; }
  function upsert(list, item) {
    var i = list.findIndex(function (o) { return o.id === item.id; });
    var next = list.slice();
    if (i < 0) next.push(item); else next[i] = item;
    return next;
  }

  FP.store = {
    read: read, write: write, settings: settings,
    saveSettings: function () { return write('settings', settings); },

    plays: function () { return plays; },
    play: function (id) { return find(plays, id); },
    savePlay: function (play) {
      var next = upsert(plays, FP.cleanPlay(play));
      if (!write('plays7', next)) return false;
      plays = next;
      return true;
    },
    deletePlay: function (id) {
      var next = plays.filter(function (q) { return q.id !== id; });
      if (!next.length || !write('plays7', next)) return false;
      plays = next;
      return true;
    },
    builtInPlay: function (id) { return find(FP.defaultPlays(), id); },

    plans: function () { return plans; },
    plan: function (id) { return find(plans, id); },
    savePlan: function (plan) {
      var next = upsert(plans, FP.cleanPlan(plan));
      if (!write('plans', next)) return false;
      plans = next;
      return true;
    },
    deletePlan: function (id) {
      var next = plans.filter(function (q) { return q.id !== id; });
      if (!next.length || !write('plans', next)) return false;
      plans = next;
      return true;
    },

    /* Puts the built-in plays and plans back. Anything the coach added stays. */
    restoreBuiltIns: function () {
      var a = FP.defaultPlays().map(FP.cleanPlay).reduce(upsert, plays);
      var b = FP.defaultPlans().map(FP.cleanPlan).reduce(upsert, plans);
      if (!write('plays7', a) || !write('plans', b)) return false;
      plays = a; plans = b;
      return true;
    },

    exportData: function () {
      return { app: 'fp10u', version: 2, exported: new Date().toISOString(), plays: plays, plans: plans, rotation: FP.rotationData() };
    },
    /* Returns what a backup holds, or throws an Error with a message fit to show. */
    parseBackup: function (raw) {
      var data;
      try { data = JSON.parse(raw); } catch (e) { throw new Error('That file is not valid JSON.'); }
      if (!data || data.app !== 'fp10u') throw new Error('That file is not a 10U Playbook backup.');
      var out = { plays: cleanList(data.plays, FP.cleanPlay), plans: cleanList(data.plans, FP.cleanPlan) };
      if (!out.plays.length && !out.plans.length) throw new Error('That backup has no usable plays or practice plans.');
      out.skipped = (Array.isArray(data.plays) ? data.plays.length : 0) - out.plays.length;
      if (data.rotation) { out.rotation = FP.cleanRotation(data.rotation); if (!out.rotation.players.length) out.rotation = null; }
      return out;
    },
    applyBackup: function (data, replace) {
      var a = replace && data.plays.length ? data.plays : data.plays.reduce(upsert, plays);
      var b = replace && data.plans.length ? data.plans : data.plans.reduce(upsert, plans);
      var before = plays;
      if (!write('plays7', a)) return false;
      if (!write('plans', b)) { write('plays7', before); return false; }
      plays = a; plans = b;
      /* A merge keeps the roster already on this phone. */
      if (data.rotation && (replace || !FP.rotationData())) FP.setRotation(data.rotation);
      return true;
    }
  };

  /* Merges the chosen version into one flat play. 0 is the base, 1 and up are play.versions. */
  FP.resolvePlay = function (play, version) {
    var v = version ? play.versions[version - 1] : null;
    if (!v) return play;
    return Object.assign({}, play, {
      action: v.action,
      players: play.players.map(function (q) { return find(v.players, q.id) || q; })
    });
  };
  FP.versionLabels = function (play) {
    return [play.baseLabel].concat(play.versions.map(function (v) { return v.label; }));
  };
  /* What gets called in the huddle, such as "1 Fake Miami". */
  FP.callFor = function (play, version) {
    var label = FP.versionLabels(play)[version];
    return !/^[12] /.test(label) ? play.name : label + ' ' + (play.callName || play.name);
  };

  /* Receivers whose route does not finish at least 1 yard past the line.
     F and QB work in the backfield, and so does Z on a reverse. */
  FP.shortRoutes = function (play) {
    return play.players.filter(function (q) {
      if (q.id === 'QB' || q.id === 'F' || (q.id === 'Z' && FP.isReverse(play.action))) return false;
      var end = q.route[q.route.length - 1];
      return !end || end.y < 1;
    }).map(function (q) { return q.id; });
  };
})(window.FP);
