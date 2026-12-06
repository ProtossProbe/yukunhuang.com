/* =============================================================================
   Orbital hero — a small, physically-motivated sketch of the outer Solar System.

   • Giant planets on circular orbits (J2000 mean longitudes).
   • Cold / hot classical Kuiper belt on Keplerian orbits.
   • Plutinos locked in Neptune's 3:2 mean-motion resonance: the resonant angle
       φ = 3λ − 2λ_N − ϖ  librates about 180°, so in the frame co-rotating with
     Neptune they trace the familiar loops that avoid the planet.
   • The four known sednoids (incl. 2023 KQ14 "Ammonite"); real a, e, ϖ.

   Units: au and years (GM☉ = 4π² au³ yr⁻²). Orbits are shown face-on with a
   slight tilt. Time runs ~165 yr (one Neptune orbit) every ~45 s.
   ============================================================================= */
(function () {
  "use strict";

  var canvas = document.getElementById("orbit-canvas");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var hero = canvas.closest(".hero") || document;

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var TAU = Math.PI * 2;
  var DEG = Math.PI / 180;
  var TILT = 0.8;               // vertical squash => slightly oblique view
  var YR_PER_SEC = 3.7;         // simulation speed
  var START_YEAR = new Date().getFullYear();

  // ---- deterministic RNG so the picture is stable between visits ----
  var seed = 20230714;
  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function U(a, b) { return a + (b - a) * rand(); }

  function meanMotion(a) { return TAU * Math.pow(a, -1.5); } // rad / yr

  function solveKepler(M, e) {
    M = ((M % TAU) + TAU) % TAU;
    var E = M + e * Math.sin(M);
    for (var i = 0; i < 7; i++) {
      E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    }
    return E;
  }

  // Heliocentric position in the (projected) orbital plane.
  var tmp = { x: 0, y: 0 };
  function orbitPos(a, e, varpi, M, out) {
    var E = solveKepler(M, e);
    var x = a * (Math.cos(E) - e);
    var y = a * Math.sqrt(1 - e * e) * Math.sin(E);
    var c = Math.cos(varpi), s = Math.sin(varpi);
    out.x = x * c - y * s;
    out.y = x * s + y * c;
    return out;
  }

  function ellipsePoints(a, e, varpi, n) {
    var pts = new Float32Array(n * 2);
    var b = a * Math.sqrt(1 - e * e);
    var c = Math.cos(varpi), s = Math.sin(varpi);
    for (var i = 0; i < n; i++) {
      var E = (i / n) * TAU;
      var x = a * (Math.cos(E) - e), y = b * Math.sin(E);
      pts[2 * i] = x * c - y * s;
      pts[2 * i + 1] = x * s + y * c;
    }
    return pts;
  }

  // ---- bodies -------------------------------------------------------------
  var t0 = START_YEAR - 2000; // years since J2000
  var planets = [
    { name: "Jupiter", a: 5.203, lam0: 34.40 * DEG, r: 1.8 },
    { name: "Saturn",  a: 9.537, lam0: 49.94 * DEG, r: 1.8 },
    { name: "Uranus",  a: 19.19, lam0: 313.2 * DEG, r: 2.1 },
    { name: "Neptune", a: 30.07, lam0: 304.9 * DEG, r: 3.4 }
  ];
  planets.forEach(function (p) { p.n = meanMotion(p.a); });
  var NEP = planets[3];

  var sednoids = [
    { name: "Sedna",        a: 506, e: 0.855, varpi: 95.7 * DEG,  M0: -1.8 * DEG },
    { name: "2012 VP113",   a: 266, e: 0.697, varpi: 24.6 * DEG,  M0: 2.0 * DEG },
    { name: "Leleākūhonua", a: 1090, e: 0.940, varpi: 59.0 * DEG, M0: 0.6 * DEG },
    { name: "2023 KQ14",    a: 251.9, e: 0.7383, varpi: 270.8 * DEG, M0: -3.6 * DEG, highlight: true }
  ];
  sednoids.forEach(function (o) {
    o.n = meanMotion(o.a);
    o.path = ellipsePoints(o.a, o.e, o.varpi, 420);
  });

  // Pluto, as a librating plutino (φ(2000) ≈ 244°, amplitude ≈ 76°).
  var PLUTO = { a: 39.48, e: 0.2488, varpi: 223.1 * DEG, A: 76 * DEG, k: 2, psi: 57 * DEG };

  var particles = [];
  var plutinos = [];

  function buildPopulation(scale) {
    seed = 20230714;
    particles = [];
    plutinos = [];
    var i, a, e;
    var nCold = Math.round(270 * scale), nHot = Math.round(120 * scale);
    var nRes = Math.round(130 * scale), nScat = Math.round(40 * scale);

    for (i = 0; i < nCold; i++) {
      a = U(42.6, 47.0);
      particles.push({ g: 0, a: a, e: U(0, 0.06), varpi: U(0, TAU), M0: U(0, TAU), n: meanMotion(a) });
    }
    for (i = 0; i < nHot; i++) {
      a = U(40.4, 47.6);
      particles.push({ g: 1, a: a, e: U(0.03, 0.19), varpi: U(0, TAU), M0: U(0, TAU), n: meanMotion(a) });
    }
    for (i = 0; i < nScat; i++) {
      a = U(50, 190);
      var q = U(31, 45);
      particles.push({ g: 3, a: a, e: 1 - q / a, varpi: U(0, TAU), M0: U(0, TAU), n: meanMotion(a) });
    }
    var libPeriod = 164.8;
    for (i = 0; i < nRes; i++) {
      plutinos.push({
        a: 39.45 + U(-0.12, 0.12),
        e: U(0.07, 0.29),
        varpi: U(0, TAU),
        A: U(12, 88) * DEG,
        nu: TAU / (libPeriod * U(14, 24)),
        psi: U(0, TAU),
        k: Math.floor(rand() * 3)
      });
    }
    PLUTO.nu = TAU / (libPeriod * 18);
  }

  function plutinoPos(p, t, lamN, out) {
    var phi = Math.PI + p.A * Math.sin(p.nu * t + p.psi);
    var lam = (phi + 2 * lamN + p.varpi + TAU * p.k) / 3;
    return orbitPos(p.a, p.e, p.varpi, lam - p.varpi, out);
  }

  // Pluto's path in Neptune's co-rotating frame (φ fixed at 180°), with Neptune on +x.
  var plutoRotPath = (function () {
    var n = 900, pts = new Float32Array(n * 2);
    var P = { a: PLUTO.a, e: PLUTO.e, varpi: PLUTO.varpi, A: 0, nu: 0, psi: 0, k: 0 };
    for (var i = 0; i < n; i++) {
      var tt = (i / n) * 3 * (TAU / NEP.n); // closes after 3 Neptune = 2 Pluto orbits
      var lamN = NEP.n * tt;
      plutinoPos(P, tt, lamN, tmp);
      var c = Math.cos(-lamN), s = Math.sin(-lamN);
      pts[2 * i] = tmp.x * c - tmp.y * s;
      pts[2 * i + 1] = tmp.x * s + tmp.y * c;
    }
    return pts;
  })();
  var plutoInertialPath = ellipsePoints(PLUTO.a, PLUTO.e, PLUTO.varpi, 240);

  // ---- view state ---------------------------------------------------------
  var W = 0, H = 0, dpr = 1, cx = 0, cy = 0, S = 1, narrow = false;
  var t = t0;
  var mode = "inertial";
  var rot = -38 * DEG, rotBase = rot, lamRef = 0;
  var mix = 0;                       // 0 inertial … 1 rotating (for crossfades)
  var colors = {};
  var visible = true, pageVisible = !document.hidden;
  var last = 0, rafId = 0;

  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    function v(name, fb) { return (cs.getPropertyValue(name) || fb).trim(); }
    colors = {
      text: v("--text", "#3B3B3B"),
      faint: v("--text-faint", "#8a8a8a"),
      muted: v("--text-muted", "#585858"),
      c1: v("--c1", "#3390B5"),   // classical belt
      c2: v("--c2", "#E72C2C"),   // resonant (plutinos, Pluto)
      c3: v("--c3", "#439e64"),   // scattering / detached
      c4: v("--c4", "#D4AF37"),   // 2023 KQ14 highlight
      sun: v("--sun", "#D4AF37"),
      dark: document.documentElement.getAttribute("data-theme") === "dark"
    };
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    W = Math.max(1, rect.width);
    H = Math.max(1, rect.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var wasNarrow = narrow;
    narrow = W < 760;
    var rN;
    if (narrow) {
      rN = Math.min(W * 0.17, 78);
      cx = W * 0.8;
      cy = 64 + rN * 1.75; // just below the nav bar, above the text
    } else {
      rN = Math.min(H * 0.2, W * 0.105);
      cx = W * (W > 1200 ? 0.72 : 0.75);
      cy = H * 0.5;
    }
    S = rN / NEP.a;
    if (!particles.length || wasNarrow !== narrow) buildPopulation(narrow ? 0.55 : 1);
  }

  // ---- drawing ------------------------------------------------------------
  var cr = 1, sr = 0;
  function X(x, y) { return cx + (x * cr - y * sr) * S; }
  function Y(x, y) { return cy - (x * sr + y * cr) * S * TILT; }

  function strokePath(pts, extraRot) {
    var n = pts.length / 2;
    var c = Math.cos(extraRot || 0), s = Math.sin(extraRot || 0);
    ctx.beginPath();
    for (var i = 0; i <= n; i++) {
      var j = (i % n) * 2;
      var x = pts[j] * c - pts[j + 1] * s, y = pts[j] * s + pts[j + 1] * c;
      var px = X(x, y), py = Y(x, y);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  function dot(x, y, r) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU);
  }

  function label(text, x, y, color, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function draw() {
    var lamN = NEP.lam0 + NEP.n * t; // Neptune mean longitude (t = yr since J2000)
    cr = Math.cos(rot);
    sr = Math.sin(rot);

    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 1;
    ctx.font = "500 11px 'DM Mono', ui-monospace, monospace";
    ctx.textBaseline = "middle";

    // Sun glow
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 26);
    g.addColorStop(0, colors.sun);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = colors.dark ? 0.55 : 0.4;
    ctx.fillStyle = g;
    ctx.fillRect(cx - 26, cy - 26, 52, 52);

    // Planet orbits
    ctx.strokeStyle = colors.faint;
    for (var i = 0; i < planets.length; i++) {
      var p = planets[i];
      ctx.globalAlpha = p === NEP ? 0.55 : 0.22;
      ctx.beginPath();
      ctx.ellipse(cx, cy, p.a * S, p.a * S * TILT, 0, 0, TAU);
      ctx.stroke();
    }

    // Sednoid orbits — 2023 KQ14 solid yellow; the others faint grey dashes.
    for (i = 0; i < sednoids.length; i++) {
      var o = sednoids[i];
      ctx.strokeStyle = o.highlight ? colors.c4 : colors.faint;
      ctx.lineWidth = o.highlight ? (colors.dark ? 1.1 : 1.6) : 1;
      ctx.globalAlpha = (o.highlight ? (colors.dark ? 0.8 : 1) : 0.22) * (1 - 0.7 * mix);
      ctx.setLineDash(o.highlight ? [] : [2, 4]);
      strokePath(o.path);
    }
    ctx.setLineDash([]);
    ctx.lineWidth = 1;

    // Pluto: inertial ellipse ↔ co-rotating loop (crossfade)
    ctx.strokeStyle = colors.c2;
    if (mix < 0.99) {
      ctx.globalAlpha = 0.28 * (1 - mix);
      strokePath(plutoInertialPath);
    }
    if (mix > 0.01) {
      ctx.globalAlpha = 0.5 * mix;
      strokePath(plutoRotPath, lamN);
    }

    // Particles, batched by colour
    var groups = [[], [], [], []];
    var r, P;
    for (i = 0; i < particles.length; i++) {
      P = particles[i];
      orbitPos(P.a, P.e, P.varpi, P.M0 + P.n * t, tmp);
      groups[P.g].push(X(tmp.x, tmp.y), Y(tmp.x, tmp.y));
    }
    for (i = 0; i < plutinos.length; i++) {
      plutinoPos(plutinos[i], t, lamN, tmp);
      groups[2].push(X(tmp.x, tmp.y), Y(tmp.x, tmp.y));
    }
    var style = [
      { c: colors.c1, a: colors.dark ? 0.85 : 0.75, r: 1.2 },  // cold classicals
      { c: colors.c1, a: 0.4, r: 1.1 },                        // hot classicals
      { c: colors.c2, a: 0.85, r: 1.35 },                      // plutinos
      { c: colors.c3, a: 0.7, r: 1.05 }                        // scattering / detached
    ];
    for (var gi = 0; gi < 4; gi++) {
      var arr = groups[gi];
      ctx.globalAlpha = style[gi].a;
      ctx.fillStyle = style[gi].c;
      r = narrow ? style[gi].r * 0.9 : style[gi].r;
      ctx.beginPath();
      for (var k = 0; k < arr.length; k += 2) dot(arr[k], arr[k + 1], r);
      ctx.fill();
    }

    // Sednoid bodies
    for (i = 0; i < sednoids.length; i++) {
      o = sednoids[i];
      orbitPos(o.a, o.e, o.varpi, o.M0 + o.n * (t - t0), tmp);
      var sx = X(tmp.x, tmp.y), sy = Y(tmp.x, tmp.y);
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
      var fade = 1 - 0.85 * mix;
      ctx.globalAlpha = (o.highlight ? 1 : 0.8) * fade;
      ctx.fillStyle = colors.c4;
      ctx.beginPath();
      dot(sx, sy, o.highlight ? 2.8 : 2);
      ctx.fill();
      if (!colors.dark) {           // thin outline so yellow reads on white
        ctx.globalAlpha = 0.55 * fade;
        ctx.strokeStyle = colors.muted;
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.lineWidth = 1;
      }
      if (o.highlight) {
        ctx.fillStyle = colors.c4;
        ctx.globalAlpha = 0.3 * fade;
        ctx.beginPath();
        dot(sx, sy, 6.5);
        ctx.fill();
      }
      if (!narrow && mix < 0.5) label(o.name, sx + 9, sy, o.highlight ? (colors.dark ? colors.c4 : colors.text) : colors.faint, (o.highlight ? 0.95 : 0.75) * (1 - 2 * mix));
    }

    // Pluto body
    plutinoPos(PLUTO, t, lamN, tmp);
    var px = X(tmp.x, tmp.y), py = Y(tmp.x, tmp.y);
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.c2;
    ctx.beginPath();
    dot(px, py, 2.3);
    ctx.fill();
    if (!narrow) label("Pluto", px + 8, py, colors.c2, 0.85);

    // Planets
    for (i = 0; i < planets.length; i++) {
      p = planets[i];
      var lam = p.lam0 + p.n * t;
      var x = p.a * Math.cos(lam), y = p.a * Math.sin(lam);
      var qx = X(x, y), qy = Y(x, y);
      var isN = p === NEP;
      ctx.fillStyle = isN ? colors.text : colors.muted;
      ctx.globalAlpha = isN ? 1 : 0.7;
      ctx.beginPath();
      dot(qx, qy, p.r);
      ctx.fill();
      if (isN) {
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        dot(qx, qy, 7.5);
        ctx.fill();
        if (!narrow) label("Neptune", qx + 11, qy, colors.text, 0.85);
      }
    }

    // Sun core
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.sun;
    ctx.beginPath();
    dot(cx, cy, 3);
    ctx.fill();
    if (!colors.dark) {
      ctx.strokeStyle = colors.muted;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    ctx.globalAlpha = 1;
  }

  // ---- loop ---------------------------------------------------------------
  var timeEl = hero.querySelector("[data-orbit-time]");
  var shownYear = -1;
  function updateClock() {
    if (!timeEl) return;
    var y = Math.floor(2000 + t);
    if (y !== shownYear) {
      shownYear = y;
      timeEl.textContent = y + " CE";
    }
  }

  function tick(now) {
    rafId = 0;
    if (!visible || !pageVisible) { last = 0; return; }
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    t += dt * YR_PER_SEC;
    var lamN = NEP.lam0 + NEP.n * t;
    if (mode === "rotating") rot = rotBase - (lamN - lamRef);
    var target = mode === "rotating" ? 1 : 0;
    mix += (target - mix) * Math.min(1, dt * 4);
    draw();
    updateClock();
    rafId = requestAnimationFrame(tick);
  }

  function start() {
    if (reduceMotion) { draw(); updateClock(); return; }
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  // ---- controls -----------------------------------------------------------
  var buttons = hero.querySelectorAll("[data-frame]");
  function setMode(m) {
    if (m === mode) return;
    var lamN = NEP.lam0 + NEP.n * t;
    rotBase = rot;
    if (m === "rotating") lamRef = lamN;
    mode = m;
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-frame") === m ? "true" : "false");
    }
    hero.classList.toggle("is-rotating", m === "rotating");
    if (reduceMotion) { mix = m === "rotating" ? 1 : 0; draw(); }
  }
  for (var b = 0; b < buttons.length; b++) {
    buttons[b].addEventListener("click", function () { setMode(this.getAttribute("data-frame")); });
  }

  // ---- lifecycle ----------------------------------------------------------
  readColors();
  resize();

  if ("ResizeObserver" in window) {
    new ResizeObserver(function () { resize(); draw(); }).observe(canvas);
  } else {
    window.addEventListener("resize", function () { resize(); draw(); });
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start();
    }).observe(canvas);
  }

  document.addEventListener("visibilitychange", function () {
    pageVisible = !document.hidden;
    if (pageVisible) start();
  });

  new MutationObserver(function () { readColors(); draw(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  canvas.classList.add("is-ready");
  start();
})();
