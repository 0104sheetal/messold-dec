/* Desi Drama Queen case study — "The Personalisation Thread". No dependencies (Relief is bundled above).
   One embroidered thread runs through the page: it stitches under a name, outlines the pouch, connects products,
   breaks on each constraint, splits into five workstreams, stitches through the storefront, links the growth system,
   becomes precise connection lines, rises as the results trajectory and leads into the next case study. */
(function () {
  'use strict';
  var root = document.getElementById('ddq-case-study');
  if (!root) return;
  var C = root.classList;
  var motion = C.contains('dcs--motion');
  var hasGL = C.contains('dcs--gl');
  var NS = 'http://www.w3.org/2000/svg';

  function q(s, el) { return (el || root).querySelector(s); }
  function qa(s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function eio(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function eo(t) { return 1 - Math.pow(1 - t, 3); }
  function mk(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function rel(el, to) { var a = el.getBoundingClientRect(), b = to.getBoundingClientRect(); return [a.left - b.left + a.width / 2, a.top - b.top + a.height / 2]; }
  function f1(n) { return Math.round(n * 10) / 10; }

  var vw = 0, vh = 0, bar = 0, pin = false, mobile = false;

  /* ---------------------------------------------------------------- layout: real header height + pin mode */
  function measure() {
    vw = window.innerWidth; vh = window.innerHeight;
    mobile = vw < 768;
    var hdr = document.querySelector('.ms-hdr-unique-site-header');
    bar = 0;
    if (hdr) {
      // Only reserve space if the header really stays on screen. A sticky header whose wrapper is no taller
      // than itself (the current Messold markup) scrolls away with the page, so it needs no clearance.
      var pos = getComputedStyle(hdr).position, hh = hdr.getBoundingClientRect().height, par = hdr.parentElement;
      var stays = pos === 'fixed' || (pos === 'sticky' && par && par.getBoundingClientRect().height > hh + 2);
      if (stays) bar = Math.round(hh);
    }
    root.style.setProperty('--bar', bar + 'px');
    var p = motion && vw >= 1024 && vh >= 620;
    if (p !== pin) { pin = p; C.toggle('dcs--pin', pin); }
  }
  function pinP(sec) {
    var r = q('.dcs-pin', sec).getBoundingClientRect();
    var run = r.height - (vh - bar);
    return run > 0 ? clamp((bar - r.top) / run, 0, 1) : 1;
  }
  // progress of an element crossing the viewport (top at a·vh → top at b·vh); 1 without motion
  function cross(el, a, b) {
    if (!motion) return 1;
    var r = el.getBoundingClientRect();
    return clamp((a * vh - r.top) / ((a - b) * vh), 0, 1);
  }
  function near(el, m) {
    var r = el.getBoundingClientRect();
    return r.bottom > -vh * (m || .5) && r.top < vh * (1 + (m || .5));
  }

  /* ---------------------------------------------------------------- the thread
     Layered SVG strokes: soft contact shadow, body, two plies of twisted fibre, a glint at the needle.
     Drawing is a mask (pathLength 1), so the ply pattern stays put while the thread grows. */
  var TID = 0;
  function smooth(p, closed) {
    if (!p.length) return '';
    var d = 'M' + f1(p[0][0]) + ' ' + f1(p[0][1]);
    for (var i = 0; i < p.length - 1; i++) {
      var a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
      d += 'C' + f1(b[0] + (c[0] - a[0]) / 6) + ' ' + f1(b[1] + (c[1] - a[1]) / 6) + ' ' + f1(c[0] - (e[0] - b[0]) / 6) + ' ' + f1(c[1] - (e[1] - b[1]) / 6) + ' ' + f1(c[0]) + ' ' + f1(c[1]);
    }
    return d + (closed ? 'Z' : '');
  }
  function Thread(svg, cls) {
    var id = 'dcs-m' + (++TID);
    this.svg = svg;
    var defs = svg.querySelector('defs') || mk('defs', {}, svg);
    var m = mk('mask', { id: id, maskUnits: 'userSpaceOnUse', x: -4000, y: -4000, width: 12000, height: 12000 }, defs);
    this.m = mk('path', { 'class': 'dcs-thr__m', pathLength: 1 }, m);
    this.g = mk('g', { 'class': 'dcs-thr ' + (cls || ''), mask: 'url(#' + id + ')' }, svg);
    this.sh = mk('path', { 'class': 'dcs-thr__sh' }, this.g);
    this.b = mk('path', { 'class': 'dcs-thr__b' }, this.g);
    this.p1 = mk('path', { 'class': 'dcs-thr__p1' }, this.g);
    this.p2 = mk('path', { 'class': 'dcs-thr__p2' }, this.g);
    this.head = mk('circle', { 'class': 'dcs-thr__h ' + (cls || ''), r: 0 }, svg);
    this.d = ''; this.w = 0; this.k = -1; this.len = 0;
  }
  Thread.prototype.set = function (d, w) {
    if (typeof d !== 'string') d = smooth(d);
    if (d !== this.d) {
      this.d = d;
      [this.m, this.sh, this.b, this.p1, this.p2].forEach(function (p) { p.setAttribute('d', d); });
      this.len = 0; this.k = -1;
    }
    if (w !== this.w) {
      this.w = w;
      this.b.setAttribute('stroke-width', w);
      this.sh.setAttribute('stroke-width', w * 1.3);
      this.sh.setAttribute('transform', 'translate(' + f1(w * .35) + ' ' + f1(w * .9) + ')');
      this.p1.setAttribute('stroke-width', w * .42); this.p1.setAttribute('stroke-dasharray', f1(w * .9) + ' ' + f1(w * 1.25));
      this.p2.setAttribute('stroke-width', w * .3); this.p2.setAttribute('stroke-dasharray', f1(w * .9) + ' ' + f1(w * 1.25)); this.p2.setAttribute('stroke-dashoffset', f1(w * 1.05));
      this.m.setAttribute('stroke-width', w * 4 + 6);
      this.k = -1;
    }
    return this;
  };
  Thread.prototype.draw = function (k) {
    k = clamp(k, 0, 1);
    if (k === this.k || (Math.abs(k - this.k) < .0005 && k > 0 && k < 1)) return this;
    this.k = k;
    this.m.setAttribute('stroke-dasharray', k >= 1 ? '1 0' : k.toFixed(4) + ' 1.1');
    this.g.style.opacity = k > 0 ? 1 : 0;
    if (k > 0 && k < 1 && this.d) {
      if (!this.len) this.len = this.b.getTotalLength();
      var pt = this.b.getPointAtLength(k * this.len);
      this.head.setAttribute('cx', f1(pt.x)); this.head.setAttribute('cy', f1(pt.y)); this.head.setAttribute('r', f1(this.w * .75 + .6));
      this.head.style.opacity = 1;
    } else this.head.style.opacity = 0;
    return this;
  };
  Thread.prototype.at = function (k) {
    if (!this.len) this.len = this.b.getTotalLength();
    var pt = this.b.getPointAtLength(clamp(k, 0, 1) * this.len); return [pt.x, pt.y];
  };
  function size(svg) {
    var w = svg.clientWidth, h = svg.clientHeight;
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    return [w, h];
  }
  function theme(el) { return el.closest('.dcs-light, .dcs-light2') ? 'dcs-thr--ink' : 'dcs-thr--silk'; }

  /* ---------------------------------------------------------------- page rail: the thread running down the gutter between scenes */
  var rails = qa('[data-dcs-rail]').map(function (svg) { return { svg: svg, sec: svg.closest('.dcs-s'), t: new Thread(svg, theme(svg) + ' dcs-thr--rail'), x: 0, h: 0 }; });
  function railBuild() {
    rails.forEach(function (r, i) {
      var s = size(r.svg), W = s[0], H = s[1];
      var wrap = q('.dcs-wrap', r.sec), wr = wrap.getBoundingClientRect(), sr = r.svg.getBoundingClientRect();
      var pad = parseFloat(getComputedStyle(wrap).paddingRight) || 20;
      var gut = Math.max(10, W - (wr.right - sr.left - pad));
      r.x = W - gut / 2; r.h = H;
      var amp = Math.min(gut * .2, 14), pts = [];
      for (var y = 0; y <= H + 1; y += Math.max(60, H / 40)) pts.push([r.x + amp * Math.sin(y / 230 + i * 1.7), y]);
      pts.push([r.x + amp * Math.sin(H / 230 + i * 1.7), H]);
      r.t.set(pts, mobile ? 1.3 : 1.8);
    });
  }
  function railDraw() {
    rails.forEach(function (r) {
      if (!r.h) return;
      var top = r.svg.getBoundingClientRect().top;
      r.t.draw(motion ? (vh * .62 - top) / r.h : 1);
    });
  }

  /* ---------------------------------------------------------------- WebGL product relief (lazy, disposed when far away) */
  var reliefs = [];
  qa('[data-dcs-relief]').forEach(function (fig) {
    var o = { fig: fig, r: null, state: 'idle', params: null, th: null, fb: q('.dcs-relief__fb', fig) };
    reliefs.push(o);
    var src = fig.getAttribute('data-thread');
    if (src && window.fetch) fetch(src).then(function (x) { return x.json(); }).then(function (j) { o.th = j; resize(); }, function () {});
    if (!hasGL) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && o.state === 'idle') start(o);
        else if (!e.isIntersecting && o.state !== 'idle') stop(o);
      });
    }, { rootMargin: '120% 0px' });
    io.observe(fig);
  });
  function start(o) {
    var f = o.fig, cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    f.insertBefore(cv, f.firstChild);
    var color = (mobile && f.getAttribute('data-color-m')) || f.getAttribute('data-color');
    var r = new Relief(cv, { color: color, data: f.getAttribute('data-data'), plain: f.getAttribute('data-plain') || null,
      grid: mobile ? 150 : 220, maxDpr: mobile ? 1.5 : 2, onLost: function () { stop(o); } });
    o.r = r; o.cv = cv; o.state = 'loading';
    r.init().then(function () {
      if (o.r !== r) return;
      o.state = 'on'; f.classList.add('is-gl');
      if (o.params) r.set(o.params);
      kick();
    }, function () { stop(o); hasGL = false; });
  }
  function stop(o) {
    if (o.r) o.r.destroy();
    if (o.cv && o.cv.parentNode) o.cv.parentNode.removeChild(o.cv);
    o.r = null; o.cv = null; o.state = 'idle'; o.fig.classList.remove('is-gl');
  }
  function relO(fig) { for (var i = 0; i < reliefs.length; i++) if (reliefs[i].fig === fig) return reliefs[i]; }
  function relief(o, params) {
    o.params = params;
    if (o.r && o.state === 'on') { o.r.set(params); o.r.draw(); }
  }
  // project object-space thread points into the figure: through the WebGL camera, or onto the fallback photo
  function proj(o, pts) {
    var W = o.fig.clientWidth, H = o.fig.clientHeight, asp = o.th.aspect;
    if (o.state === 'on') {
      var s = {}, k; for (k in Relief.DEFAULTS) s[k] = Relief.DEFAULTS[k]; for (k in o.params) s[k] = o.params[k];
      return Relief.project(s, asp, W, H, pts);
    }
    var fr = o.fb.getBoundingClientRect(), gr = o.fig.getBoundingClientRect();
    return pts.map(function (p) { return [fr.left - gr.left + (p[0] / asp + .5) * fr.width, fr.top - gr.top + (.5 - p[1]) * fr.height]; });
  }
  function glOn(o) { return o.state === 'on'; }

  function tf(el, t, op) { if (!el) return; el.style.transform = t; if (op != null) el.style.opacity = op; }

  /* ================================================================ 01 hero: macro stitch → pull back → pouch outline → exit */
  var hero = q('[data-dcs-scene="hero"]');
  var HE = hero && {
    stage: q('[data-dcs-stage]', hero), o: relO(q('[data-dcs-relief]', hero)), sticky: q('.dcs-sticky', hero),
    svg: q('.dcs-hero__th', hero), exit: q('.dcs-hero__exit', hero), t0: 0, path: null, rail: null
  };
  if (HE) {
    HE.th = new Thread(HE.svg, 'dcs-thr--silk');
    HE.ex = new Thread(HE.exit, 'dcs-thr--silk');
    HE.rail = rails.filter(function (r) { return r.sec === hero; })[0];
  }
  // stitch under the name, then on round the silhouette, starting from the seam point nearest the stitch end
  function heroPath(j) {
    var st = j.stitch, ol = j.outline.slice(0, -1), e = st[st.length - 1], best = 0, bd = 1e9;
    ol.forEach(function (p, i) { var d = (p[0] - e[0]) * (p[0] - e[0]) + (p[1] - e[1]) * (p[1] - e[1]); if (d < bd) { bd = d; best = i; } });
    var ring = ol.slice(best).concat(ol.slice(0, best + 1));
    var pts = st.concat(ring), L = [0];
    for (var i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts: pts, L: L, ls: L[st.length - 1] / L[L.length - 1] };
  }
  function along(P, k) {
    var t = k * P.L[P.L.length - 1], i = 1;
    while (i < P.L.length - 1 && P.L[i] < t) i++;
    var a = P.pts[i - 1], b = P.pts[i], u = clamp((t - P.L[i - 1]) / ((P.L[i] - P.L[i - 1]) || 1), 0, 1);
    return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
  }
  var DUR = 5.2, boot = performance.now(), introRaf = 0;
  function heroClock() {
    if (!motion) return 99;
    if (!HE.t0) {
      // start once the 3D pouch is up (or straight away without WebGL)
      if (!HE.o.th || (hasGL && !glOn(HE.o) && performance.now() - boot < 1600)) return 0;
      HE.t0 = performance.now();
    }
    return (performance.now() - HE.t0) / 1000;
  }
  function introLoop() {
    introRaf = 0;
    if (near(hero)) heroScene();
    if (heroClock() < DUR + .2) introRaf = requestAnimationFrame(introLoop);
  }
  function heroScene() {
    var o = HE.o; if (!o.th) return;
    if (!HE.path) HE.path = heroPath(o.th);
    var t = heroClock(), gl = glOn(o);
    var p = pin ? pinP(hero) : (motion ? clamp(cross(HE.stage, .5, -.4), 0, 1) : 0);
    var macro = gl ? 1 - eio(seg(t, 1.6, 3.7)) : 0;
    var ls = HE.path.ls;
    var k = motion ? seg(t, .25, 1.9) * ls + eio(seg(t, 2.2, 4.8)) * (1 - ls) : 1;
    var head = along(HE.path, Math.min(k, ls)), asp = o.th.aspect;
    var base = mobile ? .9 : .94;
    relief(o, {
      yaw: lerp(.05, -.3, eio(seg(t, 2, 4.6))) + lerp(0, .5, eio(p)) + macro * .18,
      pitch: lerp(-.1, -.52, macro) - .14 * eio(p),
      zoom: lerp(base, mobile ? 4.2 : 5.4, macro) * lerp(1, .92, eio(p)),
      tx: lerp(0, head[0] / asp, macro), ty: lerp(0, head[1], macro), ox: 0, oy: lerp(.02, 0, macro),
      fit: .86, light: [-.5 + .25 * eio(p), .7, .78], spec: lerp(.9, 1.4, macro), amb: .5, pil: .12, emb: .016, reveal: 1,
      shadow: 1 - macro, glow: 0
    });
    var s = size(HE.svg);
    if (s[0] && s[1]) HE.th.set(proj(o, HE.path.pts), (mobile ? 1.5 : 2.1) * lerp(1, mobile ? 3.4 : 4.2, macro)).draw(k);
    // the thread leaves the pouch and drops into the gutter, where the page rail takes it on
    var e = pin ? eio(seg(p, .3, .95)) : (motion ? cross(HE.stage, .25, -.45) : 1);
    if (HE.rail && s[0]) {
      var es = size(HE.exit), sr = HE.stage.getBoundingClientRect(), kr = HE.exit.getBoundingClientRect();
      var end = proj(o, [HE.path.pts[HE.path.pts.length - 1]])[0];
      var x0 = end[0] + sr.left - kr.left, y0 = end[1] + sr.top - kr.top, rx = HE.rail.x;
      var d = 'M' + f1(x0) + ' ' + f1(y0) + 'C' + f1(x0 + 30) + ' ' + f1(y0 + es[1] * .1) + ' ' + f1(rx) + ' ' + f1(lerp(y0, es[1], .45)) + ' ' + f1(rx) + ' ' + f1(es[1]);
      HE.ex.set(d, mobile ? 1.3 : 1.8).draw(k >= .999 ? e : 0);
    }
  }

  /* ================================================================ 02 context: a name stitches in, the camera pulls back, the range arrives */
  var ctx = q('[data-dcs-scene="context"]');
  var CX = ctx && { stage: q('[data-dcs-stage]', ctx), o: relO(q('[data-dcs-relief]', ctx)), bag: q('[data-dcs-o="bag"]', ctx), jr: q('[data-dcs-o="journal"]', ctx), svg: q('.dcs-th', ctx) };
  if (CX) { CX.st = new Thread(CX.svg, 'dcs-thr--ink'); CX.link = new Thread(CX.svg, 'dcs-thr--ink'); }
  function ctxScene() {
    var o = CX.o, p = cross(CX.stage, mobile ? 1 : .85, mobile ? .05 : -.25), gl = glOn(o);
    var macro = gl ? 1 - eio(seg(p, .3, .62)) : 0;
    var j = o.th, asp = j ? j.aspect : 1.48;
    relief(o, {
      yaw: lerp(.32, -.16, eio(p)), pitch: lerp(-.18, -.5, macro), zoom: lerp(.56, 3.6, macro),
      tx: j ? lerp(0, j.name[0] / asp, macro) : 0, ty: j ? lerp(0, j.name[1], macro) : 0,
      ox: lerp(-.32, 0, macro), oy: lerp(.36, 0, macro), fit: .86, reveal: gl ? seg(p, .04, .36) : 1,
      light: [-.5, .65, .8], spec: lerp(.8, 1.3, macro), amb: .5, pil: .1, emb: .016, glow: .55, shadow: 1 - macro
    });
    var a = eo(seg(p, .48, .78)), b = eo(seg(p, .58, .88));
    tf(CX.bag, 'translate3d(' + f1((1 - a) * 46) + 'cqw,' + f1((1 - a) * 6) + 'cqw,' + f1((1 - a) * -40) + 'cqw) rotateY(' + f1(lerp(-62, -14, a)) + 'deg)', a);
    tf(CX.jr, 'translate3d(0,' + f1((1 - b) * -26) + 'cqw,' + f1((1 - b) * 10) + 'cqw) rotateX(' + f1(lerp(70, 6, b)) + 'deg) rotateZ(' + f1(lerp(-14, 5, b)) + 'deg)', b);
    if (!j) return;
    var s = size(CX.svg); if (!s[0]) return;
    var st2 = proj(o, j.stitch);
    CX.st.set(st2, (mobile ? 1.4 : 1.8) * lerp(1, 3, macro)).draw(seg(p, .08, .4));
    // thread runs on from the name to the bag, then the journal
    var e = st2[st2.length - 1], ba = rel(q('.dcs-anchor', CX.bag), CX.stage), ja = rel(q('.dcs-anchor', CX.jr), CX.stage);
    var d = 'M' + f1(e[0]) + ' ' + f1(e[1]) + 'C' + f1(e[0] + s[0] * .08) + ' ' + f1(e[1] + s[1] * .14) + ' ' + f1(ba[0] - s[0] * .14) + ' ' + f1(ba[1] - s[1] * .02) + ' ' + f1(ba[0]) + ' ' + f1(ba[1]) +
      'C' + f1(ba[0] + s[0] * .14) + ' ' + f1(ba[1] + s[1] * .02) + ' ' + f1(ja[0] + s[0] * .1) + ' ' + f1(ja[1] + s[1] * .24) + ' ' + f1(ja[0]) + ' ' + f1(ja[1]);
    CX.link.set(d, mobile ? 1.4 : 1.8).draw(seg(p, .74, .99));
  }

  /* ================================================================ 03 diagnosis: one interruption per constraint */
  var dxRows = qa('.dcs-dx__row').map(function (row) { return { row: row, svg: q('[data-dcs-dx]', row), k: +row.getAttribute('data-dcs-k'), parts: [] }; });
  function dxBuild() {
    dxRows.forEach(function (r) {
      while (r.svg.firstChild) r.svg.removeChild(r.svg.firstChild);
      r.parts = [];
      var s = size(r.svg), W = s[0], H = s[1]; if (!W || !H) return;
      var cx = W / 2, t3 = q('.dcs-dx__t', r.row), y0 = clamp(t3.getBoundingClientRect().top - r.row.getBoundingClientRect().top + 22, 40, H * .5);
      var sc = mobile ? .78 : 1, w = mobile ? 1.6 : 2;
      function th(d, a, b, cls) { var t = new Thread(r.svg, 'dcs-thr--silk ' + (cls || '')); t.set(d, cls === 'dcs-thr--fibre' ? w * .45 : cls === 'dcs-thr--thin' ? w * .7 : w); r.parts.push({ t: t, a: a, b: b }); }
      function ghost(d, a, b, cls) { var g = mk('path', { 'class': 'dcs-dx__ghost ' + (cls || ''), d: d }, r.svg); r.parts.push({ g: g, a: a, b: b }); }
      function line(x1, y1, x2, y2) { return 'M' + f1(x1) + ' ' + f1(y1) + 'L' + f1(x2) + ' ' + f1(y2); }
      var g = 26 * sc;
      if (r.k === 0) {
        // broken path: the thread snaps, both ends fray
        th(line(cx, 0, cx, y0 - g), 0, .42);
        [[-11, 13], [-4, 18], [2, 9], [7, 16], [12, 10]].forEach(function (f, i) { th('M' + f1(cx) + ' ' + f1(y0 - g) + 'q' + f1(f[0] * sc * .3) + ' ' + f1(f[1] * .5 * sc) + ' ' + f1(f[0] * sc) + ' ' + f1(f[1] * sc), .4 + i * .04, .58 + i * .04, 'dcs-thr--fibre'); });
        [[-10, -11], [-3, -17], [4, -10], [10, -15]].forEach(function (f, i) { th('M' + f1(cx) + ' ' + f1(y0 + g) + 'q' + f1(f[0] * sc * .3) + ' ' + f1(f[1] * .5 * sc) + ' ' + f1(f[0] * sc) + ' ' + f1(f[1] * sc), .56 + i * .04, .72 + i * .04, 'dcs-thr--fibre'); });
        ghost(line(cx, y0 + g, cx, H), .62, 1);
      } else if (r.k === 1) {
        // complex interface: the thread tangles through a wireframe it cannot get past cleanly
        var bx = mk('g', { 'class': 'dcs-dx__ui' }, r.svg);
        mk('rect', { x: f1(cx - 26 * sc), y: f1(y0 - 22 * sc), width: f1(30 * sc), height: f1(22 * sc), rx: 2 }, bx);
        mk('rect', { x: f1(cx - 4 * sc), y: f1(y0 - 6 * sc), width: f1(28 * sc), height: f1(24 * sc), rx: 2 }, bx);
        mk('path', { d: line(cx - 26 * sc, y0 - 15 * sc, cx + 4 * sc, y0 - 15 * sc) + line(cx - 4 * sc, y0 + 1 * sc, cx + 24 * sc, y0 + 1 * sc) }, bx);
        r.parts.push({ g: bx, a: .1, b: .3 });
        var pts = [[cx, 0], [cx, y0 - 40 * sc]];
        for (var i = 1; i <= 26; i++) { var u = i / 26; pts.push([cx + Math.sin(u * Math.PI * 5.2) * 20 * sc * Math.sin(u * Math.PI), y0 - 40 * sc + u * 76 * sc + Math.sin(u * Math.PI * 9) * 11 * sc]); }
        pts.push([cx, y0 + 52 * sc]);
        th(pts, .02, .78);
        ghost(line(cx, y0 + 52 * sc, cx, H), .72, 1);
      } else if (r.k === 2) {
        // disconnected acquisition: the thread splits into strands that lead nowhere
        th(line(cx, 0, cx, y0 - 8), 0, .4);
        [-18, 0, 18].forEach(function (dx, i) {
          th('M' + f1(cx) + ' ' + f1(y0 - 8) + 'C' + f1(cx) + ' ' + f1(y0 + 10 * sc) + ' ' + f1(cx + dx * sc) + ' ' + f1(y0 + 14 * sc) + ' ' + f1(cx + dx * sc) + ' ' + f1(y0 + (40 - Math.abs(dx) * .4) * sc), .38 + i * .06, .7 + i * .06, i === 1 ? '' : 'dcs-thr--thin');
        });
        ghost(line(cx, y0 + 52 * sc, cx, H), .8, 1, 'dcs-dx__ghost--far');
      } else {
        // lost continuity: an open loop that never closes, then the thread thins out to nothing
        th(line(cx, 0, cx, y0 - 16 * sc), 0, .36);
        var rr = 15 * sc, lp = [[cx, y0 - 16 * sc]];
        for (var n = 1; n <= 24; n++) { var an = -Math.PI / 2 + n / 24 * Math.PI * 1.7; lp.push([cx + Math.cos(an) * rr, y0 + rr - 16 * sc + Math.sin(an) * rr]); }
        th(lp, .34, .68);
        var dd = '', y = y0 + 32 * sc, len = 14;
        while (y < H && len > 1.2) { dd += line(cx, y, cx, Math.min(H, y + len)); y += len + (16 - len) * 1.4 + 4; len *= .8; }
        ghost(dd, .62, 1, 'dcs-dx__ghost--fade');
      }
    });
  }
  function dxScene() {
    dxRows.forEach(function (r) {
      if (!r.parts.length || !near(r.row, .2)) return;
      var p = cross(r.row, .92, .34);
      r.parts.forEach(function (x) { var k = seg(p, x.a, x.b); if (x.t) x.t.draw(k); else x.g.style.opacity = k; });
    });
  }

  /* ================================================================ 04 strategy: the loom — one thread, five strands, one system */
  var st = q('[data-dcs-scene="strategy"]');
  var S = st && { stage: q('[data-dcs-stage]', st), world: q('[data-dcs-world]', st), svg: q('.dcs-th', st), list: q('.dcs-st__ws', st), cs: qa('[data-dcs-c]', st),
    ws: qa('[data-dcs-w]', st), panels: qa('[data-dcs-lp]', st), hub: q('[data-dcs-hub]', st), hover: null, idx: -2, strands: [] };
  if (S) {
    S.stem = new Thread(S.svg, 'dcs-thr--ink');
    S.panels.forEach(function () { S.strands.push(new Thread(S.svg, 'dcs-thr--ink dcs-thr--strand')); });
    S.out = new Thread(S.svg, 'dcs-thr--ink');
  }
  var LP = [[-8, 1], [6, -1], [12, 0], [2, 1], [-4, -1]];
  function stHl(wi) {
    S.ws.forEach(function (w, i) { w.classList.toggle('is-hl', i === wi); });
    S.panels.forEach(function (pl, i) { pl.classList.toggle('is-on', i === wi); });
    var on = wi >= 0 ? S.ws[wi].getAttribute('data-dcs-w').split(',') : [];
    S.cs.forEach(function (c, i) { c.classList.toggle('is-hl', on.indexOf(String(i + 1)) >= 0); });
  }
  function stScene() {
    var flat = getComputedStyle(S.stage.parentNode).position !== 'sticky';
    var lr = S.list.getBoundingClientRect();
    var P = !motion ? 1 : flat ? cross(S.stage, .95, .15) : clamp((vh * .58 - lr.top) / (lr.height * .92), 0, 1);
    var act = flat ? -1 : (P <= 0 ? -1 : Math.min(4, Math.floor(P * 5)));
    if (S.hover != null) act = S.hover;
    if (act !== S.idx) { S.idx = act; stHl(act); }
    tf(S.world, 'rotateX(' + f1(lerp(16, 6, P)) + 'deg) rotateY(' + f1(lerp(-18, 12, eio(P))) + 'deg)');
    S.panels.forEach(function (pl, i) {
      var a = eo(seg(P, i * .16 - .06, i * .16 + .1)), on = i === act;
      tf(pl, 'translate3d(0,' + f1((1 - a) * 6) + 'cqw,' + f1(LP[i][0] + (on ? 7 : 0) + (1 - a) * -24) + 'cqw) rotateY(' + LP[i][1] * 4 + 'deg)', .25 + .75 * a);
    });
    tf(S.hub, 'translate3d(-50%,0,' + f1(lerp(-30, 4, eo(seg(P, .8, 1)))) + 'cqw)', .2 + .8 * seg(P, .78, .96));
    var s = size(S.svg); if (!s[0]) return;
    var W = s[0], H = s[1], top = [W * .5, -H * .04], split = [W * .5, H * .08], hub = rel(q('.dcs-anchor', S.hub), S.stage);
    S.stem.set([top, split], mobile ? 1.6 : 2).draw(motion ? seg(P, 0, .06) : 1);
    S.panels.forEach(function (pl, i) {
      var a = rel(q('.dcs-anchor', pl), S.stage), pr = pl.getBoundingClientRect();
      var inn = [a[0] + pr.width * .3, a[1] - pr.height * .5], out = [a[0] + pr.width * .3, a[1] + pr.height * .5];
      var d = 'M' + f1(split[0]) + ' ' + f1(split[1]) + 'C' + f1(split[0]) + ' ' + f1(split[1] + H * .06) + ' ' + f1(inn[0]) + ' ' + f1(inn[1] - H * .08) + ' ' + f1(inn[0]) + ' ' + f1(inn[1]) +
        'C' + f1(inn[0] - pr.width * .08) + ' ' + f1(lerp(inn[1], out[1], .35)) + ' ' + f1(out[0] + pr.width * .08) + ' ' + f1(lerp(inn[1], out[1], .65)) + ' ' + f1(out[0]) + ' ' + f1(out[1]) +
        'C' + f1(out[0]) + ' ' + f1(out[1] + H * .1) + ' ' + f1(hub[0]) + ' ' + f1(hub[1] - H * .12) + ' ' + f1(hub[0]) + ' ' + f1(hub[1]);
      S.strands[i].set(d, mobile ? 1.2 : 1.5).draw(seg(P, i * .16 - .02, i * .16 + .16));
      S.strands[i].g.classList.toggle('is-hl', i === act);
    });
    S.out.set([hub, [hub[0], H * 1.04]], mobile ? 1.6 : 2).draw(seg(P, .9, 1));
  }
  if (S) S.ws.forEach(function (w, i) {
    function on() { S.hover = i; kick(); }
    function off() { S.hover = null; kick(); }
    w.addEventListener('mouseenter', on); w.addEventListener('focus', on);
    w.addEventListener('mouseleave', off); w.addEventListener('blur', off);
  });

  /* ================================================================ 05 experience: the product page assembles around the product */
  var ex = q('[data-dcs-scene="exp"]');
  var X = ex && {
    world: q('[data-dcs-world]', ex), browser: q('[data-dcs-o="browser"]', ex), phone: q('[data-dcs-o="phone"]', ex),
    steps: qa('.dcs-ex__step', ex), scr: qa('.dcs-ex__stage [data-dcs-scr]', ex), focus: q('[data-dcs-focus]', ex), dim: q('[data-dcs-dim]', ex),
    rel: q('.dcs-ex__stage [data-dcs-relief]', ex), type: q('.dcs-ex__stage [data-dcs-type]', ex), pers: q('.dcs-ex__stage [data-dcs-scr="pers"]', ex),
    stage: q('.dcs-ex__stage', ex), parts: qa('.dcs-ex__stage [data-dcs-part]', ex), svg: q('.dcs-ex__stage .dcs-ui__th', ex), idx: -1
  };
  if (X) { X.o = relO(X.rel); X.th = new Thread(X.svg, 'dcs-thr--ink dcs-thr--ui'); }
  var FOCUS = ['.dcs-ui__crumb', '.dcs-ui__nav nav', '.dcs-ui__field', '.dcs-ui__addons', null, '.dcs-ui__btn'];
  var PART = { gal: [0, .55], title: [.35, .8], nav: [.85, 1.25], pers: [1.85, 2.25], addons: [2.85, 3.2], ugc: [3.05, 3.4], btn: [4.7, 5.05] };
  var STITCH = ['.dcs-ui__crumb', '.dcs-ui__nav nav', '.dcs-ui__field', '.dcs-ui__addons', '.dcs-ui__btn'];
  var YAW = [-13, -9, -6, -12, -25, -15], PZ = [9, 9, 12, 9, 22, 12], BZ = [0, 0, -4, 0, -10, 0];
  function offIn(el, top) { var x = 0, y = 0; while (el && el !== top) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; } return [x, y]; }
  function exScene() {
    if (!pin) return;
    var p = pinP(ex), f = p * 6, i = Math.min(5, Math.floor(f)), sub = f - i;
    var k = Math.min(5, f), i0 = Math.min(5, Math.floor(k)), t = eio(k - i0), i1 = Math.min(5, i0 + 1);
    var yaw = lerp(YAW[i0], YAW[i1], t), pz = lerp(PZ[i0], PZ[i1], t), bz = lerp(BZ[i0], BZ[i1], t);
    var intro = eio(seg(f, 0, .6));
    tf(X.world, 'rotateX(' + f1(lerp(14, 6, intro)) + 'deg) rotateY(' + f1(lerp(-30, yaw, intro)) + 'deg)');
    X.world.style.setProperty('--sheen', (60 + yaw * 2) + '%');
    tf(X.browser, 'translate3d(0,0,' + f1(bz + (1 - intro) * -14) + 'cqw)');
    var ph = eo(seg(f, .9, 1.4));
    tf(X.phone, 'translate3d(' + f1((i === 4 ? -4 * t : 0) + (1 - ph) * 16) + 'cqw,0,' + f1(pz) + 'cqw)', ph);
    // assembly: product image first, then the page builds itself around it
    X.parts.forEach(function (el) {
      var w = PART[el.getAttribute('data-dcs-part')], a = eo(seg(f, w[0], w[1]));
      if (el.getAttribute('data-dcs-part') === 'gal') tf(el, 'translate3d(' + f1((1 - a) * 46) + '%,' + f1((1 - a) * 10) + '%,0) scale(' + f1((1 + (1 - a) * .45) * 100) / 100 + ')', .2 + .8 * a);
      else tf(el, 'translate3d(0,' + f1((1 - a) * 14) + 'px,0)', a);
    });
    if (i !== X.idx) {
      X.idx = i;
      X.steps.forEach(function (s, j) { s.classList.toggle('is-on', j === i); });
      X.scr.forEach(function (s, j) { s.classList.toggle('is-on', j === i); s.classList.toggle('is-prev', j < i); });
      var b = q('.dcs-ui--pdp', X.browser), sel = FOCUS[i];
      X.dim.style.opacity = sel ? 0 : 1;
      if (sel) {
        var el = q(sel, b), o = offIn(el, b), pad = 6;
        X.focus.style.left = (o[0] - pad) + 'px'; X.focus.style.top = (o[1] - pad) + 'px';
        X.focus.style.width = (el.offsetWidth + pad * 2) + 'px'; X.focus.style.height = (el.offsetHeight + pad * 2) + 'px';
        X.focus.style.opacity = 1;
      } else X.focus.style.opacity = 0;
    }
    // the thread stitches through the page: breadcrumb → navigation → name field → add-ons → add to cart
    var s = size(X.svg);
    if (s[0]) {
      var b2 = q('.dcs-ui--pdp', X.browser), pts = [[-6, s[1] * .2]];
      STITCH.forEach(function (sel, n) { var el = q(sel, b2), o2 = offIn(el, b2); pts.push([o2[0] - 8, o2[1] + el.offsetHeight / 2]); if (n === 1) pts.push([s[0] * .56, o2[1] + el.offsetHeight + 30]); });
      pts.push([s[0] + 6, s[1] * .96]);
      X.th.set(pts, 1.6).draw(seg(f, .3, 5.6));
    }
    var n = i < 2 ? 0 : i > 2 ? 8 : Math.round(seg(sub, .05, .45) * 8);
    X.type.textContent = 'Reedhima'.slice(0, n);
    X.pers.style.setProperty('--rev', i < 2 ? 0 : i > 2 ? 1 : seg(sub, .4, .9));
    var show = i === 2 ? seg(sub, 0, .14) * (1 - seg(sub, .9, 1)) : 0;
    X.rel.style.opacity = show;
    if (show > 0) relief(X.o, { yaw: yaw * Math.PI / 180 * .7 + .16, pitch: -.1, zoom: .64, ox: -.3, oy: -.06, fit: .86, reveal: i > 2 ? 1 : seg(sub, .38, .9),
      light: [-.5, .65, .8], spec: .9, amb: .5, pil: .1, emb: .016, glow: .5, shadow: 1 });
  }
  function exReset() { X.parts.forEach(function (el) { el.style.transform = ''; el.style.opacity = ''; }); }
  function miniType(step) {
    var scr = q('[data-dcs-scr="pers"]', step); if (!scr) return;
    var tx = q('[data-dcs-type]', scr), t0 = 0;
    if (!motion) { tx.textContent = 'Reedhima'; scr.style.setProperty('--rev', 1); return; }
    tx.textContent = ''; scr.style.setProperty('--rev', 0);
    function f(ts) {
      if (!t0) t0 = ts; var s = (ts - t0) / 1000;
      tx.textContent = 'Reedhima'.slice(0, Math.round(clamp(s / 1.1, 0, 1) * 8));
      scr.style.setProperty('--rev', eio(clamp((s - 1.3) / 1.2, 0, 1)));
      if (s < 2.6) requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
  }
  if (ex) {
    var list = q('.dcs-ex__steps', ex), prev = q('[data-dcs-prev]', ex), next = q('[data-dcs-next]', ex);
    var by = function (d) { var w = X.steps[0].getBoundingClientRect().width + 16; list.scrollBy({ left: d * w, behavior: motion ? 'smooth' : 'auto' }); };
    var edge = function () { prev.disabled = list.scrollLeft < 4; next.disabled = list.scrollLeft > list.scrollWidth - list.clientWidth - 4; };
    prev.addEventListener('click', function () { by(-1); });
    next.addEventListener('click', function () { by(1); });
    list.addEventListener('scroll', edge, { passive: true });
    list.addEventListener('keydown', function (e) { if (pin) return; if (e.key === 'ArrowRight') { by(1); e.preventDefault(); } if (e.key === 'ArrowLeft') { by(-1); e.preventDefault(); } });
    window.addEventListener('resize', edge); edge();
  }

  /* ================================================================ 06 growth: the thread links acquisition, conversion and retention in turn */
  var gs = q('[data-dcs-scene="growth"]');
  var G = gs && {
    world: q('[data-dcs-world]', gs), stage: q('[data-dcs-stage]', gs), chs: qa('[data-dcs-ch]', gs), pg: qa('[data-dcs-pg]', gs),
    nodes: qa('[data-dcs-node]', gs), src: qa('[data-dcs-path]', gs), svg: q('.dcs-gs__th', gs), idx: -1, th: []
  };
  var ACT = { acq: ['meta', 'google'], conv: ['store', 'rt'], ret: ['store', 'email'] }, KEYS = ['acq', 'conv', 'ret'];
  var WIN = { acq: [.02, .3], conv: [.35, .63], ret: [.68, .94] };
  var RISE = { meta: 0, google: .08, store: .3, rt: .38, email: .66 };
  var PAN = [[10, -2], [0, 0], [-10, -2]];
  function gsBuild() {
    if (!G) return;
    var s = size(G.svg), W = s[0], H = s[1]; if (!W) return;
    if (!G.th.length) G.src.forEach(function (p) { G.th.push({ k: p.getAttribute('data-dcs-path'), t: new Thread(G.svg, 'dcs-thr--ink dcs-thr--floor') }); });
    G.src.forEach(function (p, i) {
      var n = p.getAttribute('d').match(/-?\d+(\.\d+)?/g).map(Number), d = 'M' + f1(n[0] * W / 100) + ' ' + f1(n[1] * H / 100) + 'C';
      for (var j = 2; j < n.length; j += 2) d += f1(n[j] * W / 100) + ' ' + f1(n[j + 1] * H / 100) + ' ';
      G.th[i].t.set(d.trim(), mobile ? 2.4 : 3);
    });
    G.stage.classList.add('is-th');
  }
  function gsScene() {
    var p, idx;
    if (pin) { p = pinP(gs); idx = p < .33 ? 0 : p < .66 ? 1 : 2; }
    else { p = cross(G.stage, .95, .1); idx = -1; }
    var f = pin ? clamp((p - .06) / .88, 0, 1) * 2 : 1, j = Math.min(1, Math.floor(f)), t = eio(clamp(f - j, 0, 1));
    var px = pin ? lerp(PAN[j][0], PAN[j + 1][0], t) : 0, py = pin ? lerp(PAN[j][1], PAN[j + 1][1], t) : 0;
    var rz = pin ? lerp(-20, 16, eio(p)) : lerp(-12, 8, p);
    tf(G.world, 'translate3d(0,' + (mobile ? 6 : 4) + 'cqw,0) rotateX(' + (mobile ? 54 : 58) + 'deg) rotateZ(' + f1(rz) + 'deg) translate3d(' + f1(px) + '%,' + f1(py) + '%,0) scale(' + (pin ? 1.02 : .96) + ')');
    G.world.style.setProperty('--sheen', (50 - rz * 2) + '%');
    G.th.forEach(function (x) { var w = WIN[x.k]; x.t.draw(seg(p, w[0], w[1])); });
    G.nodes.forEach(function (n) {
      var key = n.getAttribute('data-dcs-node'), l = eo(seg(p, RISE[key], RISE[key] + .1));
      n.style.transform = 'translate3d(-50%,-100%,0) rotateX(-90deg) scaleY(' + (.06 + .94 * l).toFixed(3) + ')';
      n.style.opacity = (.15 + .85 * l).toFixed(3);
    });
    if (idx !== G.idx) {
      G.idx = idx;
      var key = KEYS[idx], on = idx < 0 ? null : ACT[key];
      G.nodes.forEach(function (n) { n.classList.toggle('is-dim', !!on && on.indexOf(n.getAttribute('data-dcs-node')) < 0); });
      G.th.forEach(function (x) { x.t.g.classList.toggle('is-hl', !on || x.k === key); });
      if (pin) {
        G.chs.forEach(function (c, k) { c.classList.toggle('is-on', k === idx); });
        G.pg.forEach(function (c, k) { c.classList.toggle('is-on', k === idx); });
      }
    }
  }

  /* ================================================================ 07 technology: storefront at the centre, components dock around it */
  var tk = q('[data-dcs-scene="tech"]');
  var T = tk && { world: q('[data-dcs-world]', tk), core: q('[data-dcs-core]', tk), cards: qa('[data-dcs-layer]', tk), lis: qa('[data-dcs-li]', tk), stage: q('[data-dcs-stage]', tk), svg: q('.dcs-tk__th', tk), idx: -2, lines: [] };
  var TKZ = [-8, 6, 10, -6, 14], TKD = [[-30, -24], [30, -26], [-32, 24], [30, 24], [0, 34]];
  if (T) T.cards.forEach(function () { T.lines.push(new Thread(T.svg, 'dcs-thr--wire')); });
  function tkScene() {
    var m = cross(T.stage, .95, .3);
    var best = 0, bd = 1e9;
    T.lis.forEach(function (li, i) { var r = li.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - vh * .5); if (d < bd) { bd = d; best = i; } });
    if (best !== T.idx) {
      T.idx = best;
      T.lis.forEach(function (li, i) { li.classList.toggle('is-on', i === best); });
      T.cards.forEach(function (c, i) { c.classList.toggle('is-on', i === best); });
      T.lines.forEach(function (l, i) { l.g.classList.toggle('is-hl', i === best); });
    }
    tf(T.world, 'rotateX(' + f1(lerp(26, 12, eio(m))) + 'deg) rotateY(' + f1(lerp(-28, -10, eio(m))) + 'deg)');
    tf(T.core, 'translate3d(0,0,' + f1(lerp(-30, 0, eo(seg(m, 0, .3)))) + 'cqw)', .3 + .7 * seg(m, 0, .25));
    var s = size(T.svg), c = rel(q('.dcs-anchor', T.core), T.stage), cr = T.core.getBoundingClientRect();
    T.cards.forEach(function (card, i) {
      var a = eo(seg(m, .12 + i * .1, .42 + i * .1)), d = TKD[i];
      tf(card, 'translate3d(' + f1((1 - a) * d[0]) + 'cqw,' + f1((1 - a) * d[1]) + 'cqw,' + f1(TKZ[i] + (i === best ? 4 : 0) + (1 - a) * -70) + 'cqw)', a);
      if (!s[0]) return;
      // precise, orthogonal connection: out of the card, along, then into the storefront edge
      var p = rel(q('.dcs-anchor', card), T.stage), ex2 = p[0] < c[0] ? c[0] - cr.width * .5 : c[0] + cr.width * .5;
      var ey = clamp(p[1], c[1] - cr.height * .38, c[1] + cr.height * .38), mx = lerp(p[0], ex2, .5);
      var dd = i === 4 ? 'M' + f1(p[0]) + ' ' + f1(p[1]) + 'V' + f1(c[1] + cr.height * .5) : 'M' + f1(p[0]) + ' ' + f1(p[1]) + 'H' + f1(mx) + 'V' + f1(ey) + 'H' + f1(ex2);
      T.lines[i].set(dd, 1).draw(seg(a, .65, 1));
    });
  }

  /* ================================================================ 08 results: the thread rises, the camera pulls back to the 3x */
  var rs = q('[data-dcs-scene="results"]');
  var R = rs && { world: q('[data-dcs-world]', rs), x: q('[data-dcs-x3]', rs), stage: q('[data-dcs-stage]', rs), svg: q('.dcs-rs__th', rs), frags: qa('[data-dcs-f]', rs), layers: [] };
  var FR = [.34, .58, .8];
  if (R) {
    var N = mobile ? 18 : 28, frag = document.createDocumentFragment();
    for (var li = N - 1; li >= 0; li--) {
      var sp = document.createElement('span');
      sp.className = 'dcs-rs__l' + (li === 0 ? ' is-face' : '');
      sp.textContent = '3x'; sp.setAttribute('aria-hidden', 'true');
      sp.style.color = li === 0 ? '' : li === 1 ? '#B5B5B5' : li < 4 ? '#777777' : '#242424';
      frag.appendChild(sp); R.layers.unshift(sp);
    }
    R.x.appendChild(frag);
    R.th = new Thread(R.svg, 'dcs-thr--silk dcs-thr--rise');
  }
  function rsBuild() {
    if (!R) return;
    var s = size(R.svg), W = s[0], H = s[1]; if (!W) return;
    R.th.set([[-W * .06, H * .86], [W * .16, H * .83], [W * .36, H * .8], [W * .54, H * .66], [W * .68, H * .44], [W * .8, H * .24], [W * .96, H * .06]], mobile ? 2.2 : 3);
    R.frags.forEach(function (fr, i) { var pt = R.th.at(FR[i]); fr.style.left = f1(pt[0]) + 'px'; fr.style.top = f1(pt[1]) + 'px'; });
  }
  function rsScene() {
    var p = pin ? pinP(rs) : cross(R.stage, .95, .15);
    var k = eio(seg(p, .02, pin ? .5 : .6)), pull = eio(seg(p, pin ? .42 : .3, pin ? .86 : .9)), e = eio(seg(p, pin ? .48 : .35, .92));
    tf(R.world, 'rotateX(' + f1(lerp(8, 12, pull)) + 'deg) rotateY(' + f1(lerp(-6, -18, pull)) + 'deg) scale(' + f1(lerp(1.5, 1, pull) * 100) / 100 + ')');
    R.th.draw(k);
    R.frags.forEach(function (fr, i) { var a = eo(seg(k, FR[i] - .03, FR[i] + .1)); fr.style.opacity = a; fr.style.transform = 'translate3d(-50%,-110%,' + f1(lerp(-10, 4 + i * 2, a)) + 'cqw) scale(' + f1(lerp(.7, 1, a) * 100) / 100 + ')'; });
    var depth = (mobile ? .32 : .24) * e;
    R.x.style.opacity = seg(p, pin ? .4 : .28, pin ? .62 : .5);
    for (var i = 0; i < R.layers.length; i++) R.layers[i].style.transform = 'translate3d(0,0,' + f1(-i * depth * 10) / 10 + 'cqw)';
    R.layers[0].style.setProperty('--sheen', lerp(100, 10, e) + '%');
    rs.style.setProperty('--c', pin ? seg(p, .72, .9).toFixed(3) : 1);
  }

  /* ================================================================ 09 testimonial: a quiet running stitch under the words */
  var qs = q('[data-dcs-qs]'), QT = qs && new Thread(qs, 'dcs-thr--ink dcs-thr--sway');
  function qBuild() {
    if (!QT) return;
    var s = size(qs), W = s[0], H = s[1], per = mobile ? 40 : 56, pts = [];
    if (!W) return;
    for (var x = 0; x <= W * 2 + per; x += per / 8) pts.push([x, H / 2 + Math.sin(x / per * Math.PI * 2) * H * .16]);
    QT.set(pts, mobile ? 1.4 : 1.7);
    qs.style.setProperty('--per', per + 'px');
  }
  var words = qa('.dcs-q__w');

  /* ---------------------------------------------------------------- --m crossing for editorial sections */
  var ms = qa('[data-dcs-m]');
  function mScenes() {
    ms.forEach(function (s) {
      if (!near(s, .2)) return;
      var m = cross(s, .92, .25);
      s.style.setProperty('--m', m.toFixed(4));
      if (s.classList.contains('dcs-q')) {
        var n = Math.round(cross(q('.dcs-q__text', s), .8, .35) * words.length);
        for (var i = 0; i < words.length; i++) words[i].classList.toggle('is-on', i < n);
        if (QT) QT.draw(cross(qs, .9, .45));
      }
    });
  }

  /* ---------------------------------------------------------------- entrance reveals */
  var ins = qa('[data-dcs-in]');
  if ('IntersectionObserver' in window && motion) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .12 });
    ins.forEach(function (el) { io.observe(el); });
  } else ins.forEach(function (el) { el.classList.add('is-in'); });
  if ('IntersectionObserver' in window) {
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting && !pin) { miniType(e.target); io2.unobserve(e.target); } });
    }, { threshold: .35 });
    qa('.dcs-ex__step').forEach(function (el) { if (q('[data-dcs-scr="pers"]', el)) io2.observe(el); });
    // live flag: CSS loops only run for the section on screen
    var live = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('is-live', e.isIntersecting); }); });
    qa('.dcs-s').forEach(function (s) { live.observe(s); });
  }

  /* ---------------------------------------------------------------- frame loop (runs on scroll / resize, and while the hero intro plays) */
  var raf = 0;
  function frame() {
    raf = 0;
    if (hero && near(hero)) heroScene();
    if (ctx && near(ctx)) ctxScene();
    dxScene();
    if (S && near(st)) stScene();
    if (ex && near(ex)) exScene();
    if (gs && near(gs)) gsScene();
    if (tk && near(tk)) tkScene();
    if (rs && near(rs)) rsScene();
    mScenes();
    railDraw();
  }
  function kick() {
    if (!raf) raf = requestAnimationFrame(frame);
    if (hero && !introRaf && heroClock() < DUR + .2) introRaf = requestAnimationFrame(introLoop);
  }
  function resize() {
    var was = pin;
    measure();
    if (was !== pin && X) { X.idx = -1; if (!pin) { X.steps.forEach(function (s) { s.classList.remove('is-on'); }); exReset(); } }
    if (G) G.idx = -2;
    if (S) S.idx = -2;
    railBuild(); dxBuild(); gsBuild(); rsBuild(); qBuild();
    kick();
  }
  window.addEventListener('scroll', kick, { passive: true });
  window.addEventListener('resize', resize);
  window.addEventListener('load', resize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
  setTimeout(resize, 600);
  resize();
  C.add('dcs--ready');
})();
