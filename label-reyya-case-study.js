/* Label Reyya case study — "A Life Less Ordinary."  GSAP 3 + ScrollTrigger.
   Scope: #label-reyya-case-study only. Everything is created inside one gsap.context and torn down by
   window.LabelReyyaCaseStudy.destroy(). The CSS default of every scene is its composed final state, so with reduced
   motion (or no JavaScript) nothing is built and the page reads as a finished editorial.
   Desktop (>= 1024px): 02, 03, 04, 05 and 06 pin and scrub. Below 1024px nothing pins: each element scrubs across its
   own passage through the viewport. Scrolling stays native everywhere (no scroll hijacking, no snapping). */
(function () {
  'use strict';
  var root = document.getElementById('label-reyya-case-study');
  if (!root || root.__ry) return;
  if (!window.gsap || !window.ScrollTrigger) { root.classList.remove('ry--pre'); return; }
  root.__ry = true;
  var gsap = window.gsap, ST = window.ScrollTrigger;
  gsap.registerPlugin(ST);

  var DESK = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)';
  var MOB = '(max-width: 1023px) and (prefers-reduced-motion: no-preference)';
  var CUT_A = 'polygon(0.8% 1.4%, 99.4% 0%, 100% 98.2%, 0% 100%)';
  var CUT_B = 'polygon(0% 0.6%, 98.6% 0%, 100% 99.4%, 1.4% 98.4%)';
  var CUT_C = 'polygon(1.6% 0%, 100% 1.8%, 98.2% 100%, 0% 97.6%)';
  var CUT_SUN = 'polygon(5% 7%, 52% 2%, 97% 0%, 100% 58%, 94% 100%, 38% 96%, 0% 100%, 2% 46%)';
  var SUN_0 = 'polygon(60% 50%, 60% 50%, 60% 50%, 60% 50%, 60% 50%, 60% 50%, 60% 50%, 60% 50%)';
  var SLIT = 'polygon(46% 0%, 54% 0%, 54% 100%, 46% 100%)';
  var EDGE_R = 'polygon(100% 0%, 100% 1.8%, 100% 100%, 100% 97.6%)';
  var HSLIT = 'polygon(0% 47%, 100% 47%, 100% 53%, 0% 53%)';
  var SEAM = 'polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)';

  function q(s, el) { return (el || root).querySelector(s); }
  function qa(s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); }
  function ln(el) { return el ? qa('.ry-ln > span', el) : []; }
  function scene(k) { return q('[data-ry-scene="' + k + '"]'); }
  function pin(stage, len, tl) {
    return ST.create({ trigger: stage, start: 'top top', end: function () { return '+=' + Math.round(len() ); },
      pin: true, scrub: 1, anticipatePin: 1, invalidateOnRefresh: true, animation: tl });
  }
  function vh(f) { return function () { return window.innerHeight * f; }; }
  // below 1024px: one scrubbed tween across an element's own passage through the viewport
  function pass(el, from, to, start, end) {
    if (!el) return null;
    to = to || {};
    to.ease = to.ease || 'none';
    to.scrollTrigger = { trigger: el, start: start || 'top 92%', end: end || 'top 45%', scrub: 0.8, invalidateOnRefresh: true };
    return gsap.fromTo(el, from, to);
  }
  function lines(el, start) {
    var s = ln(el);
    if (!s.length) return;
    gsap.fromTo(s, { yPercent: 112 }, { yPercent: 0, ease: 'none', stagger: 0.12,
      scrollTrigger: { trigger: el, start: start || 'top 90%', end: 'top 55%', scrub: 0.8 } });
  }

  /* ------------------------------------------------------------------ 01 the Bohemian Edit (hero; time-based entrance) */
  function opening(desk) {
    var hero = q('[data-ry-hero]'), bg = q('[data-ry-hbg]'), frame = q('[data-ry-hframe]'), pic = q('picture', frame),
      img = q('.ry-hero__img', frame), detail = q('[data-ry-hdetail]'), cap = q('.ry-hero__cap', frame);
    var heads = ln(q('[data-ry-h]')).concat(ln(q('[data-ry-hlight]')));
    var rest = [q('[data-ry-sub]')].concat(qa('[data-ry-meta] > div'));
    var FULL = 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)';
    // desktop: the photograph opens from its left edge on a slanted cut; phones: it rises from the bottom edge
    var F0 = desk ? 'polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)' : 'polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)';
    var F1 = desk ? 'polygon(0% 0%, 64% 0%, 46% 100%, 0% 100%)' : 'polygon(0% 38%, 100% 30%, 100% 100%, 0% 100%)';
    gsap.set(bg, { clipPath: desk ? 'inset(0% 100% 0% 0%)' : 'inset(0% 0% 100% 0%)' });
    gsap.set(frame, { clipPath: F0 });
    gsap.set(img, { scale: 1.2, xPercent: desk ? -3 : 0 });
    gsap.set(detail, { autoAlpha: 0, x: desk ? -56 : 30, y: 60, scale: 0.94, rotation: -2.5 });
    gsap.set(heads, { yPercent: 112 });
    gsap.set([q('[data-ry-eyebrow]'), cap].concat(rest), { autoAlpha: 0, y: 14 });
    root.classList.remove('ry--pre');

    var tl = gsap.timeline({ delay: 0.2, defaults: { ease: 'power3.out' } });
    tl.to(bg, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.05, ease: 'power2.inOut' }, 0)
      .to(frame, { keyframes: [{ clipPath: F1, duration: 0.75, ease: 'power2.in' }, { clipPath: FULL, duration: 0.85, ease: 'power2.out' }] }, 0.25)
      .to(img, { scale: 1, xPercent: 0, duration: 2.2 }, 0.25)
      .to(q('[data-ry-eyebrow]'), { autoAlpha: 1, y: 0, duration: 0.7 }, 0.9)
      .to(heads, { yPercent: 0, duration: 1.1, stagger: function (i) { return (i % 3) * 0.11; }, ease: 'power4.out' }, 1.05)
      .to(detail, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotation: 0, duration: 1.2 }, 1.35)
      .to(rest.concat([cap]), { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.08 }, 1.6)
      .set(frame, { clearProps: 'clipPath' });

    // restrained depth as the hero leaves: photograph slower, detail a little faster
    var out = gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 } });
    out.fromTo(pic, { yPercent: 0 }, { yPercent: 9, ease: 'none' }, 0)
      .fromTo(detail, { yPercent: 0 }, { yPercent: desk ? -28 : -12, ease: 'none', immediateRender: false }, 0);
    return tl;
  }

  /* ------------------------------------------------------------------ 02 the world of Reyya */
  function worldDesk() {
    var stage = q('[data-ry-world]'), track = q('[data-ry-track]');
    var pages = qa('[data-ry-pg]', track), lastPg = pages[pages.length - 1];
    // travel ends when the last spread's right edge sits one gutter inside the viewport
    var dist = function () {
      var pad = parseFloat(getComputedStyle(track).paddingLeft) || 0;
      return Math.max(0, lastPg.offsetLeft + lastPg.offsetWidth + pad * 2.4 - window.innerWidth);
    };
    // a short hold on the intro spread when the pin engages, and on the last spread before it releases
    var HOLD_IN = 0.1, HOLD_OUT = 0.06;
    var tl = gsap.timeline();
    tl.to(track, { x: function () { return -dist(); }, ease: 'none', duration: 1 }, HOLD_IN)
      .fromTo(q('[data-ry-prog]'), { scaleX: 0 }, { scaleX: 1, ease: 'none', duration: 1 }, HOLD_IN)
      .to({}, { duration: HOLD_OUT });
    var st = pin(stage, function () { return dist() * (1 + HOLD_IN + HOLD_OUT); }, tl);
    var ca = { containerAnimation: tl, scrub: true };
    function along(el, from, to, s, e) {
      to.ease = to.ease || 'none';
      to.scrollTrigger = Object.assign({ trigger: el, start: s, end: e }, ca);
      gsap.fromTo(el, from, to);
    }
    var intro = q('[data-ry-pg="intro"]');
    gsap.from(ln(q('#ry-world-h')).concat(qa('.ry-world__p, .ry-world__hint, .ry-folio', intro)),
      { yPercent: 40, autoAlpha: 0, stagger: 0.08, duration: 0.9, ease: 'power3.out',
        scrollTrigger: { trigger: stage, start: 'top 65%', toggleActions: 'play none none reverse' } });
    // I. a narrow vertical crop opens to the full frame
    var slit = q('[data-ry-slit]');
    along(slit, { clipPath: SLIT }, { clipPath: CUT_C }, 'left 92%', 'left 30%');
    along(q('img', slit), { scale: 1.28 }, { scale: 1 }, 'left 92%', 'left 20%');
    // II. the full look slides in beneath the mirror-work close-up already on the page
    var under = q('[data-ry-under]'), over = q('[data-ry-over]');
    along(over, { rotation: -7, yPercent: -10 }, { rotation: -2, yPercent: 0 }, 'left 100%', 'left 40%');
    along(under, { xPercent: 70 }, { xPercent: 0 }, 'left 100%', 'left 32%');
    // III. a necklace detail grows into the frame
    var det = q('[data-ry-detail]');
    along(det, { clipPath: 'polygon(36% 34%, 64% 34%, 64% 60%, 36% 60%)' }, { clipPath: CUT_C }, 'left 85%', 'left 30%');
    along(q('img', det), { scale: 1.9, transformOrigin: '50% 47%' }, { scale: 1 }, 'left 85%', 'left 20%');
    // IV. home replaces fashion through one large cut edge travelling right to left
    var cut = q('[data-ry-cut]');
    along(cut, { clipPath: EDGE_R }, { clipPath: CUT_C }, 'left 98%', 'left 45%');
    along(q('img', cut), { xPercent: 12, scale: 1.12 }, { xPercent: 0, scale: 1 }, 'left 98%', 'left 35%');
    qa('.ry-pg__txt', track).forEach(function (t) {
      along(t, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0 }, 'left 100%', 'left 80%');
    });
    return st;
  }
  function worldMob() {
    lines(q('#ry-world-h'));
    pass(q('[data-ry-slit]'), { clipPath: SLIT }, { clipPath: CUT_C });
    pass(q('[data-ry-under]'), { xPercent: 22 }, { xPercent: 0 });
    pass(q('[data-ry-over]'), { rotation: -9, xPercent: 14 }, { rotation: -2, xPercent: 0 }, 'top 95%', 'top 50%');
    pass(q('[data-ry-detail]'), { clipPath: 'polygon(32% 32%, 68% 32%, 68% 62%, 32% 62%)' }, { clipPath: CUT_C });
    pass(q('[data-ry-cut]'), { clipPath: EDGE_R }, { clipPath: CUT_C });
  }

  /* ------------------------------------------------------------------ 03 the seasonality problem */
  function seasonParts() {
    var sec = scene('season');
    return { sec: sec, stage: q('[data-ry-season]'), warm: q('[data-ry-warm]'), light: q('[data-ry-light]'),
      words: qa('[data-ry-word]'), ch: qa('[data-ry-ch]'), a: q('[data-ry-sa]'), b: q('[data-ry-sb]'),
      home: ln(q('[data-ry-home]')), objs: qa('[data-ry-obj]'), answer: q('[data-ry-answer]') };
  }
  function seasonDesk() {
    var p = seasonParts(), world = q('[data-ry-sworld]');
    var W = function () { return world.clientWidth / 100; }, H = function () { return world.clientHeight / 100; };
    var tl = gsap.timeline({ defaults: { ease: 'none' } });
    // summer: the two looks large and in full colour over a warm ground
    tl.set(p.warm, { opacity: 1 }, 0).set(p.light, { opacity: 0 }, 0)
      .set(p.words, { yPercent: function (i) { return i ? 110 : 0; } }, 0)
      .fromTo(p.a, { x: function () { return 3 * W(); }, y: function () { return -26 * H(); }, scale: 46 / 26, filter: 'grayscale(0)', opacity: 1 },
        { x: function () { return 3 * W(); }, y: function () { return -26 * H(); }, scale: 46 / 26, filter: 'grayscale(0)', opacity: 1, duration: 0.6 }, 0)
      .fromTo(p.b, { x: function () { return 29 * W(); }, y: function () { return -26 * H(); }, scale: 28 / 16, filter: 'grayscale(0)', opacity: 1 },
        { x: function () { return 29 * W(); }, y: function () { return -26 * H(); }, scale: 28 / 16, filter: 'grayscale(0)', opacity: 1, duration: 0.6 }, 0)
      .fromTo(p.home, { yPercent: 112 }, { yPercent: 112, duration: 0.01 }, 0)
      .fromTo(p.objs, { clipPath: SEAM, y: 30 }, { clipPath: SEAM, y: 30, duration: 0.01 }, 0)
      .fromTo(p.answer, { autoAlpha: 0 }, { autoAlpha: 0, duration: 0.01 }, 0);
    // off-season: the ground cools, the looks lose colour and step back
    tl.to(p.warm, { opacity: 0, duration: 0.9 }, 0.7)
      .to(p.words[0], { yPercent: -110, duration: 0.4 }, 0.8).to(p.words[1], { yPercent: 0, duration: 0.4 }, 0.8)
      .to([p.a, p.b], { filter: 'grayscale(1)', opacity: 0.55, duration: 0.9 }, 0.7)
      .to(p.a, { scale: 38 / 26, y: function () { return -18 * H(); }, duration: 0.9 }, 0.7)
      .to(p.b, { scale: 23 / 16, x: function () { return 24 * W(); }, y: function () { return -20 * H(); }, duration: 0.9 }, 0.7);
    // year-round: the looks move aside, Reyya Home is cut in, object by object
    tl.to(p.light, { opacity: 1, duration: 0.8 }, 1.8)
      .to(p.words[1], { yPercent: -110, duration: 0.4 }, 1.8).to(p.words[2], { yPercent: 0, duration: 0.4 }, 1.8)
      .to([p.a, p.b], { x: 0, y: 0, scale: 1, duration: 1, ease: 'power1.inOut' }, 1.8)
      .to(p.home, { yPercent: 0, duration: 0.6, stagger: 0.12 }, 2.1)
      .to(p.objs, { clipPath: CUT_C, y: 0, duration: 0.7, stagger: 0.22 }, 2.35)
      .to(p.answer, { autoAlpha: 1, duration: 0.4 }, 3.1)
      .to({}, { duration: 0.35 });
    // the four challenges come into focus in turn (class toggle: no per-frame style writes)
    var last = -1;
    var st = pin(p.stage, vh(3.2), tl);
    ST.create({ trigger: p.stage, start: function () { return st.start; }, end: function () { return st.end; },
      invalidateOnRefresh: true,
      onUpdate: function (self) {
        var i = Math.min(3, Math.floor(self.progress * 4.2));
        if (i !== last) { last = i; p.ch.forEach(function (c, k) { c.classList.toggle('is-on', k === i); }); }
      },
      onToggle: function (self) { p.sec.classList.toggle('has-focus', self.isActive); } });
    gsap.from(ln(q('#ry-season-h')), { yPercent: 112, stagger: 0.1, duration: 1, ease: 'power4.out',
      scrollTrigger: { trigger: p.stage, start: 'top 60%', toggleActions: 'play none none reverse' } });
  }
  function seasonMob() {
    var p = seasonParts();
    lines(q('#ry-season-h'));
    gsap.set(p.words, { yPercent: function (i) { return i ? 110 : 0; } });
    var w = gsap.timeline({ scrollTrigger: { trigger: q('.ry-season__ch'), start: 'top 75%', end: 'bottom 40%', scrub: 0.8 } });
    w.to(p.words[0], { yPercent: -110 }, 0).to(p.words[1], { yPercent: 0 }, 0)
      .to(p.words[1], { yPercent: -110 }, 1).to(p.words[2], { yPercent: 0 }, 1);
    gsap.fromTo(p.warm, { opacity: 1 }, { opacity: 0, ease: 'none',
      scrollTrigger: { trigger: p.a, start: 'top 40%', end: 'bottom 30%', scrub: 0.8 } });
    pass(p.a, { filter: 'grayscale(0)' }, { filter: 'grayscale(0.85)' }, 'top 30%', 'bottom 20%');
    pass(p.b, { yPercent: 18, filter: 'grayscale(0)' }, { yPercent: 0, filter: 'grayscale(0.85)' }, 'top 95%', 'bottom 25%');
    lines(q('[data-ry-home]'), 'top 92%');
    p.objs.forEach(function (o) { pass(o, { clipPath: SEAM }, { clipPath: CUT_C }, 'top 95%', 'top 55%'); });
  }

  /* ------------------------------------------------------------------ 04 the Reyya expansion (gatefold) */
  function expDesk() {
    var stage = q('[data-ry-exp]'), space = q('[data-ry-space]'), hero = q('[data-ry-xhero]'), leaves = qa('[data-ry-leaf]');
    var copy = ln(q('#ry-exp-h')).concat([q('[data-ry-xp]'), q('[data-ry-xpts]')]);
    var tl = gsap.timeline({ defaults: { ease: 'none' } });
    tl.fromTo(hero, { x: function () { return (space.clientWidth - hero.offsetWidth) / 2 - 20; }, scale: 1.08, rotation: 0.6 },
      { x: function () { return (space.clientWidth - hero.offsetWidth) / 2 - 20; }, scale: 1.08, rotation: 0.6, duration: 0.35 }, 0)
      .fromTo(leaves, { rotationY: -96, autoAlpha: 0 }, { rotationY: -96, autoAlpha: 0, duration: 0.01 }, 0)
      .to(hero, { x: 0, scale: 1, rotation: 0, duration: 1, ease: 'power2.inOut' }, 0.35)
      .to(leaves, { autoAlpha: 1, duration: 0.05, stagger: 0.32 }, 0.75)
      .to(leaves, { rotationY: 0, duration: 0.8, stagger: 0.32, ease: 'power2.out' }, 0.75)
      .to({}, { duration: 0.35 });
    pin(stage, vh(2.4), tl);
    gsap.from(copy, { yPercent: 60, autoAlpha: 0, stagger: 0.08, duration: 1, ease: 'power3.out',
      scrollTrigger: { trigger: stage, start: 'top 60%', toggleActions: 'play none none reverse' } });
    gsap.set(leaves, { transformPerspective: 1400, transformOrigin: '0% 50%' });
  }
  function expMob() {
    lines(q('#ry-exp-h'));
    pass(q('[data-ry-xhero]'), { clipPath: 'polygon(30% 0%, 70% 0%, 70% 100%, 30% 100%)' }, { clipPath: CUT_A });
    qa('[data-ry-leaf]').forEach(function (l) {
      gsap.set(l, { transformPerspective: 1000, transformOrigin: '0% 50%' });
      pass(l, { rotationY: -80, autoAlpha: 0.2 }, { rotationY: 0, autoAlpha: 1 }, 'top 96%', 'top 62%');
    });
  }

  /* ------------------------------------------------------------------ 05 the global commerce edit */
  function comDesk() {
    var stage = q('[data-ry-com]'), dev = q('[data-ry-device]'), sc = qa('[data-ry-sc]'), st = qa('[data-ry-st]'),
      states = q('[data-ry-states]'), acq = q('[data-ry-acqlist]'), acqi = qa('[data-ry-acq]'), frags = qa('[data-ry-frag]');
    var tl = gsap.timeline({ defaults: { ease: 'none' } });
    var turn = 'inset(0% 0% 0% 0%)';
    tl.fromTo(dev, { rotationX: 9, rotationY: -10, transformPerspective: 2200, y: 30 }, { rotationX: 4, rotationY: -5, y: 0, duration: 0.9 }, 0)
      .fromTo(q('.ry-sc__mega', sc[0]), { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.4 }, 0.3)
      // experience: the product page turns up over discovery
      .fromTo(sc[1], { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: turn, duration: 0.7, ease: 'power1.inOut' }, 1.05)
      .fromTo(q('.ry-sc__gal > img', sc[1]), { scale: 1.15 }, { scale: 1, duration: 0.7 }, 1.05)
      // purchase: checkout in the shopper's currency
      .fromTo(sc[2], { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: turn, duration: 0.7, ease: 'power1.inOut' }, 2.05)
      // acquisition: the storefront steps back and the campaign system collages around it
      .to(dev, { scale: 0.62, rotationX: 0, rotationY: 0, duration: 1, ease: 'power2.inOut' }, 3.0)
      .to(states, { autoAlpha: 0, y: -20, duration: 0.35 }, 3.0)
      .fromTo(acq, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, 3.3)
      .fromTo(acqi, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.12 }, 3.3)
      .fromTo(frags, { autoAlpha: 0, y: 60, rotation: function (i) { return [-7, 6, 4, -5, 8][i % 5]; } },
        { autoAlpha: 1, y: 0, rotation: function (i) { return [-2.5, 2, 1.5, -1.5, 3][i % 5]; }, duration: 0.55, stagger: 0.16, ease: 'power2.out' }, 3.4)
      .to({}, { duration: 0.4 });
    var last = -1;
    var ps = pin(stage, vh(3.6), tl);
    ST.create({ trigger: stage, start: function () { return ps.start; }, end: function () { return ps.end; },
      invalidateOnRefresh: true,
      onUpdate: function (self) {
        var t = self.progress * tl.duration(), i = t < 1.4 ? 0 : t < 2.4 ? 1 : 2;
        if (i !== last) { last = i; st.forEach(function (s, k) { s.classList.toggle('is-on', k === i); }); }
      } });
    st[0].classList.add('is-on');
    gsap.from(ln(q('#ry-com-h')), { yPercent: 112, stagger: 0.1, duration: 1, ease: 'power4.out',
      scrollTrigger: { trigger: stage, start: 'top 60%', toggleActions: 'play none none reverse' } });
  }
  function comMob() {
    lines(q('#ry-com-h'));
    pass(q('[data-ry-device]'), { rotationX: 14, transformPerspective: 1400, y: 30 }, { rotationX: 0, y: 0 }, 'top 95%', 'top 50%');
    qa('[data-ry-sc]').slice(1).forEach(function (s) {
      pass(s, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }, 'top 92%', 'top 50%');
    });
    qa('[data-ry-frag]').forEach(function (f, i) {
      pass(f, { y: 50, rotation: i % 2 ? 6 : -6, autoAlpha: 0 }, { y: 0, rotation: i % 2 ? 1.5 : -1.5, autoAlpha: 1 }, 'top 98%', 'top 70%');
    });
  }

  /* ------------------------------------------------------------------ 06 the global growth reveal */
  function growDesk() {
    var stage = q('[data-ry-grow]'), a = q('[data-ry-ga]'), b = q('[data-ry-gb]'), big = q('.ry-grow__big'),
      b3 = q('[data-ry-b3] span'), b2 = q('[data-ry-b2] span'), l3 = q('[data-ry-bl3]'), l2 = q('[data-ry-bl2]'),
      h = ln(q('#ry-grow-h')), nums = qa('.ry-num'), cap = q('.ry-grow__cap');
    var tl = gsap.timeline({ defaults: { ease: 'none' } });
    tl.set(big, { autoAlpha: 1 }, 0)
      .fromTo(b3, { yPercent: 102, backgroundPosition: '50% 0%' }, { yPercent: 0, backgroundPosition: '50% 35%', duration: 0.7, ease: 'power2.out' }, 0)
      .fromTo(l3, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 0.4)
      .fromTo(b2, { yPercent: 102 }, { yPercent: 102, duration: 0.01 }, 0)
      .fromTo(l2, { autoAlpha: 0 }, { autoAlpha: 0, duration: 0.01 }, 0)
      .fromTo(h, { yPercent: 112 }, { yPercent: 112, duration: 0.01 }, 0)
      .fromTo(nums.concat([cap]), { autoAlpha: 0, y: 24 }, { autoAlpha: 0, y: 24, duration: 0.01 }, 0)
      .fromTo(a, { scale: 1.16, xPercent: -8, transformOrigin: '50% 60%' }, { scale: 1.04, xPercent: -4, duration: 1 }, 0)
      .fromTo(q('img', a), { yPercent: -6, scale: 1.12 }, { yPercent: 0, scale: 1.06, duration: 1 }, 0)
      .fromTo(b, { x: function () { return window.innerWidth - b.getBoundingClientRect().left + 40; }, rotation: 5 },
        { x: function () { return window.innerWidth - b.getBoundingClientRect().left + 40; }, rotation: 5, duration: 0.01 }, 0)
      .to(b3, { backgroundPosition: '50% 70%', duration: 0.5 }, 0.7)
      // the second image arrives from the side and brings the second number with it
      .to(b, { x: 0, rotation: -1.5, duration: 0.9, ease: 'power2.out' }, 1.1)
      .to(b3, { yPercent: -102, duration: 0.5, ease: 'power2.in' }, 1.25)
      .to(l3, { autoAlpha: 0, duration: 0.2 }, 1.25)
      .to(b2, { yPercent: 0, duration: 0.6, ease: 'power2.out' }, 1.6)
      .fromTo(b2, { backgroundPosition: '50% 10%' }, { backgroundPosition: '50% 60%', duration: 1.1, immediateRender: false }, 1.6)
      .to(l2, { autoAlpha: 1, duration: 0.3 }, 1.9)
      // resolve: both figures settle beside the headline and the final image
      .to(b2, { yPercent: -102, duration: 0.5, ease: 'power2.in' }, 2.75)
      .to(l2, { autoAlpha: 0, duration: 0.2 }, 2.75)
      .to(a, { scale: 1, xPercent: 0, duration: 0.8 }, 2.75)
      .to(q('img', a), { scale: 1, duration: 0.8 }, 2.75)
      .to(h, { yPercent: 0, duration: 0.6, stagger: 0.1, ease: 'power3.out' }, 3.1)
      .to(nums.concat([cap]), { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.1 }, 3.3)
      .set(big, { autoAlpha: 0 }, 3.3)
      .to({}, { duration: 0.4 });
    pin(stage, vh(3), tl);
  }
  function growMob() {
    var b = q('[data-ry-gb]');
    pass(q('[data-ry-ga]'), { clipPath: HSLIT }, { clipPath: CUT_A }, 'top 92%', 'top 40%');
    pass(b, { xPercent: 70, rotation: 5 }, { xPercent: 0, rotation: 0 }, 'top 100%', 'top 55%');
    qa('.ry-num__v span').forEach(function (s, i) {
      gsap.fromTo(s, { yPercent: 102, backgroundPosition: '50% 0%' }, { yPercent: 0, backgroundPosition: '50% 45%', ease: 'none',
        scrollTrigger: { trigger: s.parentNode, start: 'top 95%', end: 'top 55%', scrub: 0.8 } });
    });
    lines(q('#ry-grow-h'));
  }

  /* ------------------------------------------------------------------ voice + next (both layouts) */
  function closing(desk) {
    var img = q('[data-ry-vimg]'), quote = q('[data-ry-quote]'), media = q('[data-ry-nmedia]'), name = q('[data-ry-nname]');
    pass(img, { clipPath: 'polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)' }, { clipPath: CUT_C }, 'top 90%', 'top 40%');
    pass(quote, { clipPath: 'inset(0% 0% 100% 0%)', y: 30 }, { clipPath: 'inset(0% 0% -10% 0%)', y: 0 }, 'top 88%', desk ? 'top 35%' : 'top 45%');
    pass(media, { clipPath: HSLIT }, { clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)' }, 'top 95%', 'top 25%');
    pass(q('img', media), { scale: 1.25 }, { scale: 1 }, 'top 95%', 'top 0%');
    pass(name, { xPercent: 10, autoAlpha: 0 }, { xPercent: 0, autoAlpha: 1 }, 'top 100%', 'top 60%');
  }

  var ctx = gsap.context(function () {
    var mm = gsap.matchMedia();
    mm.add(DESK, function () {
      root.classList.add('ry--live', 'ry--desk');
      opening(true); worldDesk(); seasonDesk(); expDesk(); comDesk(); growDesk(); closing(true);
      return function () { root.classList.remove('ry--live', 'ry--desk'); };
    });
    mm.add(MOB, function () {
      root.classList.add('ry--live');
      opening(false); worldMob(); seasonMob(); expMob(); comMob(); growMob(); closing(false);
      return function () { root.classList.remove('ry--live'); };
    });
    mm.add('(prefers-reduced-motion: reduce)', function () { root.classList.remove('ry--pre'); });
  }, root);

  function refresh() { ST.refresh(); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  window.addEventListener('load', refresh);

  window.LabelReyyaCaseStudy = {
    destroy: function () {
      window.removeEventListener('load', refresh);
      ctx.revert();
      root.classList.remove('ry--live', 'ry--desk', 'ry--pre');
      root.__ry = false;
      delete window.LabelReyyaCaseStudy;
    }
  };
})();
