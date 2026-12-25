/* 3D view of a play. Uses the same timeline as the 2D view, so both always match.
   World units are yards: x = field x - 15, y = up, z = toward Coach KD (downfield is -z). */
(function (FP) {
  'use strict';

  var loading = null, T = null;
  /* The 3D library is only loaded the first time someone taps 3D. */
  function load() {
    if (window.THREE) { T = window.THREE; return Promise.resolve(); }
    if (!loading) {
      loading = new Promise(function (ok, fail) {
        var s = document.createElement('script');
        s.src = 'js/vendor/three.min.js';
        s.onload = function () { T = window.THREE; ok(); };
        s.onerror = function () { loading = null; s.remove(); fail(new Error('load')); };
        document.head.appendChild(s);
      });
    }
    return loading;
  }

  FP.CAMERAS = [
    ['kd', 'Behind the offense (KD)'], ['left', 'Left sideline'], ['right', 'Right sideline'],
    ['high', 'From above'], ['defense', 'From the defense'],
    ['QB', 'Follow QB'], ['X', 'Follow X'], ['H', 'Follow H'], ['C', 'Follow C'], ['Y', 'Follow Y'], ['Z', 'Follow Z'], ['F', 'Follow F']
  ];
  /* [camera x y z, look-at x y z] */
  var SPOTS = {
    kd: [0, 10.5, 20, 0, 0, -4.5], left: [-24, 9, -1, 1, 0, -2.5], right: [24, 9, -1, -1, 0, -2.5],
    high: [0, 33, 4, 0, 0, -2.5], defense: [0, 9, -26, 0, 0, -1]
  };
  var SKIN = ['#8d5a3b', '#e0ac85', '#5f3a24', '#c98f66', '#f0c8a4', '#754a30', '#a86f4a'];
  var ROYAL = '#1a49d6', GOLD = '#ffd11a', NAVY = '#0b1f5c';

  function canvasTexture(w, h, paint) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    paint(c.getContext('2d'), w, h);
    return new T.CanvasTexture(c);
  }
  function letter(text, color) {
    return canvasTexture(128, 128, function (g) {
      g.fillStyle = color; g.font = '900 ' + (text.length > 1 ? 76 : 104) + 'px system-ui, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 70);
    });
  }
  function tag(text, ring, light) {
    var wide = text.length > 2;
    var map = canvasTexture(wide ? 320 : 128, 128, function (g, w) {
      g.beginPath();
      if (wide) g.rect(8, 24, w - 16, 80); else g.arc(64, 64, 54, 0, 7);
      g.fillStyle = wide ? GOLD : light ? '#fff' : '#1237a8'; g.fill();
      g.lineWidth = 11; g.strokeStyle = wide ? NAVY : ring; g.stroke();
      g.fillStyle = wide || light ? NAVY : '#fff'; g.font = '900 ' + (wide ? 50 : text.length > 1 ? 52 : 68) + 'px system-ui, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 68);
    });
    var s = new T.Sprite(new T.SpriteMaterial({ map: map, depthTest: false }));
    s.scale.set(wide ? 3.2 : 1.35, wide ? 1.28 : 1.35, 1);
    s.renderOrder = 5;
    return s;
  }

  /* A simple jointed person, facing downfield. */
  function person(o) {
    var root = new T.Group(), body = new T.Group();
    function mat(c) { return new T.MeshLambertMaterial({ color: c }); }
    var skin = mat(o.skin), shirt = mat(o.shirt), pants = mat(o.pants), shoe = mat('#1b1b22');
    function part(geo, m, x, y, z, parent) {
      var mesh = new T.Mesh(geo, m);
      mesh.position.set(x, y, z);
      (parent || body).add(mesh);
      return mesh;
    }
    function joint(x, y, parent) {
      var g = new T.Group();
      g.position.set(x, y, 0);
      (parent || body).add(g);
      return g;
    }
    var chest = part(new T.CapsuleGeometry(0.19, 0.26, 4, 12), shirt, 0, 0.98, 0);
    chest.scale.z = 0.7;
    part(new T.SphereGeometry(0.155, 16, 12), skin, 0, 1.44, 0);
    var cap = part(new T.SphereGeometry(0.168, 16, 8, 0, 6.3, 0, 1.35), mat(o.cap), 0, 1.46, 0.01);
    if (o.brim) part(new T.BoxGeometry(0.22, 0.02, 0.16), mat(o.cap), 0, 1.5, -0.2);
    else cap.rotation.x = 0.35;
    var hips = part(new T.CapsuleGeometry(0.155, 0.08, 4, 10), pants, 0, 0.74, 0);
    hips.scale.z = 0.75;
    var legs = [-1, 1].map(function (s) {
      var hip = joint(s * 0.095, 0.74), knee;
      part(new T.CapsuleGeometry(0.078, 0.24, 3, 8), pants, 0, -0.18, 0, hip);
      knee = joint(0, -0.36, hip);
      part(new T.CapsuleGeometry(0.056, 0.22, 3, 8), skin, 0, -0.16, 0, knee);
      part(new T.BoxGeometry(0.11, 0.08, 0.24), shoe, 0, -0.33, -0.05, knee);
      return { hip: hip, knee: knee };
    });
    var arms = [-1, 1].map(function (s) {
      var shoulder = joint(s * 0.235, 1.18), elbow;
      part(new T.CapsuleGeometry(0.062, 0.14, 3, 8), shirt, 0, -0.1, 0, shoulder);
      elbow = joint(0, -0.24, shoulder);
      part(new T.CapsuleGeometry(0.045, 0.2, 3, 8), skin, 0, -0.11, 0, elbow);
      shoulder.rotation.z = s * 0.12;
      return { shoulder: shoulder, elbow: elbow };
    });
    if (o.letter) {
      var m = new T.MeshBasicMaterial({ map: letter(o.letter, o.ink), transparent: true });
      part(new T.PlaneGeometry(0.34, 0.34), m, 0, 1.03, 0.137);
      part(new T.PlaneGeometry(0.34, 0.34), m, 0, 1.03, -0.137).rotation.y = Math.PI;
      [-1, 1].forEach(function (s) { /* flags */
        part(new T.BoxGeometry(0.03, 0.36, 0.08), mat(GOLD), s * 0.19, 0.6, 0.02).rotation.z = s * 0.16;
      });
    }
    var shade = new T.Mesh(new T.CircleGeometry(0.42, 20), new T.MeshBasicMaterial({ color: '#04200d', transparent: true, opacity: 0.38, depthWrite: false }));
    shade.rotation.x = -Math.PI / 2;
    shade.position.y = 0.03;
    root.add(body, shade);
    root.scale.setScalar(o.size);
    return { root: root, body: body, legs: legs, arms: arms, yaw: 0 };
  }

  /* run: 0 to 1. arms: '', 'hold', 'reach' or 'throw' */
  function pose(m, phase, run, arms) {
    m.body.rotation.x = -0.05 - run * 0.2;
    m.body.position.y = run * Math.abs(Math.sin(phase)) * 0.05;
    m.legs.forEach(function (l, i) {
      var p = phase + i * Math.PI;
      l.hip.rotation.x = Math.sin(p) * 0.95 * run + run * 0.15;
      l.knee.rotation.x = -(0.12 + Math.max(0, Math.cos(p)) * 1.35) * run;
    });
    m.arms.forEach(function (a, i) {
      var sh = -Math.sin(phase + i * Math.PI) * 0.9 * run, el = 0.15 + run * 1.35;
      if (arms === 'hold') { sh = 0.55; el = 1.35; }
      if (arms === 'reach') { sh = 2.0; el = 0.35; }
      if (arms === 'throw' && i === 1) { sh = 1.7; el = 0.15; }
      a.shoulder.rotation.x = sh;
      a.elbow.rotation.x = el;
    });
  }

  function turn(from, to, k) {
    var d = (to - from) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return { yaw: from + d * k, left: Math.abs(d * (1 - k)) };
  }

  function build(box, onLost) {
    var renderer = new T.WebGLRenderer({ antialias: true }); /* throws when the phone has no 3D support */
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    var canvas = renderer.domElement, scene = new T.Scene(), camera = new T.PerspectiveCamera(52, 10 / 9, 0.3, 200);
    canvas.className = 'field3d';
    canvas.setAttribute('role', 'img');
    box.innerHTML = '';
    box.appendChild(canvas);

    scene.add(new T.HemisphereLight('#ffffff', '#4d7a58', 0.85));
    var sun = new T.DirectionalLight('#fff4d8', 0.55);
    sun.position.set(-12, 25, 14);
    scene.add(sun);
    var grass = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshBasicMaterial({ color: '#145c2c' }));
    grass.rotation.x = -Math.PI / 2; grass.position.y = -0.03;
    var field = new T.Mesh(new T.PlaneGeometry(40, 30), new T.MeshBasicMaterial({ color: '#1f8a43' }));
    field.rotation.x = -Math.PI / 2; field.position.z = -3; /* the drawing covers y -12 to 18 */
    scene.add(grass, field);

    var men = {}, coaches = {}, pylons = new T.Group();
    scene.add(pylons);
    [['kd', 'KD', 0, 11], ['left', 'LEFT', -17.2, 1.5], ['right', 'RIGHT', 17.2, 1.5]].forEach(function (c, i) {
      var m = person({ skin: SKIN[i * 2], shirt: GOLD, pants: NAVY, cap: ROYAL, brim: true, size: 1.55 });
      m.root.position.set(c[2], 0, c[3]);
      m.root.rotation.y = c[0] === 'left' ? -Math.PI / 2 : c[0] === 'right' ? Math.PI / 2 : 0;
      pose(m, 0, 0, '');
      var t = tag(c[1] === 'KD' ? 'KD ' : c[1], NAVY);
      t.position.set(c[2], 3.5, c[3]);
      var g = new T.Group();
      g.add(m.root, t);
      scene.add(g);
      coaches[c[0]] = g;
    });

    var ball = new T.Group(), leather = new T.Mesh(new T.SphereGeometry(0.17, 14, 10), new T.MeshLambertMaterial({ color: '#9a5426' }));
    leather.scale.set(1, 1, 1.75);
    var lace = new T.Mesh(new T.BoxGeometry(0.05, 0.03, 0.26), new T.MeshBasicMaterial({ color: '#fff' }));
    lace.position.y = 0.165;
    ball.add(leather, lace);
    scene.add(ball);

    var play = null, frameState = null, view = 'kd', spin = 0, tilt = 0, zoom = 1;
    var raf = 0, last = 0, lastT = 0, fresh = true, gone = false, ground = 0;
    var eye = new T.Vector3(), look = new T.Vector3(), wantEye = new T.Vector3(), wantLook = new T.Vector3(), arm = new T.Vector3();
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    function free(obj) {
      obj.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      });
      if (obj.parent) obj.parent.remove(obj);
    }

    /* The same turf and route lines as the 2D view, laid flat on the ground. */
    function paint(scramble) {
      var mine = ++ground, img = new Image();
      img.onload = function () {
        if (gone || mine !== ground) return;
        var map = canvasTexture(2048, 1536, function (g, w, h) { g.drawImage(img, 0, 0, w, h); });
        map.anisotropy = renderer.capabilities.getMaxAnisotropy();
        if (field.material.map) field.material.map.dispose();
        field.material.map = map;
        field.material.color.set('#ffffff');
        field.material.needsUpdate = true;
        need();
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(FP.groundSvg(play, scramble));
    }

    function setPlay(next, scramble) {
      play = next;
      var night = document.documentElement.dataset.theme === 'dark';
      scene.background = new T.Color(night ? '#0a1330' : '#a9d5f7');
      scene.fog = new T.Fog(scene.background, 45, 120);
      Object.keys(men).forEach(function (id) { free(men[id].root); free(men[id].tag); });
      men = {};
      play.players.forEach(function (q, i) {
        var m = person({ skin: SKIN[i % 7], shirt: q.off ? '#eef0f4' : ROYAL, pants: q.off ? '#5b6270' : '#f4f6ff', cap: q.off ? '#5b6270' : NAVY, letter: q.label || (q.off ? 'O' : q.id), ink: q.off ? NAVY : GOLD, size: 1.3 });
        m.tag = tag(q.label || (q.off ? 'O' : q.id), q.off ? NAVY : q.white ? '#ffffff' : GOLD, q.off);
        men[q.id] = m;
        scene.add(m.root, m.tag);
      });
      while (pylons.children.length) free(pylons.children[0]);
      if (play.goalLine) {
        [play.goalLine, play.goalLine + 10].forEach(function (y) {
          [-15, 15].forEach(function (x) {
            var p = new T.Mesh(new T.BoxGeometry(0.28, 0.9, 0.28), new T.MeshLambertMaterial({ color: '#ff7a1a' }));
            p.position.set(x, 0.45, -y);
            pylons.add(p);
          });
        });
      }
      fresh = true;
      paint(scramble);
    }

    function placePlayers(dt) {
      var tl = frameState.tl, t = frameState.t, b = tl.ball(t), moving = false;
      var jump = fresh || Math.abs(t - lastT) > 0.4;
      var k = jump || calm ? 1 : 1 - Math.exp(-dt * 10);
      lastT = t;
      play.players.forEach(function (q) {
        var m = men[q.id], p = tl.pos(q.id, t), a = tl.pos(q.id, Math.max(0, t - 0.04)), n = tl.pos(q.id, t + 0.04);
        var dx = n.x - a.x, dy = n.y - a.y, pace = Math.min(1, Math.hypot(dx, dy) / 0.08 / 5.5);
        var ahead = q.def ? Math.PI : 0, want = ahead; /* offense faces downfield, defense faces the ball */
        if (pace > 0.08) want = Math.atan2(-dx, dy);
        else if (Math.hypot(p.x - q.x, p.y - q.y) > 1 && b.by !== q.id) want = Math.atan2(-(b.x - p.x), b.y - p.y); /* look for the ball */
        if (frameState.idle) { pace = 0; want = ahead; }
        if (q.id === 'QB' && dy < 0 && Math.abs(dx) < 0.01) want = 0; /* backpedal */
        var r = turn(m.yaw, want, k);
        m.yaw = r.yaw;
        if (r.left > 0.01) moving = true;
        m.root.position.set(p.x - 15, 0, -p.y);
        m.root.rotation.y = m.yaw;
        m.tag.position.set(p.x - 15, 2.75, -p.y);
        m.tag.visible = view !== q.id;
        pose(m, t * 11 + q.x, pace, frameState.idle ? '' : b.by === q.id ? 'hold' : b.to === q.id ? 'reach' : b.from === q.id ? 'throw' : '');
      });
      if (b.by) {
        var h = men[b.by];
        ball.position.set(b.x - 15 - Math.sin(h.yaw) * 0.42, 1.3, -b.y - Math.cos(h.yaw) * 0.42);
        ball.rotation.set(0, h.yaw + 1.2, 0);
      } else {
        var f = tl.ball(t + 0.02), snap = b.part !== undefined;
        ball.position.set(b.x - 15, snap ? 0.25 + b.part * 1.05 : 1.6 + b.lift * 2.6, -b.y);
        ball.rotation.set(0, snap ? 0 : Math.atan2(-(f.x - b.x), f.y - b.y), t * 14);
      }
      return moving;
    }

    function placeCamera(dt) {
      /* The defense lines up deeper, so that camera backs up. */
      var s = play.defense && view === 'defense' ? [0, 13, -36, 0, 0, -5] : SPOTS[view];
      if (s) { wantEye.set(s[0], s[1], s[2]); wantLook.set(s[3], s[4], s[5]); }
      else {
        var m = men[view], dx = -Math.sin(m.yaw), dz = -Math.cos(m.yaw), p = m.root.position;
        wantEye.set(p.x - dx * 5.5, 4.2, p.z - dz * 5.5);
        wantLook.set(p.x + dx * 5, 0.6, p.z + dz * 5);
      }
      arm.copy(wantEye).sub(wantLook);
      var r = arm.length() * zoom, flat = Math.atan2(arm.x, arm.z) + spin;
      var up = FP.clamp(Math.asin(arm.y / arm.length()) + tilt, 0.08, 1.5);
      wantEye.set(wantLook.x + Math.sin(flat) * Math.cos(up) * r, Math.max(0.6, wantLook.y + Math.sin(up) * r), wantLook.z + Math.cos(flat) * Math.cos(up) * r);
      var k = fresh || calm ? 1 : 1 - Math.exp(-dt * (s ? 7 : 4));
      eye.lerp(wantEye, k); look.lerp(wantLook, k);
      camera.position.copy(eye);
      camera.lookAt(look);
      Object.keys(coaches).forEach(function (c) { coaches[c].visible = c !== view; });
      return eye.distanceTo(wantEye) + look.distanceTo(wantLook) > 0.02;
    }

    function frame(now) {
      raf = 0;
      if (gone || !frameState) return;
      var w = box.clientWidth, h = box.clientHeight;
      if (w && h && (canvas.dataset.size !== w + 'x' + h)) {
        canvas.dataset.size = w + 'x' + h;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      var dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000));
      last = now;
      var more = placePlayers(dt);
      more = placeCamera(dt) || more;
      fresh = false;
      renderer.render(scene, camera);
      if (more) need();
    }
    /* Draws only when something changed, which saves battery. */
    function need() { if (!raf && !gone) raf = requestAnimationFrame(frame); }

    /* One finger spins, two fingers zoom. Up and down still scrolls the page. */
    var touches = {}, gap = 0;
    canvas.addEventListener('pointerdown', function (e) {
      touches[e.pointerId] = { x: e.clientX, y: e.clientY };
      gap = 0;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* the finger already lifted */ }
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = touches[e.pointerId], ids = Object.keys(touches);
      if (!p) return;
      if (ids.length === 1) {
        spin -= (e.clientX - p.x) * 0.008;
        if (e.pointerType === 'mouse') tilt += (e.clientY - p.y) * 0.006;
      }
      p.x = e.clientX; p.y = e.clientY;
      if (ids.length === 2) {
        var a = touches[ids[0]], b = touches[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (gap && d) zoom = FP.clamp(zoom * gap / d, 0.35, 1.8);
        gap = d;
      }
      tilt = FP.clamp(tilt, -1, 1);
      box.classList.add('touched');
      need();
    });
    ['pointerup', 'pointercancel'].forEach(function (n) {
      canvas.addEventListener(n, function (e) { delete touches[e.pointerId]; gap = 0; });
    });
    canvas.addEventListener('wheel', function (e) {
      if (!e.ctrlKey && !e.metaKey) return; /* a plain wheel scrolls the page */
      e.preventDefault();
      zoom = FP.clamp(zoom * (1 + e.deltaY * 0.004), 0.35, 1.8);
      need();
    }, { passive: false });
    canvas.addEventListener('webglcontextlost', function () { if (!gone) onLost(); });
    window.addEventListener('resize', need);

    return {
      setPlay: setPlay,
      render: function (tl, t, idle) { frameState = { tl: tl, t: t, idle: idle }; need(); },
      camera: function (name) {
        view = SPOTS[name] || men[name] ? name : 'kd';
        spin = tilt = 0; zoom = 1;
        canvas.setAttribute('aria-label', '3D view: ' + (FP.CAMERAS.find(function (c) { return c[0] === view; }) || [0, 'Follow player'])[1]);
        need();
      },
      destroy: function () {
        gone = true;
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', need);
        while (scene.children.length) free(scene.children[0]);
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
      }
    };
  }

  FP.open3D = function (box, onLost) { return load().then(function () { return build(box, onLost); }); };
})(window.FP);
