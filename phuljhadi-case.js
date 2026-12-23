/* =====================================================================
   PHULJHADI × MESSOLD — "BEYOND THE STOREFRONT"
   Plain JavaScript, no libraries (GSAP is not installed on the site).

   · One rAF-throttled scroll loop drives everything.
   · The canvas tone is a function of scroll position, so scenes never
     meet at a hard edge.
   · Three pinned acts run on timelines measured in viewport heights.
     Their totals must match the act heights in phuljhadi-case.css
     (act height − 100vh).
   · Photographs travel: setShot() frames any photo at any rectangle
     on the stage with a clip and a transform (no layout work).
   · Below 900px wide, under 560px tall, or with reduced motion, the
     same markup reads as a vertical story with light reveals.
   ===================================================================== */
(function () {
  'use strict';
  var root = document.getElementById('phuljhadi-case');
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
  var motion = function () { return root.classList.contains('phuljhadi-case--motion'); };
  var lerpRect = function (a, b, t) { return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) }; };

  /* every inline property JS sets is recorded, so switching to the flowing layout can clear it */
  var touched = new Map();
  function S(el, prop, val) {
    if (!el) return;
    if (el._pj && el._pj[prop] === val) return;
    (el._pj = el._pj || {})[prop] = val;
    el.style.setProperty(prop, val);
    if (!touched.has(el)) touched.set(el, {});
    touched.get(el)[prop] = 1;
  }
  function clearInline() {
    touched.forEach(function (props, el) { Object.keys(props).forEach(function (p) { el.style.removeProperty(p); }); el._pj = {}; });
    touched.clear();
  }
  function toggle(el, cls, on) { if (el && el.classList.contains(cls) !== !!on) el.classList.toggle(cls, !!on); }

  function wantMotion() { return !reduced && vw() > 900 && vh() >= 560; }
  function syncState() {
    var m = wantMotion(), was = motion();
    root.classList.toggle('phuljhadi-case--reveal', !reduced);
    root.classList.toggle('phuljhadi-case--motion', m);
    if (m !== was) { clearInline(); $$('.is-on, .is-past, .is-active, .is-eco').forEach(function (e) { if (e.closest('[data-pj-act]')) { e.classList.remove('is-on', 'is-past', 'is-eco'); } }); }
    return m !== was;
  }

  /* ------------------------------------------------------------------ stagger indices */
  $$('.phuljhadi-case-line').forEach(function (l) { var p = l.parentElement; $$(':scope > .phuljhadi-case-line', p).forEach(function (s, i) { s.firstChild.style.setProperty('--i', i); }); });
  $$('.phuljhadi-case-open__meta > div').forEach(function (n, i) { n.style.setProperty('--i', i); });
  $$('.phuljhadi-case-issue__text, .phuljhadi-case-flow__text').forEach(function (t) { $$(':scope > *', t).forEach(function (n, i) { n.style.setProperty('--i', i); }); });
  $$('.phuljhadi-case-flow__label').forEach(function (n, i) { n.style.setProperty('--k', i); });
  $$('.phuljhadi-case-block').forEach(function (n, i) { n.style.setProperty('--k', i); });

  /* ------------------------------------------------------------------
     Figures change by a per-character mask, never by counting, so no
     intermediate value is ever shown. Screen readers get `sr` text.
     ------------------------------------------------------------------ */
  function swapTo(node, text, animate, sr) {
    if (!node || node._pjText === text) return;
    var prev = node._pjText !== undefined ? node._pjText : node.textContent.trim();
    node._pjText = text;
    node.textContent = '';
    var s = document.createElement('span'); s.className = 'phuljhadi-case-sr'; s.textContent = sr || text;
    var vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < text.length; i++) {
      var c = document.createElement('span'); c.className = 'phuljhadi-case-ch'; c.style.setProperty('--i', i);
      var n = document.createElement('span'); n.textContent = text[i]; c.appendChild(n);
      if (animate && !reduced && prev[i] !== text[i]) c.classList.add('is-new');
      vis.appendChild(c);
    }
    node.appendChild(s); node.appendChild(vis);
  }
  var swaps = $$('[data-pj-swap]');
  function metricState(el, done, animate) {
    var v = $('[data-pj-swap]', el);
    var to = v.getAttribute('data-pj-to'), from = v.getAttribute('data-pj-from');
    swapTo(v, done ? to : from, animate, v.getAttribute('data-pj-sr'));
    el.classList.toggle('is-done', !!done);
  }

  /* ------------------------------------------------------------------
     Reveals in the flowing parts (one observer, .is-in once).
     Inside the pinned acts the timelines decide instead.
     ------------------------------------------------------------------ */
  var revealSel = '[data-pj-reveal], .phuljhadi-case-open, [data-pj-beat], .phuljhadi-case-shot, .phuljhadi-case-plate, .phuljhadi-case-issue__text, .phuljhadi-case-screen, .phuljhadi-case-stack__layer, [data-pj-metric], [data-pj-map]';
  var onIn = [];
  function markIn(el) {
    if (el.classList.contains('is-in')) return;
    el.classList.add('is-in');
    onIn.forEach(function (f) { f(el); });
  }
  var inAct = function (el) { return !!el.closest('[data-pj-act]'); };
  if ('IntersectionObserver' in window && !reduced) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        if (motion() && inAct(e.target)) return;
        markIn(e.target);
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.06 });
    $$(revealSel).forEach(function (el) { io.observe(el); });
  } else {
    $$(revealSel).forEach(markIn);
  }
  onIn.push(function (el) {
    if (motion() && inAct(el)) return;
    if (el.hasAttribute('data-pj-metric')) setTimeout(function () { metricState(el, true, true); }, 700);
    if (el.hasAttribute('data-pj-map')) {
      $$('[data-pj-route]', el).forEach(function (p, i) {
        setTimeout(function () {
          p.style.transition = 'stroke-dashoffset 1.6s cubic-bezier(.72,0,.18,1)';
          p.style.setProperty('--pj-d', 0);
          setTimeout(function () { var pin = $('[data-pj-pin="' + p.getAttribute('data-pj-route') + '"]', el); if (pin) pin.classList.add('is-on'); }, 1400);
        }, 300 + i * 450);
      });
    }
  });

  /* ------------------------------------------------------------------ geometry */
  var G = 66, T0 = 98, B0 = 70, W = 1440, H = 900, docTop = function (el) { return el.getBoundingClientRect().top + window.scrollY; };
  function geo() {
    W = vw(); H = vh();
    var gut = clamp(W * .046, 20, 72);
    G = Math.max(gut, (W - 1440) / 2 + gut);
    T0 = (W > 899 ? 76 : 68) + 22;
    B0 = 70;
  }

  /* ------------------------------------------------------------------ act timelines (vh units) */
  function Timeline(spec) {
    var t = 0, segs = {};
    spec.forEach(function (s) { segs[s[0]] = { a: t, b: t + s[1] }; t += s[1]; });
    return { segs: segs, total: t, at: function (n) { return segs[n].a; }, end: function (n) { return segs[n].b; },
      t: function (n, y) { var s = segs[n]; return clamp((y - s.a) / (s.b - s.a)); } };
  }
  var TL1 = Timeline([['open', 70], ['toDiag', 80], ['i0', 95], ['i1', 95], ['i2', 95], ['i3', 95], ['toLegacy', 80], ['legacy', 50], ['reorg', 150], ['reveal', 110], ['expand', 90], ['hold', 110]]);
  var TL2 = Timeline([['intro', 70], ['s0', 80], ['s1', 80], ['s2', 80], ['s3', 80], ['s4', 80], ['s5', 80], ['eco', 100], ['toRoas', 60], ['roas', 120], ['toAov', 70], ['aov', 130], ['hold', 70]]);
  var TL3 = Timeline([['world', 50], ['routes', 170], ['toFinal', 90], ['l0', 70], ['l1', 80], ['l2', 80], ['quote', 70], ['hold', 50]]);
  var acts = { one: $('[data-pj-act="one"]'), two: $('[data-pj-act="two"]'), three: $('[data-pj-act="three"]') };
  /* y = scroll position through the act in vh units; negative before it pins */
  function actY(el) { return -el.getBoundingClientRect().top / vh() * 100; }
  function beat(name, on, past) {
    var el = beats[name];
    if (!el) return;
    toggle(el, 'is-on', on);
    toggle(el, 'is-past', !on && past);
  }
  var beats = {};
  $$('[data-pj-beat]').forEach(function (b) { beats[b.getAttribute('data-pj-beat')] = b; });
  function inWin(y, a, b) { return y >= a && y < b; }

  /* ------------------------------------------------------------------ travelling photographs */
  var shots = {};
  $$('[data-pj-shot]').forEach(function (f) {
    var im = $('img', f), fp = (f.getAttribute('data-pj-focal') || '.5,.5').split(',');
    shots[f.getAttribute('data-pj-shot')] = { el: f, img: im, cap: $('.phuljhadi-case-shot__cap', f), nw: +im.getAttribute('width'), nh: +im.getAttribute('height'), fx: +fp[0], fy: +fp[1] };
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
    if (!rect || t <= 0) { S(s.el, 'clip-path', 'inset(50% 50% 50% 50%)'); if (s.cap) S(s.cap, 'opacity', '0'); return; }
    var sc = Math.max(rect.w / s.nw, rect.h / s.nh) * (o.zoom || 1);
    var iw = s.nw * sc, ih = s.nh * sc;
    var tx = clamp(rect.x + rect.w / 2 - s.fx * iw, rect.x + rect.w - iw, rect.x);
    var ty = clamp(rect.y + rect.h / 2 - s.fy * ih, rect.y + rect.h - ih, rect.y);
    S(s.img, 'transform', 'translate3d(' + r2(tx) + 'px,' + r2(ty) + 'px,0) scale(' + (Math.round(sc * 10000) / 10000) + ')');
    var v = revealRect(o.clip || rect, t, o.dir || 'up');
    S(s.el, 'clip-path', clipOf(v));
    if (s.cap) { S(s.cap, 'transform', 'translate(' + r2(rect.x) + 'px,' + r2(rect.y + rect.h + 10) + 'px)'); S(s.cap, 'opacity', o.cap ? '1' : '0'); }
  }
  function sizeShots() {
    Object.keys(shots).forEach(function (k) { var s = shots[k]; S(s.img, 'width', s.nw + 'px'); S(s.img, 'height', s.nh + 'px'); });
  }

  /* ==================================================================
     ACT ONE — opening → diagnosis → transformation
     ================================================================== */
  var one = acts.one, introT = reduced ? 1 : 0, introStarted = false;
  var issues = $$('.phuljhadi-case-issue'), plates = $$('[data-pj-plate]');
  var diagN = $('[data-pj-diag-n]'), diagBars = $$('.phuljhadi-case-diag__progress i');
  var screen = $('[data-pj-screen]'), blocks = $$('[data-pj-block]');
  var checks = {}; $$('[data-pj-check]').forEach(function (li) { checks[li.getAttribute('data-pj-check')] = li; });
  var phases = $$('[data-pj-phase]');
  var G1 = {};
  function measureOne() {
    if (!one) return;
    var narrow = W < 1200;
    var openX = W * (narrow ? .44 : .38);
    G1.R0 = { x: openX, y: T0, w: W - G - openX, h: H - 24 - T0 };
    var sw = W * (narrow ? .24 : .21);
    G1.R2 = { x: openX - sw * .42, y: T0 + (H - T0) * .3, w: sw, h: sw * 2 / 3 };
    G1.strip = { x: G1.R0.x + G1.R0.w * .58, y: G1.R0.y + G1.R0.h * .22, w: G1.R0.w * .24, h: G1.R0.h * .78 };
    var widths = narrow ? [.42, .38, .44, .40] : [.40, .36, .42, .38], drops = [0, .045, 0, .03];
    G1.R1 = widths.map(function (f, i) { var d = H * drops[i]; return { x: G, y: T0 + d, w: W * f, h: H - B0 - T0 - d }; });
    var sx = W * (narrow ? .40 : .38), sw2 = W - G - sx, sh = sw2 / 1.6 + 28;
    if (sh > H - T0 - B0 - 20) { sh = H - T0 - B0 - 20; sw2 = (sh - 28) * 1.6; sx = W - G - sw2; }
    G1.RB = { x: sx, y: T0 + (H - T0 - B0 - sh) / 2, w: sw2, h: sh };
    G1.FULL = { x: 0, y: -28, w: W, h: H + 28 };
    var head = $('.phuljhadi-case-diag__head');
    S($('.phuljhadi-case-diag'), '--pj-dh', head.offsetHeight + 'px');
    G1.plateH = plates.map(function (p) { return p.offsetHeight; });
    G1.plateW = plates.length ? plates[0].offsetWidth : 300;
    G1.checkPos = {};
    ['customers', 'assets'].forEach(function (k) { var r = checks[k].getBoundingClientRect(), st = one.querySelector('.phuljhadi-case-stage').getBoundingClientRect(); G1.checkPos[k] = { x: r.left - st.left, y: r.top - st.top + r.height / 2 }; });
  }
  var railHide = {};
  var ISSUE_DIRS = [null, 'up', 'left', 'down'];
  function frameOne() {
    if (!one) return;
    var y = actY(one);
    railHide.one = y > TL1.at('expand') + 20 && y < TL1.total + 40;
    if (y < -110 || y > TL1.total + 110) return;
    var t;

    /* ---- opening: controlled reveal (time), then the composition shifts (scroll) */
    var tOpen = TL1.t('open', y), tTo = easeIO(TL1.t('toDiag', y));
    var ie = easeIO(introT);
    var mainRect = lerpRect(G1.strip, G1.R0, ie);
    var zoom = lerp(1.22, 1.06, ie) - .05 * tOpen;
    if (tTo > 0) mainRect = lerpRect(G1.R0, G1.R1[0], tTo), zoom = lerp(1.01, 1, tTo);

    /* ---- diagnosis: one photo per problem, each arriving from a different direction */
    var base = 150, seg = 95, k, rk = [0, 0, 0, 0];
    for (k = 1; k < 4; k++) rk[k] = easeIO(clamp((y - (base + seg * k - 22)) / 44));
    var cur = G1.R1[0];
    for (k = 1; k < 4; k++) if (rk[k] > 0) cur = lerpRect(G1.R1[k - 1], G1.R1[k], rk[k]);
    var tLeg = easeIO(TL1.t('toLegacy', y));
    var issueRect = tLeg > 0 ? lerpRect(G1.R1[3], G1.RB, tLeg) : cur;
    if (y >= base) mainRect = cur;
    setShot('main', mainRect, { zoom: zoom, reveal: rk[1] >= 1 ? 0 : 1 });
    var secIn = easeOut(clamp((y - 8) / 46)), secOut = easeIO(clamp((y - 70) / 50));
    var r2c = { x: G1.R2.x - secOut * G1.R2.w * .4, y: G1.R2.y, w: G1.R2.w, h: G1.R2.h };
    setShot('second', r2c, { reveal: secIn * (1 - secOut), dir: secOut > 0 ? 'right' : 'up', zoom: 1.08 - .08 * secIn, cap: secIn > .9 && secOut < .05 });
    setShot('issue-1', rk[2] >= 1 ? null : cur, { reveal: rk[1], dir: 'up' });
    setShot('issue-2', rk[3] >= 1 ? null : cur, { reveal: rk[2], dir: 'left' });
    setShot('issue-3', tLeg >= 1 ? null : issueRect, { reveal: rk[3] * (1 - easeIO(clamp((tLeg - .55) / .45))), dir: 'down' });

    var idx = y < base ? 0 : rk[3] > .5 ? 3 : rk[2] > .5 ? 2 : rk[1] > .5 ? 1 : 0;
    var diagOn = inWin(y, 112, 560);
    issues.forEach(function (li, i) { toggle(li, 'is-active', diagOn && i === idx); toggle(li, 'is-past', i < idx || (y >= 560 && i === idx)); });
    if (diagN) diagN.textContent = '0' + (idx + 1);
    var inSeg = clamp((y - base - seg * idx) / seg);
    diagBars.forEach(function (b, i) { S(b, '--pj-f', i < idx ? '1' : i === idx ? String(r2(y < base ? 0 : inSeg)) : '0'); });
    plates.forEach(function (p, i) {
      var inn = i === 0 ? easeIO(clamp((y - 132) / 26)) : rk[i];
      var out = i < 3 ? rk[i + 1] : easeIO(clamp(tLeg / .4));
      var pr = Math.min(inn, 1 - out);
      var R = cur, pw = G1.plateW, ph = G1.plateH[i] || 200;
      S(p, '--pj-pr', String(r2(pr)));
      S(p, 'transform', 'translate3d(' + r2(R.x + R.w - pw * .78) + 'px,' + r2(H - B0 - ph - (i % 2) * 26) + 'px,0)');
    });

    beat('meta', y < 78, y >= 78);
    beat('title', introStarted && y < 80, y >= 80);
    beat('lede', y < 74, y >= 74);
    beat('diag-head', inWin(y, 112, 560), y >= 560);
    beat('diag-progress', inWin(y, 118, 560), y >= 560);
    beat('diag-src', inWin(y, 140, 545), y >= 545);

    /* ---- transformation: the frame becomes the old storefront, which reorganises into the new one */
    var scrIn = easeIO(clamp((tLeg - .45) / .55));
    var tExp = easeIO(TL1.t('expand', y));
    var SR = lerpRect(G1.RB, G1.FULL, tExp);
    S(screen, 'width', r2(SR.w) + 'px'); S(screen, 'height', r2(SR.h) + 'px');
    S(screen, 'transform', 'translate3d(' + r2(SR.x) + 'px,' + r2(SR.y) + 'px,0)');
    S(screen, 'clip-path', scrIn >= 1 ? 'none' : 'inset(0 0 ' + r2((1 - scrIn) * 100) + '% 0)');
    S(screen, 'opacity', y < TL1.at('toLegacy') ? '0' : '1');

    var tRe = TL1.t('reorg', y), a = TL1.at('reorg');
    blocks.forEach(function (b, i) {
      var data = b.classList.contains('phuljhadi-case-block--data');
      var rv = easeIO(TL1.t('reveal', y));
      if (!data) {
        var bt = easeIO(clamp((y - a - i * 8) / 86));
        S(b, '--pj-bt', String(r2(bt)));
        var y1 = parseFloat(b.style.getPropertyValue('--y1')) / 100;
        S(b, 'opacity', String(r2(1 - clamp((rv - y1) * 6))));
      } else {
        var o = easeIO(clamp((y - a - 26 - (i - 7) * 34) / 64));
        var cp = G1.checkPos[i === 7 ? 'customers' : 'assets'];
        var br = { x: SR.x + SR.w * parseFloat(b.style.getPropertyValue('--x0')) / 100, y: SR.y + 28 + (SR.h - 28) * parseFloat(b.style.getPropertyValue('--y0')) / 100 };
        var dx = cp ? cp.x - br.x : -300, dy = cp ? cp.y - br.y : 0;
        S(b, 'transform', 'translate3d(' + r2(dx * o) + 'px,' + r2(dy * o) + 'px,0) scale(' + r2(1 - .7 * o) + ')');
        S(b, 'opacity', String(r2(1 - clamp((o - .75) * 4))));
      }
    });
    var rvT = easeIO(TL1.t('reveal', y));
    S(screen, '--pj-rv', String(r2(rvT)));
    toggle(checks.catalogue, 'is-on', tRe > .5);
    toggle(checks.customers, 'is-on', tRe > .52 + .0);
    toggle(checks.assets, 'is-on', tRe > .74);
    toggle(checks.downtime, 'is-on', rvT > .5);
    toggle(checks.scale, 'is-on', rvT > .95);
    var ph = y < a ? 0 : rvT < .5 ? 1 : 2;
    phases.forEach(function (li, i) { toggle(li, 'is-on', i <= ph); S(li, '--pj-fill', i < ph ? '1' : i === ph ? String(r2(i === 0 ? 1 : i === 1 ? tRe : rvT)) : '0'); });
    var mEnd = TL1.at('expand') + 12;
    beat('move-head', inWin(y, TL1.at('toLegacy') + 34, mEnd), y >= mEnd);
    beat('move-phases', inWin(y, TL1.at('toLegacy') + 44, mEnd), y >= mEnd);
    beat('move-list', inWin(y, TL1.at('toLegacy') + 50, mEnd), y >= mEnd);
    beat('move-cap', inWin(y, TL1.at('legacy'), TL1.at('expand') + 10), y >= TL1.at('expand') + 10);
  }

  function runIntro() {
    if (introStarted) return;
    introStarted = true;
    var o = $('.phuljhadi-case-open');
    if (o) o.classList.add('is-in');
    if (reduced || !motion()) { introT = 1; queue(); return; }
    var t0 = performance.now(), D = 1700;
    (function step(now) {
      introT = clamp((now - t0) / D);
      frameOne();
      if (introT < 1) requestAnimationFrame(step);
    })(t0);
  }

  /* ==================================================================
     ACT TWO — one product view grows into the ecosystem; results follow
     ================================================================== */
  var two = acts.two, flowOl = $('.phuljhadi-case-flow'), stages = $$('.phuljhadi-case-flow__stage');
  var frames = $$('[data-pj-frame]'), labels = $$('.phuljhadi-case-flow__label');
  var loop = $('[data-pj-loop]'), loopSvg = $('.phuljhadi-case-eco__loop'), ecoNote = $('.phuljhadi-case-eco__note');
  var roasEl = $('[data-pj-metric="roas"]'), aovEl = $('[data-pj-metric="aov"]');
  var G2 = {};
  function measureTwo() {
    if (!two) return;
    var h = H - T0 - B0, w = h * .8;
    if (w > W * .44) { w = W * .44; h = w * 1.25; }
    G2.BIG = { x: W - G - w, y: T0, w: w, h: h };
    S(two.querySelector('.phuljhadi-case-stage'), '--pj-fw', r2(w) + 'px');
    S(two.querySelector('.phuljhadi-case-stage'), '--pj-fh', r2(h) + 'px');
    var head = $('.phuljhadi-case-two__head');
    S(two.querySelector('.phuljhadi-case-stage'), '--pj-hh', head.offsetHeight + 'px');
    var sw = 52, shh = 65;
    G2.slot = frames.map(function (f, i) { return { x: G + i * (sw + 10), y: H - B0 - shh - 6, w: sw, h: shh }; });
    var gap = 22, rw = Math.min((W - 2 * G - gap * 5) / 6, (H - T0 - B0 - 190) / 1.25), rh = rw * 1.25;
    var rowW = rw * 6 + gap * 5, x0 = (W - rowW) / 2, y0 = T0 + 70 + ((H - T0 - B0 - 70) - rh - 90) / 2;
    G2.row = frames.map(function (f, i) { return { x: x0 + i * (rw + gap), y: y0, w: rw, h: rh }; });
    var rh2 = H - T0 - B0, rw2 = Math.min(rh2 * .8, W * .4);
    G2.LEFT = { x: G, y: T0, w: rw2, h: rw2 * 1.25 };
    if (loop) {
      var a = G2.row[5], b = G2.row[1], ly = a.y + a.h + 64;
      loop.setAttribute('d', 'M' + r2(a.x + a.w / 2) + ' ' + r2(a.y + a.h + 44) + ' V' + r2(ly) + ' H' + r2(b.x + b.w / 2) + ' V' + r2(b.y + b.h + 44) + ' M' + r2(b.x + b.w / 2 - 5) + ' ' + r2(b.y + b.h + 50) + ' L' + r2(b.x + b.w / 2) + ' ' + r2(b.y + b.h + 44) + ' L' + r2(b.x + b.w / 2 + 5) + ' ' + r2(b.y + b.h + 50));
      G2.note = { x: b.x + b.w / 2 + 12, y: ly + 10 };
    }
  }
  function placeFrame(f, r, reveal, dir) {
    var s = r.w / G2.BIG.w;
    S(f, 'transform', 'translate3d(' + r2(r.x) + 'px,' + r2(r.y) + 'px,0) scale(' + (Math.round(s * 10000) / 10000) + ')');
    var t = reveal === undefined ? 1 : reveal, p = r2((1 - t) * 100);
    var c = t >= 1 ? 'inset(0)' : t <= 0 ? 'inset(50% 50% 50% 50%)' :
      dir === 'left' ? 'inset(0 0 0 ' + p + '%)' : dir === 'down' ? 'inset(0 0 ' + p + '% 0)' : 'inset(' + p + '% 0 0 0)';
    S(f, 'clip-path', c);
  }
  function frameTwo() {
    if (!two) return;
    var y = actY(two);
    if (y < -110 || y > TL2.total + 110) return;
    var s0 = TL2.at('s0'), L = 80, k, i;
    var tEco = easeIO(TL2.t('eco', y)), tR = easeIO(TL2.t('toRoas', y)), tA = easeIO(TL2.t('toAov', y));
    var enter0 = easeIO(clamp((y - 4) / 66));
    var cur = clamp(Math.floor((y - s0 + 25) / L), 0, 5);
    var tt = [0, 0, 0, 0, 0, 0];
    for (k = 1; k < 6; k++) tt[k] = easeIO(clamp((y - (s0 + L * k - 25)) / 50));
    frames.forEach(function (f, j) {
      var r, rev = 1, dir = 'left';
      if (j === 0) { r = tt[1] > 0 ? lerpRect(G2.BIG, G2.slot[0], tt[1]) : G2.BIG; rev = enter0; dir = 'up'; }
      else { r = tt[j + 1] > 0 ? lerpRect(G2.BIG, G2.slot[j], tt[j + 1]) : G2.BIG; rev = tt[j]; }
      if (j === 5) r = G2.BIG;
      if (tEco > 0) r = lerpRect(r, G2.row[j], tEco), rev = Math.max(rev, tEco);
      if (tR > 0) {
        if (j === 0) r = lerpRect(G2.row[0], G2.LEFT, tR);
        else rev = 1 - tR, dir = 'down';
      }
      if (tA > 0) {
        if (j === 0) { r = G2.LEFT; rev = 1 - tA; dir = 'down'; }
        else if (j === 2) { r = G2.LEFT; rev = tA; dir = 'up'; }
        else rev = 0;
      }
      placeFrame(f, r, rev, dir);
      S(f, 'z-index', j === 0 && tR > 0 && tA < 1 ? '3' : '');
    });
    var ecoOn = TL2.t('eco', y) > .25 && y < TL2.at('toRoas') + 20;
    toggle(flowOl, 'is-eco', ecoOn);
    labels.forEach(function (l, j) { S(l, 'transform', 'translate3d(' + r2(G2.row[j].x) + 'px,' + r2(G2.row[j].y + G2.row[j].h + 12) + 'px,0)'); });
    if (loop) S(loop, '--pj-d', String(r2(1 - easeIO(clamp((TL2.t('eco', y) - .45) / .45)) * (1 - tR))));
    if (ecoNote) { S(ecoNote, 'transform', 'translate3d(' + r2(G2.note.x) + 'px,' + r2(G2.note.y) + 'px,0)'); S(ecoNote, 'opacity', String(r2(clamp((TL2.t('eco', y) - .8) * 5) * (1 - tR)))); }
    var act = y < s0 - 20 || y >= TL2.at('eco') + 15 ? -1 : (cur > 0 && tt[cur] < .5 ? cur - 1 : cur);
    stages.forEach(function (st, j) { toggle(st, 'is-active', j === act); toggle(st, 'is-past', act > j || (act === -1 && y > s0)); });
    beat('two-head', inWin(y, -40, TL2.at('eco') + 10), y >= TL2.at('eco') + 10);
    beat('eco', inWin(y, TL2.at('eco') + 25, TL2.at('toRoas') + 15), y >= TL2.at('toRoas') + 15);

    /* results emerge from the frames that produced them */
    var roasOn = inWin(y, TL2.at('toRoas') + 30, TL2.at('toAov') + 10), aovOn = y >= TL2.at('toAov') + 40;
    toggle(roasEl, 'is-on', roasOn); toggle(roasEl, 'is-past', !roasOn && y >= TL2.at('toAov') + 10);
    toggle(aovEl, 'is-on', aovOn);
    toggle(roasEl, 'is-in', y >= TL2.at('roas') + 6);
    toggle(aovEl, 'is-in', y >= TL2.at('aov') + 6);
    metricState(roasEl, TL2.t('roas', y) > .3, true);
    metricState(aovEl, TL2.t('aov', y) > .3, true);
  }

  /* ==================================================================
     ACT THREE — routes from India, then everything together
     ================================================================== */
  var three = acts.three, map = $('[data-pj-map]'), routes = $$('[data-pj-route]'), pins = $$('[data-pj-pin]');
  var layers = $$('[data-pj-layer]'), slot = $('[data-pj-slot]');
  var G3 = {};
  function measureThree() {
    if (!three) return;
    var w = W * (W < 1200 ? .24 : .2);
    G3.RG = { x: W - G - w, y: T0, w: w, h: w * 4 / 3 };
    var head = $('.phuljhadi-case-final__head'), q = $('.phuljhadi-case-final__quote');
    var hh = Math.max(head.offsetHeight, q.offsetHeight) + 28;
    S(three.querySelector('.phuljhadi-case-stage'), '--pj-fhh', hh + 'px');
    G3.slot = null;
    if (slot) {
      /* layout position, ignoring the entry transform the layer body carries while it is hidden */
      var st = three.querySelector('.phuljhadi-case-stage'), sr = st.getBoundingClientRect(), x = 0, yy = 0, n = slot;
      while (n && n !== st && st.contains(n)) { x += n.offsetLeft; yy += n.offsetTop; n = n.offsetParent; }
      if (n !== st) { var r = slot.getBoundingClientRect(); x = r.left - sr.left; yy = r.top - sr.top; }
      G3.slot = { x: x, y: yy, w: slot.offsetWidth, h: slot.offsetHeight };
    }
  }
  function frameThree() {
    if (!three) return;
    var y = actY(three);
    if (y < -110 || y > TL3.total + 110) return;
    var tf = easeIO(TL3.t('toFinal', y));
    beat('world-head', inWin(y, -45, TL3.at('toFinal') + 12), y >= TL3.at('toFinal') + 12);
    var ra = TL3.at('routes');
    [['uk', 0], ['us', 50], ['ca', 100]].forEach(function (d) {
      var p = $('[data-pj-route="' + d[0] + '"]'), t = easeIO(clamp((y - ra - d[1]) / 62));
      S(p, '--pj-d', String(r2(1 - t)));
      toggle($('[data-pj-pin="' + d[0] + '"]'), 'is-on', t > .97);
    });
    toggle($('[data-pj-pin="in"]'), 'is-on', y > -30);
    S(map, 'transform', 'translate3d(0,' + r2(-tf * H * .12) + 'px,0) scale(' + r2(1 - tf * .06) + ')');
    S(map, 'opacity', String(r2(clamp(1 - tf * 1.4) * clamp((y + 60) / 50))));
    var gin = easeOut(clamp((y + 20) / 70));
    var gr = G3.slot && tf > 0 ? lerpRect(G3.RG, G3.slot, tf) : G3.RG;
    setShot('global', gr, { reveal: gin, dir: 'up', zoom: lerp(1.1, 1, gin) });
    beat('final-head', y >= TL3.at('toFinal') + 30, false);
    layers.forEach(function (l, i) {
      var lr = easeIO(TL3.t('l' + i, y) * 1.25);
      if (i === 0) lr = Math.max(lr, easeIO(clamp((tf - .35) / .65)));
      S(l, '--pj-lr', String(r2(lr)));
      toggle(l, 'is-on', lr > .4);
    });
    beat('quote', y >= TL3.at('quote') + 5, false);
  }

  /* ------------------------------------------------------------------ canvas tone */
  var hex = function (h) { h = h.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); };
  var stops = [];
  function measureTone() {
    stops = [];
    var probe = vh() * .55;
    if (motion()) {
      var add = function (act, tl, list) {
        if (!act) return;
        var top = docTop(act), len = vh() / 100;
        list.forEach(function (s) { stops.push({ y: top + tl.at(s[0]) * len + (s[2] || 0) * len + probe, c: hex(s[1]) }); });
      };
      add(acts.one, TL1, [['open', '#FFFFFF', -60], ['toLegacy', '#E9E9E9', 40]]);
      add(acts.two, TL2, [['intro', '#111111', -70], ['toRoas', '#080808', 10], ['toAov', '#E9E9E9', 20]]);
      add(acts.three, TL3, [['world', '#E9E9E9', -70], ['toFinal', '#FFFFFF', 30]]);
      $$('[data-pj-tone]').forEach(function (el) { if (!inAct(el)) stops.push({ y: docTop(el) - vh() * .25 + probe * 0, c: hex(el.getAttribute('data-pj-tone')) }); });
    } else {
      $$('[data-pj-tone]').forEach(function (el) { if (el.offsetParent !== null) stops.push({ y: docTop(el) + vh() * .1, c: hex(el.getAttribute('data-pj-tone')) }); });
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
    root.style.setProperty('--pj-canvas', 'rgb(' + key + ')');
    toggle(root, 'phuljhadi-case--dark', (c[0] + c[1] + c[2]) / 765 < .45);
  }

  /* ------------------------------------------------------------------ chapter rail */
  var rail = $('[data-pj-rail]'), railLinks = $$('[data-pj-ch]'), next = $('.phuljhadi-case-next');
  var chTargets = [acts.one, $('#phuljhadi-case-engine'), acts.two];
  function frameRail() {
    if (!rail || !motion()) return;
    var r = root.getBoundingClientRect(), nr = next ? next.getBoundingClientRect().top : Infinity;
    var hide = Object.keys(railHide).some(function (k) { return railHide[k]; });
    /* film chrome: only while a pinned act fills the screen, never over the flowing engine section */
    var pinned = [acts.one, acts.two, acts.three].some(function (el) { if (!el) return false; var b = el.getBoundingClientRect(); return b.top <= 1 && b.bottom >= vh() - 1; });
    hide = hide || !pinned;
    toggle(rail, 'is-on', !hide && r.top < -vh() * .6 && nr > vh() * .85);
    var c = 0;
    chTargets.forEach(function (el, i) { if (el && el.getBoundingClientRect().top < vh() * .5) c = i; });
    railLinks.forEach(function (a, i) { if (i === c) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); });
    var total = (next ? docTop(next) : r.height) - docTop(root) - vh();
    S(rail, '--pj-rail', String(r2(clamp((window.scrollY - docTop(root)) / Math.max(1, total)))));
  }

  /* ------------------------------------------------------------------ flowing story: gentle scale on photographs */
  var flowShots = $$('.phuljhadi-case-shot');
  function frameFlow() {
    if (motion() || reduced) return;
    flowShots.forEach(function (s) {
      var r = s.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh()) return;
      S(s, '--pj-sp', String(r2(clamp((vh() - r.top) / (vh() + r.height)))));
    });
  }

  /* ------------------------------------------------------------------ flowing story: states the timelines would set */
  function staticStates() {
    $$('[data-pj-check], [data-pj-phase]').forEach(function (li) { li.classList.add('is-on'); });
    phases.forEach(function (li) { li.style.setProperty('--pj-fill', 1); });
    $$('[data-pj-metric]').forEach(function (m) { if (reduced) metricState(m, true, false); else if (!m.classList.contains('is-in')) metricState(m, false, false); });
    if (reduced) $$('[data-pj-pin]').forEach(function (p) { p.classList.add('is-on'); });
    if (!reduced) routes.forEach(function (p) { if (!map.classList.contains('is-in')) p.style.setProperty('--pj-d', 1); });
    issues.forEach(function (li) { li.classList.remove('is-active', 'is-past'); });
  }
  function motionStates() {
    routes.forEach(function (p) { p.style.removeProperty('transition'); p.style.removeProperty('--pj-d'); });
    phases.forEach(function (li) { li.style.removeProperty('--pj-fill'); });
    $$('[data-pj-check]').forEach(function (li) { li.classList.remove('is-on'); });
  }

  /* ------------------------------------------------------------------ BUNDLE DEMONSTRATION
     Documented rules only: any 3 eligible earrings → ₹1000,
     any 3 eligible necklaces → ₹1500. One bundle per type.
     No single-item prices are invented. Nothing is sent anywhere.
     ------------------------------------------------------------------ */
  var bundle = $('[data-pj-bundle]');
  if (bundle) (function () {
    var RULES = { e: { price: 1000, one: 'earring', many: 'earrings', label: '3 Earrings for ₹1000' }, n: { price: 1500, one: 'necklace', many: 'necklaces', label: '3 Necklaces for ₹1500' } };
    var sel = { e: [], n: [] }, tier = 'e';
    var tabs = $$('[data-pj-tier]', bundle), panels = $$('[data-pj-panel]', bundle), picks = $$('[data-pj-item]', bundle);
    var slots = $$('.phuljhadi-case-bundle__slots li', bundle), meter = $$('.phuljhadi-case-bundle__meter i', bundle);
    var stateEl = $('[data-pj-state]', bundle), totalEl = $('[data-pj-total]', bundle), offerEl = $('[data-pj-offer]', bundle);
    var pipe = $$('[data-pj-pipe]', bundle), reset = $('[data-pj-reset]', bundle);
    var rupee = function (n) { return '₹' + n.toLocaleString('en-IN'); };
    swapTo(totalEl, '—', false, 'No bundle complete yet');
    $$('.phuljhadi-case-bundle__panel', bundle).forEach(function (p) { $$(':scope > li', p).forEach(function (n, i) { n.style.setProperty('--i', i); }); });

    function render(changed) {
      var R = RULES[tier], list = sel[tier], n = list.length, done = n === 3;
      offerEl.textContent = R.label;
      slots.forEach(function (li, i) {
        var id = list[i], have = li.getAttribute('data-id');
        if (id === have) return;
        li.textContent = ''; li.removeAttribute('data-id'); li.classList.remove('is-filled');
        if (id) {
          var src = $('[data-pj-item="' + id + '"] img', bundle), im = document.createElement('img');
          im.src = src.currentSrc || src.src; im.alt = ''; im.width = 120; im.height = 120;
          li.appendChild(im); li.setAttribute('data-id', id); li.classList.add('is-filled');
        }
      });
      meter.forEach(function (m, i) { m.classList.toggle('is-on', i < n); });
      stateEl.textContent = n === 0 ? 'Choose 3 ' + R.many + ' to unlock the bundle'
        : !done ? 'Add ' + (3 - n) + ' more ' + (3 - n === 1 ? R.one : R.many) + ' to unlock ' + rupee(R.price)
        : 'Bundle complete: 3 ' + R.many + ' for ' + rupee(R.price);
      var total = (sel.e.length === 3 ? RULES.e.price : 0) + (sel.n.length === 3 ? RULES.n.price : 0);
      var both = sel.e.length === 3 && sel.n.length === 3;
      swapTo(totalEl, total ? rupee(total) : '—', true, total ? 'Bundle price ' + rupee(total) + (both ? ', both bundles' : '') : 'No bundle complete yet');
      pipe.forEach(function (li, i) {
        var on = i < 2 ? n > 0 : done;
        li.style.setProperty('--d', changed ? i : 0);
        li.classList.toggle('is-on', on);
      });
      picks.forEach(function (b) {
        var id = b.getAttribute('data-pj-item'), t = id.charAt(0), on = sel[t].indexOf(id) > -1;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        $('.phuljhadi-case-pick__state', b).textContent = on ? 'In bundle ' + (sel[t].indexOf(id) + 1) + ' / 3' : '';
        if (!on && sel[t].length === 3) { b.setAttribute('aria-disabled', 'true'); b.title = 'Bundle complete. Remove a piece to swap.'; }
        else { b.removeAttribute('aria-disabled'); b.removeAttribute('title'); }
      });
      reset.disabled = !sel.e.length && !sel.n.length;
    }
    function fly(btn, index) {
      if (reduced) return;
      var src = $('img', btn), slotEl = slots[index];
      if (!slotEl || !src.animate) return;
      var a = src.getBoundingClientRect(), b = slotEl.getBoundingClientRect();
      if (b.bottom < 0 || b.top > vh() || !b.width) return;
      var f = document.createElement('img');
      f.className = 'phuljhadi-case-fly'; f.alt = ''; f.setAttribute('aria-hidden', 'true');
      f.src = src.currentSrc || src.src;
      f.style.left = '0px'; f.style.top = '0px'; f.style.width = a.width + 'px'; f.style.height = a.height + 'px'; f.style.transformOrigin = '0 0';
      root.appendChild(f);
      slotEl.style.visibility = 'hidden';
      var anim = f.animate([
        { transform: 'translate(' + a.left + 'px,' + a.top + 'px) scale(1)' },
        { transform: 'translate(' + b.left + 'px,' + b.top + 'px) scale(' + (b.width / a.width) + ')' }
      ], { duration: 720, easing: 'cubic-bezier(.72,0,.18,1)' });
      anim.onfinish = anim.oncancel = function () { f.remove(); slotEl.style.visibility = ''; };
    }
    picks.forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-pj-item'), t = id.charAt(0), list = sel[t], at = list.indexOf(id);
        if (t !== tier) return;
        if (at > -1) { list.splice(at, 1); render(true); return; }
        if (list.length >= 3) return;
        list.push(id); render(true); fly(b, list.length - 1);
      });
    });
    reset.addEventListener('click', function () { sel.e = []; sel.n = []; render(false); });
    function showTab(t, focus) {
      tier = t;
      tabs.forEach(function (b) {
        var on = b.getAttribute('data-pj-tier') === t;
        b.setAttribute('aria-selected', on ? 'true' : 'false');
        b.tabIndex = on ? 0 : -1;
        if (on && focus) b.focus();
      });
      panels.forEach(function (p) { p.hidden = p.getAttribute('data-pj-panel') !== t; });
      render(false);
    }
    tabs.forEach(function (b, i) {
      b.addEventListener('click', function () { showTab(b.getAttribute('data-pj-tier')); });
      b.addEventListener('keydown', function (e) {
        var k = e.key, j = -1;
        if (k === 'ArrowRight' || k === 'ArrowDown') j = (i + 1) % tabs.length;
        else if (k === 'ArrowLeft' || k === 'ArrowUp') j = (i - 1 + tabs.length) % tabs.length;
        else if (k === 'Home') j = 0; else if (k === 'End') j = tabs.length - 1;
        if (j < 0) return;
        e.preventDefault();
        showTab(tabs[j].getAttribute('data-pj-tier'), true);
      });
    });
    render(false);
  })();

  /* ------------------------------------------------------------------ loop */
  var queued = false;
  function frame() {
    queued = false;
    frameTone();
    if (motion()) { frameOne(); frameTwo(); frameThree(); frameRail(); }
    else frameFlow();
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  function measure() {
    geo();
    if (motion()) { sizeShots(); measureOne(); measureTwo(); measureThree(); motionStates(); }
    else staticStates();
    measureTone();
    toneNow = null;
    queue();
  }
  window.addEventListener('scroll', queue, { passive: true });
  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { syncState(); measure(); if (motion() && introStarted) introT = 1; }, 120);
  });
  syncState();
  measure();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  window.addEventListener('load', measure);

  /* start the opening once the first photograph can paint */
  var mainImg = shots.main && shots.main.img;
  var go = function () { requestAnimationFrame(function () { requestAnimationFrame(runIntro); }); };
  if (!mainImg || mainImg.complete) go();
  else { mainImg.addEventListener('load', go, { once: true }); mainImg.addEventListener('error', go, { once: true }); setTimeout(go, 1600); }
})();
