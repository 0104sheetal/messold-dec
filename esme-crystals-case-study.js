/* Esme Crystals case study: "The Art of Every Detail".
   Scope: #esme-crystals-case-study only. Needs gsap + ScrollTrigger (3.12+) for motion; every control works without.
   The facet engine below draws cut stones (and one bezel setting) on 2D canvases: a brilliant-style facet mesh,
   rotated, painter-sorted and lit per facet. No WebGL, so there is nothing to dispose beyond canvases, tickers and
   observers; canvases redraw only when their parameters change.
   Modes: desktop (>= 1024px, motion allowed): pinned, scroll-scrubbed scenes.
          mobile/tablet (< 1024px, motion allowed): no pins; time-based plays on entry, a sticky step view in 04.
          reduced motion or no GSAP: the composed final states, with every control still working.
   window.EsmeCrystalsCaseStudy.destroy() tears everything down. */
(function () {
  'use strict';
  var R = document.getElementById('esme-crystals-case-study');
  if (!R || R.__es) return;
  R.__es = 1;
  var G = window.gsap, ST = window.ScrollTrigger;
  var reduce = !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var live = !!(G && ST) && !reduce;
  var DESK = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)';
  var MOB = '(max-width: 1023px) and (prefers-reduced-motion: no-preference)';
  var off = [], mm = null, gems = {}, PI = Math.PI;

  function $(s, c) { return (c || R).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || R).querySelectorAll(s)); }
  function on(t, e, f, o) { t.addEventListener(e, f, o); off.push(function () { t.removeEventListener(e, f, o); }); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sm(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function seg(p, a, b) { return sm((p - a) / (b - a)); }

  /* ================================================================== facet engine */
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function shapePt(sh, a, r, y) {
    var c = Math.cos(a), s = Math.sin(a), n = sh.n;
    var k = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n);
    return [c * k * r * sh.ax, y, s * k * r * sh.az];
  }
  function finish(V, F, cy) {
    F.forEach(function (f, i) {
      var n = [0, 0, 0], c = [0, 0, 0], v = f.v;
      for (var j = 0; j < v.length; j++) {
        var a = V[v[j]], b = V[v[(j + 1) % v.length]];
        n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]);
        c[0] += a[0] / v.length; c[1] += a[1] / v.length; c[2] += a[2] / v.length;
      }
      n = norm(n);
      if (dot(n, [c[0], c[1] - cy, c[2]]) < 0) n = [-n[0], -n[1], -n[2]];
      f.n = n; f.i = i; f.r = ((i * 37) % 71) / 71; // r: a fixed scatter order for the leather fill
    });
    return { V: V, F: F };
  }
  /* a brilliant-style cut on any superellipse outline: table, 8 stars, 8 kites, 16 upper girdle, girdle band,
     8 pavilion mains, 16 lower girdle, culet. sh = { n: outline exponent (2 oval, 4 cushion), ax, az: aspect } */
  function stoneMesh(sh) {
    var V = [], F = [], q = PI / 4;
    function P(a, r, y) { V.push(shapePt(sh, a, r, y)); return V.length - 1; }
    var T = [], S = [], Gt = [], Gb = [], H = [], k, j;
    for (k = 0; k < 8; k++) { T[k] = P(k * q, .56, .36); S[k] = P((k + .5) * q, .8, .215); H[k] = P((k + .5) * q, .5, -.47); }
    for (j = 0; j < 16; j++) { Gt[j] = P(j * q / 2, 1, .03); Gb[j] = P(j * q / 2, 1, -.03); }
    V.push([0, -.9, 0]); var C = V.length - 1;
    F.push({ v: T.slice(), t: 'g' });
    for (k = 0; k < 8; k++) {
      var nx = (k + 1) % 8, pv = (k + 7) % 8, g0 = 2 * k, g1 = 2 * k + 1, g2 = (2 * k + 2) % 16;
      F.push({ v: [T[k], T[nx], S[k]], t: 'g' });
      F.push({ v: [T[k], S[pv], Gt[g0], S[k]], t: 'g' });
      F.push({ v: [S[k], Gt[g0], Gt[g1]], t: 'g' });
      F.push({ v: [S[k], Gt[g1], Gt[g2]], t: 'g' });
      F.push({ v: [C, H[pv], Gb[g0], H[k]], t: 'g' });
      F.push({ v: [H[k], Gb[g0], Gb[g1]], t: 'g' });
      F.push({ v: [H[k], Gb[g1], Gb[g2]], t: 'g' });
    }
    for (j = 0; j < 16; j++) F.push({ v: [Gt[j], Gt[(j + 1) % 16], Gb[(j + 1) % 16], Gb[j]], t: 'g' });
    return finish(V, F, -.2);
  }
  /* a bezel: a closed metal collar around the girdle, with a rim that lips over the crown edge */
  function bezelMesh(sh) {
    var V = [], F = [], N = 32, j, ri = .93, ro = 1.13, yt = .12, yb = -.2;
    function P(a, r, y) { V.push(shapePt(sh, a, r, y)); return V.length - 1; }
    var it = [], ot = [], ob = [], ib = [];
    for (j = 0; j < N; j++) { var a = j / N * 2 * PI; it[j] = P(a, ri, yt); ot[j] = P(a, ro, yt - .02); ob[j] = P(a, ro, yb); ib[j] = P(a, ri + .05, yb); }
    for (j = 0; j < N; j++) {
      var m = (j + 1) % N;
      F.push({ v: [it[j], it[m], ot[m], ot[j]], t: 'm' });
      F.push({ v: [ot[j], ot[m], ob[m], ob[j]], t: 'm' });
      F.push({ v: [ob[j], ob[m], ib[m], ib[j]], t: 'm' });
    }
    return finish(V, F, -10); // normals point away from a centre far below: rim up, walls out
  }

  function Gem(cv, cfg) {
    this.cv = cv; this.ctx = cv.getContext('2d'); this.cfg = cfg;
    this.stone = stoneMesh(cfg.shape); this.bezel = cfg.bezel ? bezelMesh(cfg.shape) : null;
    this.s = { yaw: .3, pitch: 1, roll: 0, x: .5, y: .5, size: .3, light: 0, alpha: 1, sep: 0, metal: 0, leather: 0 };
    this.W = 0; this.H = 0; this.dpr = 1; this.raf = 0; this.img = null;
    this.resize();
  }
  Gem.prototype.resize = function () {
    var r = this.cv.getBoundingClientRect();
    this.dpr = Math.min(this.cfg.maxDpr || 2, window.devicePixelRatio || 1);
    var W = Math.max(1, Math.round(r.width * this.dpr)), H = Math.max(1, Math.round(r.height * this.dpr));
    if (W !== this.W || H !== this.H) { this.W = this.cv.width = W; this.H = this.cv.height = H; }
    this.draw();
  };
  Gem.prototype.set = function (o) {
    for (var k in o) this.s[k] = o[k];
    var self = this;
    if (!this.raf) this.raf = requestAnimationFrame(function () { self.raf = 0; self.draw(); });
  };
  Gem.prototype.draw = function () {
    var c = this.ctx, s = this.s, W = this.W, H = this.H, d = this.dpr, cfg = this.cfg;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    if (s.alpha <= .002 || s.size <= 0) return;
    var cx = s.x * W, cy = s.y * H, sc = s.size * Math.min(W, H), D = 5;
    var cyw = Math.cos(s.yaw), syw = Math.sin(s.yaw), cp = Math.cos(s.pitch), sp = Math.sin(s.pitch), cr = Math.cos(s.roll), sr = Math.sin(s.roll);
    function rot(p) {
      var x = p[0] * cyw + p[2] * syw, z = -p[0] * syw + p[2] * cyw, y = p[1];
      var y2 = y * cp - z * sp, z2 = y * sp + z * cp;          // pitch: pi/2 looks straight down onto the table
      return [x * cr - y2 * sr, x * sr + y2 * cr, z2];
    }
    var L = norm([Math.cos(s.light) * .9, .7, .6 + Math.sin(s.light) * .5]), Hh = norm([L[0], L[1], L[2] + 1]);
    var list = [];
    function add(mesh, dy, kind) {
      var RV = mesh.V.map(function (p) { var r = rot([p[0], p[1] + dy, p[2]]); var k = D / (D - r[2]); return [cx + r[0] * sc * k, cy - r[1] * sc * k, r[2]]; });
      mesh.F.forEach(function (f) {
        var z = 0, pts = [];
        for (var j = 0; j < f.v.length; j++) { var q = RV[f.v[j]]; pts.push(q); z += q[2]; }
        list.push({ f: f, p: pts, z: z / f.v.length, n: rot(f.n), k: kind });
      });
    }
    add(this.stone, s.sep * .75, 'g');
    if (this.bezel && s.metal > .002) add(this.bezel, -s.sep * .75, 'm');
    list.sort(function (a, b) { return a.z - b.z; });
    var t = cfg.tint, disp = cfg.disp || 0, A = s.alpha;
    c.lineJoin = 'round';
    for (var i = 0; i < list.length; i++) {
      var e = list[i], n = e.n, f = e.f, front = n[2] > 0;
      c.beginPath();
      for (var j = 0; j < e.p.length; j++) c[j ? 'lineTo' : 'moveTo'](e.p[j][0], e.p[j][1]);
      c.closePath();
      if (e.k === 'm') {
        var dm = .5 + .5 * dot(n, L), spm = Math.pow(Math.max(0, dot(n, Hh)), 22);
        c.globalAlpha = A * s.metal;
        c.fillStyle = 'rgb(' + Math.round(lerp(96, 250, dm) + 60 * spm) + ',' + Math.round(lerp(70, 222, dm) + 50 * spm) + ',' + Math.round(lerp(30, 150, dm) + 60 * spm) + ')';
        c.fill();
        continue;
      }
      if (!front) {                                   // seen through the stone: the scintillating mosaic
        var b = .05 + .95 * Math.pow(.5 + .5 * Math.sin(f.i * 2.3 + s.yaw * 3.1 + s.light * 1.7 + n[0] * 4), 6);
        c.globalAlpha = A * .97;
        c.fillStyle = grad(c, e.p, t, b * .45, b);
        c.fill();
      } else {
        var dd = Math.max(0, dot(n, L)), spc = Math.pow(Math.max(0, dot(n, Hh)), 46), fr = 1 - n[2];
        var lv = .22 + .62 * dd;
        c.globalAlpha = A * (.34 + .46 * fr);
        c.fillStyle = grad(c, e.p, t, lv * .55, lv * 1.15);
        c.fill();
        c.globalCompositeOperation = 'lighter';
        if (spc > .01) { c.globalAlpha = A * Math.min(1, spc * 1.1); c.fillStyle = '#FFFFFF'; c.fill(); }
        if (disp) {
          var da = Math.pow(Math.max(0, dot(n, Hh)), 12) * .2 * disp;
          if (da > .01) { c.globalAlpha = A * da; c.fillStyle = 'hsl(' + Math.round((f.i * 47 + s.yaw * 210 + s.light * 90) % 360) + ',70%,60%)'; c.fill(); }
        }
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = A * (.1 + .22 * fr);
        c.strokeStyle = '#FFFFFF';
        c.lineWidth = Math.max(.5, .7 * d);
        c.stroke();
      }
      if (s.leather > 0 && this.img && this.img.complete && this.img.naturalWidth) {   // facet by facet, the stone turns to leather
        var la = clamp(s.leather * 2.2 - f.r * 1.2, 0, 1);
        if (la > 0) {
          var im = this.img, iw = sc * 2.6, ih = iw * im.naturalHeight / im.naturalWidth;
          c.save(); c.clip(); c.globalAlpha = A * la;
          c.drawImage(im, cx - iw * .38, cy - ih * .64, iw, ih);
          c.restore();
        }
      }
    }
    // one soft bloom where the light meets the crown
    if (cfg.disp) {
      var bx = cx + L[0] * sc * .45, by = cy - L[1] * sc * .3, rg = c.createRadialGradient(bx, by, 0, bx, by, sc * .7);
      rg.addColorStop(0, 'rgba(255,255,255,.2)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = A * (1 - s.leather); c.fillStyle = rg;
      c.fillRect(bx - sc * .7, by - sc * .7, sc * 1.4, sc * 1.4);
      c.globalCompositeOperation = 'source-over';
    }
    c.globalAlpha = 1;
  };

  // a facet's own falloff: darker at its first vertex, brighter towards the far side
  function grad(c, p, t, a, b) {
    var x0 = p[0][0], y0 = p[0][1], x1 = 0, y1 = 0, n = p.length;
    for (var i = 0; i < n; i++) { x1 += p[i][0] / n; y1 += p[i][1] / n; }
    x1 = x0 + (x1 - x0) * 2; y1 = y0 + (y1 - y0) * 2;
    if (Math.abs(x1 - x0) + Math.abs(y1 - y0) < 1) x1 += 1;
    var g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgb(' + Math.min(255, Math.round(t[0] * a)) + ',' + Math.min(255, Math.round(t[1] * a)) + ',' + Math.min(255, Math.round(t[2] * a)) + ')');
    g.addColorStop(1, 'rgb(' + Math.min(255, Math.round(t[0] * b)) + ',' + Math.min(255, Math.round(t[1] * b)) + ',' + Math.min(255, Math.round(t[2] * b)) + ')');
    return g;
  }
  var GEMCFG = {
    hero: { shape: { n: 2, ax: .8, az: 1 }, tint: [214, 218, 228], disp: 1, maxDpr: 1.5 },
    exp: { shape: { n: 4, ax: 1, az: 1 }, tint: [150, 128, 206], disp: .5, bezel: 1 },
    res: { shape: { n: 2, ax: 1, az: 1 }, tint: [210, 214, 224], disp: 1 },
    next: { shape: { n: 2, ax: 1, az: 1 }, tint: [210, 214, 224], disp: .8, maxDpr: 1.5 }
  };
  $$('[data-es-gem]').forEach(function (cv) {
    if (!cv.getContext) return;
    var k = cv.getAttribute('data-es-gem');
    gems[k] = new Gem(cv, GEMCFG[k]);
  });
  // composed states for every mode: the opening and closing stones end hidden; 04 ends on the photograph
  if (gems.hero) gems.hero.set({ alpha: 0 });
  if (gems.next) gems.next.set({ alpha: 0 });
  if (gems.exp) gems.exp.set({ alpha: 0 });
  if (gems.res) gems.res.set({ yaw: .55, pitch: 1.02, size: .4, light: .6 });
  if (gems.next) {
    var leather = new Image();
    leather.decoding = 'async';
    leather.src = (($('.es-next__img') || {}).currentSrc || 'assets/img/cl-bucket-900.webp');
    gems.next.img = leather;
  }
  function resizeGems() { for (var k in gems) gems[k].resize(); }
  var rzT = 0;
  on(window, 'resize', function () { clearTimeout(rzT); rzT = setTimeout(resizeGems, 120); });

  /* ================================================================== controls (every mode) */
  // 02 exhibition tabs
  var exTabs = $$('[data-es-tab]'), exItems = $$('[data-es-item]'), track = $('[data-es-track]'), count = $('[data-es-count]');
  var exState = { i: 0, desk: false, st: null };
  function exMark(i) {
    exState.i = i;
    exTabs.forEach(function (t, j) { t.setAttribute('aria-selected', j === i ? 'true' : 'false'); t.tabIndex = j === i ? 0 : -1; });
    if (count) count.textContent = '0' + (i + 1);
  }
  function exGo(i, focus) {
    i = (i + exItems.length) % exItems.length;
    exMark(i);
    if (focus) exTabs[i].focus();
    if (exState.desk && exState.st) {
      var st = exState.st, y = st.start + (st.end - st.start) * (i / (exItems.length - 1)) + (i ? -2 : 2);
      window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    } else if (track) {
      track.scrollTo({ left: exItems[i].offsetLeft - track.offsetLeft - parseFloat(getComputedStyle(track).paddingLeft || 0), behavior: reduce ? 'auto' : 'smooth' });
    }
  }
  exTabs.forEach(function (t, i) {
    on(t, 'click', function () { exGo(i); });
    on(t, 'keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); exGo(i + 1, true); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); exGo(i - 1, true); }
      else if (e.key === 'Home') { e.preventDefault(); exGo(0, true); }
      else if (e.key === 'End') { e.preventDefault(); exGo(exItems.length - 1, true); }
    });
  });
  if (track) {
    var tsT = 0;
    on(track, 'scroll', function () {
      if (exState.desk) return;
      clearTimeout(tsT);
      tsT = setTimeout(function () {
        var x = track.scrollLeft, best = 0, bd = 1e9;
        exItems.forEach(function (it, j) { var dd = Math.abs(it.offsetLeft - track.offsetLeft - x); if (dd < bd) { bd = dd; best = j; } });
        if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 4) best = exItems.length - 1 > best && bd > 40 ? exItems.length - 1 : best;
        exMark(best);
      }, 90);
    }, { passive: true });
  }

  // 07 journey stages
  var jTabs = $$('[data-es-jtab]'), jPanels = $$('[data-es-jp]'), jScr = $$('[data-es-scr]'), jImg = $('.es-jour__img');
  var CROPS = [{ s: 1, x: 0, y: 0 }, { s: 1.7, x: -6, y: 4 }, { s: 1.3, x: 5, y: -3 }, { s: 2.2, x: -9, y: 6 }, { s: 1.12, x: 2, y: 0 }];
  var jState = { i: -1, desk: false, st: null, auto: 0, touched: false };
  function jSet(i, instant) {
    if (i === jState.i) return;
    jState.i = i;
    jTabs.forEach(function (t, j) { t.setAttribute('aria-selected', j === i ? 'true' : 'false'); t.tabIndex = j === i ? 0 : -1; });
    jPanels.forEach(function (p, j) { p.classList.toggle('is-on', j === i); });
    jScr.forEach(function (p, j) { p.classList.toggle('is-on', j === i); });
    if (jImg) {
      var c = CROPS[i];
      if (G && !reduce && !instant) G.to(jImg, { scale: c.s, xPercent: c.x, yPercent: c.y, duration: 1.1, ease: 'power3.inOut', overwrite: true });
      else jImg.style.transform = 'translate(' + c.x + '%,' + c.y + '%) scale(' + c.s + ')';
    }
  }
  function jGo(i, focus) {
    i = (i + jTabs.length) % jTabs.length;
    jState.touched = true;
    if (focus) jTabs[i].focus();
    if (jState.desk && jState.st) {
      var st = jState.st;
      window.scrollTo({ top: st.start + (st.end - st.start) * ((i + .5) / jTabs.length), behavior: reduce ? 'auto' : 'smooth' });
    } else jSet(i);
  }
  jTabs.forEach(function (t, i) {
    on(t, 'click', function () { jGo(i); });
    on(t, 'keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); jGo(i + 1, true); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); jGo(i - 1, true); }
    });
  });
  jSet(0, true);

  // 04 step readout
  var xSteps = $$('[data-es-xstep]'), xItems = $$('[data-es-xi]');
  function xMark(i) {
    xSteps.forEach(function (s, j) { s.classList.toggle('is-on', j === i); });
    xItems.forEach(function (s, j) { s.classList.toggle('is-on', j === i); });
  }
  xMark(4);
  // 05 / 06 readouts
  var drops = $$('[data-es-drop]'), gcs = $$('[data-es-gc]');
  function dropMark(n) { drops.forEach(function (d, j) { d.classList.toggle('is-on', j < n); }); }
  function gcMark(i) { gcs.forEach(function (d, j) { d.classList.toggle('is-on', j === i); }); }
  dropMark(drops.length); gcMark(-1);

  /* ================================================================== scene parameters (shared by both motion modes) */
  // 01: p 0..1 -> stone macro, then settles onto the clear oval of the photograph (photo centre at fc)
  function heroGem(p, fc, stoneR) {
    var g = gems.hero; if (!g) return;
    var a = seg(p, .3, .5);
    g.set({
      x: lerp(.5 + .05 * Math.sin(p * 4), fc[0], a), y: lerp(.54 - .06 * p, fc[1], a),
      size: lerp(1.5 - p * .9, stoneR, sm((p - .26) / .22)),
      yaw: .2 + p * 1.6, pitch: lerp(1.32, 1.5, a), roll: .08 - p * .2, light: -1.2 + p * 5,
      alpha: 1 - seg(p, .44, .54)
    });
  }
  // 04: p 0..1 -> the stone, its facets, the setting, the metal, the finished piece
  function expGem(p) {
    var g = gems.exp; if (!g) return;
    var pull = seg(p, .14, .34), apart = seg(p, .36, .5), join = seg(p, .58, .78);
    g.set({
      size: lerp(1.15, .27, pull), x: .5 + .14 * (1 - pull) * Math.sin(p * 9), y: lerp(.55, .48, pull),
      pitch: lerp(1.45, .42, pull) + (1.02 - .42) * join, yaw: .3 + p * 2.4, roll: lerp(0, -.12, pull),
      light: -1 + p * 6, sep: apart * (1 - join), metal: apart, alpha: 1 - seg(p, .86, .95)
    });
    xMark(Math.min(4, Math.floor(p * 5 + .001)));
  }
  // 08: p 0..1 -> the stone comes into light
  function resGem(p, spin) {
    var g = gems.res; if (!g) return;
    g.set({ size: lerp(.22, .4, sm(p * 1.6)), yaw: .55 + p * 1.8 + (spin || 0), pitch: 1.02, light: -1.4 + p * 4.4, alpha: sm(p * 3) });
  }
  // 09: p 0..1 -> stone fills the frame, turns to leather, hands over to the bag
  function nextGem(p, bc) {
    var g = gems.next; if (!g) return;
    g.set({
      x: bc[0], y: bc[1], size: lerp(.22, 1.9, seg(p, .04, .34)), yaw: .3 + p * 1.4, pitch: lerp(1.1, 1.5, seg(p, 0, .3)),
      light: p * 4, leather: seg(p, .26, .5), alpha: 1 - seg(p, .5, .58)
    });
  }
  // layout box of el inside host, ignoring any transform GSAP has applied (offsets, not client rects)
  function relRect(el, host) {
    var x = 0, y = 0, e = el;
    while (e && e !== host) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
    return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight, W: host.offsetWidth, H: host.offsetHeight };
  }
  // FLIP: the transform that makes el cover its host, centred
  function cover(el, host) {
    var r = relRect(el, host), s = Math.max(r.W / r.w, r.H / r.h) * 1.02;
    return { x: r.W / 2 - (r.x + r.w / 2), y: r.H / 2 - (r.y + r.h / 2), scale: s };
  }

  /* ================================================================== motion */
  var visT = [];
  function whileVisible(el, fn) {   // a ticker that runs only while el is on screen
    var run = false, tick = function () { fn(); };
    var io = new IntersectionObserver(function (es) {
      var v = es[0].isIntersecting;
      if (v && !run) { G.ticker.add(tick); run = true; } else if (!v && run) { G.ticker.remove(tick); run = false; }
    });
    io.observe(el);
    var k = function () { io.disconnect(); if (run) G.ticker.remove(tick); };
    visT.push(k);
    return k;
  }

  function scenes(desk) {
    var T = [];
    function pin(el, len, tl, extra) {
      var o = { trigger: el, start: 'top top', end: '+=' + len, pin: true, scrub: .6, anticipatePin: 1, invalidateOnRefresh: true, animation: tl };
      for (var k in extra) o[k] = extra[k];
      var st = ST.create(o); T.push(st); return st;
    }

    /* ---------------------------------------------------------- 01 hero */
    var hs = $('[data-es-hero]'), frame = $('[data-es-hframe]'), zoom = $('[data-es-hzoom]'), plate = $('[data-es-hplate]');
    var hLines = $$('[data-es-hh] .es-ln > span'), hFade = $$('[data-es-hfade]'), cue = $('[data-es-hcue]');
    var hp = { p: 0 }, Z0 = 2.5;
    function heroFrame() {               // the photo stone's centre and size, in gem-canvas units, at full zoom
      var r = relRect(frame, hs), c = desk ? cover(frame, hs) : { x: 0, y: 0, scale: 1 };
      var fx = r.x + r.w / 2 + c.x, fy = r.y + r.h / 2 + c.y, w = r.w * c.scale * Z0;
      return { fc: [fx / r.W, fy / r.H], R: (w * .055) / Math.min(r.W, r.H) };
    }
    var hf = null;
    function hUpd() { if (!hf) hf = heroFrame(); heroGem(hp.p, hf.fc, hf.R); }
    var htl = G.timeline({ defaults: { ease: 'none' }, onUpdate: hUpd });
    htl.fromTo(hp, { p: 0 }, { p: 1, duration: 1 }, 0)
      .fromTo(frame, { autoAlpha: 0 }, { autoAlpha: 1, duration: .1 }, .38)
      .fromTo(zoom, { scale: Z0 }, { scale: 1, duration: .34, ease: 'power2.inOut' }, .48)
      .fromTo(hLines, { yPercent: 110 }, { yPercent: 0, duration: .2, stagger: .06, ease: 'power3.out' }, .56)
      .fromTo(hFade, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: .14, stagger: .03, ease: 'power2.out' }, .76)
      .fromTo(plate, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: .14, ease: 'power2.out' }, .8);
    if (desk) {
      htl.fromTo(frame, { x: function () { return cover(frame, hs).x; }, y: function () { return cover(frame, hs).y; }, scale: function () { return cover(frame, hs).scale; } },
        { x: 0, y: 0, scale: 1, duration: .34, ease: 'power2.inOut' }, .48);
      if (cue) htl.to(cue, { autoAlpha: 0, duration: .05 }, 0);
      pin(hs, '160%', htl, { onRefresh: function () { hf = null; if (gems.hero) gems.hero.resize(); hUpd(); } });
    } else {
      htl.duration(1); htl.pause();
      var hdc = G.delayedCall(.35, function () { G.to(htl, { progress: 1, duration: 6.2, ease: 'power1.inOut' }); });
      T.push({ kill: function () { hdc.kill(); G.killTweensOf(htl); } });
    }
    T.push({ kill: function () { htl.kill(); } });

    /* ---------------------------------------------------------- 02 brand */
    var bs = $('[data-es-brand]');
    if (desk) {
      exState.desk = true;
      var n = exItems.length, btl = G.timeline({ defaults: { ease: 'none' } });
      G.set(exItems.slice(1), { autoAlpha: 0 });
      for (var i = 1; i < n; i++) {
        var at = i - 1 + .35;
        btl.to(exItems[i - 1], { autoAlpha: 0, scale: 1.06, duration: .45, ease: 'power2.in' }, at)
          .fromTo(exItems[i], { autoAlpha: 1, clipPath: 'circle(0% at 50% 44%)', scale: 1.14 },
            { clipPath: 'circle(76% at 50% 44%)', scale: 1, duration: .6, ease: 'power2.out', immediateRender: false }, at + .1);
      }
      btl.to({}, { duration: .35 });
      exState.st = pin(bs, '220%', btl, {
        onUpdate: function (st) { var k = Math.round(st.progress * (n - 1)); if (k !== exState.i) exMark(k); }
      });
      T.push({ kill: function () { exState.desk = false; exState.st = null; G.set(exItems, { clearProps: 'all' }); } });
    }

    /* ---------------------------------------------------------- 03 challenge */
    var cs = $('[data-es-chal]'), tiles = $$('[data-es-tile]'), bars = $$('.es-mo__bar'), chs = $$('[data-es-ch]'), mo = $('[data-es-mosaic]');
    var SC = [[-.26, -.14, -5], [.04, -.3, 4], [.3, -.1, 6], [-.3, .18, 4], [0, .28, -4], [.28, .16, -6]];
    var ctl = G.timeline({ defaults: { ease: 'power2.inOut' } });
    ctl.fromTo(tiles, {
      x: function (j) { return SC[j][0] * mo.offsetWidth / 3; }, y: function (j) { return SC[j][1] * mo.offsetWidth / 3; },
      rotation: function (j) { return SC[j][2]; }, scale: .8, outlineColor: 'rgba(255,255,255,.35)'
    }, { x: 0, y: 0, rotation: 0, scale: 1, outlineColor: 'rgba(255,255,255,0)', duration: .6, stagger: .04 }, 0)
      .fromTo(bars, { opacity: 1 }, { opacity: 0, duration: .3, stagger: .03 }, .2)
      .fromTo(chs, { autoAlpha: .12, y: 22 }, { autoAlpha: 1, y: 0, duration: .3, stagger: .12, ease: 'power2.out' }, .36);
    if (desk) pin(cs, '140%', ctl);
    else { ctl.duration(2.6); ctl.pause(); T.push(ST.create({ trigger: mo, start: 'top 78%', once: true, onEnter: function () { ctl.play(); } })); }

    /* ---------------------------------------------------------- 04 experience */
    var es = $('[data-es-exp]'), xphoto = $('[data-es-xphoto]'), xp = { p: 0 };
    var xtl = G.timeline({ defaults: { ease: 'none' }, onUpdate: function () { expGem(xp.p); } });
    xtl.fromTo(xp, { p: 0 }, { p: 1, duration: 1 }, 0)
      .fromTo(xphoto, { clipPath: 'circle(0% at 50% 48%)' }, { clipPath: 'circle(75% at 50% 48%)', duration: .12, ease: 'power2.inOut' }, .84);
    if (desk) pin(es, '260%', xtl);
    else {
      xtl.pause();
      xItems.forEach(function (it, j) {
        var stx = ST.create({ trigger: it, start: 'top 72%', end: 'bottom 40%',
          onToggle: function (self) { if (self.isActive) G.to(xtl, { progress: [.08, .26, .45, .7, 1][j], duration: 1.4, ease: 'power2.inOut', overwrite: true }); } });
        T.push(stx);
      });
    }

    /* ---------------------------------------------------------- 05 limited edition */
    var ls = $('[data-es-lim]'), body = $('[data-es-bbody]'), lbox = $('[data-es-box]'), glow = $('[data-es-glow]'), lphoto = $('[data-es-lphoto]');
    var limg = $('.es-lim__img'), ltitle = $('[data-es-ltitle]'), lp = $('[data-es-lp]'), dp = { p: 0 };
    var B0 = desk ? 1 : .55;
    var ltl = G.timeline({ defaults: { ease: 'none' }, onUpdate: function () { dropMark(Math.round(dp.p * drops.length)); } });
    ltl.fromTo(body, { '--lid': '0deg', '--bs': B0 }, { '--lid': '108deg', duration: .22, ease: 'power2.inOut' }, 0)
      .fromTo(glow, { opacity: 0 }, { opacity: 1, duration: .14 }, .1)
      .fromTo(body, { '--bs': B0 }, { '--bs': B0 * 3, duration: .18, ease: 'power2.in', immediateRender: false }, .24)
      .fromTo(lbox, { autoAlpha: 1 }, { autoAlpha: 0, duration: .07 }, .36)
      .fromTo(lphoto, { clipPath: 'circle(0% at 50% 52%)' }, { clipPath: 'circle(76% at 50% 52%)', duration: .17, ease: 'power2.inOut' }, .27)
      .fromTo(limg, { scale: 1.35 }, { scale: 1, duration: .36, ease: 'power1.out' }, .27)
      .fromTo(ltitle, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: .12, ease: 'power2.out' }, .48)
      .fromTo(lp, { autoAlpha: 0, x: desk ? 90 : 0, y: desk ? 0 : 40 }, { autoAlpha: 1, x: 0, y: 0, duration: .16, ease: 'power2.out' }, .62)
      .fromTo(dp, { p: 0 }, { p: 1, duration: .6 }, .32)
      .to({}, { duration: .08 });
    if (desk) pin(ls, '260%', ltl);
    else { ltl.pause(); ltl.duration(5); T.push(ST.create({ trigger: $('[data-es-lscene]'), start: 'top 70%', once: true, onEnter: function () { ltl.play(); } })); }
    T.push({ kill: function () { ltl.kill(); } });

    /* ---------------------------------------------------------- 06 growth engine */
    var gs = $('[data-es-grow]'), post = $('[data-es-post]'), chrome = $$('[data-es-pchrome]'), search = $('[data-es-search]'), chat = $('[data-es-chat]'), bubs = $$('[data-es-bub]');
    var ge = $('[data-es-ge]'), gp = { p: 0 };
    var gtl = G.timeline({ defaults: { ease: 'none' }, onUpdate: function () { gcMark(gp.p < .02 ? -1 : gp.p < .34 ? 0 : gp.p < .62 ? 1 : 2); } });
    gtl.fromTo(gp, { p: 0 }, { p: 1, duration: 1 }, 0)
      .fromTo(chrome, { autoAlpha: 0 }, { autoAlpha: 1, duration: .1, stagger: .03 }, .14)
      .fromTo(search, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: .16, ease: 'power2.out' }, .36)
      .fromTo(chat, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: .14, ease: 'power2.out' }, .64)
      .fromTo(bubs, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: .06, stagger: .05, ease: 'power2.out' }, .72);
    if (desk) {
      gtl.fromTo(post, { x: function () { var a = relRect(post, ge); return a.W / 2 - (a.x + a.w / 2); }, scale: 1.12 }, { x: 0, scale: 1, duration: .26, ease: 'power2.inOut' }, .02);
      pin(gs, '220%', gtl);
    } else { gtl.pause(); gtl.duration(4.2); T.push(ST.create({ trigger: ge, start: 'top 70%', once: true, onEnter: function () { gtl.play(); } })); }

    /* ---------------------------------------------------------- 07 journey */
    var js = $('[data-es-jour]');
    jState.desk = desk;
    if (desk) {
      jState.st = pin(js, '220%', G.timeline().to({}, { duration: 1 }), {
        onUpdate: function (st) { jSet(Math.min(4, Math.floor(st.progress * 5))); }
      });
    } else {
      var jt = 0, jrun = false;
      var jtick = function () { if (!jState.touched) jSet((jState.i + 1) % jTabs.length); };
      var jio = new IntersectionObserver(function (e) {
        if (e[0].isIntersecting && !jrun) { jt = setInterval(jtick, 3200); jrun = true; }
        else if (!e[0].isIntersecting && jrun) { clearInterval(jt); jrun = false; }
      }, { threshold: .35 });
      jio.observe($('[data-es-phone]'));
      T.push({ kill: function () { jio.disconnect(); clearInterval(jt); } });
    }
    T.push({ kill: function () { jState.desk = false; jState.st = null; } });

    /* ---------------------------------------------------------- 08 results */
    var rs = $('[data-es-res]'), rp = { p: 0 }, spin = { a: 0 };
    var mA = $('[data-es-m="0"]'), mB = $('[data-es-m="1"]'), rpara = $('[data-es-rp]');
    var rtl = G.timeline({ defaults: { ease: 'none' }, onUpdate: function () { resGem(rp.p, spin.a); } });
    rtl.fromTo(rp, { p: 0 }, { p: 1, duration: 1 }, 0)
      .fromTo(mA, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: .3, ease: 'power2.inOut' }, .22)
      .fromTo(mB, { clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)', duration: .26, ease: 'power2.inOut' }, .5)
      .fromTo(rpara, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: .16, ease: 'power2.out' }, .78);
    if (desk) pin(rs, '160%', rtl);
    else { rtl.pause(); rtl.duration(3.6); T.push(ST.create({ trigger: $('.es-res__core'), start: 'top 72%', once: true, onEnter: function () { rtl.play(); } })); }
    if (gems.res) T.push({ kill: whileVisible($('.es-res__gem'), function () { spin.a += .0035; resGem(rp.p, spin.a); }) });

    /* ---------------------------------------------------------- 09 next case study */
    var ns = $('[data-es-next]'), nst = $('.es-next__stage'), bag = $('[data-es-bag]'), bimg = $('.es-next__img'), ncopy = $('[data-es-ncopy]');
    var np = { p: 0 }, ZL = 3.2, bc = null;
    function nUpd() {
      if (!bc) { var r = relRect(bag, nst), c = desk ? cover(bag, nst) : { x: 0, y: 0 }; bc = [(r.x + r.w / 2 + c.x) / r.W, (r.y + r.h / 2 + c.y) / r.H]; }
      nextGem(np.p, bc);
    }
    var ntl = G.timeline({ defaults: { ease: 'none' }, onUpdate: nUpd });
    ntl.fromTo(np, { p: 0 }, { p: 1, duration: 1 }, 0)
      .fromTo(bag, { autoAlpha: 0 }, { autoAlpha: 1, duration: .08 }, .47)
      .fromTo(bimg, { scale: ZL }, { scale: 1, duration: .3, ease: 'power2.inOut' }, .56)
    if (desk) {
      ntl.fromTo(ncopy, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: .14, ease: 'power2.out' }, .8);
      ntl.fromTo(bag, { x: function () { return cover(bag, nst).x; }, y: function () { return cover(bag, nst).y; }, scale: function () { return cover(bag, nst).scale; } },
        { x: 0, y: 0, scale: 1, duration: .3, ease: 'power2.inOut' }, .56);
      pin(ns, '180%', ntl, { onRefresh: function () { bc = null; if (gems.next) gems.next.resize(); nUpd(); } });
    } else { ntl.pause(); ntl.duration(4.6); T.push(ST.create({ trigger: ns, start: 'top 55%', once: true, onEnter: function () { bc = null; ntl.play(); } })); }

    return function () {
      T.forEach(function (t) { t.kill(); });
      [htl, ctl, xtl, ltl, gtl, rtl, ntl].forEach(function (t) { t.kill(); });
      G.set([frame, zoom, plate, cue, tiles, bars, chs, xphoto, body, lbox, glow, lphoto, limg, ltitle, lp, post, search, chat, mA, mB, rpara, bag, bimg, ncopy, jImg]
        .concat(hLines, hFade, chrome, bubs).filter(Boolean), { clearProps: 'all' });
      if (gems.hero) gems.hero.set({ alpha: 0 });
      if (gems.next) gems.next.set({ alpha: 0, leather: 0 });
      if (gems.exp) gems.exp.set({ alpha: 0 });
      if (gems.res) gems.res.set({ yaw: .55, pitch: 1.02, size: .4, light: .6, alpha: 1 });
      xMark(4); dropMark(drops.length); gcMark(-1);
      var ji = jState.i; jState.i = -1; jSet(ji < 0 ? 0 : ji, true);
    };
  }

  if (live) {
    ST.config({ ignoreMobileResize: true });
    R.classList.add('es--live');
    mm = G.matchMedia();
    mm.add(DESK, function () { R.classList.add('es--desk'); resizeGems(); var k = scenes(true); return function () { k(); R.classList.remove('es--desk'); }; });
    mm.add(MOB, function () { resizeGems(); var k = scenes(false); return k; });
    var refresh = function () { resizeGems(); };
    ST.addEventListener('refresh', refresh);
    off.push(function () { ST.removeEventListener('refresh', refresh); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (R.__es) ST.refresh(); });
  }
  R.classList.remove('es--pre');

  window.EsmeCrystalsCaseStudy = {
    destroy: function () {
      if (mm) { mm.revert(); mm = null; }
      visT.forEach(function (k) { k(); }); visT = [];
      off.forEach(function (f) { f(); }); off = [];
      for (var k in gems) { if (gems[k].raf) cancelAnimationFrame(gems[k].raf); gems[k].ctx.clearRect(0, 0, gems[k].W, gems[k].H); gems[k].cv.width = gems[k].cv.height = 0; }
      gems = {};
      R.classList.remove('es--live', 'es--desk', 'es--pre');
      R.__es = 0;
    }
  };
})();
