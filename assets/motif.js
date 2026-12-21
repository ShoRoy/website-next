/* Motif — front-tracking figure for the site header.
   A marker-circle interface carried by the reversible single-vortex field.
   Canvas 2D, no libraries. Colours are read from the computed --ink / --paper /
   --accent of <body> and re-read when the body's class changes (the site toggles
   quarto-light / quarto-dark) or when the colour scheme changes.
   Every .motif-canvas on the page runs its own instance; each canvas sizes
   itself to its .motif-frame parent. */
(function () {
  'use strict';

  var DEBUG = false;   // keep the frame-time overlay code path, off by default
  var STRETCH = 3;     // stretch factor of the vortex (scale, not turbulence)

  var T = 24.0, DT = 1 / 60, HOLD = 2.0;
  var S = STRETCH / T;

  function gOf(t) { return Math.cos(Math.PI * t / T); }

  /* Per-instance initialisation. All mutable state lives in this closure. */
  function initMotif(canvas) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    /* ---------- colours (re-read on theme change) ---------- */
    var INK = '#1C1B19', PAPER = '#F5F2EA', ACCENT = '#1F4E8C';
    function readColors() {
      var css = getComputedStyle(document.body || document.documentElement);
      INK = (css.getPropertyValue('--ink') || '').trim() || '#1C1B19';
      PAPER = (css.getPropertyValue('--paper') || '').trim() || '#F5F2EA';
      ACCENT = (css.getPropertyValue('--accent') || '').trim() || '#1F4E8C';
    }
    readColors();

    var reduceMotion = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- domain: CSS pixels of the canvas ---------- */
    var W = 600, H = 375, dpr = 1;

    /* ---------- flow ---------- */
    function velocity(x, y, t, out) {
      var X = x / W, Y = y / H;
      var sx = Math.sin(Math.PI * X), sy = Math.sin(Math.PI * Y);
      var gt = gOf(t);
      out[0] = S * W * sx * sx * Math.sin(2 * Math.PI * Y) * gt;
      out[1] = -S * H * Math.sin(2 * Math.PI * X) * sy * sy * gt;
      return out;
    }

    var k1 = [0, 0], k2 = [0, 0], k3 = [0, 0], k4 = [0, 0];
    function rk4(p, t, dt) {
      velocity(p.x, p.y, t, k1);
      velocity(p.x + 0.5 * dt * k1[0], p.y + 0.5 * dt * k1[1], t + 0.5 * dt, k2);
      velocity(p.x + 0.5 * dt * k2[0], p.y + 0.5 * dt * k2[1], t + 0.5 * dt, k3);
      velocity(p.x + dt * k3[0], p.y + dt * k3[1], t + dt, k4);
      p.x += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
      p.y += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    }

    /* ---------- interface: marker points on a circle ---------- */
    var R_FRAC = 0.15, CY_FRAC = 0.28;
    var START_COUNT = 240, MAX_POINTS = 6000;
    var SEG_INSERT = 2.0, SEG_REMOVE = 0.5;
    var pts = [];

    function startCircle() {
      var cx = 0.5 * W, cy = CY_FRAC * H, r = R_FRAC * H;
      var out = [];
      for (var i = 0; i < START_COUNT; i++) {
        var a = (i / START_COUNT) * Math.PI * 2;
        out.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
      }
      return out;
    }
    function resetPoints() { pts = startCircle(); }
    resetPoints();

    function redistribute() {
      var n = pts.length, i, p, q;
      /* insert Catmull-Rom midpoints of segments longer than SEG_INSERT */
      var next = [];
      for (i = 0; i < n; i++) {
        p = pts[i]; q = pts[(i + 1) % n];
        next.push(p);
        var dx = q.x - p.x, dy = q.y - p.y;
        if (dx * dx + dy * dy > SEG_INSERT * SEG_INSERT && next.length < MAX_POINTS) {
          var p0 = pts[(i - 1 + n) % n], p3 = pts[(i + 2) % n];
          next.push({
            x: (9 * (p.x + q.x) - (p0.x + p3.x)) / 16,
            y: (9 * (p.y + q.y) - (p0.y + p3.y)) / 16
          });
        }
      }
      pts = next;
      /* remove points whose both neighbouring segments are under SEG_REMOVE,
         never below START_COUNT */
      var m = pts.length;
      if (m <= START_COUNT) return;
      var removeIdx = [], removeKey = [];
      for (i = 0; i < m; i++) {
        var c = pts[i], a = pts[(i - 1 + m) % m], b = pts[(i + 1) % m];
        var d1 = (c.x - a.x) * (c.x - a.x) + (c.y - a.y) * (c.y - a.y);
        var d2 = (b.x - c.x) * (b.x - c.x) + (b.y - c.y) * (b.y - c.y);
        if (d1 < SEG_REMOVE * SEG_REMOVE && d2 < SEG_REMOVE * SEG_REMOVE) {
          removeIdx.push(i);
          removeKey.push(d1 + d2);
        }
      }
      var budget = Math.min(removeIdx.length, m - START_COUNT);
      if (budget <= 0) return;
      var order = removeIdx.map(function (idx, j) { return j; });
      order.sort(function (a, b) { return removeKey[a] - removeKey[b]; });
      var drop = {};
      for (i = 0; i < budget; i++) drop[removeIdx[order[i]]] = true;
      var kept = [];
      for (i = 0; i < m; i++) if (!drop[i]) kept.push(pts[i]);
      pts = kept;
    }

    /* ---------- time integration ---------- */
    var simT = 0, acc = 0, phase = 'run', holdLeft = 0;

    function stepOnce(dt) {
      for (var i = 0; i < pts.length; i++) rk4(pts[i], simT, dt);
      simT += dt;
      redistribute();
    }

    /* ---------- background: contours of sin^2(pi X) sin^2(pi Y) ---------- */
    var bg = null;
    var LEVELS = [0.1, 0.3, 0.5, 0.7, 0.9];
    var GX = 160, GY = 100;

    function lerpPt(x1, y1, x2, y2, va, vb) {
      var t = va / (va - vb);
      return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
    }
    function addSeg(c, p, q) { c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); }

    function traceLevel(c, f, level) {
      var stride = GX + 1;
      for (var j = 0; j < GY; j++) {
        for (var i = 0; i < GX; i++) {
          var a = f[j * stride + i] - level, b = f[j * stride + i + 1] - level;
          var c2 = f[(j + 1) * stride + i + 1] - level, d = f[(j + 1) * stride + i] - level;
          var cs = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c2 > 0 ? 2 : 0) | (d > 0 ? 1 : 0);
          if (cs === 0 || cs === 15) continue;
          var x0 = (i / GX) * W, x1 = ((i + 1) / GX) * W;
          var y0 = (j / GY) * H, y1 = ((j + 1) / GY) * H;
          var top = lerpPt(x0, y0, x1, y0, a, b);
          var right = lerpPt(x1, y0, x1, y1, b, c2);
          var bottom = lerpPt(x0, y1, x1, y1, d, c2);
          var left = lerpPt(x0, y0, x0, y1, a, d);
          switch (cs) {
            case 1: case 14: addSeg(c, left, bottom); break;
            case 2: case 13: addSeg(c, bottom, right); break;
            case 3: case 12: addSeg(c, left, right); break;
            case 4: case 11: addSeg(c, top, right); break;
            case 6: case 9: addSeg(c, top, bottom); break;
            case 7: case 8: addSeg(c, left, top); break;
            case 5: addSeg(c, left, top); addSeg(c, bottom, right); break;
            case 10: addSeg(c, top, right); addSeg(c, left, bottom); break;
          }
        }
      }
    }

    function buildBackground() {
      var off = document.createElement('canvas');
      off.width = Math.max(1, Math.round(W * dpr));
      off.height = Math.max(1, Math.round(H * dpr));
      var b = off.getContext('2d');
      b.setTransform(dpr, 0, 0, dpr, 0, 0);
      b.fillStyle = PAPER;
      b.fillRect(0, 0, W, H);
      var f = new Float32Array((GX + 1) * (GY + 1));
      for (var j = 0; j <= GY; j++) {
        var sy = Math.sin(Math.PI * j / GY);
        var sy2 = sy * sy;
        for (var i = 0; i <= GX; i++) {
          var sx = Math.sin(Math.PI * i / GX);
          f[j * (GX + 1) + i] = sx * sx * sy2;
        }
      }
      b.strokeStyle = INK;
      b.globalAlpha = 0.18;
      b.lineWidth = 0.5;
      for (var li = 0; li < LEVELS.length; li++) {
        b.beginPath();
        traceLevel(b, f, LEVELS[li]);
        b.stroke();
      }
      b.globalAlpha = 1;
      bg = off;
    }

    /* ---------- drawing ---------- */
    function drawScene() {
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, W, H);
      if (bg) ctx.drawImage(bg, 0, 0, W, H);

      var cx = 0.5 * W, cy = CY_FRAC * H, r = R_FRAC * H;

      /* starting circle, dotted accent */
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 0.75;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      /* the interface: one closed path */
      ctx.globalAlpha = 1;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.25;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.stroke();

      /* label */
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = INK;
      ctx.font = "11px 'IBM Plex Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace";
      ctx.fillText('t/T = ' + (simT / T).toFixed(2), 10, H - 10);
      ctx.globalAlpha = 1;
    }

    /* ---------- main loop ---------- */
    var hidden = document.hidden;
    var onScreen = true;
    var lastNow = 0;
    var frameTimes = [];

    function frame(now) {
      requestAnimationFrame(frame);
      if (hidden || !onScreen) { lastNow = 0; return; }
      if (!lastNow) lastNow = now;
      var dt = (now - lastNow) / 1000;
      lastNow = now;
      if (!(dt > 0)) return;
      if (dt > 0.25) dt = 0.25;

      var t0 = DEBUG ? performance.now() : 0;
      if (phase === 'run') {
        acc += dt;
        var steps = 0;
        while (acc >= DT && steps < 4 && phase === 'run') {
          var stepDt = Math.min(DT, T - simT);
          stepOnce(stepDt);
          acc = Math.max(0, acc - stepDt);
          steps++;
          if (simT >= T) { simT = T; phase = 'hold'; holdLeft = HOLD; acc = 0; }
        }
        if (steps === 4) acc = 0;
      } else {
        holdLeft -= dt;
        if (holdLeft <= 0) {
          resetPoints();
          simT = 0;
          acc = 0;
          phase = 'run';
        }
      }
      drawScene();
      if (DEBUG) {
        frameTimes.push(performance.now() - t0);
        if (frameTimes.length > 120) frameTimes.shift();
      }
    }

    document.addEventListener('visibilitychange', function () {
      hidden = document.hidden;
      lastNow = 0;
    });
    if (window.IntersectionObserver) {
      var io = new IntersectionObserver(function (entries) {
        onScreen = entries[0] ? entries[0].isIntersecting : true;
        lastNow = 0;
      }, { threshold: 0 });
      io.observe(canvas);
    }

    function refreshColors() {
      readColors();
      buildBackground();
      drawScene();
    }
    if (typeof MutationObserver !== 'undefined' && document.body) {
      var mo = new MutationObserver(function () { refreshColors(); });
      mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
    if (window.matchMedia) {
      var scheme = window.matchMedia('(prefers-color-scheme: dark)');
      var onScheme = function () { refreshColors(); };
      if (scheme.addEventListener) scheme.addEventListener('change', onScheme);
      else if (scheme.addListener) scheme.addListener(onScheme);
    }

    function frameBox() {
      var frameEl = canvas.closest ? canvas.closest('.motif-frame') : null;
      return frameEl || canvas.parentNode || canvas;
    }

    function resize() {
      var rect = frameBox().getBoundingClientRect();
      var oldW = W, oldH = H;
      dpr = Math.max(1, window.devicePixelRatio || 1);
      W = Math.max(1, rect.width);
      H = Math.max(1, rect.height);
      if (pts.length && (W !== oldW || H !== oldH)) {
        var sx = W / oldW, sy = H / oldH;
        for (var i = 0; i < pts.length; i++) { pts[i].x *= sx; pts[i].y *= sy; }
      }
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildBackground();
      if (reduceMotion) drawScene();
    }
    window.addEventListener('resize', resize);
    resize();

    if (reduceMotion) {
      /* t = T/2 (maximal stretch), one still frame, no loop */
      var steps = Math.round((T / 2) / DT);
      for (var s = 0; s < steps; s++) stepOnce(DT);
      drawScene();
    } else {
      requestAnimationFrame(frame);
    }
  }

  var canvases = document.querySelectorAll('.motif-canvas');
  for (var i = 0; i < canvases.length; i++) initMotif(canvases[i]);
})();
