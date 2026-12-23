/* =====================================================================
   THEME MY PARTY × MESSOLD — "A CELEBRATION, ENGINEERED"
   Plain JavaScript, no libraries (GSAP is not on the site).

   · One rAF-throttled scroll loop drives every pinned scene.
   · Scenes run on timelines measured in viewport heights; each total
     must equal the act height in tmp-case.css minus 100vh.
   · The canvas tone is a function of scroll position.
   · Below 900px wide, under 560px tall, or with reduced motion, the
     same markup reads as a vertical story with light reveals.
   · The customiser is a local demonstration: it changes the preview on
     this page only and sends nothing anywhere.
   ===================================================================== */
(function () {
  'use strict';
  var root = document.getElementById('tmp-case');
  if (!root) return;

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || root).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || root).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a === undefined ? 0 : a, Math.min(b === undefined ? 1 : b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var easeIO = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var r2 = function (n) { return Math.round(n * 100) / 100; };
  var vh = function () { return window.innerHeight; };
  var vw = function () { return document.documentElement.clientWidth; };
  var motion = function () { return root.classList.contains('tmp-case--motion'); };
  var lerpRect = function (a, b, t) { return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) }; };
  var docTop = function (el) { return el.getBoundingClientRect().top + window.scrollY; };

  /* every inline property JS sets is recorded, so switching layouts can clear it */
  var touched = new Map();
  function S(el, prop, val) {
    if (!el) return;
    if (el._tc && el._tc[prop] === val) return;
    (el._tc = el._tc || {})[prop] = val;
    el.style.setProperty(prop, val);
    if (!touched.has(el)) touched.set(el, {});
    touched.get(el)[prop] = 1;
  }
  function clearInline() {
    touched.forEach(function (props, el) { Object.keys(props).forEach(function (p) { el.style.removeProperty(p); }); el._tc = {}; });
    touched.clear();
  }
  function toggle(el, cls, on) { if (el && el.classList.contains(cls) !== !!on) el.classList.toggle(cls, !!on); }

  function wantMotion() { return !reduced && vw() > 900 && vh() >= 560; }
  function syncState() {
    var m = wantMotion(), was = motion();
    root.classList.toggle('tmp-case--reveal', !reduced);
    root.classList.toggle('tmp-case--motion', m);
    if (m !== was) {
      clearInline();
      $$('[data-tc-act] .is-on, [data-tc-act] .is-past, [data-tc-act] .is-built, [data-tc-act] .is-lab').forEach(function (e) { e.classList.remove('is-on', 'is-past', 'is-built', 'is-lab'); });
    }
    return m !== was;
  }

  /* stagger indices for masked lines */
  $$('.tmp-case-line').forEach(function (l) { $$(':scope > .tmp-case-line', l.parentElement).forEach(function (s, i) { s.firstChild.style.setProperty('--i', i); }); });

  /* ------------------------------------------------------------------
     Figures change by a per-character mask, never by counting, so no
     intermediate value is shown. Screen readers get the sentence.
     ------------------------------------------------------------------ */
  function swapTo(node, text, animate, sr) {
    if (!node || node._tcText === text) return;
    var prev = node._tcText !== undefined ? node._tcText : node.textContent.trim();
    node._tcText = text;
    node.textContent = '';
    var s = document.createElement('span'); s.className = 'tmp-case-sr'; s.textContent = sr || text;
    var vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < text.length; i++) {
      var c = document.createElement('span'); c.className = 'tmp-case-ch'; c.style.setProperty('--i', i);
      var n = document.createElement('span'); n.textContent = text[i]; c.appendChild(n);
      if (animate && !reduced && prev[i] !== text[i]) c.classList.add('is-new');
      vis.appendChild(c);
    }
    node.appendChild(s); node.appendChild(vis);
  }
  function swapState(v, done, animate) {
    if (!v) return;
    swapTo(v, v.getAttribute(done ? 'data-tc-to' : 'data-tc-from'), animate, v.getAttribute('data-tc-sr'));
  }
  var swaps = $$('[data-tc-swap]');

  /* ------------------------------------------------------------------
     Reveals in the flowing parts (one observer, .is-in once).
     Inside pinned scenes the timelines decide instead.
     ------------------------------------------------------------------ */
  var revealSel = '[data-tc-reveal], [data-tc-beat], .tmp-case-shot, .tmp-case-browser, .tmp-case-eco__main, .tmp-case-eco__sub, .tmp-case-intl__ship, .tmp-case-close__item, .tmp-case-field, .tmp-case-bars, [data-tc-count], [data-tc-metric], .tmp-case-node, .tmp-case-quote__fig, .tmp-case-open__head';
  var inAct = function (el) { return !!el.closest('[data-tc-act]'); };
  function markIn(el) {
    if (el.classList.contains('is-in')) return;
    el.classList.add('is-in');
    if (motion() && inAct(el)) return;
    var v = el.hasAttribute('data-tc-swap') ? el : $('[data-tc-swap]', el);
    if (v && (el.hasAttribute('data-tc-count') || el.hasAttribute('data-tc-metric') || el.classList.contains('tmp-case-node'))) {
      setTimeout(function () { swapState(v, true, true); }, 650);
    }
  }
  var io = null;
  if ('IntersectionObserver' in window && !reduced) {
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        if (motion() && inAct(e.target)) return;
        markIn(e.target);
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  }
  function observeAll() {
    $$(revealSel).forEach(function (el) {
      if (el.classList.contains('is-in')) return;
      if (io) io.observe(el); else markIn(el);
    });
  }

  /* ------------------------------------------------------------------ geometry */
  var W = 1440, H = 900, G = 66, T0 = 98;
  function geo() {
    W = vw(); H = vh();
    var gut = clamp(W * .046, 20, 72);
    G = Math.max(gut, (W - 1440) / 2 + gut);
    T0 = (W > 899 ? 76 : 68) + 22;
  }
  function Timeline(spec) {
    var t = 0, segs = {};
    spec.forEach(function (s) { segs[s[0]] = { a: t, b: t + s[1] }; t += s[1]; });
    return { total: t, at: function (n) { return segs[n].a; },
      t: function (n, y) { var s = segs[n]; return clamp((y - s.a) / (s.b - s.a)); } };
  }
  var acts = {};
  $$('[data-tc-act]').forEach(function (a) { acts[a.getAttribute('data-tc-act')] = a; });
  function actY(el) { return -el.getBoundingClientRect().top / vh() * 100; }
  var beats = {};
  $$('[data-tc-beat]').forEach(function (b) { beats[b.getAttribute('data-tc-beat')] = b; });
  function beat(name, on, past) { var el = beats[name]; if (!el) return; toggle(el, 'is-on', on); toggle(el, 'is-past', !on && past); }
  function inWin(y, a, b) { return y >= a && y < b; }

  /* ------------------------------------------------------------------ travelling photographs */
  var shots = {};
  $$('[data-tc-shot]').forEach(function (f) {
    var im = $('img', f), fp = (f.getAttribute('data-tc-focal') || '.5,.5').split(',');
    shots[f.getAttribute('data-tc-shot')] = { el: f, crop: $('.tmp-case-shot__crop', f), img: im, lab: $('.tmp-case-shot__label', f), nw: +im.getAttribute('width'), nh: +im.getAttribute('height'), fx: +fp[0], fy: +fp[1] };
  });
  function revealRect(r, t, dir) {
    if (t >= 1) return r;
    if (dir === 'up') return { x: r.x, y: r.y + r.h * (1 - t), w: r.w, h: r.h * t };
    if (dir === 'down') return { x: r.x, y: r.y, w: r.w, h: r.h * t };
    if (dir === 'left') return { x: r.x + r.w * (1 - t), y: r.y, w: r.w * t, h: r.h };
    return { x: r.x, y: r.y, w: r.w * t, h: r.h };
  }
  function clipOf(v) {
    if (!v || v.w <= .5 || v.h <= .5) return 'inset(50% 50% 50% 50%)';
    return 'inset(' + r2(v.y) + 'px ' + r2(W - v.x - v.w) + 'px ' + r2(H - v.y - v.h) + 'px ' + r2(v.x) + 'px)';
  }
  function setShot(key, rect, o) {
    var s = shots[key];
    if (!s) return;
    o = o || {};
    var t = o.reveal === undefined ? 1 : o.reveal;
    if (!rect || t <= 0) { S(s.crop, 'clip-path', 'inset(50% 50% 50% 50%)'); toggle(s.el, 'is-lab', false); return; }
    var sc = Math.max(rect.w / s.nw, rect.h / s.nh) * (o.zoom || 1);
    var iw = s.nw * sc, ih = s.nh * sc;
    var tx = clamp(rect.x + rect.w / 2 - s.fx * iw, rect.x + rect.w - iw, rect.x);
    var ty = clamp(rect.y + rect.h / 2 - s.fy * ih, rect.y + rect.h - ih, rect.y);
    S(s.img, 'transform', 'translate3d(' + r2(tx) + 'px,' + r2(ty) + 'px,0) scale(' + (Math.round(sc * 10000) / 10000) + ')');
    S(s.crop, 'clip-path', clipOf(revealRect(rect, t, o.dir || 'up')));
    if (s.lab) S(s.lab, 'transform', 'translate3d(' + r2(rect.x) + 'px,' + r2(rect.y + rect.h + 9) + 'px,0)');
    toggle(s.el, 'is-lab', !!o.lab);
  }
  function sizeShots() { Object.keys(shots).forEach(function (k) { var s = shots[k]; S(s.img, 'width', s.nw + 'px'); S(s.img, 'height', s.nh + 'px'); }); }
  function place(el, r) {
    S(el, 'width', r2(r.w) + 'px'); S(el, 'height', r2(r.h) + 'px');
    S(el, 'transform', 'translate3d(' + r2(r.x) + 'px,' + r2(r.y) + 'px,0)');
  }

  /* ==================================================================
     01 OPENING — one photograph becomes a collage, the collage the storefront
     ================================================================== */
  var TL_OPEN = Timeline([['intro', 30], ['gather', 110], ['store', 100], ['hold', 50]]);
  var introT = reduced ? 1 : 0, introStarted = false, G1 = {};
  var store = $('[data-tc-store]');
  var COLL = [[0, 0, .44, .56], [.48, .08, .30, .38], [.82, 0, .18, .32], [.48, .56, .24, .30], [.76, .52, .24, .38], [.08, .64, .30, .30]];
  var DIRS = ['up', 'up', 'left', 'down', 'right', 'up'];
  function measureOpen() {
    var A = { x: W * .42, y: T0, w: W - G - W * .42, h: H - T0 - 44 };
    G1.A = A;
    G1.R0 = { x: A.x, y: A.y, w: A.w, h: A.h };
    G1.Rs = { x: A.x + A.w * .2, y: A.y + A.h * .12, w: A.w * .6, h: A.h * .76 };
    G1.C = COLL.map(function (c) { return { x: A.x + A.w * c[0], y: A.y + A.h * c[1], w: A.w * c[2], h: A.h * c[3] }; });
    var w = Math.min(A.w, (A.h - 30) * 1.6), h = w / 1.6 + 30;
    G1.SR = { x: A.x + A.w - w, y: A.y + (A.h - h) / 2, w: w, h: h };
    place(store, G1.SR);
  }
  function frameOpen() {
    var act = acts.open; if (!act) return;
    var y = actY(act);
    if (y < -110 || y > TL_OPEN.total + 110) return;
    var ie = easeIO(introT), tg = TL_OPEN.t('gather', y), ts = easeIO(TL_OPEN.t('store', y));
    var eg = easeIO(tg);
    var mainR = lerpRect(G1.Rs, G1.R0, ie);
    if (eg > 0) mainR = lerpRect(G1.R0, G1.C[0], eg);
    var cx = G1.SR.x + G1.SR.w / 2, cy = G1.SR.y + G1.SR.h / 2;
    var pull = function (r) { if (ts <= 0) return r; var k = ts * .35; return { x: lerp(r.x, cx - r.w / 2, k), y: lerp(r.y, cy - r.h / 2, k), w: r.w, h: r.h }; };
    var out0 = easeIO(clamp((ts - .1) / .5));
    setShot('o0', pull(mainR), { reveal: out0 > 0 ? 1 - out0 : (introStarted || reduced ? Math.max(ie, eg) : 0), dir: out0 > 0 ? 'down' : 'up', zoom: lerp(1.18, 1.04, ie) - .04 * eg, lab: tg > .92 && ts < .2 });
    for (var k = 1; k < 6; k++) {
      var rk = easeIO(clamp((tg - .4 - (k - 1) * .07) / .3)), out = easeIO(clamp((ts - .1) / .5));
      setShot('o' + k, pull(G1.C[k]), { reveal: out > 0 ? 1 - out : rk, dir: out > 0 ? 'down' : DIRS[k], zoom: 1.12 - .12 * rk, lab: rk > .96 && ts < .2 });
    }
    var p = r2((1 - ts) * 50);
    S(store, 'clip-path', ts <= 0 ? 'inset(50% 50% 50% 50%)' : 'inset(' + p + '% ' + p + '% ' + p + '% ' + p + '%)');
    beat('open-head', introStarted, false);
    beat('open-meta', introStarted && ts < .3, ts >= .3);
    beat('open-store', ts > .7, false);
  }
  function runIntro() {
    if (introStarted) return;
    introStarted = true;
    var h = $('.tmp-case-open__head'); if (h) h.classList.add('is-in');
    if (reduced || !motion()) { introT = 1; queue(); return; }
    var t0 = performance.now(), D = 1600;
    (function step(now) {
      introT = clamp((now - t0) / D);
      frameOpen();
      if (introT < 1) requestAnimationFrame(step);
    })(t0);
  }

  /* ==================================================================
     02 SYSTEM — four constraints become the built system; the catalogue scales
     ================================================================== */
  var TL_SYS = Timeline([['in', 50], ['k', 200], ['build', 130], ['toScale', 70], ['expand', 150], ['hold', 60]]);
  var field = $('[data-tc-field]'), plane = $('.tmp-case-field__plane'), fieldImg = $('.tmp-case-field__img'), grid = $('.tmp-case-field__grid');
  var cons = $$('[data-tc-con]'), cats = $$('.tmp-case-sys__cats li'), count = $('[data-tc-count] [data-tc-swap]');
  var G2 = {};
  function measureSys() {
    var s0 = Math.min(1.15, H * .34 / 320, W * .3 / 400);
    G2.c0 = { x: W / 2, y: T0 + (H - T0) / 2 - 10, s: s0 };
    var s1 = Math.min((H - T0 - 80) * .78 / 320, W * .5 / 400);
    G2.c1 = { x: W * .68, y: T0 + (H - T0 - 40) / 2, s: s1 };
    var R = { x: W * .40, y: T0, w: W - G - W * .40, h: H - T0 - 70 };
    G2.R = R;
    G2.c2 = { x: R.x + R.w / 2, y: R.y + R.h / 2, s: Math.max(R.w / 2400, R.h / 1440) };
  }
  function frameSys() {
    var act = acts.sys; if (!act) return;
    var y = actY(act);
    if (y < -110 || y > TL_SYS.total + 110) return;
    var tIn = easeIO(TL_SYS.t('in', y)), tb = TL_SYS.t('build', y), tS = easeIO(TL_SYS.t('toScale', y)), tE = easeIO(TL_SYS.t('expand', y));
    var c = { x: lerp(G2.c0.x, G2.c1.x, tS), y: lerp(G2.c0.y, G2.c1.y, tS), s: G2.c0.s * Math.pow(G2.c1.s / G2.c0.s, tS) };
    if (tE > 0) c = { x: lerp(G2.c1.x, G2.c2.x, tE), y: lerp(G2.c1.y, G2.c2.y, tE), s: G2.c1.s * Math.pow(G2.c2.s / G2.c1.s, tE) };
    S(plane, 'transform', 'translate3d(' + r2(c.x - 1200 * c.s) + 'px,' + r2(c.y - 720 * c.s) + 'px,0) scale(' + (Math.round(c.s * 10000) / 10000) + ')');
    S(field, 'opacity', String(r2(clamp((y + 40) / 60))));
    S(grid, 'opacity', String(r2(.25 + .75 * tIn)));
    S(grid, '--tc-fill', String(r2(tb * 92 - 6)));
    S(fieldImg, '--tc-r', r2(lerp(-280, 1500, tE)) + 'px');
    var R = G2.R, full = { x: 0, y: 0, w: W, h: H };
    S(field, 'clip-path', tS > .5 ? clipOf(R) : 'none');
    var k0 = TL_SYS.at('k'), endC = TL_SYS.at('toScale') + 18;
    cons.forEach(function (li, i) {
      var on = inWin(y, k0 + 50 * i + 6, endC);
      toggle(li, 'is-on', on); toggle(li, 'is-past', y >= endC);
      toggle(li, 'is-built', tb > .14 + i * .2);
    });
    swapState(count, tE > .55, true);
    cats.forEach(function (li, i) { toggle(li, 'is-on', tE > .12 + i * .09); });
    beat('sys-head', inWin(y, -50, TL_SYS.at('toScale') + 14), y >= TL_SYS.at('toScale') + 14);
    beat('scale-head', y >= TL_SYS.at('toScale') + 34, false);
    beat('field-note', y >= TL_SYS.at('expand') + 50, false);
  }

  /* ==================================================================
     03b SALES — the preview, then the monthly figure it moved
     ================================================================== */
  var TL_SALES = Timeline([['in', 40], ['swap', 100], ['hold', 60]]);
  var salesBoard = $('.tmp-case-sales__board'), salesV = $('[data-tc-metric="sales"] [data-tc-swap]');
  var barA = $('.tmp-case-bars__row--a i'), barB = $('.tmp-case-bars__row--b i');
  function frameSales() {
    var act = acts.sales; if (!act) return;
    var y = actY(act);
    if (y < -110 || y > TL_SALES.total + 110) return;
    S(salesBoard, '--tc-in', String(r2(easeOut(clamp((y + 70) / 100)))));
    S(barA, '--tc-b', String(r2(easeIO(clamp((y + 30) / 60)))));
    var tw = TL_SALES.t('swap', y);
    S(barB, '--tc-b', String(r2(easeIO(tw))));
    var done = tw > .45;
    swapState(salesV, done, true);
    beat('sales-from', done, false);
  }

  /* ==================================================================
     04 ECOSYSTEM — a horizontal journey, images layered at different depths
     ================================================================== */
  var track = $('[data-tc-track]'), chs = $$('.tmp-case-eco__ch'), ecoBar = $('.tmp-case-eco__progress');
  var G4 = { dist: 0 };
  function measureEco() {
    var act = acts.eco; if (!act || !track) return;
    G4.dist = Math.max(0, track.scrollWidth - W);
    G4.lead = H * .15;
    S(act, 'height', Math.round(H + G4.dist + H * .45) + 'px');
    G4.ch = chs.map(function (c) { return { el: c, x: c.offsetLeft + c.offsetWidth / 2, subs: $$('[data-tc-depth]', c).map(function (s) { return { el: s, d: +s.getAttribute('data-tc-depth') }; }) }; });
  }
  function frameEco() {
    var act = acts.eco; if (!act || !track) return;
    var top = act.getBoundingClientRect().top, y = -top;
    if (y < -H * 1.1 || y > act.offsetHeight + H * .1) return;
    var p = clamp((y - G4.lead) / Math.max(1, G4.dist)), x = p * G4.dist;
    S(track, 'transform', 'translate3d(' + r2(-x) + 'px,0,0)');
    S(ecoBar, '--tc-p', String(r2(p)));
    G4.ch.forEach(function (c) {
      var d = c.x - x - W / 2;
      var dd = clamp(d, -W * .7, W * .7);
      c.subs.forEach(function (s) { S(s.el, 'transform', 'translate3d(' + r2(-(s.d - 1) * dd) + 'px,0,0)'); });
    });
  }

  /* ==================================================================
     05 INTERNATIONAL — the storefront itself carries the markets
     ================================================================== */
  var TL_INTL = Timeline([['in', 50], ['zoom', 100], ['pdp', 90], ['caps', 90], ['hold', 50]]);
  var home = $('[data-tc-intl="home"]'), pdp = $('[data-tc-intl="pdp"]'), ship = $('[data-tc-intl="ship"]');
  var zoomEl = home && $('.tmp-case-browser__zoom', home), ring = $('[data-tc-ring]'), cad = $('.tmp-case-intl__cad');
  var mk = $$('[data-tc-mk]'), caps = $$('[data-tc-cap]');
  var G5 = {};
  function measureIntl() {
    if (!home) return;
    var x = W * .38, w = W - G - x, h = w / 1.6 + 30;
    if (h > H - T0 - 50) { h = H - T0 - 50; w = (h - 30) * 1.6; x = W - G - w; }
    G5.F1 = { x: x, y: T0 + (H - T0 - 40 - h) / 2, w: w, h: h };
    var w2 = W * .44, h2 = w2 / 1.6 + 30;
    if (h2 > H - T0 - 140) { h2 = H - T0 - 140; w2 = (h2 - 30) * 1.6; }
    G5.F2 = { x: W - G - w2, y: T0 + 10, w: w2, h: h2 };
    S(home, 'width', r2(w) + 'px'); S(home, 'height', r2(h) + 'px');
    S(pdp, 'width', r2(w2) + 'px'); S(pdp, 'height', r2(h2) + 'px');
    var sw = Math.min(W * .25, 380);
    G5.F3 = { x: G5.F2.x - sw * .38, y: H - 40 - (sw * 510 / 870 + 46), w: sw };
    S(ship, 'width', r2(sw) + 'px');
    G5.O = { x: G5.F1.x + w * .837, y: G5.F1.y + 30 + (h - 30) * .16 };
  }
  function frameIntl() {
    var act = acts.intl; if (!act || !home) return;
    var y = actY(act);
    if (y < -110 || y > TL_INTL.total + 110) return;
    var tIn = easeOut(clamp((y + 70) / 90)), tz = TL_INTL.t('zoom', y), tp = easeIO(TL_INTL.t('pdp', y));
    var bell = easeIO(clamp(tz / .4)) * (1 - easeIO(clamp((tz - .72) / .28)));
    var F1 = G5.F1, sc = 1 - .14 * tp;
    S(home, 'transform', 'translate3d(' + r2(F1.x + F1.w * (1 - sc) * .5) + 'px,' + r2(F1.y - H * .02 * tp) + 'px,0) scale(' + r2(sc) + ')');
    S(home, 'clip-path', tIn >= 1 ? 'none' : 'inset(0 ' + r2((1 - tIn) * 100) + '% 0 0)');
    S(zoomEl, 'transform', 'scale(' + (Math.round((1 + 2.3 * bell) * 1000) / 1000) + ')');
    S(ring, 'opacity', bell > .55 ? '1' : '0');
    if (cad) S(cad, 'transform', 'translate3d(' + r2(G5.O.x - 70) + 'px,' + r2(G5.O.y + 46) + 'px,0)');
    beat('intl-cad', bell > .9, false);
    var mkOff = TL_INTL.t('caps', y) > .02;
    toggle(mk[0], 'is-on', tz > .3 && !mkOff); toggle(mk[1], 'is-on', tz > .42 && !mkOff);
    var F2 = G5.F2;
    S(pdp, 'transform', 'translate3d(' + r2(F2.x + (1 - tp) * W * .6) + 'px,' + r2(F2.y) + 'px,0)');
    S(pdp, 'visibility', tp > 0 ? 'visible' : 'hidden');
    var t3 = easeIO(clamp((TL_INTL.t('pdp', y) - .45) / .55));
    S(ship, 'transform', 'translate3d(' + r2(G5.F3.x) + 'px,' + r2(G5.F3.y + (1 - t3) * 30) + 'px,0)');
    S(ship, 'clip-path', 'inset(0 0 ' + r2((1 - t3) * 100) + '% 0)');
    var tc = TL_INTL.t('caps', y);
    caps.forEach(function (li, i) { toggle(li, 'is-on', tc > .06 + i * .2); });
    beat('intl-head', y > -60, false);
  }

  /* ==================================================================
     06 GROWTH — connected lines, monthly and full-year kept apart
     ================================================================== */
  var TL_GROW = Timeline([['in', 40], ['stem', 40], ['cat', 50], ['inm', 70], ['infy', 60], ['na', 60], ['hold', 60]]);
  var lanesEl = $('.tmp-case-grow__lanes'), groot = $('[data-tc-node="root"]');
  var lane = {}; $$('[data-tc-lane]').forEach(function (l) { lane[l.getAttribute('data-tc-lane')] = l; });
  var node = {}; $$('[data-tc-node]').forEach(function (n) { node[n.getAttribute('data-tc-node')] = n; });
  function frameGrow() {
    var act = acts.grow; if (!act) return;
    var y = actY(act);
    if (y < -110 || y > TL_GROW.total + 110) return;
    toggle(groot, 'is-on', y > -30);
    S(lanesEl, '--tc-stem', String(r2(easeIO(TL_GROW.t('stem', y)))));
    var tc = TL_GROW.t('cat', y), tm = TL_GROW.t('inm', y), tf = TL_GROW.t('infy', y), tn = TL_GROW.t('na', y);
    S(lane.cat, '--tc-l', String(r2(easeIO(tc))));
    toggle(node.cat, 'is-on', tc > .9);
    swapState($('[data-tc-swap]', node.cat), tm > .1, true);
    var f = 8 / 52;
    S(lane.in, '--tc-l', String(r2(f * easeIO(clamp(tm / .35)) + (1 - f) * easeIO(tf))));
    toggle(node['in-m'], 'is-on', tm > .35);
    swapState($('[data-tc-swap]', node['in-m']), tm > .72, true);
    toggle(node['in-fy'], 'is-on', tf > .95);
    S(lane.na, '--tc-l', String(r2(easeIO(tn))));
    toggle(node['na-fy'], 'is-on', tn > .95);
    beat('grow-head', y > -60, false);
    beat('grow-note', y > TL_GROW.at('na') + 40, false);
  }

  /* ==================================================================
     08 CLOSING — imagery, preview, interface and growth come together
     ================================================================== */
  var TL_CLOSE = Timeline([['gather', 130], ['hold', 30]]);
  function frameClose() {
    var act = acts.close; if (!act) return;
    var y = actY(act);
    if (y < -110 || y > TL_CLOSE.total + 110) return;
    var t = easeIO(clamp((y + 50) / 150));
    S($('.tmp-case-stage', act), '--tc-t', String(r2(t)));
    beat('close-line', t > .45, false);
  }

  /* ------------------------------------------------------------------ canvas tone */
  var hex = function (h) { h = h.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); };
  var stops = [];
  function measureTone() {
    stops = [];
    var probe = vh() * .55, len = vh() / 100;
    if (motion()) {
      $$('[data-tc-tone]').forEach(function (el) {
        if (el.hasAttribute('data-tc-act') || !inAct(el)) stops.push({ y: docTop(el) - vh() * .3 + probe, c: hex(el.getAttribute('data-tc-tone')) });
      });
      if (acts.sys) {
        var t = docTop(acts.sys);
        stops.push({ y: t - vh() * .5 + probe, c: hex('#E9E9E9') });
        stops.push({ y: t + (TL_SYS.at('toScale') + 6) * len + probe, c: hex('#111111') });
      }
    } else {
      $$('[data-tc-tone]').forEach(function (el) { if (el.offsetParent !== null) stops.push({ y: docTop(el) - vh() * .2 + probe, c: hex(el.getAttribute('data-tc-tone')) }); });
    }
    stops.sort(function (a, b) { return a.y - b.y; });
  }
  var toneNow = null;
  function frameTone() {
    if (!stops.length) return;
    var p = window.scrollY + vh() * .55, prev = stops[0], cur = stops[0];
    for (var i = 0; i < stops.length; i++) { if (stops[i].y <= p) { prev = i ? stops[i - 1] : stops[i]; cur = stops[i]; } }
    var t = easeIO(clamp((p - cur.y) / (vh() * .38)));
    var c = [0, 1, 2].map(function (k) { return Math.round(lerp(prev.c[k], cur.c[k], t)); });
    var key = c.join(',');
    if (key === toneNow) return;
    toneNow = key;
    root.style.setProperty('--tc-canvas', 'rgb(' + key + ')');
    toggle(root, 'tmp-case--dark', (c[0] + c[1] + c[2]) / 765 < .45);
  }

  /* ------------------------------------------------------------------ flowing story: states the timelines would set */
  function flowStates() {
    cons.forEach(function (li) { li.classList.remove('is-on', 'is-past', 'is-built'); });
    swaps.forEach(function (v) {
      var host = v.closest('[data-tc-count], [data-tc-metric], .tmp-case-node');
      var shown = reduced || !host || host.classList.contains('is-in');
      swapState(v, shown, false);
    });
  }

  /* ------------------------------------------------------------------
     THE CUSTOMISER DEMONSTRATION
     Local only: the preview on this page changes; nothing is stored,
     ordered or sent. Every copy of the board mirrors the same state.
     ------------------------------------------------------------------ */
  var form = $('[data-tc-form]'), boards = $$('[data-tc-board]');
  if (form) (function () {
    var OCC = { lohri: '1st Lohri', birthday: 'Birthday Party', baby: 'Baby Shower', bridal: 'Bridal Shower' };
    var FIN = { midnight: 'midnight and marigold', ivory: 'ivory and sage', blush: 'blush' };
    var SIZE = { '18': ['18 × 12 in', '18 by 12 inches'], '24': ['24 × 18 in', '24 by 18 inches'], '32': ['32 × 24 in', '32 by 24 inches'] };
    var input = $('#tmp-case-name'), dims = $('[data-tc-dims]'), live = $('[data-tc-live]'), hint = $('[data-tc-count-hint]');
    var lt;
    var val = function (n) { var c = $('input[name="tmp-case-' + n + '"]:checked', form); return c ? c.value : ''; };
    function clean(s) { return s.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16); }
    function possessive(n) { return /s$/i.test(n) ? n + '’' : n + '’s'; }
    function render(announce) {
      var name = clean(input.value), occ = val('occ'), fin = val('finish'), size = val('size');
      var shown = name ? possessive(name) : 'Your name';
      var len = shown.length, fit = len <= 8 ? 1 : Math.max(.46, Math.pow(8 / len, .9));
      boards.forEach(function (b) {
        b.setAttribute('data-finish', fin); b.setAttribute('data-size', size);
        $('[data-tc-b="name"]', b).textContent = shown;
        $('[data-tc-b="occ"]', b).textContent = OCC[occ];
        b.style.setProperty('--fit', String(Math.round(fit * 1000) / 1000));
      });
      dims.textContent = SIZE[size][0] + ' · 4mm Coroplast';
      hint.textContent = (16 - input.value.length) + ' of 16 characters left';
      if (announce) {
        clearTimeout(lt);
        lt = setTimeout(function () { live.textContent = 'Preview: Welcome to ' + shown + ' ' + OCC[occ] + ', ' + FIN[fin] + ' finish, ' + SIZE[size][1] + '.'; }, 700);
      }
    }
    input.addEventListener('input', function () { render(true); });
    form.addEventListener('change', function () { render(true); });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    render(false);
  })();

  /* ------------------------------------------------------------------ loop */
  var queued = false;
  function frame() {
    queued = false;
    frameTone();
    if (motion()) { frameOpen(); frameSys(); frameSales(); frameEco(); frameIntl(); frameGrow(); frameClose(); }
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  function measure() {
    geo();
    if (motion()) { sizeShots(); measureOpen(); measureSys(); measureEco(); measureIntl(); }
    else flowStates();
    measureTone();
    toneNow = null;
    queue();
  }
  window.addEventListener('scroll', queue, { passive: true });
  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { var changed = syncState(); measure(); if (changed) observeAll(); if (motion() && introStarted) introT = 1; }, 120);
  });
  syncState();
  observeAll();
  measure();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  window.addEventListener('load', measure);

  /* start the opening once the first photograph can paint */
  var mainImg = shots.o0 && shots.o0.img;
  var go = function () { requestAnimationFrame(function () { requestAnimationFrame(runIntro); }); };
  if (!mainImg || mainImg.complete) go();
  else { mainImg.addEventListener('load', go, { once: true }); mainImg.addEventListener('error', go, { once: true }); setTimeout(go, 1600); }
})();
