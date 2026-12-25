/* localStorage, plus the checks that keep saved or imported data safe to draw. */
(function (FP) {
  'use strict';

  var PREFIX = 'fp10u.';
  var IDS = ['QB', 'C', 'X', 'Z', 'F'];
  var COACHES = ['kd', 'left', 'right'];
  FP.PLAYER_IDS = IDS;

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
  function reads(list) {
    return (Array.isArray(list) ? list : []).filter(function (id, i, a) {
      return id !== 'QB' && IDS.indexOf(id) >= 0 && a.indexOf(id) === i;
    });
  }
  function action(v) { return ['pass', 'give', 'fake'].indexOf(v) >= 0 ? v : 'pass'; }

  FP.cleanPlay = function (raw) {
    if (!raw || typeof raw !== 'object') return null;
    var list = players(raw.players);
    if (list.length !== IDS.length) return null;
    var play = {
      id: cleanId(raw.id, 'play'), name: text(raw.name, 40).trim() || 'Untitled Play',
      action: action(raw.action),
      goalLine: typeof raw.goalLine === 'number' ? num(raw.goalLine, 3, 8, 5) : null,
      summary: text(raw.summary, 300), notes: text(raw.notes, 1500),
      reads: reads(raw.reads), players: list, alt: null, coaches: {}
    };
    if (!play.reads.length) play.reads = ['X'];
    if (raw.alt && typeof raw.alt === 'object') {
      play.alt = {
        baseLabel: text(raw.alt.baseLabel, 30) || 'Version 1', label: text(raw.alt.label, 30) || 'Version 2',
        action: action(raw.alt.action || raw.action), players: players(raw.alt.players)
      };
      var r = reads(raw.alt.reads);
      play.alt.reads = r.length ? r : play.reads.slice();
    }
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
  var plays = cleanList(read('plays'), FP.cleanPlay);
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
      if (!write('plays', next)) return false;
      plays = next;
      return true;
    },
    deletePlay: function (id) {
      var next = plays.filter(function (q) { return q.id !== id; });
      if (!next.length || !write('plays', next)) return false;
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
      if (!write('plays', a) || !write('plans', b)) return false;
      plays = a; plans = b;
      return true;
    },

    exportData: function () {
      return { app: 'fp10u', version: 1, exported: new Date().toISOString(), plays: plays, plans: plans };
    },
    /* Returns what a backup holds, or throws an Error with a message fit to show. */
    parseBackup: function (raw) {
      var data;
      try { data = JSON.parse(raw); } catch (e) { throw new Error('That file is not valid JSON.'); }
      if (!data || data.app !== 'fp10u') throw new Error('That file is not a 10U Playbook backup.');
      var out = { plays: cleanList(data.plays, FP.cleanPlay), plans: cleanList(data.plans, FP.cleanPlan) };
      if (!out.plays.length && !out.plans.length) throw new Error('That backup has no usable plays or practice plans.');
      return out;
    },
    applyBackup: function (data, replace) {
      var a = replace && data.plays.length ? data.plays : data.plays.reduce(upsert, plays);
      var b = replace && data.plans.length ? data.plans : data.plans.reduce(upsert, plans);
      var before = plays;
      if (!write('plays', a)) return false;
      if (!write('plans', b)) { write('plays', before); return false; }
      plays = a; plans = b;
      return true;
    }
  };

  /* Merges the chosen version into one flat play. */
  FP.resolvePlay = function (play, useAlt) {
    if (!useAlt || !play.alt) return play;
    return Object.assign({}, play, {
      action: play.alt.action, reads: play.alt.reads,
      players: play.players.map(function (q) { return find(play.alt.players, q.id) || q; })
    });
  };

  /* Receivers whose route does not finish at least 1 yard past the line. */
  FP.shortRoutes = function (play) {
    return play.players.filter(function (q) {
      if (q.id === 'QB') return false;
      var end = q.route[q.route.length - 1];
      return !end || end.y < 1;
    }).map(function (q) { return q.id; });
  };
})(window.FP);
