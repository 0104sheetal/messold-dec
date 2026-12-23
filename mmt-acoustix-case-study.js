/* MMT Acoustix case study: "The Science of Silence".
   Scope: #mmt-acoustix-case-study only. Needs gsap + ScrollTrigger (3.12+) for motion; everything still works without.
   A small projection engine draws the two acoustic stages (hero transmission, section 05 isolation/absorption) as
   painter-sorted SVG polygons: no WebGL, nothing to dispose beyond tickers and observers.
   Modes: desktop (>= 1024px, motion allowed): pinned, scroll-scrubbed scenes.
          mobile/tablet (< 1024px, motion allowed): no pins; time-based plays and passage scrubs.
          reduced motion or no GSAP: the composed final states, with every control still working.
   window.MMTAcoustixCaseStudy.destroy() tears everything down. */
(function () {
  'use strict';
  var R = document.getElementById('mmt-acoustix-case-study');
  if (!R || R.__mx) return;
  R.__mx = 1;
  var NS = 'http://www.w3.org/2000/svg';
  var G = window.gsap, ST = window.ScrollTrigger;
  var reduce = !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var live = !!(G && ST) && !reduce;
  var DESK = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)';
  var MOB = '(max-width: 1023px) and (prefers-reduced-motion: no-preference)';
  var off = [], mm = null, mode = '';
  var K = { k0: '#080808', k1: '#111111', k2: '#242424', k3: '#777777', k4: '#B5B5B5', k5: '#E9E9E9', k6: '#FFFFFF' };

  function $(s, c) { return (c || R).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || R).querySelectorAll(s)); }
  function on(t, e, f, o) { t.addEventListener(e, f, o); off.push(function () { t.removeEventListener(e, f, o); }); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sm(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function mk(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function sa(e, k, v) { if (e['_' + k] !== v) { e.setAttribute(k, v); e['_' + k] = v; } }
  function f1(n) { return Math.round(n * 10) / 10; }

  /* ================================================================== projection engine */
  function proj(c, x, y, z) {
    x -= c.tx; y -= c.ty; z -= c.tz;
    var cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), X = x * cy + z * sy, Z = -x * sy + z * cy;
    var cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), Y = y * cp + Z * sp;
    Z = -y * sp + Z * cp + c.dist;
    var s = c.f / Math.max(Z, 40);
    return [c.cx + X * s, c.cy - Y * s, Z];
  }
  function dpoly(pts, close) {
    var s = '';
    for (var i = 0; i < pts.length; i++) s += (i ? 'L' : 'M') + f1(pts[i][0]) + ' ' + f1(pts[i][1]);
    return close ? s + 'Z' : s;
  }
  /* a reusable pool of <path>/<text> nodes per layer: only changed attributes touch the DOM */
  function Layer(parent) { this.g = mk('g', {}, parent); this.p = []; this.t = []; this.np = 0; this.nt = 0; }
  Layer.prototype.begin = function () { this.np = 0; this.nt = 0; };
  Layer.prototype.path = function (d, fill, stroke, sw, op, cls) {
    var e = this.p[this.np];
    if (!e) { e = mk('path', {}, this.g); this.p.push(e); }
    this.np++;
    sa(e, 'd', d); sa(e, 'fill', fill || 'none'); sa(e, 'stroke', stroke || 'none'); sa(e, 'stroke-width', sw || 1);
    sa(e, 'opacity', op == null ? 1 : Math.round(op * 1000) / 1000); sa(e, 'class', cls || '');
    return e;
  };
  Layer.prototype.text = function (x, y, str, op, anchor, fill) {
    var e = this.t[this.nt];
    if (!e) { e = mk('text', {}, this.g); this.t.push(e); }
    this.nt++;
    sa(e, 'x', f1(x)); sa(e, 'y', f1(y)); sa(e, 'opacity', Math.round(clamp(op, 0, 1) * 1000) / 1000);
    sa(e, 'text-anchor', anchor || 'start'); sa(e, 'fill', fill || K.k4);
    if (e.textContent !== str) e.textContent = str;
  };
  Layer.prototype.end = function () {
    for (var i = this.np; i < this.p.length; i++) sa(this.p[i], 'd', '');
    for (var j = this.nt; j < this.t.length; j++) sa(this.t[j], 'opacity', 0);
  };
  /* faces: [{v: [[x,y,z]...], fill, stroke, sw, op, over}] -> projected, sorted far to near, drawn */
  function drawFaces(layer, cam, faces) {
    for (var i = 0; i < faces.length; i++) {
      var f = faces[i], z = 0, pts = [];
      for (var j = 0; j < f.v.length; j++) { var p = proj(cam, f.v[j][0], f.v[j][1], f.v[j][2]); pts.push(p); z += p[2]; }
      f.pts = pts; f.z = z / f.v.length + (f.bias || 0);
    }
    faces.sort(function (a, b) { return b.z - a.z; });
    for (var k = 0; k < faces.length; k++) {
      var g = faces[k], d = dpoly(g.pts, true);
      layer.path(d, g.fill, g.stroke || K.k0, g.sw || .8, g.op);
      if (g.over) layer.path(d, g.over, 'none', 0, g.op);
    }
  }
  function box(out, x0, x1, y0, y1, z0, z1, c, op, front) {
    // front = cut face at z0 (towards the camera); top y1; sides x0/x1; back faces omitted (never seen)
    out.push({ v: [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], fill: front || c[0], over: c[3], op: op, bias: -1 });
    out.push({ v: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], fill: c[1], op: op });
    out.push({ v: [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], fill: c[2], op: op });
    out.push({ v: [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], fill: c[2], op: op });
  }
  function fitText(svg, root, base) {
    var w = svg.getBoundingClientRect().width || 1, vb = svg.viewBox.baseVal;
    root.setAttribute('font-size', f1(base * (vb && vb.width ? vb.width / w : 1)));
  }

  /* ================================================================== 01 HERO: sound transmission stage */
  var HL = [ // name, x0, x1, [front, top, side, pattern]
    ['Acoustic foam', -96, -54, [K.k2, K.k3, K.k1]],
    ['Board', -54, -42, [K.k5, K.k6, K.k4]],
    ['Insulation', -42, 26, [K.k1, K.k2, K.k1, 'url(#mx-fibre)']],
    ['Mass-loaded vinyl', 26, 34, [K.k0, K.k2, K.k0]],
    ['Board', 34, 46, [K.k4, K.k5, K.k3]]
  ];
  var WY = 150, WZ = 220, LAM = 110;
  function ampAt(x) {
    if (x < -96) return 64;
    if (x < -54) return lerp(64, 36, (x + 96) / 42);
    if (x < -42) return lerp(36, 30, (x + 54) / 12);
    if (x < 26) return lerp(30, 9, (x + 42) / 68);
    if (x < 34) return lerp(9, 5, (x - 26) / 8);
    if (x < 46) return lerp(5, 4, (x - 34) / 12);
    return 4;
  }
  function heroEngine() {
    var svg = $('[data-mx-hsvg]'); if (!svg) return null;
    var root = mk('g', {}, svg), back = new Layer(root), solid = new Layer(root), fx = new Layer(root), lab = new Layer(root);
    var S = { head: -620, t: 0, yaw: -.6, pitch: .2, dist: 1700, tx: -170, lab: 0, show: 1, intro: 1 };
    var W = 1600, H = 900, wide = true, cam = {};
    function size() {
      var r = svg.getBoundingClientRect(); if (!r.width) return;
      wide = r.width >= 1024; W = wide ? 1600 : 1000; H = Math.round(W * r.height / r.width);
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      fitText(svg, root, wide ? 12 : 11);
    }
    function render() {
      var intro = S.intro;
      cam = { yaw: S.yaw + (1 - intro) * .2, pitch: S.pitch, dist: S.dist + (1 - intro) * 900, tx: S.tx, ty: 0, tz: 0,
              f: W * (wide ? .95 : 1.55), cx: W * (wide ? .6 : .5), cy: H * (wide ? .3 : .46) };
      root.setAttribute('opacity', clamp(S.show * intro, 0, 1));
      back.begin(); solid.begin(); fx.begin(); lab.begin();
      // the room: a receding floor grid and a horizon
      var gy = -WY - 2;
      for (var gx = -1100; gx <= 1100; gx += 110) back.path(dpoly([proj(cam, gx, gy, -700), proj(cam, gx, gy, 900)]), 0, K.k2, 1, .9);
      for (var gz = -700; gz <= 900; gz += 110) back.path(dpoly([proj(cam, -1100, gy, gz), proj(cam, 1100, gy, gz)]), 0, K.k2, 1, .9);
      var ph = S.t * 2.4, kk = 2 * Math.PI / LAM, i, x, pts, a;
      // wavefronts beyond the wall sit behind it (drawn first, occluded by the wall's faces)
      function rings(layer, near) {
        for (var n = 0; n < 7; n++) {
          var rx = S.head - 30 - n * LAM; if (rx < -1100) break;
          if (near ? rx > -100 : rx < 50) continue;
          var amp = ampAt(rx) / 64, o = amp * (1 - n / 7) * .55 * sm((S.head - rx) / 60);
          if (o < .02) continue;
          var rr = 70 + 110 * amp, cp = [];
          for (var q = 0; q <= 48; q++) { var th = q / 48 * Math.PI * 2; cp.push(proj(cam, rx, Math.sin(th) * rr, Math.cos(th) * rr * 1.4)); }
          layer.path(dpoly(cp, true), 0, K.k3, 1, o);
        }
      }
      rings(back, false);
      // the wall in cross-section
      var faces = [];
      // foam: a pyramid profile facing the source, extruded through the wall
      var zig = [];
      for (var yy = WY, s = 0; yy >= -WY; yy -= 15, s++) zig.push([s % 2 ? -78 : -96, yy]);
      var fr = [[-54, -WY, -WZ], [-54, WY, -WZ]];
      for (i = 0; i < zig.length; i++) fr.push([zig[i][0], zig[i][1], -WZ]);
      faces.push({ v: fr, fill: HL[0][3][0], bias: -1 });
      for (i = 0; i < zig.length - 1; i++) {
        var p0 = zig[i], p1 = zig[i + 1];
        faces.push({ v: [[p0[0], p0[1], -WZ], [p1[0], p1[1], -WZ], [p1[0], p1[1], WZ], [p0[0], p0[1], WZ]], fill: i % 2 ? K.k1 : K.k2 });
      }
      faces.push({ v: [[-96, WY, -WZ], [-54, WY, -WZ], [-54, WY, WZ], [-96, WY, WZ]], fill: HL[0][3][1] });
      for (i = 1; i < HL.length; i++) {
        var L = HL[i], c = L[3];
        faces.push({ v: [[L[1], -WY, -WZ], [L[2], -WY, -WZ], [L[2], WY, -WZ], [L[1], WY, -WZ]], fill: c[0], over: c[3], bias: -1 });
        faces.push({ v: [[L[1], WY, -WZ], [L[2], WY, -WZ], [L[2], WY, WZ], [L[1], WY, WZ]], fill: c[1] });
      }
      faces.push({ v: [[46, -WY, -WZ], [46, WY, -WZ], [46, WY, WZ], [46, -WY, WZ]], fill: K.k3 });
      drawFaces(solid, cam, faces);
      // the incident wave, on the cut plane: it loses amplitude layer by layer
      var x0 = wide ? -880 : -720, x1 = Math.min(S.head, 1150);
      if (x1 > x0) {
        pts = [];
        for (x = x0; x <= x1; x += 5) {
          a = ampAt(x) * sm((S.head - x) / 90) * sm((x - x0) / 260);
          pts.push(proj(cam, x, Math.sin(kk * x - ph) * a, -WZ - 2));
        }
        fx.path(dpoly(pts), 0, K.k6, wide ? 1.7 : 2.4, 1, 'mx-wave');
      }
      rings(fx, true);
      // layer labels: a stepped row of leaders above the wall
      var tops = HL.map(function (L) { return proj(cam, (L[1] + L[2]) / 2, WY + 6, -WZ); });
      var hi = Math.min.apply(null, tops.map(function (t) { return t[1]; })), step = clamp((hi - H * .07 - 16) / (HL.length - 1), 10, 30);
      for (i = 0; i < HL.length; i++) {
        var top = tops[i], up = 16 + (HL.length - 1 - i) * step;
        var o = clamp(S.lab * 1.4 - i * .1, 0, 1);
        if (o <= 0) continue;
        lab.path('M' + f1(top[0]) + ' ' + f1(top[1]) + 'V' + f1(top[1] - up), 0, K.k3, 1, o);
        var flip = top[0] > W * (wide ? .8 : .62);
        lab.text(top[0] + (flip ? -6 : 6), top[1] - up + 4, HL[i][0], o, flip ? 'end' : 'start', i === 0 ? K.k6 : K.k4);
      }
      back.end(); solid.end(); fx.end(); lab.end();
    }
    size();
    return { S: S, size: size, render: render, svg: svg };
  }

  /* ================================================================== 05 THE LAB: isolation vs absorption */
  var LAB_STATES = [
    { wall: .28, layers: 0, panels: 0, trans: 0, refl: 0, photo: 0, gT: 1, gE: 1 },
    { wall: 1, layers: 0, panels: 0, trans: .75, refl: .75, photo: 0, gT: 1, gE: 1 },
    { wall: 1, layers: 1, panels: 0, trans: .1, refl: .75, photo: 0, gT: .2, gE: 1 },
    { wall: 1, layers: 0, panels: 1, trans: .75, refl: .12, photo: 0, gT: 1, gE: .24 },
    { wall: 1, layers: 1, panels: 1, trans: .1, refl: .12, photo: 1, gT: .2, gE: .24 }
  ];
  function labEngine() {
    var svg = $('[data-mx-lsvg]'); if (!svg) return null;
    var root = mk('g', {}, svg), back = new Layer(root), fx0 = new Layer(root), solid = new Layer(root), fx = new Layer(root), lab = new Layer(root);
    var S = { t: 2.2 }, st = LAB_STATES[0];
    for (var k in st) S[k] = st[k];
    var RH = 250, RZ = 170, AX = -520, BX = 520, SRC = [-360, 92];
    var cam = { yaw: -.2, pitch: .2, dist: 1650, tx: 0, ty: 120, tz: 0, f: 1640, cx: 600, cy: 380 };
    function ringPts(cx, cy, r, keep) {
      var segs = [], cur = [];
      for (var q = 0; q <= 96; q++) {
        var th = q / 96 * Math.PI * 2, x = cx + Math.cos(th) * r, y = cy + Math.sin(th) * r;
        if (keep(x, y)) cur.push(proj(cam, x, y, -RZ - 1));
        else if (cur.length) { segs.push(cur); cur = []; }
      }
      if (cur.length) segs.push(cur);
      return segs;
    }
    function render() {
      back.begin(); fx0.begin(); solid.begin(); fx.begin(); lab.begin();
      var h = lerp(10, 30, S.layers), pn = S.panels, i, n;
      // rooms: floor slab, outer walls and back wall, cut at the front plane
      var faces = [], dark = [K.k1, K.k2, K.k1];
      box(faces, AX - 24, BX + 24, -22, 0, -RZ, RZ, [K.k2, K.k1, K.k1]);
      box(faces, AX - 24, AX, 0, RH, -RZ, RZ, dark);
      box(faces, BX, BX + 24, 0, RH, -RZ, RZ, dark);
      drawFaces(back, cam, faces);
      back.path(dpoly([proj(cam, AX, RH, RZ), proj(cam, BX, RH, RZ), proj(cam, BX, 0, RZ), proj(cam, AX, 0, RZ)], true), K.k0, K.k2, 1, .9);
      // sound: direct field in this room, reflections off the wall, transmission into the next room
      var inA = function (x, y) { return x > AX && x < -h && y > 0 && y < RH; };
      var inB = function (x, y) { return x > h && x < BX && y > 0 && y < RH; };
      for (n = 0; n < 12; n++) {
        var r = ((S.t * 95 + n * 72) % 864), fade = 1 - r / 864, segs, s;
        if (r < 8) continue;
        segs = ringPts(SRC[0], SRC[1], r, inA);
        for (s = 0; s < segs.length; s++) fx.path(dpoly(segs[s]), 0, K.k6, 1.3, fade * .85);
        if (S.refl > .01) {
          segs = ringPts(-2 * h - SRC[0], SRC[1], r, inA);
          for (s = 0; s < segs.length; s++) fx.path(dpoly(segs[s]), 0, K.k4, 1.1, fade * S.refl, 'mx-wave--ghost');
        }
        if (S.trans > .01) {
          segs = ringPts(SRC[0], SRC[1], r, inB);
          for (s = 0; s < segs.length; s++) fx0.path(dpoly(segs[s]), 0, K.k6, 1.3, fade * S.trans);
        }
      }
      // the partition wall: one solid leaf, or board + insulation + board
      faces = [];
      var wc = [K.k4, K.k5, K.k3];
      if (S.layers < .02) box(faces, -h, h, 0, RH, -RZ, RZ, wc, S.wall);
      else {
        var b = 7 * S.layers + 1;
        box(faces, -h, -h + b, 0, RH, -RZ, RZ, [K.k5, K.k6, K.k4], S.wall);
        box(faces, -h + b, h - b, 0, RH, -RZ, RZ, [K.k1, K.k2, K.k1, 'url(#mx-fibre)'], S.wall);
        box(faces, h - b, h, 0, RH, -RZ, RZ, [K.k5, K.k6, K.k4], S.wall);
      }
      // the source: a loudspeaker
      box(faces, SRC[0] - 26, SRC[0] + 26, 30, 150, -40, 30, [K.k2, K.k3, K.k1]);
      // absorption: panels on this room's own surfaces
      if (pn > .01) {
        var pc = [K.k3, K.k4, K.k2, 'url(#mx-fibre-l)'], th = 16 * pn;
        box(faces, AX, AX + th, 60, 200, -130, -20, pc);
        box(faces, AX, AX + th, 60, 200, 20, 130, pc);
        box(faces, -h - th, -h, 70, 190, -70, 70, pc);
        box(faces, -420, -150, RH - 30, RH - 30 + 10 * pn, -110, 110, pc);
      }
      drawFaces(solid, cam, faces);
      var sp = proj(cam, SRC[0], 108, -40), sr = 14 * cam.f / sp[2];
      solid.path('M' + f1(sp[0] - sr) + ' ' + f1(sp[1]) + 'a' + f1(sr) + ' ' + f1(sr) + ' 0 1 0 ' + f1(sr * 2) + ' 0a' + f1(sr) + ' ' + f1(sr) + ' 0 1 0 ' + f1(-sr * 2) + ' 0', K.k1, K.k3, 1, 1);
      // labels
      var lA = proj(cam, AX + 20, 14, -RZ), lB = proj(cam, BX - 20, 14, -RZ), lw = proj(cam, 0, -40, -RZ);
      lab.text(lA[0], lA[1], 'This room', 1, 'start', K.k6);
      lab.text(lB[0], lB[1], 'Next room', 1, 'end', K.k6);
      lab.text(lw[0], lw[1] + 8, 'Wall', S.wall, 'middle', K.k4);
      var lt = proj(cam, 0, RH + 22, -RZ);
      lab.text(lt[0], lt[1], 'Board \u00b7 Insulation \u00b7 Board', S.layers, 'middle', K.k4);
      var lc = proj(cam, -285, RH - 44, -RZ);
      lab.text(lc[0], lc[1], 'Absorptive panels', pn, 'middle', K.k4);
      back.end(); fx0.end(); solid.end(); fx.end(); lab.end();
    }
    function size() { fitText(svg, root, window.innerWidth < 700 ? 10 : 12); }
    size();
    return { S: S, render: render, size: size };
  }

  /* ================================================================== 02 exhibition profiles */
  var PN = 150;
  function profileY(type, x) {
    var u;
    switch (type) {
      case 'foam': u = (x % 50) / 50; return 84 - 64 * (1 - Math.abs(2 * u - 1));
      case 'slots': u = x % 40; return x < 4 || x > 596 ? 104 : u < 7 ? 74 : 46;
      case 'wedge': return 104 - x / 600 * 82 - ((x % 40) < 20 ? 0 : 7);
      case 'slab': return x < 14 ? 104 - x / 14 * 48 : x > 586 ? 104 - (600 - x) / 14 * 48 : 56;
      default: u = x % 150;
        return u < 14 || u > 136 ? 104 : u < 34 ? 104 - (u - 14) / 20 * 44 : u > 116 ? 104 - (136 - u) / 20 * 44 : 60;
    }
  }
  function profile(type) { var a = []; for (var i = 0; i <= PN; i++) a.push(profileY(type, i / PN * 600)); return a; }

  /* ================================================================== controls that work in every mode */
  var hero = null, labE = null, envCur = 0, envSet = null, labStep = 0, labSet = null, routeSet = null;

  function setupEnv() {
    var tabs = $$('[data-mx-tab]'), frames = $$('[data-mx-frame]'), panels = $$('[data-mx-panel]'), door = $('[data-mx-door]');
    if (!tabs.length) return;
    panels.forEach(function (p, i) { p.hidden = i !== 0; });
    frames.forEach(function (f, i) { f.style.visibility = i ? 'hidden' : 'visible'; });
    var running = null;
    envSet = function (i, instant) {
      if (i === envCur || i < 0 || i >= tabs.length) return;
      var prev = envCur, dir = i > prev ? 1 : -1;
      envCur = i;
      tabs.forEach(function (t, j) { t.setAttribute('aria-selected', j === i ? 'true' : 'false'); t.tabIndex = j === i ? 0 : -1; });
      panels.forEach(function (p, j) { p.hidden = j !== i; });
      if (running) running.progress(1).kill();
      if (!live || instant) { frames.forEach(function (f, j) { f.style.visibility = j === i ? 'visible' : 'hidden'; }); return; }
      var a = frames[prev], b = frames[i], ia = $('img', a), ib = $('img', b);
      G.set(frames, { zIndex: 0 }); G.set(a, { zIndex: 1 }); G.set(b, { zIndex: 2, visibility: 'visible' });
      // a dolly through the current room, and the next room opening from a doorway at its centre
      running = G.timeline({ onComplete: function () { G.set(a, { visibility: 'hidden' }); running = null; } })
        .fromTo(ia, { scale: 1, xPercent: 0 }, { scale: 1.16, xPercent: -6 * dir, duration: 1.1, ease: 'power2.inOut' }, 0)
        .fromTo(b, { clipPath: 'inset(0% 49.6% 0% 49.6%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.05, ease: 'expo.inOut' }, .08)
        .fromTo(ib, { scale: 1.22, xPercent: 6 * dir }, { scale: 1, xPercent: 0, duration: 1.3, ease: 'power3.out' }, .08)
        .fromTo(door, { opacity: .9, scaleY: 0 }, { scaleY: 1, duration: .35, ease: 'power2.out' }, 0)
        .to(door, { opacity: 0, duration: .5 }, .5)
        .fromTo(panels[i], { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .7, ease: 'power3.out' }, .35);
    };
    tabs.forEach(function (t, i) {
      t.tabIndex = i ? -1 : 0;
      on(t, 'click', function () {
        var stE = envPin;
        if (stE && stE.isActive !== undefined && mode === 'desk') {
          window.scrollTo({ top: stE.start + (stE.end - stE.start) * (i + .5) / tabs.length, behavior: 'smooth' });
        } else envSet(i);
      });
      on(t, 'keydown', function (e) {
        var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!d) return;
        e.preventDefault();
        var j = (i + d + tabs.length) % tabs.length;
        tabs[j].focus(); tabs[j].click();
      });
    });
  }
  var envPin = null, labPin = null;

  function setupLab() {
    labE = labEngine();
    var steps = $$('[data-mx-step]'), photo = $('[data-mx-lphoto]'), gauges = $$('[data-mx-gauge]');
    if (!labE) return;
    var tween = null;
    function hud(s) {
      steps.forEach(function (el, j) { el.classList.toggle('is-on', j === s); });
      var st = LAB_STATES[s];
      [st.gT, st.gE].forEach(function (v, j) {
        var g = gauges[j]; if (!g) return;
        $('[data-mx-gl]', g).textContent = v > .5 ? 'High' : 'Low';
        if (live) G.to($('b', g), { scaleX: v, duration: .8, ease: 'power3.out' }); else $('b', g).style.transform = 'scaleX(' + v + ')';
      });
    }
    labSet = function (s, instant) {
      s = clamp(s, 0, 4);
      if (s === labStep && !instant) return;
      labStep = s; hud(s);
      var st = LAB_STATES[s], to = {};
      for (var k in st) if (k !== 'photo' && k !== 'gT' && k !== 'gE') to[k] = st[k];
      if (tween) tween.kill();
      if (!live || instant) { for (var q in to) labE.S[q] = to[q]; labE.render(); photo.style.opacity = st.photo; photo.style.clipPath = st.photo ? 'inset(0 0 0 0)' : 'inset(0 0 0 100%)'; return; }
      tween = G.to(labE.S, Object.assign({ duration: 1, ease: 'power2.inOut', onUpdate: labE.render }, to));
      G.to(photo, { opacity: st.photo ? 1 : 0, clipPath: st.photo ? 'inset(0% 0% 0% 0%)' : 'inset(0% 0% 0% 100%)', duration: st.photo ? 1.2 : .5, ease: 'expo.inOut' });
    };
    photo.style.opacity = 0; photo.style.clipPath = 'inset(0 0 0 100%)';
    labStep = -1; labSet(0, true);
    steps.forEach(function (el, i) {
      on($('button', el), 'click', function () {
        if (labPin && mode === 'desk') window.scrollTo({ top: labPin.start + (labPin.end - labPin.start) * (i + .5) / 5, behavior: 'smooth' });
        else labSet(i);
      });
    });
  }

  function setupFinder() {
    var opts = $$('[data-mx-opt]'), ans = $$('[data-mx-ans]');
    function pick(k) {
      opts.forEach(function (o) { o.setAttribute('aria-pressed', o.getAttribute('data-mx-opt') === k ? 'true' : 'false'); });
      ans.forEach(function (a) { a.hidden = a.getAttribute('data-mx-ans') !== k; });
    }
    opts.forEach(function (o) { on(o, 'click', function () { pick(o.getAttribute('data-mx-opt')); }); });
    pick('block');
  }

  /* 07: audience -> channel -> destination routing */
  function setupAcq() {
    var stage = $('[data-mx-acq]'); if (!stage) return;
    var routes = JSON.parse(stage.getAttribute('data-routes')), map = $('[data-mx-amap]'), wires = $('[data-mx-wires]');
    var now = $$('[data-mx-now] li'), cur = -1, paths = [];
    function el(kind, k) { return $('[data-mx-' + kind + '="' + k + '"]', map); }
    function members(i) {
      var r = routes[i], A = r[0] === 'all' ? ['theatre', 'studio', 'office', 'hall'] : [r[0]];
      var L = r[2] === 'all' ? ['diy', 'studio', 'quote', 'support'] : [r[2]];
      return { aud: A, ch: r[1], land: L };
    }
    function layout() {
      if (!wires || getComputedStyle(wires).display === 'none') return;
      var mr = map.getBoundingClientRect(), sc = mr.width / (map.offsetWidth || 1);
      while (wires.firstChild) wires.removeChild(wires.firstChild);
      paths = [];
      routes.forEach(function (r, i) {
        var m = members(i), d = '';
        function edge(a, b) {
          var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
          var x0 = (ra.right - mr.left) / sc, y0 = (ra.top + ra.height / 2 - mr.top) / sc, x1 = (rb.left - mr.left) / sc, y1 = (rb.top + rb.height / 2 - mr.top) / sc, mx = (x0 + x1) / 2;
          d += 'M' + f1(x0) + ' ' + f1(y0) + 'C' + f1(mx) + ' ' + f1(y0) + ' ' + f1(mx) + ' ' + f1(y1) + ' ' + f1(x1) + ' ' + f1(y1);
        }
        m.aud.forEach(function (a) { m.ch.forEach(function (c) { edge(el('aud', a), el('ch', c)); }); });
        m.ch.forEach(function (c) { m.land.forEach(function (l) { edge(el('ch', c), el('land', l)); }); });
        var p = mk('path', { d: d, pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1, opacity: 0 }, wires);
        paths.push(p);
      });
      if (cur >= 0) { var c = cur; cur = -1; routeSet(c, true); }
    }
    routeSet = function (i, instant) {
      if (i === cur) return;
      cur = i;
      var m = members(i), all = $$('[data-mx-aud],[data-mx-ch],[data-mx-land]', map);
      now.forEach(function (li, j) { li.classList.toggle('is-on', j === i); });
      all.forEach(function (e) {
        var hit = m.aud.indexOf(e.getAttribute('data-mx-aud')) > -1 || m.ch.indexOf(e.getAttribute('data-mx-ch')) > -1 || m.land.indexOf(e.getAttribute('data-mx-land')) > -1;
        if (live && !instant) G.to(e, { opacity: hit ? 1 : .22, duration: .5, overwrite: 'auto' }); else e.style.opacity = hit ? 1 : .22;
      });
      paths.forEach(function (p, j) {
        if (!live) return;
        if (j === i) G.fromTo(p, { attr: { 'stroke-dashoffset': 1 }, opacity: 1 }, { attr: { 'stroke-dashoffset': 0 }, duration: instant ? 0 : 1, ease: 'power2.inOut', overwrite: true });
        else G.to(p, { opacity: 0, duration: .3, overwrite: true });
      });
    };
    var ro = window.ResizeObserver ? new ResizeObserver(function () { layout(); }) : null;
    if (ro) { ro.observe(map); off.push(function () { ro.disconnect(); }); }
    layout();
    return {
      reset: function () { cur = -1; $$('[data-mx-aud],[data-mx-ch],[data-mx-land]', map).forEach(function (e) { e.style.opacity = ''; }); now.forEach(function (li) { li.classList.remove('is-on'); }); paths.forEach(function (p) { p.setAttribute('opacity', 0); }); },
      layout: layout
    };
  }

  /* ================================================================== motion */
  /* desktop: scale a block down (never up) so a pinned stage fits the viewport height */
  function fitter(stage, el, reserve) {
    function fit() {
      el.style.transform = ''; el.style.marginBottom = '';
      var cs = getComputedStyle(stage), avail = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - reserve();
      var h = el.offsetHeight, k = h > avail ? Math.max(.6, avail / h) : 1;
      if (k < 1) { el.style.transformOrigin = '50% 0'; el.style.transform = 'scale(' + k.toFixed(4) + ')'; el.style.marginBottom = -Math.round(h * (1 - k)) + 'px'; }
    }
    fit();
    ST.addEventListener('refreshInit', fit);
    return function () { ST.removeEventListener('refreshInit', fit); el.style.transform = ''; el.style.marginBottom = ''; };
  }
  function pin(stage, len, tl, extra) {
    var o = { trigger: stage, start: 'top top', end: function () { return '+=' + Math.round(len * window.innerHeight); },
              pin: true, scrub: 1, anticipatePin: 1, invalidateOnRefresh: true };
    if (tl) o.animation = tl;
    for (var k in extra) o[k] = extra[k];
    return ST.create(o);
  }
  function heads() {
    $$('.mx-h2').forEach(function (h) {
      G.from($$('.mx-ln > span', h), { yPercent: 112, duration: 1.1, ease: 'power4.out', stagger: .08,
        scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
    });
  }
  function visible(el, cb) {
    if (!window.IntersectionObserver) { cb(true); return; }
    var io = new IntersectionObserver(function (es) { cb(es[0].isIntersecting); }, { rootMargin: '80px' });
    io.observe(el); off.push(function () { io.disconnect(); });
  }

  /* 01 */
  function heroMotion(desk, ctx) {
    if (!hero) return;
    var S = hero.S, stage = $('[data-mx-hero]'), photo = $('[data-mx-hphoto]'), legend = $$('[data-mx-leg]');
    var shade = $('.mx-hero__shade'), inView = true, tick;
    hero.size();
    function leg() {
      var i = S.head < -170 ? 0 : S.head < -60 ? 1 : S.head < 90 ? 2 : 3;
      legend.forEach(function (li, j) { li.classList.toggle('is-on', j === i); });
    }
    tick = function (t, dt) { if (!inView) return; S.t += dt / 1000; hero.render(); leg(); };
    G.ticker.add(tick);
    visible(stage, function (v) { inView = v; });
    G.set(photo, { clipPath: 'inset(50% 50% 50% 50%)' });
    G.set(shade, { opacity: 0 });
    // intro: the camera dollies in on the wall, the headline rises from its masks
    S.intro = 0;
    var intro = G.timeline({ delay: .15 })
      .to(S, { intro: 1, duration: 2.2, ease: 'power3.out' }, 0)
      .from($$('.mx-hero__h .mx-ln > span'), { yPercent: 112, duration: 1.3, ease: 'power4.out', stagger: .1 }, .35)
      .from($$('[data-mx-hfade]'), { opacity: 0, y: 16, duration: 1, ease: 'power3.out', stagger: .1 }, .7)
      .from(legend, { opacity: 0, x: 10, duration: .8, stagger: .07, ease: 'power3.out' }, 1);
    R.classList.remove('mx--pre');
    var reveal = desk ? 'inset(18% 34% 50% 40%)' : 'inset(30% 30% 30% 30%)';
    if (desk) {
      var tl = G.timeline({ defaults: { ease: 'none' } })
        .fromTo(S, { head: -620 }, { head: 1050, duration: .7 }, 0)
        .fromTo(S, { yaw: -.6, pitch: .22, dist: 1750, tx: -170 }, { yaw: -.24, pitch: .12, dist: 1250, tx: -20, duration: .7, ease: 'sine.inOut' }, 0)
        .fromTo(S, { lab: 0 }, { lab: 1, duration: .14 }, .16)
        .fromTo(photo, { clipPath: reveal }, { clipPath: 'inset(0% 0% 0% 0%)', duration: .26, ease: 'power2.inOut', immediateRender: false }, .72)
        .fromTo(S, { show: 1 }, { show: 0, duration: .2 }, .74)
        .fromTo(shade, { opacity: 0 }, { opacity: 1, duration: .2 }, .78)
        .to(legend, { opacity: 0, duration: .1 }, .86);
      G.set(photo, { clipPath: 'inset(50% 50% 50% 50%)' });
      pin(stage, 1.5, tl);
    } else {
      // time-based on phones and tablets: one pass of the wave, then the installation
      G.timeline({ delay: .6 })
        .fromTo(S, { head: -700 }, { head: 1050, duration: 6, ease: 'none' }, 0)
        .fromTo(S, { yaw: -.6, dist: 1750 }, { yaw: -.26, dist: 1350, duration: 6, ease: 'sine.inOut' }, 0)
        .fromTo(S, { lab: 0 }, { lab: 1, duration: .8 }, 2.2)
        .fromTo(photo, { clipPath: reveal }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut', immediateRender: false }, 6.1)
        .to(S, { show: 0, duration: 1 }, 6.2)
        .to(shade, { opacity: 1, duration: 1 }, 6.4);
    }
    ctx.add(function () { return function () { G.ticker.remove(tick); }; });
    return function () { G.ticker.remove(tick); intro.kill(); };
  }

  /* 02 */
  function brandMotion(desk) {
    var stage = $('[data-mx-brand]'), plates = $$('[data-mx-plate]'), labels = $$('[data-mx-label]');
    if (!stage) return;
    if (!desk) {
      $$('.mx-ex__plate, .mx-ex__label, .mx-brand__facts > div').forEach(function (e) {
        G.from(e, { opacity: 0, y: 26, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: e, start: 'top 90%', once: true } });
      });
      return;
    }
    var types = labels.map(function (l) { return l.getAttribute('data-mx-profile'); });
    var profs = types.map(profile), path = $('[data-mx-prof-path]'), m = { v: 0 };
    function drawProf() {
      var i = Math.min(Math.floor(m.v), profs.length - 2), t = sm(m.v - i), a = profs[i], b = profs[i + 1], d = 'M0 104';
      for (var q = 0; q <= PN; q++) d += 'L' + f1(q / PN * 600) + ' ' + f1(lerp(a[q], b[q], t));
      path.setAttribute('d', d + 'L600 104');
    }
    drawProf();
    G.set(plates.slice(1), { clipPath: 'inset(50% 0% 50% 0%)', autoAlpha: 0 });
    G.set(labels.slice(1), { autoAlpha: 0, y: 24 });
    var tl = G.timeline({ defaults: { ease: 'none' } });
    tl.to({}, { duration: .3 });
    for (var i = 1; i < plates.length; i++) {
      var a = plates[i - 1], b = plates[i], at = tl.duration();
      // the current surface folds flat into its section line; the next material rises out of it
      tl.to(a, { clipPath: 'inset(50% 0% 50% 0%)', rotationY: -14, scale: .94, duration: .5, ease: 'power2.in' }, at)
        .set(a, { autoAlpha: 0 }, at + .5)
        .to(m, { v: i, duration: .8, ease: 'power1.inOut', onUpdate: drawProf }, at + .1)
        .fromTo(b, { autoAlpha: 1, clipPath: 'inset(50% 0% 50% 0%)', rotationY: 14, scale: .94 }, { clipPath: 'inset(0% 0% 0% 0%)', rotationY: 0, scale: 1, duration: .55, ease: 'power2.out', immediateRender: false }, at + .5)
        .to(labels[i - 1], { autoAlpha: 0, y: -24, duration: .35 }, at)
        .to(labels[i], { autoAlpha: 1, y: 0, duration: .45 }, at + .55)
        .to({}, { duration: .35 });
    }
    G.set($('.mx-ex__plates'), { perspective: 1200 });
    pin(stage, 2.6, tl);
  }

  /* 03 */
  function chalMotion(desk) {
    var stage = $('[data-mx-chal]'), field = $('[data-mx-field]'), frags = $$('[data-mx-fr]'), lanes = $$('[data-mx-lane]');
    if (!stage) return;
    if (!desk) {
      lanes.forEach(function (l) {
        var fr = $$('[data-mx-fr]', l);
        G.timeline({ scrollTrigger: { trigger: l, start: 'top 86%', once: true } })
          .from(l, { opacity: 0, y: 24, duration: .9, ease: 'power3.out' })
          .from(fr, { opacity: 0, x: function (i) { return (i % 2 ? 1 : -1) * 22; }, rotation: function (i, e) { return +e.getAttribute('data-cr') * .6; }, duration: .9, stagger: .06, ease: 'power3.out' }, .15);
      });
      return;
    }
    function chaos(fr, axis) {
      var lane = fr.closest('[data-mx-lane]'), fw = field.offsetWidth, fh = field.offsetHeight;
      var bx = lane.offsetLeft + fr.offsetLeft, by = lane.offsetTop + fr.offsetTop;
      var cx = +fr.getAttribute('data-cx'), cy = +fr.getAttribute('data-cy');
      return axis ? fh * (.18 + cy / 100 * .5) - by - stage.offsetHeight * .05 : fw * (.5 + cx / 100 * .9) - fr.offsetWidth / 2 - bx;
    }
    var tl = G.timeline({ defaults: { ease: 'none' } })
      .fromTo(frags, { x: function (i, e) { return chaos(e, 0); }, y: function (i, e) { return chaos(e, 1); },
        rotation: function (i, e) { return +e.getAttribute('data-cr') * 1.4; }, scale: function (i) { return [.86, 1.08, .94, 1.16][i % 4]; },
        opacity: function (i) { return [.5, .9, .7, 1][i % 4]; } },
        { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, duration: 1, stagger: .02, ease: 'power2.inOut' }, .15)
      .fromTo($$('.mx-lane__h, .mx-lane__d'), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .3, stagger: .05 }, .9)
      .fromTo(lanes, { borderTopColor: 'rgba(17,17,17,0)' }, { borderTopColor: 'rgba(17,17,17,1)', duration: .3, stagger: .05 }, .85)
      .fromTo('[data-mx-noise]', { opacity: 1 }, { opacity: 0, xPercent: -8, duration: .7 }, .3)
      .to({}, { duration: .25 });
    pin(stage, 1.5, tl);
  }

  /* 04 */
  function stratMotion(desk) {
    var stage = $('[data-mx-strat]'); if (!stage) return;
    if (!desk) {
      G.from($('.mx-env__frames'), { clipPath: 'inset(12% 12% 12% 12%)', duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: stage, start: 'top 70%', once: true } });
      return;
    }
    envPin = pin(stage, 2.2, null, {
      onUpdate: function (self) { envSet && envSet(Math.min(3, Math.floor(self.progress * 4 * .999))); }
    });
    return function () { envPin = null; };
  }

  /* 05 */
  function labMotion(desk, ctx) {
    var stage = $('[data-mx-lab]'); if (!stage || !labE) return;
    var inView = false, tick = function (t, dt) { if (inView) { labE.S.t += dt / 1000; labE.render(); } };
    G.ticker.add(tick);
    visible($('.mx-lab__view'), function (v) { inView = v; });
    if (desk) {
      labPin = pin(stage, 2.8, null, { onUpdate: function (self) { labSet(Math.min(4, Math.floor(self.progress * 5 * .999))); } });
    } else {
      $$('[data-mx-step]').forEach(function (el, i) {
        ST.create({ trigger: el, start: 'top 62%', end: 'bottom 62%', onToggle: function (self) { if (self.isActive) labSet(i); } });
      });
    }
    $$('.mx-edu__intro, .mx-edu__finder, .mx-edu__install').forEach(function (e) {
      G.from(e, { opacity: 0, y: 24, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: e, start: 'top 90%', once: true } });
    });
    return function () { G.ticker.remove(tick); labPin = null; };
  }

  /* 06 */
  function comMotion(desk) {
    var stage = $('[data-mx-com]'); if (!stage) return;
    var tiles = $$('[data-mx-ui]'), keys = $$('.mx-com__legend li'), browser = $('[data-mx-browser]'), chrome = $$('[data-mx-chrome]');
    if (!desk) {
      tiles.forEach(function (t) { G.from(t, { opacity: 0, y: 24, rotationX: -14, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: t, start: 'top 92%', once: true } }); });
      return;
    }
    var heap = [[-120, 110, 16, -14, -120], [200, -40, -24, 10, -60], [-60, 60, 12, 18, 40], [220, 90, -18, -12, -20], [-220, -40, 22, 8, -140], [90, -90, -12, -20, 30], [-150, 30, 20, 14, -80]];
    var capC = $('.mx-com__cap', stage), unfit = fitter(stage, browser, function () { return (capC ? capC.offsetHeight : 0) + 34; });
    var tl = G.timeline({ defaults: { ease: 'none' } })
      .fromTo(tiles, { x: function (i) { return heap[i][0]; }, y: function (i) { return heap[i][1]; }, rotationY: function (i) { return heap[i][2]; },
        rotationX: function (i) { return heap[i][3]; }, z: function (i) { return heap[i][4]; } },
        { x: 0, y: 0, rotationX: 0, rotationY: 0, z: 0, duration: 1, stagger: .05, ease: 'power2.inOut' }, .1)
      .fromTo(browser, { borderColor: 'rgba(181,181,181,0)', backgroundColor: 'rgba(255,255,255,0)', boxShadow: '0 30px 80px rgba(8,8,8,0)' },
        { borderColor: 'rgba(181,181,181,1)', backgroundColor: 'rgba(255,255,255,1)', boxShadow: '0 30px 80px rgba(8,8,8,.12)', duration: .3 }, 1)
      .fromTo($('.mx-browser__body', browser), { backgroundColor: 'rgba(255,255,255,0)' }, { backgroundColor: 'rgba(255,255,255,1)', duration: .3 }, 1)
      .fromTo(chrome, { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: .25, stagger: .05 }, 1.05)
      .fromTo(keys, { opacity: .3 }, { opacity: 1, duration: .1, stagger: .14 }, .2)
      .to({}, { duration: .2 });
    pin(stage, 1.6, tl);
    return unfit;
  }

  /* 07 */
  var acq = null;
  function acqMotion(desk) {
    var stage = $('[data-mx-acq]'); if (!stage || !acq) return;
    if (desk) {
      var capA = $('.mx-acq__cap', stage), unfitA = fitter(stage, $('[data-mx-amap]', stage), function () { return (capA ? capA.offsetHeight : 0) + 34; });
      acq.layout();
      pin(stage, 2.4, null, { onUpdate: function (self) { routeSet(Math.min(4, Math.floor(self.progress * 5 * .999))); }, onRefresh: function () { acq.layout(); } });
      routeSet(0, true);
      return function () { unfitA(); acq.reset(); };
    } else {
      var i = 0, timer = null;
      visible($('[data-mx-amap]'), function (v) {
        clearInterval(timer);
        if (v) { routeSet(i); timer = setInterval(function () { i = (i + 1) % 5; routeSet(i); }, 2600); }
      });
      return function () { clearInterval(timer); acq.reset(); };
    }
    return function () { acq.reset(); };
  }

  /* 08 */
  function globMotion() {
    var map = $('[data-mx-map]'); if (!map) return;
    var arcs = $$('[data-mx-arc]', map), nodes = $$('[data-mx-node]', map), reach = $('[data-mx-reach]', map);
    arcs.forEach(function (a) { a.setAttribute('pathLength', 1); a.setAttribute('stroke-dasharray', '1 1'); });
    G.timeline({ scrollTrigger: { trigger: map, start: 'top 78%', end: 'bottom 55%', scrub: 1 }, defaults: { ease: 'none' } })
      .fromTo(reach, { attr: { r: 0 } }, { attr: { r: 1100 }, duration: 1, ease: 'power1.in' }, 0)
      .fromTo(arcs, { attr: { 'stroke-dashoffset': 1 } }, { attr: { 'stroke-dashoffset': 0 }, duration: .5, stagger: .07 }, .1)
      .fromTo(nodes, { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: .15, stagger: .07 }, .45);
    G.from($('.mx-map__prod'), { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: map, start: 'top 60%', once: true } });
    G.from($('[data-mx-big]'), { yPercent: 40, opacity: 0, duration: 1.2, ease: 'power4.out', scrollTrigger: { trigger: '[data-mx-big]', start: 'top 88%', once: true } });
    G.from($$('[data-mx-out]'), { opacity: 0, y: 18, duration: .8, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: '.mx-glob__out', start: 'top 85%', once: true } });
  }

  /* 09: a dense composition of waves settles into the quiet lines of a room */
  function closeMotion(desk) {
    var room = $('[data-mx-room]'), g = $('[data-mx-waves]'); if (!room || !g) return;
    var arch = $$('[data-mx-arch] path'), S = { s: 0, t: 0 }, inView = false, N = 9, paths = [];
    for (var i = 0; i < N; i++) paths.push(mk('path', {}, g));
    arch.forEach(function (p) { p.setAttribute('pathLength', 1); p.setAttribute('stroke-dasharray', '1 1'); });
    function draw() {
      var s = S.s, e = Math.pow(1 - s, 1.6);
      for (var i = 0; i < N; i++) {
        var base = lerp(180 + i * 38, 520, sm(s * 1.15)), amp = (30 + (i % 4) * 22) * e, fq = .004 + i * .0011, ph = S.t * (1.2 + i * .23) + i, d = '';
        for (var x = 0; x <= 1600; x += 16) {
          var y = base + Math.sin(x * fq + ph) * amp + Math.sin(x * fq * 2.7 - ph * .8) * amp * .35;
          d += (x ? 'L' : 'M') + x + ' ' + f1(y);
        }
        paths[i].setAttribute('d', d);
        paths[i].setAttribute('opacity', f1(clamp((1 - s) * 1.25, 0, .9) * 10) / 10);
      }
    }
    var tick = function (t, dt) { if (inView && S.s < .999) { S.t += dt / 1000; draw(); } };
    G.ticker.add(tick);
    visible(room, function (v) { inView = v; });
    draw();
    G.timeline({ scrollTrigger: { trigger: room, start: 'top 85%', end: desk ? 'bottom 75%' : 'bottom 85%', scrub: 1 }, defaults: { ease: 'none' } })
      .fromTo(S, { s: 0 }, { s: 1, duration: 1, onUpdate: draw }, 0)
      .fromTo(arch, { attr: { 'stroke-dashoffset': 1 } }, { attr: { 'stroke-dashoffset': 0 }, duration: .6, stagger: .05 }, .35)
      .fromTo($$('[data-mx-end] .mx-ln > span'), { yPercent: 112 }, { yPercent: 0, duration: .3, stagger: .08 }, .7);
    G.from($('.mx-close__q'), { opacity: 0, y: 30, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: '.mx-close__q', start: 'top 85%', once: true } });
    return function () { G.ticker.remove(tick); while (g.firstChild) g.removeChild(g.firstChild); };
  }

  /* ================================================================== boot */
  function init() {
    setupEnv();
    setupLab();
    setupFinder();
    acq = setupAcq();
    on(window, 'resize', function () { if (labE) { labE.size(); labE.render(); } if (hero) hero.size(); });
    if (!live) { R.classList.remove('mx--pre'); if (G && ST) ST.refresh(); return; }
    G.registerPlugin(ST);
    R.classList.add('mx--live');
    hero = heroEngine();
    mm = G.matchMedia();
    mm.add({ d: DESK, m: MOB }, function (ctx) {
      var desk = !!ctx.conditions.d;
      if (!desk && !ctx.conditions.m) return;
      mode = desk ? 'desk' : 'mob';
      R.classList.toggle('mx--desk', desk);
      var undo = [];
      heads();
      undo.push(heroMotion(desk, ctx));
      brandMotion(desk);
      chalMotion(desk);
      undo.push(stratMotion(desk));
      undo.push(labMotion(desk, ctx));
      undo.push(comMotion(desk));
      undo.push(acqMotion(desk));
      globMotion();
      undo.push(closeMotion(desk));
      return function () {
        undo.forEach(function (f) { if (typeof f === 'function') f(); });
        R.classList.remove('mx--desk');
        mode = '';
      };
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
    on(window, 'load', function () { ST.refresh(); });
  }
  function destroy() {
    if (mm) mm.revert();
    off.forEach(function (f) { f(); });
    off = [];
    R.classList.remove('mx--live', 'mx--desk', 'mx--pre');
    R.__mx = 0;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.MMTAcoustixCaseStudy = { destroy: destroy };
})();
