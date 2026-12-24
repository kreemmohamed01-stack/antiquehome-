// Brand intro: gold dust spins into a vase, flowers grow from it, the dust
// becomes the wordmark, then the doors open on the hero. About 4.5 seconds,
// once per browser session; a tap or any key skips it. Inlined into index.html at
// build time (data-inline), so it needs no request of its own.
(function () {
  var intro = document.getElementById("intro");
  if (!intro) return;
  var root = document.documentElement, seen = false;
  try { seen = sessionStorage.getItem("ah_intro") === "1"; } catch (e) {}
  // Storage can be blocked (in-app browsers, private mode). Coming back with
  // Back/Forward, or from any page of this site, is never a first arrival.
  try {
    var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if (nav && nav.type === "back_forward") seen = true;
    if (document.referrer && new URL(document.referrer).origin === location.origin) seen = true;
  } catch (e) {}
  var canvas = intro.querySelector("canvas"), ctx = canvas.getContext && canvas.getContext("2d");
  if (seen || !ctx || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    intro.parentNode.removeChild(intro);
    return;
  }
  try { sessionStorage.setItem("ah_intro", "1"); } catch (e) {}
  root.classList.add("intro-on");
  intro.hidden = false;

  // ---- emblem: one half of the logo's ornament is written out, the other mirrored ----
  var HALF = [
    "M0-60V0", "M0-60C-12-70-10-84 0-96", "M0-62C9-59 27-60 28-72C28-83 14-83 10-76",
    "M0 0C3-14 7-34 17-41C21-26 14-10 0 0", "M0 0C6-10 7-22 5-34", "M4-2C18-14 36-15 50-8C38-1 20-1 4-2",
    "M6-4C28-28 60-31 78-22C89-15 84-3 74-5C68-7 70-14 76-13", "M34-28C26-40 30-52 38-59C49-52 52-40 44-30C40-27 37-27 34-28M38-59C36-46 38-36 41-29M34-28L27-18",
    "M58-38C79-50 80-78 62-83C50-85 48-72 57-71", "M78-34C82-46 92-49 95-42C95-32 86-27 78-34",
    "M88-20C104-36 124-42 142-42C132-28 112-20 88-20M88-20L126-34", "M88-20C104-6 120-2 134-2C124-14 108-20 88-20",
    "M88-20C120-5 160 3 173-10C177-21 164-25 160-16", "M0-114C14-114 27-102 27-87C27-80 24-74 20-70", "M0 0H200"
  ];
  var half = HALF.map(function (d, i) { return '<path pathLength="1" style="--w:' + (i * 0.035).toFixed(3) + 's" d="' + d + '"/>'; }).join("");
  Array.prototype.forEach.call(intro.querySelectorAll(".intro__orn"), function (svg) {
    svg.innerHTML = "<g>" + half + '</g><g transform="scale(-1 1)">' + half + "</g>";
  });
  var name = intro.querySelector(".intro__name");
  name.innerHTML = name.textContent.split("").map(function (c, i) {
    return c === " " ? " " : '<span style="--i:' + i + '">' + c + "</span>";
  }).join("");

  // ---- canvas ----
  var W, H, R, lite = 0, small = innerWidth < 700, N = small ? 1500 : 2600;
  function size() {
    W = innerWidth; H = innerHeight;
    R = Math.min(devicePixelRatio || 1, lite || (small ? 2 : 1.5));
    canvas.width = W * R; canvas.height = H * R;
  }
  size();
  addEventListener("resize", size);

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function out(t) { return 1 - Math.pow(1 - t, 3); }
  function inOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2; }
  // silhouette of the vase: [height 0..1, radius]
  var P = [[0, 0.3], [0.03, 0.31], [0.07, 0.2], [0.13, 0.2], [0.28, 0.4], [0.46, 0.55], [0.6, 0.58], [0.72, 0.5], [0.82, 0.3], [0.9, 0.2], [0.96, 0.21], [1, 0.31]];
  function radius(y) {
    for (var i = 1; i < P.length - 1 && y > P[i][0]; i++);
    var a = P[i - 1], b = P[i], t = (y - a[0]) / (b[0] - a[0]);
    return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t);
  }
  // bouquet: [sideways reach, height, flower size]
  var STEMS = [[0, 0.62, 0.15], [-0.34, 0.5, 0.12], [0.36, 0.46, 0.125], [-0.62, 0.26, 0.095], [0.64, 0.22, 0.095]];
  var RINGS = [0, 0.07, 0.34, 0.68, 0.82, 0.96, 1];

  var pts = [], i, p;
  for (i = 0; i < N; i++) {
    p = { r: Math.random(), q: Math.random(), s: 0.7 + Math.random() * 0.9, a: Math.random() * 6.283, tx: 0, ty: 0, hot: Math.random() < 0.09 };
    var k = i / N;
    if (k < 0.72) { // the body: rings, a petal band around the belly, and loose dust between
      p.kind = 0;
      var pick = Math.random();
      if (pick < 0.36) { p.y = RINGS[(Math.random() * RINGS.length) | 0]; p.b = 1; }
      else if (pick < 0.74) {
        p.y = 0.51 + 0.13 * Math.sin(p.a * 4) * (Math.random() < 0.5 ? 1 : -1); p.b = 1;
      } else { p.y = Math.random(); p.b = 0.5; }
      p.d = p.y * 0.42 + p.r * 0.16;
    } else { // stems and blossoms
      var s = STEMS[(Math.random() * STEMS.length) | 0];
      p.b = 1;
      if (Math.random() < 0.3) { p.kind = 1; p.k = p.r; p.st = s; p.d = 1.0 + p.k * 0.45; }
      else { p.kind = 2; p.k = p.r < 0.62 ? 1 : Math.sqrt(p.q); p.st = s; p.d = 1.38 + p.q * 0.22; }
    }
    pts.push(p);
  }

  // built body-first: shuffled so that thinning them on a slow phone thins the whole picture
  for (i = pts.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0; p = pts[i]; pts[i] = pts[j]; pts[j] = p; }

  // where each grain sits on the slowly turning vase; depth in p.z
  var VH, CX, CY;
  function vasePoint(p, spin, bloom) {
    if (p.kind === 0) {
      var a = p.a + spin, r = radius(p.y) * VH * 0.62;
      p.x = CX + Math.cos(a) * r;
      p.z = Math.sin(a);
      p.yy = CY - p.y * VH + p.z * r * 0.17;
      return;
    }
    var s = p.st, t = p.kind === 1 ? p.k : 1, turn = Math.cos(spin * 0.35);
    var x = s[0] * t * t * VH * (0.75 + 0.25 * turn), y = CY - VH - s[1] * VH * Math.sin(t * 1.5708);
    p.z = 0.5;
    if (p.kind === 2) { // five-petal rose curve that opens
      var pr = s[2] * VH * bloom * p.k * (0.45 + 0.55 * Math.abs(Math.cos(p.a * 2.5)));
      x += Math.cos(p.a + spin * 0.3) * pr; y += Math.sin(p.a + spin * 0.3) * pr * 0.82;
    }
    p.x = CX + x; p.yy = y;
  }

  // the wordmark's letters, sampled into landing spots for the dust
  function sampleName() {
    var box = name.getBoundingClientRect(), c = document.createElement("canvas"), q = 2;
    c.width = Math.ceil(box.width * q); c.height = Math.ceil(box.height * 1.5 * q);
    var g = c.getContext("2d", { willReadFrequently: true }), css = getComputedStyle(name);
    g.scale(q, q); g.font = css.fontWeight + " " + css.fontSize + " " + css.fontFamily; g.fillStyle = "#fff";
    var m = g.measureText("H"), fs = parseFloat(css.fontSize), up = m.fontBoundingBoxAscent || fs * 0.92, dn = m.fontBoundingBoxDescent || fs * 0.29;
    Array.prototype.forEach.call(name.children, function (el) {
      var b = el.getBoundingClientRect();
      g.fillText(el.textContent, b.left - box.left, b.top - box.top + (b.height - up - dn) / 2 + up);
    });
    var d = g.getImageData(0, 0, c.width, c.height).data, spots = [];
    for (var y = 0; y < c.height; y += 2) for (var x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 120) spots.push([box.left + x / q, box.top + y / q]);
    if (!spots.length) spots.push([W / 2, H / 2]);
    pts.forEach(function (p) {
      var s = spots[(Math.random() * spots.length) | 0];
      p.tx = s[0]; p.ty = s[1]; p.fx = p.x; p.fy = p.yy;
      p.m = clamp((s[0] - box.left) / box.width) * 0.22 + p.r * 0.12;
    });
  }

  var MORPH = 2.0, MARK = 2.55, OPEN = 3.75;
  var clock = 0, last = 0, stage = 0, opened = false, gone = false, openAt = 0, slow = 0;

  function open() {
    if (opened) return;
    opened = true; openAt = clock;
    if (stage < 1) { stage = 1; sampleName(); }
    intro.classList.add("is-doors", "is-open");
    pts.forEach(function (p) { p.ox = p.x; p.oy = p.yy; });
    // from here the page is live: it scrolls, the hero film starts, its text rises
    setTimeout(function () {
      root.classList.remove("intro-on");
      intro.style.pointerEvents = "none";
      document.dispatchEvent(new CustomEvent("ah:introdone"));
    }, 260);
    setTimeout(remove, 1700);
  }
  function remove() {
    if (gone) return;
    gone = true;
    removeEventListener("resize", size);
    removeEventListener("keydown", open);
    if (intro.parentNode) intro.parentNode.removeChild(intro);
  }
  window.AH_INTRO_PENDING = function () { return !opened; };
  intro.addEventListener("click", open);
  addEventListener("keydown", open);
  setTimeout(open, 8000); // a sleeping tab never leaves anyone behind closed doors

  var TONES = ["#8E7345", "#C9B48A", "#EBDDBE", "#FFF6DE"];
  function frame(now) {
    if (gone) return;
    if (!last) last = now;
    var dt = now - last; last = now;
    clock += Math.min(dt, 120) / 1000; // a busy moment pauses the show instead of skipping it
    if (dt > 34 && ++slow === 10) { N = (N * 0.55) | 0; pts.length = Math.min(pts.length, N); lite = 1; size(); }
    var t = clock;
    VH = Math.min(H * 0.34, W * 0.66); CX = W / 2; CY = H * 0.5 + VH * 0.86;
    var spin = t * 2.1 + out(clamp(t / 1.6)) * 2.6, bloom = out(clamp((t - 1.3) / 0.6));

    if (t > 1.7) intro.classList.add("is-doors");
    if (stage < 1 && t > MORPH) { pts.forEach(function (p) { vasePoint(p, spin, bloom); }); stage = 1; sampleName(); }
    if (t > MARK && !opened) intro.classList.add("is-mark");
    if (t > OPEN) open();

    ctx.setTransform(R, 0, 0, R, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";

    // warm glow that follows the vase and dims with it
    var glow = clamp(t / 0.7) * (1 - clamp((t - MORPH) / 1.1)) * (opened ? 0 : 1);
    if (glow > 0.01) {
      var g = ctx.createRadialGradient(CX, CY - VH * 0.6, 0, CX, CY - VH * 0.6, VH * 1.35);
      g.addColorStop(0, "rgba(201,160,96," + 0.26 * glow + ")"); g.addColorStop(1, "rgba(201,160,96,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }

    // the potter's line: silhouette and stems, drawn upwards, gone before the dust lets go
    var ink = clamp((t - 0.75) / 0.4) * (1 - clamp((t - MORPH + 0.15) / 0.35)) * (opened ? 0 : 1);
    if (ink > 0.01) {
      ctx.lineWidth = 1.1; ctx.strokeStyle = "#D9C294"; ctx.lineCap = "round";
      ctx.globalAlpha = ink * 0.75;
      var rise = inOut(clamp((t - 0.7) / 0.75)), side, y1, yk;
      for (side = -1; side < 2; side += 2) {
        ctx.beginPath();
        for (y1 = 0; y1 <= rise; y1 += 0.02) ctx.lineTo(CX + side * radius(y1) * VH * 0.62, CY - y1 * VH);
        ctx.stroke();
      }
      var grow = out(clamp((t - 1.05) / 0.5)), turn = 0.75 + 0.25 * Math.cos(spin * 0.35);
      ctx.globalAlpha = ink * 0.5;
      STEMS.forEach(function (s) {
        ctx.beginPath();
        for (yk = 0; yk <= grow; yk += 0.05) ctx.lineTo(CX + s[0] * yk * yk * VH * turn, CY - VH - s[1] * VH * Math.sin(yk * 1.5708));
        ctx.stroke();
      });
    }

    var fly = opened ? clamp((t - openAt) / 1.0) : 0, settle = clamp((t - MARK) / 0.55);
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], x, y, al, tone;
      if (opened) { // blown outwards as the doors move
        var f = out(fly);
        x = p.ox + ((p.ox - W / 2) * 0.9 + Math.cos(p.a) * 90) * f;
        y = p.oy + (Math.sin(p.a) * 130 - 60 * p.q) * f;
        al = (1 - fly) * 0.9; tone = 2;
      } else if (stage < 1) {
        var k = clamp((t - p.d) / 0.75);
        if (k <= 0 && p.kind) continue;
        vasePoint(p, spin, bloom);
        if (p.kind === 0) { // spirals in from the dark
          var e = out(k), far = (1 - e) * Math.max(W, H) * (0.35 + p.q * 0.45), w = p.a * 3 + (1 - e) * 3.2 + t * 0.7;
          x = p.x + Math.cos(w) * far; y = p.yy + Math.sin(w) * far * 0.7;
          al = clamp(t / 0.5) * (0.25 + 0.75 * e) * p.b * (p.z > 0 ? 0.95 : 0.34);
          tone = p.hot ? 3 : p.z > 0.55 ? 2 : p.z > 0 ? 1 : 0;
        } else { x = p.x; y = p.yy; al = k * 0.95; tone = p.hot ? 3 : p.kind === 1 ? 0 : 2; }
        p.x = x; p.yy = y;
      } else { // vase to wordmark, on a loose swirl
        var m = inOut(clamp((t - MORPH - p.m) / 0.72)), arc = Math.sin(m * 3.1416);
        x = p.fx + (p.tx - p.fx) * m + Math.cos(p.a + m * 4) * arc * 46;
        y = p.fy + (p.ty - p.fy) * m + Math.sin(p.a + m * 4) * arc * 46;
        p.x = x; p.yy = y;
        al = 0.95 * (1 - settle * (p.hot ? 0.55 : 0.93)); tone = p.hot ? 3 : 2;
      }
      if (al < 0.03) continue;
      ctx.globalAlpha = al;
      ctx.fillStyle = TONES[tone];
      var z = p.s * (p.hot ? 1.7 + Math.sin(t * 7 + p.a) * 0.5 : 1.15);
      ctx.fillRect(x - z / 2, y - z / 2, z, z);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
