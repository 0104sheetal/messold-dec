/* Classicuir case study: "The Anatomy of Leather".
   Scope: #classicuir-case-study only. Needs gsap + ScrollTrigger (3.12+) for motion; every control works without.
   No WebGL: the material is Classicuir's own photography, moved with transforms, clip-paths and masks. Nothing to
   dispose beyond tweens, ScrollTriggers, observers and listeners.
   Modes: desktop (>= 1024px, motion allowed): nine pinned, scroll-scrubbed scenes.
          mobile/tablet (< 1024px, motion allowed): no pins; time-based plays on entry, a sticky anatomy view in 05.
          reduced motion or no GSAP: the composed final states, with every control still working.
   window.ClassicuirCaseStudy.destroy() tears everything down. */
(function () {
  'use strict';
  var R = document.getElementById('classicuir-case-study');
  if (!R || R.__cl) return;
  R.__cl = 1;
  var G = window.gsap, ST = window.ScrollTrigger;
  var reduce = !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var live = !!(G && ST) && !reduce;
  var DESK = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)';
  var MOB = '(max-width: 1023px) and (prefers-reduced-motion: no-preference)';
  var off = [], mm = null, obs = [];

  function $(s, c) { return (c || R).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || R).querySelectorAll(s)); }
  function on(t, e, f, o) { t.addEventListener(e, f, o); off.push(function () { t.removeEventListener(e, f, o); }); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mark(list, i) { list.forEach(function (el, j) { el.classList.toggle('is-on', j === i); }); }
  function relRect(el, host) {        // layout box relative to host, ignoring transforms
    var x = 0, y = 0, e = el;
    while (e && e !== host) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
    return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight, W: host.offsetWidth, H: host.offsetHeight };
  }
  function whenLoaded(img, fn) { if (img.complete && img.naturalWidth) fn(); else on(img, 'load', fn, { once: true }); }
  function maskFrom(el, img) {        // a light sweep clipped to the bag's own outline
    whenLoaded(img, function () { var u = 'url("' + (img.currentSrc || img.src) + '")'; el.style.webkitMaskImage = u; el.style.maskImage = u; });
  }

  /* ================================================================ controls that work without GSAP */
  // 07: moments of the day (tabs)
  var dTabs = $$('[data-cl-dtab]'), dPans = $$('[data-cl-dp]'), dScenes = $$('[data-cl-sc]'), dExp = $$('[data-cl-exp]');
  var day = { i: 0, user: false, go: null };
  function daySet(i) {
    day.i = i;
    dTabs.forEach(function (t, j) { t.setAttribute('aria-selected', j === i ? 'true' : 'false'); t.tabIndex = j === i ? 0 : -1; });
    mark(dPans, i);
  }
  function dayShow(i) { dScenes.forEach(function (s, j) { s.style.visibility = j === i ? 'visible' : 'hidden'; }); }
  dTabs.forEach(function (t, j) {
    on(t, 'click', function () { day.user = true; if (day.go) day.go(j); else { daySet(j); dayShow(j); } });
    on(t, 'keydown', function (e) {
      var k = e.key, n = dTabs.length, to = k === 'ArrowRight' ? (j + 1) % n : k === 'ArrowLeft' ? (j - 1 + n) % n : k === 'Home' ? 0 : k === 'End' ? n - 1 : -1;
      if (to < 0) return; e.preventDefault(); dTabs[to].focus(); dTabs[to].click();
    });
  });
  daySet(0);

  // 02: sweeps take each bag's outline
  $$('[data-cl-bag]').forEach(function (it) { maskFrom($('[data-cl-sweep]', it), $('.cl-ex__img', it)); });
  maskFrom($('[data-cl-esweep]'), $('.cl-end__img'));

  /* ================================================================ 07 layout: the bag holds one place in frame */
  var frameEl = $('[data-cl-dframe]'), anchor = $('[data-cl-anchor]');
  var AX = .5, AY = .6, AH = .34, IMG_A = 1200 / 1631;
  function dayLayout() {
    if (!R.classList.contains('cl--live')) return;
    var Fw = frameEl.clientWidth, Fh = frameEl.clientHeight, rects = [];
    dScenes.forEach(function (s) {
      var b = s.getAttribute('data-cl-box').split(',').map(Number), im = $('img', s);
      var hb = AH * Fh, Hi = Math.max(hb / b[2], Fh, Fw / IMG_A), Wi = Hi * IMG_A;
      var l = clamp(AX * Fw - b[0] * Wi, Fw - Wi, 0), t = clamp(AY * Fh - b[1] * Hi, Fh - Hi, 0);
      im.style.width = Wi + 'px'; im.style.height = Hi + 'px'; im.style.left = l + 'px'; im.style.top = t + 'px'; im.style.objectPosition = '0 0';
      rects.push({ x: l + b[0] * Wi, y: t + b[1] * Hi, h: b[2] * Hi });
    });
    var r = rects[0], w = r.h * 1.15, h = r.h * 1.15;
    anchor.style.left = (AX * Fw - w / 2) + 'px'; anchor.style.top = (AY * Fh - h / 2) + 'px'; anchor.style.width = w + 'px'; anchor.style.height = h + 'px';
  }
  function dayUnlayout() { dScenes.forEach(function (s) { var im = $('img', s); ['width', 'height', 'left', 'top', 'objectPosition'].forEach(function (p) { im.style[p] = ''; }); }); }

  /* ================================================================ motion */
  function scenes(desk) {
    var T = [], undo = [];
    function pin(el, len, tl, extra) {
      var o = { trigger: el, start: 'top top', end: '+=' + len, pin: true, scrub: .6, anticipatePin: 1, invalidateOnRefresh: true, animation: tl };
      for (var k in extra) o[k] = extra[k];
      var st = ST.create(o); T.push(st); return st;
    }
    function playOn(el, tl, start) {    // mobile: a time-based play when the scene enters
      tl.pause(0);
      T.push(ST.create({ trigger: el, start: start || 'top 70%', once: true, onEnter: function () { tl.play(); } }));
    }

    /* ---------------------------------------------------------- 01 hero: macro grain -> seam -> silhouette -> campaign */
    var hs = $('[data-cl-hero]'), macro = $('[data-cl-hmacro]'), mimg = $('.cl-hero__mimg'), plate = $('[data-cl-hplate]'), bag = $('.cl-hero__bag');
    var camp = $('[data-cl-hcamp]'), cimg = $('.cl-hero__cimg'), det = $('[data-cl-hdet]'), notes = $$('[data-cl-hnotes] li');
    var hLines = $$('[data-cl-hh] .cl-ln > span'), hFade = $$('[data-cl-hfade]');
    var htl = G.timeline({ defaults: { ease: 'none' } });
    htl.set(camp, { zIndex: 3 }, 0)
      .fromTo(macro, { autoAlpha: 1 }, { autoAlpha: 1, duration: .01 }, 0)
      .fromTo(mimg, { scale: 3, transformOrigin: '60% 66%' }, { scale: 2.25, transformOrigin: '76% 14%', duration: .32, ease: 'sine.inOut' }, 0)
      .fromTo(notes[0], { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: .04 }, .02).to(notes[0], { autoAlpha: 0, duration: .04 }, .15)
      .fromTo(notes[1], { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: .04 }, .18).to(notes[1], { autoAlpha: 0, duration: .04 }, .31)
      .fromTo(plate, { autoAlpha: 0 }, { autoAlpha: 1, duration: .08 }, .27)
      .to(macro, { autoAlpha: 0, duration: .1 }, .3)
      .fromTo(bag, { scale: 4.4, transformOrigin: '50% 30%', filter: 'blur(6px)' }, { scale: 1, filter: 'blur(0px)', duration: .32, ease: 'power2.inOut' }, .3)
      .fromTo(notes[2], { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: .04 }, .52).to(notes[2], { autoAlpha: 0, duration: .04 }, .64)
      .fromTo(camp, { autoAlpha: 0, clipPath: 'inset(20% 22% 16% 22%)' }, { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0%)', duration: .24, ease: 'power2.inOut' }, .64)
      .fromTo(cimg, { scale: 1.16 }, { scale: 1, duration: .3, ease: 'power2.out' }, .64)
      .to(plate, { autoAlpha: 0, duration: .05 }, .9)
      .fromTo(det, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: .1, ease: 'power2.out' }, .86);
    if (desk) {
      htl.fromTo(hLines, { yPercent: 108 }, { yPercent: 0, duration: .14, stagger: .05, ease: 'power3.out' }, .56)
        .fromTo(hFade, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: .1, stagger: .03 }, .8);
      pin(hs, '220%', htl);
    } else {
      htl.duration(6.4);
      htl.pause(0);
      whenLoaded(mimg, function () { G.delayedCall(.25, function () { htl.play(); }); });
    }

    /* ---------------------------------------------------------- 02 brand: silhouette exhibition */
    var bItems = $$('[data-cl-bag]'), sws = $$('[data-cl-sw]');
    if (desk) {
      var btl = G.timeline({ defaults: { ease: 'none' }, onUpdate: function () { mark(sws, clamp(Math.floor(btl.time() + .35), 0, 3)); } });
      var dimsOf = function (it) {     // the drawn (object-fit: contain) size of the bag inside its plate
        var im = $('.cl-ex__img', it), pl = $('.cl-ex__pl', it), a = (im.naturalWidth || 1) / (im.naturalHeight || 1);
        var bw = im.offsetWidth, bh = im.offsetHeight; return a > bw / bh ? { w: bw, h: bw / a } : { w: bh * a, h: bh };
      };
      bItems.forEach(function (it, i) {
        var sw = $('[data-cl-sweep]', it);
        btl.fromTo(sw, { autoAlpha: 1, backgroundPosition: '120% 0' }, { backgroundPosition: '-20% 0', duration: .5, ease: 'sine.inOut' }, i + .02)
          .to(sw, { autoAlpha: 0, duration: .05 }, i + .5);
        if (i === bItems.length - 1) return;
        var nx = bItems[i + 1], img = $('.cl-ex__img', it), sil = $('.cl-ex__sil', it), nimg = $('.cl-ex__img', nx), nsil = $('.cl-ex__sil', nx);
        var cap = $('figcaption', it), ncap = $('figcaption', nx);
        var ratio = function (k) { return function () { var a = dimsOf(it), b = dimsOf(nx); return k === 'x' ? b.w / a.w : b.h / a.h; }; };
        var inv = function (k) { return function () { var a = dimsOf(it), b = dimsOf(nx); return k === 'x' ? a.w / b.w : a.h / b.h; }; };
        btl.fromTo(sil, { autoAlpha: 0 }, { autoAlpha: .92, duration: .14 }, i + .55)
          .to(img, { autoAlpha: 0, duration: .14 }, i + .55)
          .to(cap, { autoAlpha: 0, y: -10, duration: .1 }, i + .6)
          .set(nx, { visibility: 'visible' }, i + .68)
          .to(sil, { scaleX: ratio('x'), scaleY: ratio('y'), transformOrigin: '50% 100%', duration: .2, ease: 'power2.inOut' }, i + .68)
          .fromTo(nsil, { autoAlpha: 0, scaleX: inv('x'), scaleY: inv('y'), transformOrigin: '50% 100%' }, { autoAlpha: .92, scaleX: 1, scaleY: 1, duration: .2, ease: 'power2.inOut' }, i + .68)
          .to(sil, { autoAlpha: 0, duration: .08 }, i + .8)
          .fromTo(nimg, { autoAlpha: 0 }, { autoAlpha: 1, duration: .14 }, i + .86)
          .to(nsil, { autoAlpha: 0, duration: .14 }, i + .9)
          .fromTo(ncap, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: .1 }, i + .9)
          .set(it, { visibility: 'hidden' }, i + 1);
      });
      btl.to({}, { duration: .2 }, bItems.length - .2 + .4);
      pin($('[data-cl-brand]'), '300%', btl);
      undo.push(function () { mark(sws, -1); });
    } else {
      R.classList.add('cl--exm');
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) e.target.classList.add('is-lit'); }); },
        { root: $('.cl-ex__stage'), threshold: .6 });
      bItems.forEach(function (it) { io.observe(it); });
      undo.push(function () { io.disconnect(); R.classList.remove('cl--exm'); bItems.forEach(function (it) { it.classList.remove('is-lit'); }); });
    }

    /* ---------------------------------------------------------- 03 challenge: separate touchpoints become one composition */
    var board = $('[data-cl-board]'), frs = $$('[data-cl-fr]'), chs = $$('[data-cl-ch]'), one = $('[data-cl-one]');
    var LOOSE = [[.16, -.08, -7, .84], [-.05, .07, 4, .8], [-.26, -.36, -3, .9], [-.1, .24, 6, .86], [-.44, .3, -10, .82], [.1, .3, 5, .86]];
    var ctl = G.timeline({ defaults: { ease: 'none' }, onUpdate: function () {
      var t = ctl.progress(); board.classList.toggle('is-loose', t < .44); mark(chs, t < .3 ? 0 : t < .68 ? 1 : 2);
    } });
    frs.forEach(function (f, i) {
      var L = LOOSE[i].slice(), k = desk ? 1 : .3; L[0] *= k; L[1] *= k; L[2] *= desk ? 1 : .5;
      ctl.fromTo(f, { x: function () { return L[0] * board.offsetWidth; }, y: function () { return L[1] * board.offsetHeight; }, rotation: L[2], scale: L[3] },
        { x: 0, y: 0, rotation: 0, scale: 1, duration: .42, ease: 'power3.inOut' }, .14 + i * .035);
    });
    ctl.fromTo(one, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: .12 }, .72).to({}, { duration: .14 }, .86);
    undo.push(function () { board.classList.remove('is-loose'); mark(chs, -1); });
    if (desk) pin($('[data-cl-chal]'), '220%', ctl); else { ctl.duration(5); playOn(board, ctl, 'top 75%'); }

    /* ---------------------------------------------------------- 04 strategy: storefront transformation */
    var store = $('[data-cl-store]'), body = $('.cl-st__body'), nav = $('[data-cl-nav]'), cats = $('[data-cl-cats]'), coll = $('[data-cl-coll]'), pdp = $('[data-cl-pdp]');
    var tiles = $$('[data-cl-tile]'), heroTile = $('.cl-st__tile--hero'), heroTi = $('.cl-st__ti', heroTile), main = $('[data-cl-main]');
    var thumbs = $$('[data-cl-thumb]'), info = Array.prototype.slice.call($('[data-cl-info]').children).filter(function (e) { return !e.matches('[data-cl-craftlist]'); });
    var crafts = $$('[data-cl-crow]'), story = $('[data-cl-story]'), pils = $$('[data-cl-pil]');
    var fl = function (k) { return function () { var a = relRect(heroTi, body), b = relRect(main, body), s = b.h / a.h;
      return k === 's' ? s : k === 'x' ? (b.x + b.w / 2) - (a.x + a.w / 2) : (b.y + b.h / 2) - (a.y + a.h / 2); }; };
    var stl = G.timeline({ defaults: { ease: 'none' }, onUpdate: function () { var t = stl.progress(); mark(pils, t < .44 ? 0 : t < .78 ? 1 : 2); } });
    stl.fromTo(store, { rotationX: desk ? 20 : 8, rotationY: desk ? -22 : -8, scale: desk ? .86 : .96 }, { rotationX: 0, rotationY: 0, scale: 1, duration: .5, ease: 'power2.inOut' }, 0)
      .fromTo(nav, { z: 90 }, { z: 0, duration: .5, ease: 'power2.inOut' }, 0)
      .fromTo(story, { z: 140, autoAlpha: 0, yPercent: 100 }, { z: 0, autoAlpha: 1, yPercent: 0, duration: .12, immediateRender: true }, .8)
      .fromTo(coll, { autoAlpha: 1 }, { autoAlpha: 1, duration: .01 }, 0)
      .fromTo(pdp, { autoAlpha: 0 }, { autoAlpha: 1, duration: .04 }, .3)
      .to(coll, { autoAlpha: 0, duration: .04 }, .31)
      .to(tiles.filter(function (t) { return t !== heroTile; }), { autoAlpha: 0, y: 18, duration: .1, stagger: .02 }, .06)
      .to($$('.cl-st__tn, .cl-st__tp', heroTile).concat($('.cl-st__ch')), { autoAlpha: 0, duration: .06 }, .1)
      .to(heroTi, { x: fl('x'), y: fl('y'), scale: fl('s'), duration: .18, ease: 'power2.inOut' }, .12)
      .fromTo(thumbs, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: .06, stagger: .015 }, .32)
      .fromTo(cats, { autoAlpha: 0, y: -10 }, { autoAlpha: 1, y: 0, duration: .08 }, .38)
      .fromTo(info, { autoAlpha: 0, x: 18 }, { autoAlpha: 1, x: 0, duration: .06, stagger: .018 }, .46)
      .fromTo(crafts, { autoAlpha: 0, x: 18 }, { autoAlpha: 1, x: 0, duration: .06, stagger: .03 }, .62)
      .to({}, { duration: .06 }, .94);
    undo.push(function () { mark(pils, -1); });
    if (desk) pin($('[data-cl-strat]'), '300%', stl); else { stl.duration(6); playOn(store, stl, 'top 72%'); }

    /* ---------------------------------------------------------- 05 craft: the anatomy of one bag */
    var an = $('[data-cl-anat]'), abag = $('[data-cl-abag]'), asil = $('[data-cl-asil]'), inside = $('[data-cl-inside]');
    var V = {}; $$('[data-cl-view]').forEach(function (v) { V[v.getAttribute('data-cl-view')] = v; });
    var P = {}, M = {}; $$('[data-cl-plate]').forEach(function (p) { P[p.getAttribute('data-cl-plate')] = p; });
    $$('[data-cl-mark]').forEach(function (m) { M[m.getAttribute('data-cl-mark')] = m; });
    var asteps = $$('[data-cl-astep]'), sups = $$('[data-cl-sup]'), SUPMAP = [0, 2, 2, 1, 1, 3, 4];
    var toMark = function (k, ax) { return function () {     // a plate's offset from its resting place to its marker on the bag
      var p = relRect(P[k], an), m = relRect(M[k], an), b = relRect(abag, an);
      var mx = b.x + m.x + m.w / 2, my = b.y + m.y + m.h / 2;
      return ax === 'x' ? mx - (p.x + p.w / 2) : my - (p.y + p.h / 2); }; };
    var atl = G.timeline({ defaults: { ease: 'none' }, onUpdate: function () { var s = clamp(Math.floor(atl.time()), 0, 6); mark(asteps, s); mark(sups, SUPMAP[s]); } });
    var emerge = function (k, at) {
      atl.fromTo(M[k], { scale: 0 }, { scale: 1, duration: .15, ease: 'back.out(2)' }, at)
        .fromTo(P[k], { x: toMark(k, 'x'), y: toMark(k, 'y'), scale: .18, autoAlpha: 0 }, { x: 0, y: 0, scale: 1, autoAlpha: 1, duration: .45, ease: 'power3.out', immediateRender: true }, at + .1);
    };
    atl.addLabel('s0', 0)
      .set(Object.keys(M).map(function (k) { return M[k]; }), { scale: 0 }, 0)
      .fromTo(asil, { autoAlpha: 1 }, { autoAlpha: 0, duration: .3 }, .55)
      .fromTo(V.front, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: .5, ease: 'power2.inOut' }, .3)
      .addLabel('s1', 1)
      .to(abag, { scale: 1.9, transformOrigin: '46% 62%', duration: .4, ease: 'power2.inOut' }, 1)
      .to(abag, { scale: 1, duration: .35, ease: 'power2.inOut' }, 1.55);
    emerge('leather', 1.35);
    atl.addLabel('s2', 2)
      .to(V.front, { autoAlpha: 0, duration: .2 }, 2.05)
      .fromTo(V.angle, { autoAlpha: 0, rotationY: 28, transformPerspective: 900 }, { autoAlpha: 1, rotationY: 0, duration: .35, ease: 'power2.out' }, 2.05);
    emerge('seam', 2.4);
    atl.addLabel('s3', 3)
      .to([M.leather, M.seam], { scale: 0, duration: .1 }, 3)
      .to(V.angle, { autoAlpha: 0, rotationY: -28, transformPerspective: 900, duration: .3 }, 3.05)
      .fromTo(V.back, { autoAlpha: 0, rotationY: 28, transformPerspective: 900 }, { autoAlpha: 1, rotationY: 0, duration: .3 }, 3.1)
      .to(V.back, { autoAlpha: 0, duration: .25 }, 3.55)
      .fromTo(V.strap, { autoAlpha: 0, scale: .94 }, { autoAlpha: 1, scale: 1, duration: .3 }, 3.55)
      .addLabel('s4', 4)
      .to(V.strap, { autoAlpha: 0, duration: .25 }, 4)
      .to(V.front, { autoAlpha: 1, duration: .25 }, 4);
    emerge('zip', 4.2); emerge('hw', 4.35);
    atl.addLabel('s5', 5)
      .to([M.zip, M.hw], { scale: 0, duration: .1 }, 5)
      .to(abag, { autoAlpha: 0, scaleY: .86, transformOrigin: '50% 100%', duration: .25 }, 5.02)
      .to([P.leather, P.seam, P.zip, P.hw], { autoAlpha: .3, duration: .2 }, 5.02)
      .fromTo(inside, { autoAlpha: 0, scale: .9 }, { autoAlpha: 1, scale: 1, duration: .3, ease: 'power2.out' }, 5.15)
      .addLabel('s6', 6)
      .to(inside, { autoAlpha: 0, scale: .94, duration: .2 }, 6)
      .to(abag, { autoAlpha: 1, scaleY: 1, duration: .3, ease: 'power2.out' }, 6.1);
    ['leather', 'seam', 'zip', 'hw'].forEach(function (k, i) {
      atl.to(P[k], { autoAlpha: 1, duration: .1 }, 6.1)
        .to(P[k], { x: toMark(k, 'x'), y: toMark(k, 'y'), scale: .16, autoAlpha: 0, duration: .4, ease: 'power3.in' }, 6.3 + i * .06);
    });
    atl.to({}, { duration: .2 }, 6.8);
    undo.push(function () { mark(asteps, -1); mark(sups, -1); });
    if (desk) pin($('[data-cl-craft]'), '440%', atl);
    else {
      atl.pause(0);
      asteps.forEach(function (li, i) {
        T.push(ST.create({ trigger: li, start: 'top 62%', end: 'bottom 62%', onToggle: function (self) {
          if (self.isActive) atl.tweenTo(i === 6 ? atl.duration() : 's' + i + '+=.95', { duration: 1.2, ease: 'power2.inOut' });
        } }));
      });
    }

    /* ---------------------------------------------------------- 06 acquisition: one photograph, six touchpoints */
    var world = $('[data-cl-world]'), pns = $$('[data-cl-pn]'), chn = $$('[data-cl-chn]'), CHMAP = [0, 0, 1, 1, 2, 3];
    if (desk) {
      var pw = function () { return pns[0].offsetWidth * 1.16; };
      var xOf = function (i) { return function () { return (i - 2.5) * pw(); }; };
      var atl2 = G.timeline({ defaults: { ease: 'none' }, onUpdate: function () { var t = atl2.time(); mark(chn, t > 6.1 ? -1 : CHMAP[clamp(Math.round(t - .3), 0, 5)]); } });
      pns.forEach(function (p, i) { atl2.set(p, { x: xOf(i), y: 0, yPercent: -50, z: function () { return -Math.abs(i - 2.5) * 40; } }, 0); });
      atl2.set(world, { x: function () { return -xOf(0)(); }, rotationY: -14, rotationX: 4 }, 0);
      pns.forEach(function (p, i) {
        atl2.to(world, { x: function () { return -xOf(i)(); }, duration: .5, ease: 'power2.inOut' }, i)
          .to(p, { z: 160, autoAlpha: 1, duration: .45, ease: 'power2.out' }, i + .05)
          .to(pns.filter(function (q) { return q !== p; }), { z: function (j, el) { return -Math.abs(pns.indexOf(el) - 2.5) * 40; }, autoAlpha: .3, duration: .45 }, i + .05);
      });
      atl2.set(pns, { autoAlpha: .3 }, 0).set(pns[0], { autoAlpha: 1 }, 0)
        .to(world, { x: 0, scale: function () { var wr = world.parentNode, c = pns[0].offsetWidth * 3.3, h = Math.max.apply(null, pns.map(function (q) { return q.offsetHeight; })) * 2.2;
          return Math.min(.9, wr.offsetWidth / c, wr.offsetHeight / h); }, rotationY: 0, rotationX: 0, duration: .8, ease: 'power2.inOut' }, 6.1)
        .to(pns, { z: 0, autoAlpha: 1, x: function (i) { return (i % 3 - 1) * pns[0].offsetWidth * 1.1; },
          y: function (i) { var h = Math.max.apply(null, pns.map(function (q) { return q.offsetHeight; })); return (Math.floor(i / 3) - .5) * h * 1.06; }, duration: .7, ease: 'power2.inOut' }, 6.15)
        .to({}, { duration: .3 }, 6.9);
      pin($('[data-cl-acq]'), '340%', atl2);
      undo.push(function () { mark(chn, -1); });
    }

    /* ---------------------------------------------------------- 07 day: the environment changes, the bag holds its place */
    dayLayout();
    var poly0 = 'polygon(112% 0%, 112% 0%, 100% 100%, 100% 100%)', poly1 = 'polygon(-12% 0%, 112% 0%, 100% 100%, -24% 100%)';
    var dtl = G.timeline({ defaults: { ease: 'none' }, paused: !desk, onUpdate: function () {
      var t = dtl.time(), i = clamp(Math.round(t - .15), 0, 3); if (i !== day.i) daySet(i); mark(dExp, clamp(Math.floor(t / 3.6 * 5), 0, 4));
    } });
    dScenes.forEach(function (s, i) {
      dtl.set(s, { visibility: 'visible' }, 0);
      if (i === 0) return;
      dtl.fromTo(s, { clipPath: poly0, scale: 1.08, transformOrigin: AX * 100 + '% ' + AY * 100 + '%' }, { clipPath: poly1, scale: 1, duration: .6, ease: 'power2.inOut', immediateRender: true }, i - .4)
        .to(dScenes[i - 1], { scale: 1.05, transformOrigin: AX * 100 + '% ' + AY * 100 + '%', duration: .6, ease: 'power2.inOut' }, i - .4);
    });
    dtl.fromTo(anchor, { autoAlpha: 0, scale: 1.2 }, { autoAlpha: 1, scale: 1, duration: .3 }, 0).to({}, { duration: .4 }, 3.2);
    undo.push(function () { day.go = null; dayUnlayout(); mark(dExp, -1); dScenes.forEach(function (s, j) { s.style.visibility = ''; }); daySet(0); });
    if (desk) {
      var dst = pin($('[data-cl-day]'), '300%', dtl);
      day.go = function (i) { var y = dst.start + (dst.end - dst.start) * ((i + .2) / 3.6); window.scrollTo({ top: y, behavior: 'smooth' }); };
    } else {
      dtl.progress(0);
      day.go = function (i) { daySet(i); dtl.tweenTo(i === 0 ? .01 : i + .25, { duration: 1.1, ease: 'power2.inOut' }); };
      var auto = null;
      T.push(ST.create({ trigger: frameEl, start: 'top 80%', end: 'bottom 20%', onToggle: function (self) {
        if (auto) { auto.kill(); auto = null; }
        if (self.isActive && !day.user) auto = G.delayedCall(3.4, function nx() { if (day.user) return; day.go((day.i + 1) % 4); auto = G.delayedCall(3.6, nx); });
      } }));
      undo.push(function () { if (auto) auto.kill(); });
    }

    /* ---------------------------------------------------------- 08 impact: a structure assembles around the bag */
    var bays = $$('[data-cl-bay]').sort(function (a, b) { return +a.getAttribute('data-cl-bay') - +b.getAttribute('data-cl-bay'); });
    var itl = G.timeline({ defaults: { ease: 'none' } });
    itl.fromTo('.cl-plan__bag', { autoAlpha: 0, y: 40, scale: .94 }, { autoAlpha: 1, y: 0, scale: 1, duration: .25, ease: 'power2.out' }, 0)
      .fromTo('.cl-plan__grid', { autoAlpha: 0, scale: .8 }, { autoAlpha: 1, scale: 1, duration: .3 }, .05)
      .fromTo('.cl-plan__lbl', { autoAlpha: 0 }, { autoAlpha: 1, duration: .1 }, .2);
    bays.forEach(function (b, i) {
      var at = .25 + i * .1;
      itl.fromTo($('.cl-bay__rule', b), { scaleX: 0 }, { scaleX: 1, duration: .14, ease: 'power2.inOut' }, at)
        .fromTo([$('.cl-bay__k', b), $('.cl-bay__o', b)], { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: .1, stagger: .03 }, at + .06);
    });
    itl.to({}, { duration: .1 }, .95);
    if (desk) pin($('[data-cl-imp]'), '200%', itl); else { itl.duration(4); playOn($('[data-cl-plan]'), itl); }

    /* ---------------------------------------------------------- 09 end: the bag, then the case-study navigation */
    var est = $('.cl-end__stage'), ebag = $('[data-cl-ebag]'), esw = $('[data-cl-esweep]'), eLines = $$('[data-cl-eh] .cl-ln > span'), enav = $$('.cl-end__a');
    var etl = G.timeline({ defaults: { ease: 'none' } });
    etl.fromTo(ebag, { autoAlpha: 0, scale: 1.08 }, { autoAlpha: 1, scale: 1, duration: .25, ease: 'power2.out' }, 0)
      .fromTo(esw, { autoAlpha: 1, backgroundPosition: '120% 0' }, { backgroundPosition: '-20% 0', duration: .4, ease: 'sine.inOut' }, .1)
      .to(esw, { autoAlpha: 0, duration: .05 }, .5)
      .fromTo(eLines, { yPercent: 108 }, { yPercent: 0, duration: .16, stagger: .06, ease: 'power3.out' }, .45)
      .fromTo(enav, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: .12, stagger: .05 }, .72)
      .to({}, { duration: .1 }, .9);
    if (desk) {
      etl.fromTo(ebag, { x: function () { var r = relRect(ebag, est); return r.W / 2 - (r.x + r.w / 2); } }, { x: 0, duration: .35, ease: 'power2.inOut', immediateRender: true }, .3);
      pin($('[data-cl-end]'), '170%', etl);
    } else { etl.duration(3.6); playOn(est, etl, 'top 75%'); }

    var refresh = function () { dayLayout(); };
    ST.addEventListener('refreshInit', refresh);
    return function () {
      ST.removeEventListener('refreshInit', refresh);
      T.forEach(function (t) { t.kill(); });
      undo.forEach(function (f) { f(); });
    };
  }

  if (live) {
    ST.config({ ignoreMobileResize: true });
    R.classList.add('cl--live');
    mm = G.matchMedia();
    mm.add(DESK, function () { R.classList.add('cl--desk'); var k = scenes(true); return function () { k(); R.classList.remove('cl--desk'); }; });
    mm.add(MOB, function () { return scenes(false); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (R.__cl) ST.refresh(); });
  }
  R.classList.remove('cl--pre');

  window.ClassicuirCaseStudy = {
    destroy: function () {
      if (mm) { mm.revert(); mm = null; }
      off.forEach(function (f) { f(); }); off = [];
      R.classList.remove('cl--live', 'cl--desk', 'cl--pre');
      dayUnlayout();
      R.__cl = 0;
    }
  };
})();
