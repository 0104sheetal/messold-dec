/* =====================================================================
   LEAF STUDIOS × MESSOLD — "THE SOUND OF SCALE"
   Plain JavaScript, no libraries (GSAP is not on the site).

   · One rAF-throttled scroll loop. Each pinned act carries its timeline
     in data-lc-tl (segment:length in vh) and its length in --lc-len,
     both written by tools/gen.py; this file writes --lc-<segment> (0→1)
     on the act and the stylesheet turns those into transforms.
   · Waves are SVG paths redrawn from the same maths each frame. Their
     amplitude follows scroll position and, briefly, scroll speed.
   · The canvas tone is a function of scroll position.
   · Below 900px wide, under 560px tall, or with reduced motion, the same
     markup reads as a vertical story; waves are drawn once.
   · Nothing here plays sound.
   ===================================================================== */
(function () {
  'use strict';
  var root = document.getElementById('leaf-case');
  if (!root) return;

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || root).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || root).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a === undefined ? 0 : a, Math.min(b === undefined ? 1 : b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var easeIO = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var smooth = function (t) { t = clamp(t); return t * t * (3 - 2 * t); };
  var r1 = function (n) { return Math.round(n * 10) / 10; };
  var r3 = function (n) { return Math.round(n * 1000) / 1000; };
  var vh = function () { return window.innerHeight; };
  var vw = function () { return document.documentElement.clientWidth; };
  var motion = function () { return root.classList.contains('leaf-case--motion'); };
  var docTop = function (el) { return el.getBoundingClientRect().top + window.scrollY; };

  /* every inline property JS sets is recorded, so switching layouts can clear it */
  var touched = new Map();
  function S(el, prop, val) {
    if (!el) return;
    if (el._lc && el._lc[prop] === val) return;
    (el._lc = el._lc || {})[prop] = val;
    el.style.setProperty(prop, val);
    if (!touched.has(el)) touched.set(el, {});
    touched.get(el)[prop] = 1;
  }
  function A(el, name, val) { if (el && el.getAttribute(name) !== val) el.setAttribute(name, val); }
  function clearInline() {
    touched.forEach(function (props, el) { Object.keys(props).forEach(function (p) { el.style.removeProperty(p); }); el._lc = {}; });
    touched.clear();
  }
  function toggle(el, cls, on) { if (el && el.classList.contains(cls) !== !!on) el.classList.toggle(cls, !!on); }

  function wantMotion() { return !reduced && vw() > 900 && vh() >= 560; }
  function syncState() {
    var m = wantMotion(), was = motion();
    root.classList.toggle('leaf-case--reveal', !reduced);
    root.classList.toggle('leaf-case--motion', m);
    if (m !== was) {
      clearInline();
      $$('[data-lc-act] .is-on, [data-lc-act] .is-past').forEach(function (e) { e.classList.remove('is-on', 'is-past'); });
    }
    return m !== was;
  }

  /* stagger indices for masked lines */
  $$('.leaf-case-line').forEach(function (l) { $$(':scope > .leaf-case-line', l.parentElement).forEach(function (s, i) { s.firstChild.style.setProperty('--i', i); }); });

  /* ------------------------------------------------------------------
     Figures change by a per-character mask, never by counting, so no
     intermediate value is shown. Screen readers get the sentence.
     ------------------------------------------------------------------ */
  function swapTo(node, text, animate, sr) {
    if (!node || node._lcText === text) return;
    var prev = node._lcText !== undefined ? node._lcText : node.textContent.trim();
    node._lcText = text;
    node.textContent = '';
    var s = document.createElement('span'); s.className = 'leaf-case-sr'; s.textContent = sr || text;
    var vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < text.length; i++) {
      var c = document.createElement('span'); c.className = 'leaf-case-ch-m'; c.style.setProperty('--i', i);
      var n = document.createElement('span'); n.textContent = text[i]; c.appendChild(n);
      if (animate && !reduced && prev[i] !== text[i]) c.classList.add('is-new');
      vis.appendChild(c);
    }
    node.appendChild(s); node.appendChild(vis);
  }

  /* ------------------------------------------------------------------
     Reveals in the flowing story (one observer, .is-in once).
     Inside pinned acts the timelines decide instead.
     ------------------------------------------------------------------ */
  var inAct = function (el) { return !!el.closest('[data-lc-act]'); };
  function markIn(el) { el.classList.add('is-in'); }
  var io = null;
  if ('IntersectionObserver' in window && !reduced) {
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        if (motion() && inAct(e.target)) return;
        markIn(e.target);
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.04 });
  }
  function observeAll() {
    $$('[data-lc-reveal], .leaf-case-jy').forEach(function (el) {
      if (el.classList.contains('is-in')) return;
      if (io) io.observe(el); else markIn(el);
    });
  }

  /* ------------------------------------------------------------------ acts and their timelines */
  var W = 1440, H = 900;
  function Timeline(spec) {
    var t = 0, segs = {}, names = [];
    spec.split(',').forEach(function (p) { var kv = p.split(':'); segs[kv[0]] = { a: t, b: t + +kv[1] }; names.push(kv[0]); t += +kv[1]; });
    return { total: t, names: names, at: function (n) { return segs[n].a; },
      t: function (n, y) { var s = segs[n]; return clamp((y - s.a) / (s.b - s.a)); } };
  }
  var acts = {};
  $$('[data-lc-act]').forEach(function (a) {
    acts[a.getAttribute('data-lc-act')] = {
      el: a, tl: Timeline(a.getAttribute('data-lc-tl')),
      beats: $$('[data-lc-win]', a).map(function (b) { var w = b.getAttribute('data-lc-win').split('-'); return { el: b, a: +w[0], b: +w[1] }; }),
      reveals: $$('[data-lc-reveal]', a), y: -999, vis: false
    };
  });
  function actY(el) { return -el.getBoundingClientRect().top / vh() * 100; }
  function runAct(k) {
    var A0 = acts[k]; if (!A0) return null;
    var y = actY(A0.el), vis = y > -100 && y < A0.tl.total + 100;
    A0.y = y; A0.vis = vis;
    if (!vis) return A0;
    A0.tl.names.forEach(function (n) { S(A0.el, '--lc-' + n, String(r3(A0.tl.t(n, y)))); });
    if (y > -62) A0.reveals.forEach(function (r) { if (!r.classList.contains('is-in')) r.classList.add('is-in'); });
    A0.beats.forEach(function (b) { toggle(b.el, 'is-on', y >= b.a && y < b.b); toggle(b.el, 'is-past', y >= b.b); });
    return A0;
  }

  /* ------------------------------------------------------------------ wave maths (same as tools/gen.py) */
  var HARM = [[1, 3.2], [.42, 7.9], [.18, 15.3]], HSUM = 1.6;
  function sig(u, phase, harm) {
    harm = harm || HARM; var s = 0;
    for (var k = 0; k < harm.length; k++) s += harm[k][0] * Math.sin(2 * Math.PI * harm[k][1] * u + phase * (k + 1));
    return s / HSUM;
  }
  function waveD(w, h, amp, phase, centre, spread, base, env) {
    var d = '', n = 160;
    for (var i = 0; i <= n; i++) {
      var u = i / n, e;
      if (env === 'rise') e = base + (1 - base) * Math.pow(u, 1.6);
      else e = base + (1 - base) * Math.exp(-Math.pow((u - centre) / spread, 2));
      d += (i ? 'L' : 'M') + r1(u * w) + ' ' + r1(h / 2 + sig(u, phase) * e * amp * h / 2);
    }
    return d;
  }
  /* a wave travelling from point a to point b, offset perpendicular to the line */
  function lineWave(a, b, amp, phase, freq, jitter, bend) {
    var dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, d = '', n = 90;
    for (var i = 0; i <= n; i++) {
      var u = i / n, env = Math.pow(Math.sin(Math.PI * u), .7);
      var o = (Math.sin(2 * Math.PI * freq * u + phase) + .35 * Math.sin(2 * Math.PI * freq * 2.3 * u + phase * 1.7)) * amp * env;
      o += jitter * Math.sin(u * 61 + phase * 3) * env;
      o += (bend || 0) * Math.sin(Math.PI * u);
      d += (i ? 'L' : 'M') + r1(a.x + dx * u + nx * o) + ' ' + r1(a.y + dy * u + ny * o);
    }
    return d;
  }

  /* scroll energy: waves swell a little while the page is moving */
  var energy = 0, lastY = window.scrollY, lastT = performance.now();
  function sampleEnergy() {
    var now = performance.now(), dt = Math.max(16, now - lastT), dy = Math.abs(window.scrollY - lastY);
    lastY = window.scrollY; lastT = now;
    energy = clamp(energy * .9 + (dy / dt) * .06, 0, 1);
  }
  var phase = function (k) { return window.scrollY * .0032 * (k || 1); };

  /* ------------------------------------------------------------------ simple horizontal waves (opening, closing) */
  var plainWaves = $$('[data-lc-wave="open"], [data-lc-wave="close"]').map(function (s) {
    var vb = s.viewBox.baseVal; return { el: s, key: s.getAttribute('data-lc-wave'), w: vb.width, h: vb.height, paths: $$('path', s) };
  });
  function drawPlain(force) {
    plainWaves.forEach(function (p) {
      var r = p.el.getBoundingClientRect();
      if (!force && (r.bottom < -50 || r.top > vh() + 50)) return;
      var amp = .55, centre = .62, spread = .3;
      if (p.key === 'open' && motion() && acts.open) {
        var t = acts.open.tl, y = acts.open.y;
        amp = .3 + .42 * t.t('rot', y) + .2 * t.t('swap', y); centre = lerp(.68, .64, t.t('swap', y)); spread = .3;
      } else if (p.key === 'close') { centre = .64; spread = .26; amp = .45 + .3 * clamp(1 - r.top / vh()); }
      amp *= 1 + energy * .7;
      p.paths.forEach(function (path, i) { A(path, 'd', waveD(p.w, p.h, amp * (1 - .38 * i), phase(1) + .9 * i, centre, spread, .1)); });
    });
  }

  /* ==================================================================
     02 CHALLENGE — four broken signals become one
     ================================================================== */
  var chal = { svg: $('[data-lc-wave="chal"]'), frags: $$('[data-lc-frag]'), join: $('[data-lc-join]'), bars: $$('[data-lc-bar]'), fig: $('.leaf-case-chal__fig .leaf-case-crop') };
  function measureChal() { if (chal.svg) A(chal.svg, 'viewBox', '0 0 ' + W + ' ' + H); if (chal.join) A(chal.join, 'pathLength', '1'); }
  function frameChal() {
    var a = runAct('chal'); if (!a || !a.vis || !chal.fig) return;
    var t = a.tl, y = a.y, f = chal.fig.getBoundingClientRect(), join = t.t('join', y);
    chal.bars.forEach(function (b, i) {
      var r = b.getBoundingClientRect(), left = i % 2 === 0, act = t.t('b' + i, y), p = chal.frags[i];
      var from = { x: left ? r.right + 18 : r.left - 18, y: r.top + 34 };
      var to = { x: left ? f.left - 10 : f.right + 10, y: f.top + f.height * (i < 2 ? .38 : .62) };
      var live = act > 0;
      A(p, 'd', lineWave(from, to, (7 + 11 * smooth(act)) * (1 + energy), phase(1.4) + i * 1.3, 3.5, 0, 0));
      A(p, 'stroke-dasharray', act >= .999 ? 'none' : r1(26 + 220 * act) + ' ' + r1(22 * (1 - act) + 4));
      toggle(p, 'is-on', act >= .999);
      S(p, 'opacity', String(r3((live ? 1 : .55) * (1 - join * 1.1))));
    });
    var cy = f.top + f.height / 2, d = '', n = 200;
    for (var i = 0; i <= n; i++) {
      var u = i / n, x = u * W, e = .25 + .75 * Math.exp(-Math.pow((x - (f.left + f.width / 2)) / (W * .3), 2));
      d += (i ? 'L' : 'M') + r1(x) + ' ' + r1(cy + sig(u, phase(1.2)) * e * 70 * (.4 + .6 * join) * (1 + energy * .7));
    }
    A(chal.join, 'd', d);
    S(chal.join, 'stroke-dasharray', '1 1');
    S(chal.join, 'stroke-dashoffset', String(r3(1 - join)));
  }

  /* ==================================================================
     03 CONVERSION — the case opens, the product moves onto the page
     ================================================================== */
  var cs = $('[data-lc-case]'), csLive = $('[data-lc-case-live]'), csBtns = $$('[data-lc-case-btn]'), csScroll = null;
  var CS_SAY = { closed: 'Showing the closed case.', open: 'Showing the open case with both earbuds seated.', buds: 'Showing both earbuds and their four key features.' };
  function setCase(state, announce) {
    if (!cs) return;
    cs.setAttribute('data-lc-case', state);
    csBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lc-case-btn') === state)); });
    if (announce && csLive) csLive.textContent = CS_SAY[state];
  }
  csBtns.forEach(function (b) { b.addEventListener('click', function () { setCase(b.getAttribute('data-lc-case-btn'), true); }); });
  function frameConv() {
    var a = runAct('conv'); if (!a || !a.vis) return;
    var t = a.tl, y = a.y;
    var st = y < t.at('open') + 8 ? 'closed' : (y < t.at('buds') + 10 ? 'open' : 'buds');
    if (st !== csScroll) { csScroll = st; setCase(st, false); }
    S(cs, 'visibility', t.t('pdp', y) > .5 ? 'hidden' : 'visible');
  }

  /* ==================================================================
     04 AMPLIFICATION — one wave from the product fans into six channels
     ================================================================== */
  var amp = { svg: $('[data-lc-wave="amp"]'), fans: $$('[data-lc-fan]'), fig: $('.leaf-case-amp__fig .leaf-case-crop'), chs: $$('[data-lc-ch]') };
  function measureAmp() { if (amp.svg) A(amp.svg, 'viewBox', '0 0 ' + W + ' ' + H); amp.fans.forEach(function (p) { A(p, 'pathLength', '1'); }); }
  function frameAmp() {
    var a = runAct('amp'); if (!a || !a.vis || !amp.fig) return;
    var t = a.tl, y = a.y, split = t.t('split', y), into = t.t('in', y), f = amp.fig.getBoundingClientRect();
    var O = { x: f.right + 6, y: f.top + f.height * .5 };
    amp.fans.forEach(function (p, i) {
      var li = amp.chs[i]; if (!li) return;
      var r = li.getBoundingClientRect(), T = { x: r.left - 22, y: r.top + r.height / 2 };
      var s = easeIO(clamp(split * 1.25 - i * .07));
      var ty = lerp(O.y, T.y, s), d = '', n = 120;
      for (var k = 0; k <= n; k++) {
        var u = k / n, x = lerp(O.x, T.x, u), by = lerp(O.y, ty, smooth((u - .3) / .62));
        var env = Math.pow(u, .5) * Math.pow(1 - u, .35);
        var w = Math.sin(2 * Math.PI * 4.2 * u + phase(1.5) + i * .8 * s) + .3 * Math.sin(2 * Math.PI * 9.7 * u + phase(2) + i);
        d += (k ? 'L' : 'M') + r1(x) + ' ' + r1(by + w * env * (16 + 8 * s) * (1 + energy * .8));
      }
      A(p, 'd', d);
      S(p, 'stroke-dasharray', '1 1');
      S(p, 'stroke-dashoffset', String(r3(1 - into)));
      S(p, 'opacity', String(r3(i === 0 ? 1 : clamp(.25 + s))));
    });
  }

  /* ==================================================================
     05 INTERNATIONAL — routes travel as waves; pins arrive in order
     ================================================================== */
  var map = $('.leaf-case-map'), mapSvg = map && $('svg', map), pins = {}, routes = $$('[data-lc-route]');
  $$('[data-lc-pin]').forEach(function (g) { var m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(g.getAttribute('transform')); pins[g.getAttribute('data-lc-pin')] = { el: g, x: +m[1], y: +m[2] }; });
  function measureMap() {
    if (!mapSvg) return;
    var w = mapSvg.getBoundingClientRect().width || 1;
    S(map, '--k', String(r3(mapSvg.viewBox.baseVal.width / w)));
    routes.forEach(function (p) {
      var b = pins[p.getAttribute('data-lc-route')], a = pins['in'];
      if (!a || !b) return;
      A(p, 'd', lineWave(a, b, 5, 0, 4.5, 0, b.x < a.x ? 70 : -38));
      A(p, 'pathLength', '1');
    });
  }
  function frameIntl() {
    var a = runAct('intl'); if (!a || !a.vis) return;
    var t = a.tl, y = a.y;
    toggle(pins['in'].el, 'is-on', t.t('in', y) > .3);
    toggle(pins.ae.el, 'is-on', t.t('uae', y) > .92);
    toggle(pins.np.el, 'is-on', t.t('nep', y) > .92);
  }

  /* ==================================================================
     06 GROWTH — a signal whose height is annual sales
     ================================================================== */
  var gw = { svg: $('[data-lc-wave="grow"]'), paths: $$('.leaf-case-sig__p'), fig: $('[data-lc-swap]'), fy: $('[data-lc-grow-fy]'), yrs: $$('[data-lc-yr]') };
  var YR = gw.yrs.map(function (li) { return { fy: $('.leaf-case-yr__fy', li).textContent, sales: $('.leaf-case-yr__sales dd', li).textContent }; });
  var SALES = [28.49, 82.31, 421, 529], GW = 1200, GH = 300;
  function envAt(x) {
    var xs = SALES.map(function (_, i) { return (i + .5) / 4 * GW; }), as = SALES.map(function (v) { return v / 529 * 132; });
    if (x <= xs[0]) return as[0] * smooth(x / xs[0]);
    if (x >= xs[3]) return as[3];
    for (var i = 0; i < 3; i++) if (x <= xs[i + 1]) { var u = (x - xs[i]) / (xs[i + 1] - xs[i]); return lerp(as[i], as[i + 1], (1 - Math.cos(Math.PI * u)) / 2); }
    return as[3];
  }
  function drawGrow(draw) {
    if (!gw.svg) return 0;
    var xEnd = draw * GW, n = Math.max(2, Math.round(260 * draw));
    gw.paths.forEach(function (p, j) {
      var d = '';
      for (var i = 0; i <= n; i++) {
        var x = xEnd * i / n, u = x / GW;
        var s = Math.sin(2 * Math.PI * 15 * u + phase(1.1) + j * 1.9) * .78 + .22 * Math.sin(2 * Math.PI * 37 * u + phase(1.7) + j);
        d += (i ? 'L' : 'M') + r1(x) + ' ' + r1(GH / 2 + s * envAt(x) * (j ? .5 : 1) * (1 + energy * .12));
      }
      A(p, 'd', d);
    });
    var k = 0; for (var i = 0; i < 4; i++) if (xEnd >= (i + .5) / 4 * GW - 2) k = i + 1;
    return k;
  }
  var growK = -1;
  function frameGrow() {
    var a = runAct('grow'); if (!a || !a.vis) return;
    var k = drawGrow(a.tl.t('draw', a.y));
    if (k !== growK) {
      growK = k;
      var cur = YR[Math.max(0, k - 1)];
      swapTo(gw.fig, cur.sales, true, 'Annual sales, ' + cur.fy + ': ' + cur.sales + '.');
      gw.fy.textContent = cur.fy + (k === 4 ? ' · from ₹28.49L in FY 2020–21' : '');
      gw.yrs.forEach(function (li, i) { toggle(li, 'is-on', i < Math.max(1, k)); });
    }
  }

  /* ==================================================================
     07 SYSTEM — six layers ripple out around one product
     ================================================================== */
  var rings = $$('[data-lc-ring]');
  function drawRings(y) {
    rings.forEach(function (p, i) {
      var on = y === null ? 1 : smooth((y - (30 + i * 36)) / 26);
      var R = (196 + i * 52) * (.72 + .28 * on), lobes = 5 + i, am = (3 + i * .6) * (1 + energy * 2), d = '', n = 180;
      for (var k = 0; k <= n; k++) {
        var th = k / n * Math.PI * 2, rr = R + Math.sin(th * lobes + phase(.8) * (i % 2 ? 1 : -1) + i) * am;
        d += (k ? 'L' : 'M') + r1(Math.cos(th) * rr) + ' ' + r1(Math.sin(th) * rr);
      }
      A(p, 'd', d + 'Z');
      S(p, 'opacity', String(r3(on * (1 - i * .08))));
    });
  }
  function frameStack() { var a = runAct('stack'); if (!a || !a.vis) return; drawRings(a.y); }

  /* ==================================================================
     08 JOURNEY — the four years travel sideways on one rising wave
     ================================================================== */
  var jy = { list: $('.leaf-case-jys'), wave: $('[data-lc-wave="jour"]'), panels: $$('[data-lc-jy]') }, jyDist = 0;
  function measureJour() {
    if (!jy.list) return;
    var w = jy.list.scrollWidth;
    jyDist = Math.max(0, w - W);
    S(jy.wave, 'width', w + 'px');
  }
  function frameJour() {
    var a = runAct('jour'); if (!a || !a.vis) return;
    var tx = -a.tl.t('track', a.y) * jyDist;
    S(jy.list, 'transform', 'translate3d(' + r1(tx) + 'px,0,0)');
    S(jy.wave, 'transform', 'translate3d(' + r1(tx) + 'px,0,0)');
    jy.panels.forEach(function (p) { var r = p.getBoundingClientRect(); toggle(p, 'is-on', r.left < W * .72); });
    var wp = $$('path', jy.wave);
    wp.forEach(function (p) { A(p, 'd', waveD(2400, 200, .8 * (1 + energy * .5), phase(1), 0, 1, .06, 'rise')); });
  }

  /* ==================================================================
     CLOSING — the product turns square to the viewer
     ================================================================== */
  var close = $('.leaf-case-close');
  function frameClose() {
    if (!close) return;
    var r = close.getBoundingClientRect();
    if (r.top > vh() || r.bottom < 0) return;
    S(close, '--lc-cp', String(r3(clamp((vh() - r.top) / (vh() * .85)))));
  }

  /* ------------------------------------------------------------------ canvas tone */
  var stops = [];
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function measureTone() {
    stops = [];
    $$('[data-lc-tone]').forEach(function (el) { if (el.offsetParent !== null) stops.push({ y: docTop(el) - vh() * .25, c: hex(el.getAttribute('data-lc-tone')) }); });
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
    root.style.setProperty('--lc-canvas', 'rgb(' + key + ')');
    toggle(root, 'leaf-case--dark', (c[0] + c[1] + c[2]) / 765 < .45);
  }

  /* ------------------------------------------------------------------ flowing story: draw everything once, at rest */
  function flowStates() {
    drawGrow(1);
    gw.yrs.forEach(function (li) { li.classList.add('is-on'); });
    if (gw.fig) swapTo(gw.fig, gw.fig.getAttribute('data-lc-to'), false, gw.fig.getAttribute('data-lc-sr'));
    if (gw.fy) gw.fy.textContent = 'FY 2020–21 → FY 2023–24';
    growK = -1;
    drawRings(null);
    $$('[data-lc-pin]').forEach(function (g) { g.classList.add('is-on'); });
    csScroll = null;
    drawPlain(true);
  }

  /* ------------------------------------------------------------------ loop */
  var queued = false;
  function frame() {
    queued = false;
    sampleEnergy();
    frameTone();
    if (motion()) {
      runAct('open');
      frameChal(); frameConv(); frameAmp(); runAct('b2b'); frameIntl(); frameGrow(); frameStack(); frameJour(); frameClose();
      drawPlain(false);
      if (energy > .01) queue();
    } else if (!reduced) {
      drawPlain(false);
    }
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  function measure() {
    W = vw(); H = vh();
    measureMap();
    if (motion()) { measureChal(); measureAmp(); measureJour(); Object.keys(acts).forEach(function (k) { acts[k].y = -999; }); }
    else flowStates();
    measureTone();
    toneNow = null;
    queue();
  }
  window.addEventListener('scroll', queue, { passive: true });
  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { var changed = syncState(); measure(); if (changed) observeAll(); }, 120);
  });
  syncState();
  observeAll();
  measure();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  window.addEventListener('load', measure);
})();
