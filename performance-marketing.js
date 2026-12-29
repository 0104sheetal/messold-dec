/* =====================================================================
   PM · Performance Marketing — v10 behaviour
   ---------------------------------------------------------------------
   Two layers.
   1. CORE (vanilla JS, always on): growth-gap renderer, engine,
      storefront stages, conversion lens, timeline, tone cross-fades,
      rail. Works without GSAP. Sections 06 and 08 need no script.
   2. MOTION (GSAP + ScrollTrigger, only if both loaded and motion is
      allowed): hero entrance, word reveals, canvas scrub, entrances
      for the advertising editorial (06) and analytics report (08), and
      three pins (growth gap, engine, commerce experience) on screens
      at least 1001 × 680. gsap.matchMedia() reverts it all on resize or
      when reduced motion is switched on.
   window.PMServicePage = { refresh(), destroy() }.
   ===================================================================== */
(function () {
  'use strict';
  var page = document.getElementById('pm-page');
  if (!page || page.hasAttribute('data-pm-ready')) return;

  var $ = function (s, r) { return (r || page).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || page).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var rmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fineQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  var deskQuery = window.matchMedia('(min-width: 1001px)');
  var cleanups = [];
  var scrollFns = [];
  var resizeFns = [];
  var observers = [];
  var mm = null;
  var hasGsap = !!(window.gsap && window.ScrollTrigger);

  function on(el, ev, fn, opt) { if (!el) return; el.addEventListener(ev, fn, opt); cleanups.push(function () { el.removeEventListener(ev, fn, opt); }); }
  function io(cb, opts) { var o = new IntersectionObserver(cb, opts); observers.push(o); return o; }
  function motionOn() { return page.classList.contains('pm-motion'); }
  function reduced() { return rmQuery.matches; }
  /* progress of an element through the viewport: 0 when its top meets `a`
     (fraction of viewport height), 1 when its bottom meets `b` */
  function progress(el, a, b) {
    var r = el.getBoundingClientRect(), vh = window.innerHeight;
    var start = vh * a, end = vh * b - r.height;
    return clamp((start - r.top) / (start - end || 1), 0, 1);
  }
  /* 0 when the element's top is at `a` × viewport height, 1 when it reaches `b` */
  function progTop(el, a, b) {
    var t = el.getBoundingClientRect().top, vh = window.innerHeight;
    return clamp((a * vh - t) / ((a - b) * vh), 0, 1);
  }
  function scrollToY(y) { window.scrollTo({ top: y, behavior: reduced() ? 'auto' : 'smooth' }); }

  /* ------------------------------------------------------------------ */
  /* Split headings into masked words                                    */
  /* ------------------------------------------------------------------ */
  function splitWords() {
    $$('[data-pm-words]').forEach(function (h) {
      if (h.getAttribute('data-pm-split')) return;
      h.setAttribute('data-pm-split', '1');
      h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
      Array.prototype.slice.call(h.childNodes).forEach(function (n) {
        if (n.nodeType !== 3) return;
        var frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          var w = document.createElement('span'); w.className = 'pm-word'; w.setAttribute('aria-hidden', 'true');
          var i = document.createElement('span'); i.textContent = part; w.appendChild(i); frag.appendChild(w);
        });
        n.parentNode.replaceChild(frag, n);
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* One-off fades                                                       */
  /* ------------------------------------------------------------------ */
  function initFades() {
    var o = io(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('pm-is-in'); o.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
    $$('[data-pm-fade]').forEach(function (el) { o.observe(el); });
    var line = $('.pm-final__line');
    if (line) { var o2 = io(function (es) { if (es[0].isIntersecting) { line.classList.add('pm-is-in'); o2.disconnect(); } }, { rootMargin: '0px 0px -20% 0px' }); o2.observe(line); }
  }

  /* ------------------------------------------------------------------ */
  /* Tone cross-fades                                                    */
  /* ------------------------------------------------------------------ */
  /* Each block keeps an opaque background. As it enters, its colour
     eases from the previous block's tone to its own, so the change of
     tone travels up the screen with the content and never leaves text
     on a background of the same colour. */
  function initTones() {
    // Black-and-white theme. Sections keep pure black or white backgrounds,
    // never a grey in between. In place of the old colour fade, each black
    // section that follows a white one opens out: it enters as an inset,
    // rounded black panel and widens to full bleed as it rises up the screen,
    // like the hero canvas. Works without GSAP; reduced motion shows it full width.
    var blocks = $$('[data-pm-bg]');
    var list = [];
    blocks.forEach(function (el, i) {
      if (!i) return;
      var prev = blocks[i - 1].getAttribute('data-pm-bg'), cur = el.getAttribute('data-pm-bg');
      var isDark = function (t) { return t === 'dark' || t === 'ink'; };
      if (isDark(cur) && !isDark(prev)) list.push({ el: el, last: -1 });
    });
    if (!list.length) return;
    page.classList.add('pm-tones');
    scrollFns.push(function () {
      var vh = window.innerHeight, vw = document.documentElement.clientWidth;
      var gutter = Math.max(16, vw / 2 - 660, Math.min(64, vw * 0.05));  // same inset as the hero canvas
      list.forEach(function (b) {
        var t = b.el.getBoundingClientRect().top;
        var p = reduced() ? 1 : clamp((vh - t) / (vh * 0.85), 0, 1);
        p = smooth(p);
        var k = Math.round(p * 200);
        if (k === b.last) return; b.last = k;
        b.el.style.clipPath = k >= 200 ? '' : 'inset(0px ' + ((1 - p) * gutter).toFixed(1) + 'px round ' + ((1 - p) * 18).toFixed(1) + 'px)';
      });
    });
    cleanups.push(function () { list.forEach(function (b) { b.el.style.clipPath = ''; }); });
  }


  /* ------------------------------------------------------------------ */
  /* Rail                                                                */
  /* ------------------------------------------------------------------ */
  function initRail() {
    var rail = $('[data-pm-rail]'); if (!rail) return;
    var links = $$('[data-pm-rail-link]', rail);
    var targets = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    var hero = $('#pm-hero');
    scrollFns.push(function () {
      var vh = window.innerHeight, idx = -1;
      targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top < vh * 0.5) idx = i; });
      var pr = page.getBoundingClientRect();
      rail.classList.toggle('pm-is-shown', !!hero && hero.getBoundingClientRect().bottom < vh * 0.6 && pr.bottom > vh * 0.6);
      links.forEach(function (a, i) { a.classList.toggle('pm-is-active', i === idx); if (i === idx) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    });
  }

  /* ------------------------------------------------------------------ */
  /* 01 · Hero video: pause control, off-screen pause, reduced motion    */
  /* ------------------------------------------------------------------ */
  function initVideo() {
    var v = $('[data-pm-video]'); if (!v) return;
    var screen = v.parentNode;
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'pm-canvas__pause';
    var PAUSE = '<svg viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1" width="3" height="10"/><rect x="7" y="1" width="3" height="10"/></svg>';
    var PLAY = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1l9 5-9 5z"/></svg>';
    var userPaused = reduced();
    function sync() { var paused = v.paused || userPaused; btn.innerHTML = paused ? PLAY : PAUSE; btn.setAttribute('aria-label', paused ? 'Play background video' : 'Pause background video'); btn.setAttribute('aria-pressed', paused ? 'true' : 'false'); }
    if (userPaused) { v.removeAttribute('autoplay'); v.pause(); }
    screen.appendChild(btn);
    cleanups.push(function () { btn.remove(); });
    on(btn, 'click', function () { userPaused = !userPaused; if (userPaused) v.pause(); else { var p = v.play(); if (p && p.catch) p.catch(function () {}); } sync(); });
    on(v, 'play', sync); on(v, 'pause', sync);
    var o = io(function (es) { es.forEach(function (e) { if (!e.isIntersecting) v.pause(); else if (!userPaused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } }); });
    o.observe(v);
    sync();
  }

  /* ------------------------------------------------------------------ */
  /* 02 · The growth gap — attention, the gap, sustainable growth        */
  /* ------------------------------------------------------------------ */
  // One renderer driven by one number, p (0 → 1). Desktop motion scrubs p
  // from a pinned ScrollTrigger; everywhere else the story plays once when
  // the section is seen, and each stage can be selected. Reduced motion
  // jumps straight to the chosen stage. Without JS the CSS default is the
  // resolved (connected) composition.
  var GG_T = [0.2, 0.47, 1];
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function stepButtons(steps, pick) {
    steps.forEach(function (s, k) {
      s.setAttribute('role', 'button'); s.setAttribute('tabindex', '0');
      on(s, 'click', function () { pick(k); });
      on(s, 'keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(k); return; }
        var d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (!d) return; e.preventDefault(); var j = clamp(k + d, 0, steps.length - 1); steps[j].focus(); pick(j);
      });
    });
    cleanups.push(function () { steps.forEach(function (s) { s.removeAttribute('role'); s.removeAttribute('tabindex'); s.removeAttribute('aria-current'); }); });
  }
  /* tween a scene's progress value; used where the scroll does not drive it */
  function player(get, set) {
    var raf = 0;
    return {
      to: function (target, ms) {
        cancelAnimationFrame(raf);
        var from = get(), t0 = 0;
        if (reduced() || ms <= 0 || Math.abs(target - from) < 0.001) { set(target); return; }
        var dur = ms * Math.max(0.25, Math.abs(target - from));
        raf = requestAnimationFrame(function f(now) {
          if (!t0) t0 = now;
          var u = clamp((now - t0) / dur, 0, 1), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          set(from + (target - from) * e);
          if (u < 1) raf = requestAnimationFrame(f);
        });
      },
      stop: function () { cancelAnimationFrame(raf); }
    };
  }
  /* in pinned mode a stage is reached by scrolling to it */
  function scrollToProgress(st, p) { if (st) scrollToY(st.start + (st.end - st.start) * p + 2); }

  var gg = { p: 1, render: function () {}, mode: function () {}, st: null };
  function initGG() {
    var root = $('[data-pm-gg]'); if (!root) return;
    var frame = $('[data-pm-gg-frame]', root), wrap = $('[data-pm-gg-slices]', root);
    var slices = $$('.pm-gg__slice', root), store = $('[data-pm-gg-store]', root), ad = $('[data-pm-gg-ad]', root);
    var tagWrap = $('.pm-gg__tags', root), tags = $$('.pm-gg__tag', root), parts = $$('.pm-gg__part', root);
    var steps = $$('[data-pm-gg-step]', root);
    if (!frame || !wrap) return;
    // fixed, hand-set offsets: each fragment drifts its own way
    var SY = [-6, 9, -3, 14, -10, 6], SR = [-0.6, 0.5, -0.2, 0.8, -0.5, 0.3];
    var idx = -1, played = false, visible = false;
    function setStep(i) {
      if (i === idx) return; idx = i;
      steps.forEach(function (s, k) { s.classList.toggle('pm-is-active', k === i); if (k === i) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current'); });
    }
    function render(p) {
      gg.p = p;
      var r = smooth(p / 0.16);                                            // the ad unmasks
      var g = smooth((p - 0.34) / 0.14) * (1 - smooth((p - 0.6) / 0.14)); // the gap opens, then closes
      var a = smooth((p - 0.62) / 0.2);                                    // the journey assembles
      frame.style.clipPath = r < 0.999 ? 'inset(' + ((1 - r) * 14).toFixed(2) + '% ' + ((1 - r) * 22).toFixed(2) + '% round 6px)' : '';
      wrap.style.transform = 'scale(' + (1 + 0.2 * (1 - r) + 0.05 * (1 - a) * r).toFixed(4) + ')';
      slices.forEach(function (s, k) {
        var x = (k - 2.5) * 16 * g, y = SY[k] * g;
        s.style.transform = g > 0.001 ? 'translate(' + x.toFixed(2) + '%,' + y.toFixed(2) + '%) rotate(' + (SR[k] * g).toFixed(2) + 'deg) scale(' + (1 - 0.1 * g).toFixed(4) + ')' : '';
        s.style.opacity = (1 - g * 0.8 * (k / 5)).toFixed(3);
      });
      // the storefront: a ghost layer, out of register, then aligned
      if (store) {
        var so = Math.max(0.3 * g, a), off = 1 - a;
        store.style.opacity = so.toFixed(3);
        store.style.transform = off > 0.001 ? 'translate(' + (7 * off).toFixed(2) + '%,' + (5 * off).toFixed(2) + '%)' : '';
      }
      if (ad) {
        ad.style.opacity = (smooth(p / 0.08) * (1 - smooth((p - 0.3) / 0.1))).toFixed(3);
        ad.style.transform = 'translateY(' + (-4 * g).toFixed(2) + '%)';
      }
      if (tagWrap) tagWrap.style.opacity = '1';
      tags.forEach(function (t, k) {
        var o = smooth((p - 0.08 - k * 0.04) / 0.06) * (1 - smooth((p - 0.32) / 0.08));
        t.style.opacity = o.toFixed(3); t.style.transform = 'translateY(' + ((1 - o) * 10).toFixed(1) + 'px)';
      });
      parts.forEach(function (pt, k) {
        var o = smooth((p - 0.7 - k * 0.035) / 0.1);
        pt.style.opacity = o.toFixed(3); pt.style.transform = 'translateY(' + ((1 - o) * 14).toFixed(1) + 'px)';
      });
      setStep(p < 0.33 ? 0 : p < 0.62 ? 1 : 2);
    }
    function clear() {
      [frame, wrap, store, ad, tagWrap].concat(slices, tags, parts).forEach(function (e) { if (!e) return; ['clip-path', 'transform', 'opacity'].forEach(function (k) { e.style.setProperty(k, ''); }); });
    }
    var pl = player(function () { return gg.p; }, render);
    function pick(k) {
      if (motionOn() && gg.st) { scrollToProgress(gg.st, GG_T[k]); return; }
      played = true; pl.to(GG_T[k], 2600);
    }
    stepButtons(steps, pick);
    function mode() {
      pl.stop();
      root.classList.add('pm-is-live');
      root.classList.toggle('pm-is-tap', !motionOn());
      if (motionOn()) return;                       // the pin drives render()
      if (reduced()) { played = true; render(1); return; }
      if (played) render(gg.p); else { render(0); if (visible) start(); }
    }
    function start() { if (played || motionOn() || reduced()) return; played = true; pl.to(1, 6400); }
    var o = io(function (es) { es.forEach(function (e) { visible = e.isIntersecting; }); if (visible) start(); }, { threshold: 0.4 });
    o.observe(frame);
    gg.render = render; gg.mode = mode;
    on(rmQuery, 'change', mode);
    mode();
    cleanups.push(function () { pl.stop(); clear(); root.classList.remove('pm-is-live', 'pm-is-tap'); steps.forEach(function (s, k) { s.classList.toggle('pm-is-active', k === 2); }); });
  }

  /* ------------------------------------------------------------------ */
  /* 03 · Growth engine                                                  */
  /* ------------------------------------------------------------------ */
  var engine = { set: function () {}, idx: 0, st: null };
  function initEngine() {
    var root = $('[data-pm-engine]'); if (!root) return;
    var btns = $$('[data-pm-engine-btn]', root), panels = $$('[data-pm-engine-panel]', root);
    var orbit = $('[data-pm-orbit]', root), prog = $('[data-pm-orbit-progress]', root), num = $('[data-pm-orbit-num]', root);
    var C = 2 * Math.PI * 230, n = panels.length;
    if (prog) { prog.style.strokeDasharray = C.toFixed(2) + ' ' + C.toFixed(2); }
    engine.set = function (i) {
      engine.idx = i;
      panels.forEach(function (p, k) { p.classList.toggle('pm-is-active', k === i); if (k <= i) p.classList.add('pm-is-seen'); });
      btns.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); b.classList.toggle('pm-is-past', k < i); });
      if (orbit) orbit.style.setProperty('--pm-rot', (-i * 60) + 'deg');
      if (prog) prog.style.strokeDashoffset = (C * (1 - (i + 1) / n)).toFixed(2);
      if (num) num.textContent = ('0' + (i + 1)).slice(-2);
    };
    btns.forEach(function (b, k) {
      on(b, 'click', function () {
        if (engine.st && motionOn()) { var st = engine.st; scrollToY(st.start + (st.end - st.start) * (k + 0.5) / n); }
        else if (!deskQuery.matches || window.innerHeight < 680 || !motionOn()) { var p = panels[k]; if (p && getComputedStyle(p).visibility === 'visible' && !p.classList.contains('pm-is-active')) scrollToY(p.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.3); }
        engine.set(k);
      });
    });
    // unpinned layouts: the panel crossing the reading line is active
    var o = io(function (es) { if (motionOn()) return; es.forEach(function (e) { if (e.isIntersecting) engine.set(panels.indexOf(e.target)); }); }, { rootMargin: '-40% 0px -55% 0px' });
    panels.forEach(function (p) { o.observe(p); });
    engine.set(0);
  }

  /* cursor-following preview, pointer:fine only */
  function follower(pv, rows, onEnter) {
    if (!pv || !rows.length) return;
    var x = 0, y = 0, cx = 0, cy = 0, raf = 0, active = false;
    function tick() { cx += (x - cx) * 0.18; cy += (y - cy) * 0.18; pv.style.transform = 'translate(' + (cx + 28).toFixed(1) + 'px,' + (cy - 60).toFixed(1) + 'px)'; if (active || Math.abs(x - cx) > 0.5) raf = requestAnimationFrame(tick); else raf = 0; }
    rows.forEach(function (row) {
      on(row, 'pointerenter', function (e) { if (!fineQuery.matches || e.pointerType !== 'mouse') return; if (!active) { cx = x = e.clientX; cy = y = e.clientY; } active = true; onEnter(row, pv); pv.classList.add('pm-is-on'); if (!raf) raf = requestAnimationFrame(tick); });
      on(row, 'pointermove', function (e) { x = e.clientX; y = e.clientY; });
      on(row, 'pointerleave', function () { active = false; pv.classList.remove('pm-is-on'); });
    });
    on(window, 'scroll', function () { if (active) { active = false; pv.classList.remove('pm-is-on'); } }, { passive: true });
    cleanups.push(function () { cancelAnimationFrame(raf); pv.classList.remove('pm-is-on'); pv.style.transform = ''; });
  }

  /* ------------------------------------------------------------------ */
  /* 05 · Inside the commerce experience                                 */
  /* ------------------------------------------------------------------ */
  // data-stage 0 ad · 1 landing · 2 product · 3 cart · 4 order. Pinned on
  // desktop motion (scroll sets the stage); elsewhere the stages play in
  // turn while the storefront is in view, and tapping a note jumps to it.
  var cx = { set: function () {}, st: null, idx: 2 };
  var CX_URLS = ['instagram.com · sponsored', 'weavingcult.com/?utm_source=meta&utm_campaign=new_arrivals', 'weavingcult.com/products/kohl-crepe-skirt', 'weavingcult.com/cart', 'weavingcult.com/checkouts/…/thank-you'];
  function initCx() {
    var root = $('[data-pm-cx]'); if (!root) return;
    var notes = $$('[data-pm-cx-note]', root), url = $('[data-pm-cx-url]', root), dev = $('[data-pm-cx-device]', root);
    var timer = 0, visible = false, touched = false;
    cx.set = function (i) {
      if (i === cx.idx && root.getAttribute('data-stage') === String(i)) return;
      cx.idx = i;
      root.setAttribute('data-stage', i);
      notes.forEach(function (n, k) { n.classList.toggle('pm-is-active', k === i); });
      if (url) url.textContent = CX_URLS[i] || CX_URLS[2];
    };
    root.classList.add('pm-is-live');
    function tick() {
      timer = 0;
      if (!visible || touched || motionOn() || reduced()) return;
      cx.set((cx.idx + 1) % notes.length);
      timer = setTimeout(tick, cx.idx === 4 ? 3600 : 2600);
    }
    function play() { if (!timer && visible && !touched && !motionOn() && !reduced()) timer = setTimeout(tick, 1400); }
    var o = io(function (es) { es.forEach(function (e) { visible = e.isIntersecting; }); if (visible) { if (!motionOn() && !touched && !reduced() && cx.idx === 2 && !root.__pmStarted) { root.__pmStarted = true; cx.set(0); } play(); } else { clearTimeout(timer); timer = 0; } }, { threshold: 0.35 });
    if (dev) o.observe(dev);
    notes.forEach(function (n, k) {
      on(n, 'click', function () {
        if (motionOn() && cx.st) { var st = cx.st; scrollToY(st.start + (st.end - st.start) * (k + 0.5) / notes.length); return; }
        touched = true; clearTimeout(timer); timer = 0; cx.set(k);
      });
    });
    function mode() { root.classList.toggle('pm-is-tap', !motionOn()); if (motionOn()) { clearTimeout(timer); timer = 0; } else play(); }
    resizeFns.push(mode);
    cx.mode = mode;
    mode();
    cleanups.push(function () { clearTimeout(timer); root.classList.remove('pm-is-live', 'pm-is-tap'); });
  }

  /* ------------------------------------------------------------------ */
  /* 07 · The conversion lens                                            */
  /* ------------------------------------------------------------------ */
  function initLens() {
    var root = $('[data-pm-lens]'); if (!root) return;
    var frame = $('[data-pm-lens-frame]', root), spot = $('[data-pm-lens-spot]', root), notes = $$('[data-pm-lens-note]', root);
    var regions = []; $$('[data-pm-lens-region]', root).forEach(function (r) { var k = +r.getAttribute('data-pm-lens-region'); (regions[k] = regions[k] || []).push(r); });
    var idx = 0, boxes = [];
    function isLive() { return deskQuery.matches && !reduced(); }
    function map() {
      var want = isLive();
      root.classList.toggle('pm-is-live', want);
      if (!want || !frame) return;
      var fr = frame.getBoundingClientRect();
      boxes = regions.map(function (els) {
        var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        els.forEach(function (e) {
          var b = e.getBoundingClientRect();
          if (b.right > fr.right + 4) return;   // overhangs the frame (the phone): lit on its own
          x0 = Math.min(x0, b.left); y0 = Math.min(y0, b.top); x1 = Math.max(x1, b.right); y1 = Math.max(y1, b.bottom);
        });
        if (x0 === Infinity) return null;
        return { x: x0 - fr.left, y: y0 - fr.top, w: x1 - x0, h: y1 - y0 };
      });
      place(idx);
    }
    function place(i) {
      var b = boxes[i]; if (!b || !spot) return;
      var pad = 10;
      spot.style.width = Math.round(b.w + pad * 2) + 'px';
      spot.style.height = Math.round(b.h + pad * 2) + 'px';
      spot.style.transform = 'translate(' + Math.round(b.x - pad) + 'px,' + Math.round(b.y - pad) + 'px)';
    }
    function set(i) {
      if (i === idx) return; idx = i;
      notes.forEach(function (n, k) { n.classList.toggle('pm-is-active', k === i); });
      root.setAttribute('data-focus', i);
      place(i);
    }
    var o = io(function (es) { es.forEach(function (e) { if (e.isIntersecting) set(notes.indexOf(e.target)); }); }, { rootMargin: '-45% 0px -50% 0px' });
    notes.forEach(function (n) { o.observe(n); });
    // above the notes the first one stays active; below them, the last
    scrollFns.push(function () {
      if (!root.classList.contains('pm-is-live') || !notes.length) return;
      var mid = window.innerHeight * 0.5;
      if (notes[0].getBoundingClientRect().top > mid) set(0);
      else if (notes[notes.length - 1].getBoundingClientRect().bottom < mid) set(notes.length - 1);
    });
    resizeFns.push(map);
    on(rmQuery, 'change', map);
    $$('img', frame).forEach(function (im) { if (!im.complete) on(im, 'load', map); });
    on(window, 'load', map);
    root.setAttribute('data-focus', idx);
    map();
    cleanups.push(function () { root.classList.remove('pm-is-live'); root.setAttribute('data-focus', ''); if (spot) { spot.style.cssText = ''; } });
  }

  /* ------------------------------------------------------------------ */
  /* 09 · Timeline, why, industries                                      */
  /* ------------------------------------------------------------------ */
  function initTime() {
    var root = $('[data-pm-time]'); if (!root) return;
    var data = []; try { data = JSON.parse(root.getAttribute('data-pm-steps') || '[]'); } catch (e) {}
    var nodes = $$('[data-pm-time-node]', root), line = $('[data-pm-time-line]', root), detail = $('.pm-time__detail', root);
    var fNum = $('[data-pm-time-num]', root), fName = $('[data-pm-time-name]', root), fDesc = $('[data-pm-time-desc]', root);
    var idx = -1, manual = false, timer = 0;
    function set(i) {
      if (i === idx) return; idx = i;
      nodes.forEach(function (nd, k) { nd.classList.toggle('pm-is-active', k === i); nd.classList.toggle('pm-is-past', k < i); nd.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
      if (line) line.style.setProperty('--pm-tp', (i / (nodes.length - 1)).toFixed(4));
      clearTimeout(timer);
      if (detail) detail.classList.add('pm-is-swapping');
      timer = setTimeout(function () {
        if (fNum) fNum.textContent = ('0' + (i + 1)).slice(-2);
        if (data[i]) { if (fName) fName.textContent = data[i][0]; if (fDesc) fDesc.textContent = data[i][1]; }
        if (detail) detail.classList.remove('pm-is-swapping');
      }, reduced() ? 0 : 200);
    }
    nodes.forEach(function (nd, k) {
      on(nd, 'click', function () { manual = true; set(k); });
      on(nd, 'keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); manual = true; var j = clamp(k + d, 0, nodes.length - 1); nodes[j].focus(); set(j); });
    });
    scrollFns.push(function () { if (manual || !deskQuery.matches) return; set(clamp(Math.floor(progTop(root, 0.75, 0.15) * nodes.length), 0, nodes.length - 1)); });
    var o = io(function (es) { es.forEach(function (e) { if (e.isIntersecting) e.target.classList.add('pm-is-seen'); }); }, { rootMargin: '0px 0px -45% 0px' });
    $$('.pm-time__list li', root).forEach(function (li) { o.observe(li); });
    set(0);
    cleanups.push(function () { clearTimeout(timer); });
  }
  function initWhy() {
    var root = $('[data-pm-why]'); if (!root) return;
    var ps = $$('[data-pm-why-p]', root);
    scrollFns.push(function () {
      var p = progTop(root, 0.85, 0.4), k = Math.ceil(p * ps.length * 1.05);
      ps.forEach(function (s, i) { s.classList.toggle('pm-is-on', i < k); });
    });
  }
  function initInds() {
    var pv = $('[data-pm-ind-preview]'), rows = $$('[data-pm-ind-row]');
    if (!pv || !rows.length) return;
    var img = document.createElement('img'); img.alt = ''; img.decoding = 'async'; pv.appendChild(img);
    cleanups.push(function () { img.remove(); });
    follower(pv, rows, function (row) { var src = $('img', row); if (src) { img.src = src.currentSrc || src.src; img.style.objectPosition = src.style.objectPosition || ''; } });
  }

  /* ------------------------------------------------------------------ */
  /* FAQ accordion                                                       */
  /* ------------------------------------------------------------------ */
  function initFaq() {
    var qs = $$('[data-pm-faq-q]');
    function setOpen(q, open) {
      var item = q.closest('.pm-faq__item');
      item.classList.toggle('pm-is-open', open);
      q.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    qs.forEach(function (q, i) {
      on(q, 'click', function () { var open = q.getAttribute('aria-expanded') !== 'true'; qs.forEach(function (o) { if (o !== q) setOpen(o, false); }); setOpen(q, open); });
      on(q, 'keydown', function (e) {
        var j = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? qs.length - 1 : null;
        if (j === null) return; e.preventDefault(); qs[(j + qs.length) % qs.length].focus();
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Magnetic CTAs                                                       */
  /* ------------------------------------------------------------------ */
  function initMagnetic() {
    $$('[data-pm-magnetic]').forEach(function (el) {
      el.style.transition = 'transform 0.6s cubic-bezier(0.22, 1, 0.36, 1), color 0.4s, background-color 0.4s';
      on(el, 'pointermove', function (e) {
        if (!fineQuery.matches || reduced() || e.pointerType !== 'mouse') return;
        var r = el.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        el.style.transform = 'translate(' + (dx * 0.18).toFixed(1) + 'px,' + (dy * 0.3).toFixed(1) + 'px)';
      });
      on(el, 'pointerleave', function () { el.style.transform = ''; });
      cleanups.push(function () { el.style.transform = ''; el.style.transition = ''; });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Pointer-following label inside a block (pointer:fine only)          */
  /* ------------------------------------------------------------------ */
  function pill(host, text) {
    if (!host) return null;
    var el = document.createElement('span');
    el.className = 'pm-follow'; el.setAttribute('aria-hidden', 'true'); el.textContent = text;
    host.appendChild(el);
    var x = 0, y = 0, cx = 0, cy = 0, raf = 0, act = false;
    function draw() { el.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0) translate(-50%,-50%)'; }
    function tick() {
      var k = reduced() ? 1 : 0.2;
      cx += (x - cx) * k; cy += (y - cy) * k; draw();
      raf = (act || Math.abs(x - cx) + Math.abs(y - cy) > 0.5) ? requestAnimationFrame(tick) : 0;
    }
    function pos(e) { var r = host.getBoundingClientRect(); x = e.clientX - r.left; y = e.clientY - r.top; }
    on(host, 'pointerenter', function (e) {
      if (!fineQuery.matches || e.pointerType !== 'mouse') return;
      pos(e); if (!act) { cx = x; cy = y; draw(); }
      act = true; el.classList.add('pm-is-on'); if (!raf) raf = requestAnimationFrame(tick);
    });
    on(host, 'pointermove', function (e) { if (act) pos(e); });
    on(host, 'pointerleave', function () { act = false; el.classList.remove('pm-is-on'); });
    cleanups.push(function () { cancelAnimationFrame(raf); el.remove(); });
    return el;
  }

  /* ------------------------------------------------------------------ */
  /* 06 · Case-study gallery                                             */
  /* ------------------------------------------------------------------ */
  // Desktop with motion: the gallery pins and the page scroll moves the
  // track sideways (see the pinned block in initMotion: cs.st, cs.render).
  // Everywhere else it is a native horizontal scroller with snap points,
  // mouse drag, and previous / next buttons. Each card links to its case
  // study; the counter and line show where you are.
  var cs = { st: null, render: function () {}, mode: function () {} };
  var cleanupsMotion = null;   // undoes the pinned gallery's rail change when the motion layer reverts
  function initCs() {
    var root = $('[data-pm-cs]'); if (!root) return;
    var view = $('[data-pm-cs-viewport]', root), track = $('[data-pm-cs-track]', root);
    var items = $$('[data-pm-cs-item]', root), cards = $$('[data-pm-cs-card]', root);
    var num = $('[data-pm-cs-num]', root), prog = $('[data-pm-cs-prog]', root);
    var prev = $('[data-pm-cs-prev]', root), next = $('[data-pm-cs-next]', root);
    var last = items.length - 1, nCases = cards.length, idx = 0, dragged = false;
    if (!view || !track || !items.length) return;

    function render(p) {
      p = clamp(p || 0, 0, 1);
      idx = Math.round(p * last);
      if (num) num.textContent = ('0' + (Math.min(idx, nCases - 1) + 1)).slice(-2);
      if (prog) prog.style.setProperty('--pm-cs-p', Math.max(1 / items.length, p).toFixed(4));
      if (prev) prev.disabled = p < 0.01;
      if (next) next.disabled = p > 0.99;
    }
    function nativeP() { var m = view.scrollWidth - view.clientWidth; return m > 0 ? view.scrollLeft / m : 0; }
    function go(i) {
      i = clamp(i, 0, last);
      if (motionOn() && cs.st) { var st = cs.st; scrollToY(st.start + (st.end - st.start) * i / last); return; }
      view.scrollTo({ left: items[i].offsetLeft - items[0].offsetLeft, behavior: reduced() ? 'auto' : 'smooth' });
    }
    cs.render = render;
    cs.mode = function () { view.scrollLeft = 0; if (!motionOn()) track.style.transform = ''; render(motionOn() && cs.st ? cs.st.progress : nativeP()); };

    on(view, 'scroll', function () { if (!motionOn()) render(nativeP()); }, { passive: true });
    on(prev, 'click', function () { go(idx - 1); });
    on(next, 'click', function () { go(idx + 1); });
    // keyboard focus on a card that is off to the side: bring it into the pinned view
    on(track, 'focusin', function (e) {
      if (!motionOn() || !cs.st) return;
      var it = e.target.closest('[data-pm-cs-item]'); if (!it) return;
      view.scrollLeft = 0; go(items.indexOf(it));
    });
    // mouse drag on the native scroller
    var sx = 0, sl = 0, down = false;
    on(view, 'pointerdown', function (e) {
      if (motionOn() || e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; dragged = false; sx = e.clientX; sl = view.scrollLeft;
    });
    on(window, 'pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - sx;
      if (!dragged && Math.abs(dx) > 6) { dragged = true; view.classList.add('pm-is-drag'); }
      if (dragged) view.scrollLeft = sl - dx;
    });
    on(window, 'pointerup', function () {
      if (!down) return; down = false;
      if (dragged) {
        view.classList.remove('pm-is-drag');
        // settle on the nearest card
        var best = 0, d = Infinity;
        items.forEach(function (it, k) { var dd = Math.abs(it.offsetLeft - items[0].offsetLeft - view.scrollLeft); if (dd < d) { d = dd; best = k; } });
        go(best);
      }
    });
    on(view, 'click', function (e) { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
    on(view, 'dragstart', function (e) { e.preventDefault(); });
    cards.forEach(function (c) { pill(c, 'View case study'); });
    render(0);
    cleanups.push(function () { track.style.transform = ''; view.classList.remove('pm-is-drag'); if (prog) prog.style.removeProperty('--pm-cs-p'); cs.render = cs.mode = function () {}; });
  }

  /* ------------------------------------------------------------------ */
  /* Counting figures (case-study cards + In numbers)                    */
  /* ------------------------------------------------------------------ */
  // The final figure is in the HTML, so it shows without JS. Figures
  // already on screen at load, and every figure under reduced motion,
  // stay as written; the rest count up once, the first time they're seen.
  function initCounts() {
    var els = $$('[data-pm-count]'); if (!els.length) return;
    var rafs = [];
    function num(el, v) {
      if (el.getAttribute('data-pm-fmt') === 'in') return Math.round(v).toLocaleString('en-IN');
      return v.toFixed(+(el.getAttribute('data-pm-dec') || 0));
    }
    function fmt(el, v) { return (el.getAttribute('data-pm-prefix') || '') + num(el, v) + (el.getAttribute('data-pm-suffix') || ''); }
    function finish(el) { el.textContent = fmt(el, +el.getAttribute('data-pm-count')); }
    function host(el) { return el.closest('.pm-proof__item, .pm-cs__card'); }
    function run(el) {
      var h = host(el); if (h) h.classList.add('pm-is-in');
      if (reduced()) { finish(el); return; }
      var end = +el.getAttribute('data-pm-count'), t0 = 0, dur = 1900;
      rafs.push(requestAnimationFrame(function f(now) {
        if (!t0) t0 = now;
        var u = clamp((now - t0) / dur, 0, 1);
        el.textContent = fmt(el, end * (1 - Math.pow(1 - u, 4)));
        if (u < 1) rafs.push(requestAnimationFrame(f)); else finish(el);
      }));
    }
    var o = io(function (es) { es.forEach(function (e) { if (e.isIntersecting) { o.unobserve(e.target); run(e.target); } }); }, { rootMargin: '0px 0px -10% 0px' });
    els.forEach(function (el) {
      var r = el.getBoundingClientRect();
      var seen = r.top < window.innerHeight && r.bottom > 0 && r.left < window.innerWidth && r.right > 0;
      if (reduced() || seen) { var h = host(el); if (h) h.classList.add('pm-is-in'); return; }
      el.textContent = fmt(el, 0);
      o.observe(el);
    });
    cleanups.push(function () { rafs.forEach(cancelAnimationFrame); els.forEach(finish); els.forEach(function (el) { var h = host(el); if (h) h.classList.remove('pm-is-in'); }); });
  }

  /* ------------------------------------------------------------------ */
  /* MOTION LAYER (GSAP + ScrollTrigger)                                 */
  /* ------------------------------------------------------------------ */
  function initMotion() {
    var gsap = window.gsap, ST = window.ScrollTrigger;
    gsap.registerPlugin(ST);
    page.classList.add('pm-gsap');
    mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', function () {
      /* hero entrance */
      var intro = $$('[data-pm-intro]');
      var heroTitle = $('.pm-hero__title');
      var tl = gsap.timeline({ defaults: { ease: 'expo.out' }, onComplete: function () { page.classList.remove('pm-intro'); } });
      if (heroTitle) {
        gsap.set(heroTitle, { opacity: 1 });
        tl.fromTo($$('.pm-word > span', heroTitle), { yPercent: 115 }, { yPercent: 0, duration: 1.3, stagger: 0.045 }, 0.1);
      }
      var aside = intro.filter(function (e) { return e.closest('.pm-hero__intro') && e !== heroTitle; });
      if (aside.length) tl.fromTo(aside, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1.1, stagger: 0.08 }, 0.55);
      var stage = $('[data-pm-canvas-stage]');
      if (stage) tl.fromTo(stage, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 1.4 }, 0.5);
      var store = $('[data-pm-canvas-store]'), ad = $('[data-pm-canvas-ad]');
      var sig = $('.pm-canvas__signal'), ev = $('.pm-canvas__event');
      if (store) tl.fromTo(store, { opacity: 0, scale: 0.94, y: 24 }, { opacity: 1, scale: 1, y: 0, duration: 1.5 }, 0.75);
      if (ad) tl.fromTo(ad, { opacity: 0, x: -36 }, { opacity: 1, x: 0, duration: 1.3 }, 1.0);
      if (sig) tl.fromTo(sig, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 1.1 }, 1.15);
      if (ev) tl.fromTo(ev, { opacity: 0, x: 24 }, { opacity: 1, x: 0, duration: 1.1 }, 1.3);
      // everything else marked data-pm-intro
      intro.forEach(function (e) { if (e !== heroTitle && aside.indexOf(e) < 0 && [store, ad, sig, ev].indexOf(e) < 0) tl.fromTo(e, { opacity: 0 }, { opacity: 1, duration: 1 }, 0.6); });

      /* canvas: widens to full bleed and the signal travels ad → purchase */
      var canvas = $('[data-pm-canvas]'), path = $('[data-pm-canvas-path]'), pulse = $('[data-pm-canvas-pulse]');
      if (canvas && stage) {
        var L = path ? path.getTotalLength() : 0;
        var proxy = { p: 0 };
        var inner = $('.pm-canvas__inner', stage);
        var movePulse = function () {
          if (!path || !pulse || !inner) return;
          var pt = path.getPointAtLength(L * proxy.p), w = inner.clientWidth, h = inner.clientHeight;
          pulse.style.transform = 'translate(' + (pt.x / 1000 * w).toFixed(1) + 'px,' + (pt.y / 500 * h).toFixed(1) + 'px)';
          pulse.style.opacity = proxy.p > 0.01 ? '1' : '0';
          if (ev) ev.classList.toggle('pm-is-hit', proxy.p > 0.97);
        };
        gsap.timeline({ scrollTrigger: { trigger: canvas, start: 'top 85%', end: 'bottom 35%', scrub: 0.8 } })
          .fromTo(stage, { '--pm-x': 1 }, { '--pm-x': 0, ease: 'none', duration: 1 }, 0)
          .fromTo(proxy, { p: 0 }, { p: 1, ease: 'none', duration: 1, onUpdate: movePulse }, 0)
          .fromTo(ad, { y: 0 }, { y: -50, ease: 'none', duration: 1 }, 0)
          .fromTo(ev, { y: 0 }, { y: 30, ease: 'none', duration: 1 }, 0)
          .fromTo(sig, { y: 0 }, { y: -24, ease: 'none', duration: 1 }, 0);
      }

      /* masked word reveals on section headings */
      // IntersectionObserver rather than ScrollTrigger: immune to stale
      // trigger positions while lazy images and pins settle
      var heads = $$('[data-pm-words]').filter(function (h) { return h !== heroTitle; });
      var wordIO = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return; wordIO.unobserve(e.target);
          gsap.to($$('.pm-word > span', e.target), { yPercent: 0, duration: 1.15, ease: 'expo.out', stagger: 0.035 });
        });
      }, { rootMargin: '0px 0px -10% 0px' });
      heads.forEach(function (h) {
        var r = h.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.9 && r.bottom > 0) return;   // already on screen: leave visible
        gsap.set($$('.pm-word > span', h), { yPercent: 115 });
        wordIO.observe(h);
      });

      /* 04 · service index: rules draw, meta and services settle in */
      $$('[data-pm-idx-cat]').forEach(function (cat) {
        var r = cat.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.9 && r.bottom > 0) return;
        gsap.timeline({ scrollTrigger: { trigger: cat, start: 'top 86%', once: true } })
          .fromTo($('.pm-idx__rule', cat), { scaleX: 0 }, { scaleX: 1, duration: 1.4, ease: 'expo.out' }, 0)
          .fromTo($$('.pm-idx__num, .pm-idx__count', cat), { opacity: 0 }, { opacity: 1, duration: 0.8 }, 0.25)
          .fromTo($$('.pm-idx__item', cat), { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.06 }, 0.3);
      });
      /* 06 · advertising editorial: the main creative unmasks, then the
         two supporting creatives follow. Anything already on screen at
         load is left as it is. */
      var below = function (el) { var r = el.getBoundingClientRect(); return !(r.top < window.innerHeight * 0.9 && r.bottom > 0); };
      /* 06 · case studies: the cards unmask one after another */
      var csRoot0 = $('[data-pm-cs]');
      if (csRoot0 && below(csRoot0)) {
        var csCards = $$('[data-pm-cs-item] > a', csRoot0);
        gsap.timeline({ defaults: { ease: 'expo.out' }, scrollTrigger: { trigger: csRoot0, start: 'top 82%', once: true } })
          .fromTo(csCards, { clipPath: 'inset(100% 0% 0% 0% round 4px)' }, { clipPath: 'inset(0% 0% 0% 0% round 4px)', duration: 1.4, stagger: 0.09, clearProps: 'clipPath' }, 0)
          .fromTo($$('.pm-cs__media', csRoot0), { scale: 1.25 }, { scale: 1, duration: 2, stagger: 0.09, clearProps: 'scale' }, 0)
          .fromTo($$('.pm-cs__top, .pm-cs__metric, .pm-cs__foot', csRoot0), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 1, stagger: 0.03, clearProps: 'opacity,transform' }, 0.5)
          .fromTo($('.pm-cs__bar', csRoot0), { opacity: 0 }, { opacity: 1, duration: 1, clearProps: 'opacity' }, 0.6);
      }
      /* In numbers: the lead figure rises in */
      var proofLead = $('.pm-proof__item--lead .pm-proof__num');
      if (proofLead && below(proofLead)) {
        gsap.fromTo(proofLead, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.6, ease: 'expo.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: proofLead, start: 'top 88%', once: true } });
      }

      /* 08 · analytics report: settles in, metrics follow, the trend draws */
      var paRoot = $('[data-pm-pa]');
      if (paRoot && below(paRoot)) {
        var paTl = gsap.timeline({ scrollTrigger: { trigger: paRoot, start: 'top 82%', once: true } });
        paTl.fromTo(paRoot, { opacity: 0, scale: 0.97, y: 24 }, { opacity: 1, scale: 1, y: 0, duration: 1.3, ease: 'expo.out', clearProps: 'opacity,transform' }, 0)
          .fromTo($$('[data-pm-pa-kpi]', paRoot), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out', stagger: 0.1, clearProps: 'opacity,transform' }, 0.35)
          .fromTo($('[data-pm-pa-plot] svg', paRoot), { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'power2.inOut', clearProps: 'clipPath' }, 0.5)
          .fromTo($('.pm-pa__end', paRoot), { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(2)', clearProps: 'opacity,transform' }, 1.95)
          .fromTo($$('[data-pm-pa-st]', paRoot), { opacity: 0 }, { opacity: 1, duration: 0.7, stagger: 0.08, clearProps: 'opacity' }, 0.9);
      }
      var storeFrame = $('.pm-shopify__caps');
      if (storeFrame) gsap.fromTo($$('.pm-shopify__list li'), { opacity: 0, x: 20 }, { opacity: 1, x: 0, duration: 0.9, ease: 'expo.out', stagger: 0.05, scrollTrigger: { trigger: storeFrame, start: 'top 80%', once: true } });

      return function () { wordIO.disconnect(); gsap.set($$('.pm-word > span'), { clearProps: 'transform' }); page.classList.remove('pm-intro'); if (pulse) { pulse.style.transform = ''; pulse.style.opacity = ''; } };
    });

    /* pinned scenes, large screens only */
    mm.add('(min-width: 1001px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)', function () {
      page.classList.add('pm-motion');
      var vh = function () { return window.innerHeight; };

      /* 02 · the growth gap: one pinned image tells the three stages */
      var ggRoot = $('[data-pm-gg]');
      if (ggRoot) {
        var gP = { p: 0 };
        gg.mode(); gg.render(0);
        gg.st = ST.create({
          trigger: ggRoot, pin: true, start: 'top top', end: function () { return '+=' + Math.round(vh() * 2.8); },
          animation: gsap.fromTo(gP, { p: 0 }, { p: 1, ease: 'none', duration: 1, onUpdate: function () { gg.render(gP.p); } }),
          scrub: 0.6, anticipatePin: 1
        });
      }

      var ePin = $('[data-pm-engine]');
      if (ePin) {
        engine.st = ST.create({
          trigger: ePin, pin: true, start: 'top top', end: function () { return '+=' + Math.round(vh() * 3.2); }, anticipatePin: 1,
          onUpdate: function (s) { var i = clamp(Math.floor(s.progress * 6), 0, 5); if (i !== engine.idx) engine.set(i); }
        });
      }
      /* 05 · the storefront enters, then the pinned journey plays by scroll */
      var cxRoot = $('[data-pm-cx]'), cxDev = $('[data-pm-cx-device]');
      if (cxRoot && cxDev) {
        cx.set(0);
        gsap.fromTo(cxDev, { clipPath: 'inset(12% 14% 12% 14% round 16px)', scale: 0.9 }, {
          clipPath: 'inset(-8% -8% -8% -8% round 16px)', scale: 1, ease: 'none',
          scrollTrigger: { trigger: cxRoot, start: 'top 92%', end: 'top top', scrub: 0.6 }
        });
        var cn = $$('[data-pm-cx-note]', cxRoot).length || 5;
        cx.st = ST.create({
          trigger: cxRoot, pin: true, start: 'top top', end: function () { return '+=' + Math.round(vh() * 3.4); }, anticipatePin: 1,
          onUpdate: function (s) { cx.set(clamp(Math.floor(s.progress * cn), 0, cn - 1)); },
          onLeaveBack: function () { cx.set(0); }
        });
        if (cx.mode) cx.mode();
      }
      /* 06 · case studies: the gallery pins and the page scroll moves it sideways */
      var csRoot = $('[data-pm-cs]'), csTrack = $('[data-pm-cs-track]'), csView = $('[data-pm-cs-viewport]');
      if (csRoot && csTrack && csView) {
        csView.scrollLeft = 0;
        var csDist = function () { return Math.max(0, csTrack.scrollWidth - csView.clientWidth); };
        var csTween = gsap.to(csTrack, { x: function () { return -csDist(); }, ease: 'none' });
        cs.st = ST.create({
          trigger: csRoot, pin: true, start: 'top top', end: function () { return '+=' + Math.round(csDist() * 1.15); },
          animation: csTween, scrub: 0.7, anticipatePin: 1, invalidateOnRefresh: true,
          onUpdate: function (s) { cs.render(s.progress); },
          // the fixed chapter rail would sit over the right-hand card while pinned
          onToggle: function (s) { var r = $('[data-pm-rail]'); if (r) r.classList.toggle('pm-is-muted', s.isActive); }
        });
        // each photograph drifts against the movement
        $$('.pm-cs__media', csRoot).forEach(function (m) {
          gsap.fromTo(m, { xPercent: -5 }, { xPercent: 5, ease: 'none', scrollTrigger: { trigger: m.closest('[data-pm-cs-item]'), containerAnimation: csTween, start: 'left right', end: 'right left', scrub: true } });
        });
        cs.mode();
        cleanupsMotion = function () { var r = $('[data-pm-rail]'); if (r) r.classList.remove('pm-is-muted'); };
      }
      ST.refresh();
      return function () {
        page.classList.remove('pm-motion');
        engine.st = gg.st = cx.st = cs.st = null;
        if (cs.mode) cs.mode();
        if (cleanupsMotion) { cleanupsMotion(); cleanupsMotion = null; }
        gg.mode();
        if (cx.mode) cx.mode();
      };
    });

    mm.add('(prefers-reduced-motion: reduce)', function () { page.classList.remove('pm-intro'); });

    // layout can shift once fonts and lazy images settle
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (mm) ST.refresh(); });
    on(window, 'load', function () { ST.refresh(); });
  }

  /* ------------------------------------------------------------------ */
  /* Scroll / resize loop                                                */
  /* ------------------------------------------------------------------ */
  var ticking = false;
  function runScroll() { ticking = false; scrollFns.forEach(function (f) { f(); }); }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(runScroll); } }
  var rT = 0;
  function onResize() { clearTimeout(rT); rT = setTimeout(function () { resizeFns.forEach(function (f) { f(); }); runScroll(); }, 120); }

  function init() {
    page.classList.add('pm-js');
    if (reduced()) page.classList.add('pm-rm');
    on(rmQuery, 'change', function () { page.classList.toggle('pm-rm', reduced()); });
    try {
      splitWords();
      initFades(); initTones(); initRail(); initVideo();
      initGG(); initEngine(); initCx();
      initLens(); initTime(); initWhy(); initInds(); initFaq(); initMagnetic(); initCs(); initCounts();
      if (hasGsap && !reduced()) initMotion();
      else if (hasGsap) initMotion();
      else page.classList.remove('pm-intro');
    } catch (err) {
      // never leave content hidden because something failed
      page.classList.remove('pm-intro', 'pm-js', 'pm-motion', 'pm-tones');
      page.style.backgroundColor = '';
      if (window.console) console.error('[pm-service]', err);
      return;
    }
    on(window, 'scroll', onScroll, { passive: true });
    on(window, 'resize', onResize);
    page.setAttribute('data-pm-ready', '');
    runScroll();
  }

  function destroy() {
    if (mm) { mm.revert(); mm = null; }
    cleanups.splice(0).reverse().forEach(function (f) { try { f(); } catch (e) {} });
    observers.splice(0).forEach(function (o) { o.disconnect(); });
    scrollFns.length = 0; resizeFns.length = 0;
    page.classList.remove('pm-js', 'pm-rm', 'pm-motion', 'pm-tones', 'pm-gsap', 'pm-intro');
    page.style.backgroundColor = '';
    page.removeAttribute('data-pm-ready');
  }

  window.PMServicePage = {
    refresh: function () { resizeFns.forEach(function (f) { f(); }); if (hasGsap) window.ScrollTrigger.refresh(); runScroll(); },
    destroy: destroy
  };

  /* GSAP loader. The page's own copies (assets/vendor/pm-gsap.min.js and
     pm-ScrollTrigger.min.js) load first through the <script> tags. If they are
     missing on the server, try the site's shared copies, then the same version
     (3.15.1) from the jsDelivr CDN that other Messold pages already use. Without
     this, a missing file silently switched off every scroll animation. */
  var GSAP_SOURCES = [
    ['assets/vendor/gsap.min.js', 'assets/vendor/ScrollTrigger.min.js'],
    ['https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/gsap.min.js', 'https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/ScrollTrigger.min.js']
  ];
  function loadScript(src, done) {
    var s = document.createElement('script');
    s.src = src; s.async = false;
    s.onload = function () { done(true); }; s.onerror = function () { s.remove(); done(false); };
    document.head.appendChild(s);
  }
  function ensureGsap(cb, i) {
    i = i || 0;
    if (window.gsap && window.ScrollTrigger) { cb(); return; }
    var set = GSAP_SOURCES[i]; if (!set) { cb(); return; }
    var need = (window.gsap ? [] : [set[0]]).concat(window.ScrollTrigger ? [] : [set[1]]);
    var left = need.length;
    need.forEach(function (src) { loadScript(src, function () { if (--left === 0) ensureGsap(cb, i + 1); }); });
  }
  function boot() { ensureGsap(function () { hasGsap = !!(window.gsap && window.ScrollTrigger); init(); }); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
