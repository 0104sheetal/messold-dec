/* RB Organics — "The Quiet Edit" case study.
   Works without GSAP: the section index, community chapters and annotation lines run on plain scroll/resize.
   With GSAP + ScrollTrigger (and motion allowed) it adds the choreography. window.RBOrganicsCaseStudy.destroy() undoes everything. */
(function () {
  'use strict';
  var R = document.getElementById('rb-organics-case-study');
  if (!R || R.__rbq) return;
  R.__rbq = true;

  var $ = function (s, c) { return (c || R).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || R).querySelectorAll(s)); };
  var off = [];
  var on = function (t, ev, fn, o) { t.addEventListener(ev, fn, o); off.push(function () { t.removeEventListener(ev, fn, o); }); };
  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var G = window.gsap, ST = window.ScrollTrigger;
  var live = !!(G && ST) && !mqReduce.matches;

  R.classList.remove('rbq--pre');             // before any timeline is built, so GSAP reads clean values
  R.classList.add('rbq--live');               // shows the section index (JS-only control)

  /* ---------------------------------------------------------------- section index + progress */
  var secs = $$('[data-rbq-sec]');
  var idx = $('[data-rbq-index]'), inN = $('[data-rbq-in]'), ibar = $('[data-rbq-ibar]'), icur = $('[data-rbq-icur]');
  var ilinks = $$('[data-rbq-il]');
  var names = ilinks.map(function (a) { return a.textContent.replace(/^\d+/, ''); });
  var curIdx = -1, ticking = false;
  function indexUpdate() {
    ticking = false;
    var vh = window.innerHeight, rr = R.getBoundingClientRect();
    var hero = secs[0].getBoundingClientRect();
    idx.classList.toggle('is-on', hero.bottom < vh * .45 && rr.bottom > vh * .6);
    var p = Math.min(1, Math.max(0, -rr.top / Math.max(1, rr.height - vh)));
    ibar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    var a = 0;
    for (var i = 0; i < secs.length; i++) if (secs[i].getBoundingClientRect().top < vh * .45) a = i;
    if (a !== curIdx) {
      curIdx = a;
      inN.textContent = '0' + (a + 1);
      icur.textContent = names[a];
      ilinks.forEach(function (l, j) { l.classList.toggle('is-on', j === a); if (j === a) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); });
    }
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(indexUpdate); } }
  on(window, 'scroll', req, { passive: true });
  on(window, 'resize', req);
  ilinks.forEach(function (l) {
    on(l, 'click', function (e) {
      var t = document.querySelector(l.getAttribute('href'));
      if (!t) return;
      e.preventDefault();
      t.scrollIntoView({ behavior: mqReduce.matches ? 'auto' : 'smooth', block: 'start' });
      l.blur();
    });
  });
  indexUpdate();

  /* ---------------------------------------------------------------- 06 community chapters */
  var chaps = $$('[data-rbq-ch]'), cbs = $$('[data-rbq-cb]'), cvs = $$('[data-rbq-cv]'), cbar = $('[data-rbq-cbar]');
  var chapOn = 0;
  function chapSet(i) {
    chapOn = i;
    chaps.forEach(function (c, j) { c.classList.toggle('is-on', j === i); });
    cbs.forEach(function (b, j) { b.classList.toggle('is-on', j === i); if (j === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    cvs.forEach(function (v, j) { v.classList.toggle('is-on', j === i); });
    if (cbar) cbar.style.transform = 'scaleY(' + ((i + 1) / chaps.length).toFixed(4) + ')';
  }
  function chapScan() {
    var mid = window.innerHeight * .5, a = 0;
    chaps.forEach(function (c, j) { if (c.getBoundingClientRect().top < mid) a = j; });
    if (a !== chapOn) chapSet(a);
  }
  cbs.forEach(function (b, j) {
    on(b, 'click', function () {
      var c = chaps[j], y = c.getBoundingClientRect().top + window.pageYOffset - window.innerHeight * .3;
      window.scrollTo({ top: y, behavior: mqReduce.matches ? 'auto' : 'smooth' });
      chapSet(j);
    });
  });
  if (ST) {
    chaps.forEach(function (c, j) {
      off.push((function (t) { return function () { t.kill(); }; })(ST.create({ trigger: c, start: 'top 50%', end: 'bottom 50%', refreshPriority: -1, onToggle: function (s) { if (s.isActive) chapSet(j); } })));
    });
  } else {
    on(window, 'scroll', chapScan, { passive: true });
  }
  chapSet(0);

  /* ---------------------------------------------------------------- 05 annotation lines (desktop) */
  var psvg = $('[data-rbq-psvg]'), pls = $$('[data-rbq-pl]'), pdots = $$('[data-rbq-dot]'), pdets = $$('[data-rbq-det]'), pgrid = $('[data-rbq-prod]');
  function linesLayout() {
    if (!psvg || window.innerWidth < 1024) return;
    var g = pgrid.getBoundingClientRect();
    psvg.setAttribute('viewBox', '0 0 ' + g.width.toFixed(1) + ' ' + g.height.toFixed(1));
    pls.forEach(function (p, i) {
      var d = pdots[i].getBoundingClientRect(), n = $('.rbq-det__n', pdets[i]).getBoundingClientRect();
      var x1 = d.right - g.left + 2, y1 = d.top + d.height / 2 - g.top;
      var x2 = n.left - g.left - 10, y2 = n.top + n.height / 2 - g.top;
      var fr = $('[data-rbq-pimg]').getBoundingClientRect().right - g.left, cl = $('.rbq-prod__copy').getBoundingClientRect().left - g.left;
      var xm = fr + (cl - fr) * (.3 + i * .18);
      p.setAttribute('d', 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' H' + xm.toFixed(1) + ' V' + y2.toFixed(1) + ' H' + x2.toFixed(1));
    });
  }
  on(window, 'resize', linesLayout);
  linesLayout();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { linesLayout(); if (ST) ST.refresh(); });
  on(window, 'load', function () { linesLayout(); req(); });

  /* ---------------------------------------------------------------- GSAP choreography */
  var mm = null, sAct = $('[data-rbq-scroll]');
  if (!live) {
    if (sAct) sAct.classList.add('is-active');
  } else {
    G.registerPlugin(ST);
    mm = G.matchMedia();
    mm.add({ desk: '(min-width: 1024px)', tall: '(min-height: 700px)', mob: '(max-width: 1023px)', motion: '(prefers-reduced-motion: no-preference)' }, function (ctx) {
      var c = ctx.conditions;
      if (!c.motion) { if (sAct) sAct.classList.add('is-active'); return; }
      var desk = c.desk, E = 'power3.out', IO = 'power2.inOut';
      R.classList.toggle('rbq--desk', desk);

      /* A — editorial headline choreography: masked lines, once */
      $$('[data-rbq-lines]').forEach(function (h) {
        G.fromTo($$('.rbq-ln > span', h), { yPercent: 105 }, { yPercent: 0, duration: desk ? .8 : .6, stagger: .08, ease: E,
          scrollTrigger: { trigger: h, start: 'top 88%', once: true, refreshPriority: -1 } });
      });

      /* 01 hero */
      var hk = $('[data-rbq-hk]'), hl = $$('[data-rbq-h1] .rbq-ln > span'), hi = $('[data-rbq-himg]'), ul = $('[data-rbq-uline]'), hf = $$('[data-rbq-hf]');
      var htl = G.timeline({ defaults: { ease: E }, onComplete: function () { if (sAct) sAct.classList.add('is-active'); } });
      htl.fromTo(hk, { clipPath: 'inset(0 100% 0 0)', x: -6 }, { clipPath: 'inset(0 0% 0 0)', x: 0, duration: .6 }, 0)
        .fromTo(hl, { yPercent: 105 }, { yPercent: 0, duration: .8, stagger: .09 }, .15)
        .fromTo(hi, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: desk ? 1 : .8, ease: IO }, .25)
        .fromTo($('img', hi), { scale: 1.04 }, { scale: 1, duration: 1.3, ease: 'power2.out' }, .25)
        .fromTo(ul, { scaleX: 0 }, { scaleX: 1, duration: .6, ease: IO }, .8)
        .fromTo(hf, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: .55, stagger: .07 }, .7);

      /* 02 brand: split editorial reveal */
      var b1 = $('[data-rbq-b1]'), b2 = $('[data-rbq-b2]'), bd = $('[data-rbq-bdiv]'), b3 = $('[data-rbq-b3]');
      var btl = G.timeline({ defaults: { ease: 'none' } });
      btl.fromTo(b1, { clipPath: 'inset(0 100% 0 0)', x: -24 }, { clipPath: 'inset(0 0% 0 0)', x: 0, duration: 1 }, 0)
        .fromTo(b2, { autoAlpha: 0, x: 24 }, { autoAlpha: 1, x: 0, duration: 1 }, .2)
        .fromTo(bd, { scaleY: 0 }, { scaleY: 1, duration: 1 }, .35)
        .fromTo(b3, { clipPath: 'inset(100% 0 0 0)', y: 16 }, { clipPath: 'inset(0% 0 0 0)', y: 0, duration: 1 }, .9);
      if (desk) ST.create({ trigger: '[data-rbq-brand]', start: 'top 85%', end: 'top 40%', scrub: .6, animation: btl });
      else { btl.pause(0); btl.duration(1.6); ST.create({ trigger: '[data-rbq-brand]', start: 'top 80%', once: true, onEnter: function () { btl.play(); } }); }

      /* 03 problem: the one pinned sequence (desktop, tall enough), otherwise per-row */
      var rows = $$('[data-rbq-row]');
      var rowIn = function (tl, r, t) {
        tl.fromTo($('.rbq-row__n', r), { color: '#C9C9CE' }, { color: '#151515', duration: .5 }, t)
          .fromTo($('.rbq-row__t', r), { x: -14, autoAlpha: .4 }, { x: 0, autoAlpha: 1, duration: .5, ease: E }, t)
          .fromTo($('.rbq-row__d', r), { clipPath: 'inset(0 0 100% 0)', y: 6 }, { clipPath: 'inset(0 0 0% 0)', y: 0, duration: .6, ease: E }, t + .1)
          .fromTo($('.rbq-row__mk', r), { scale: 0 }, { scale: 1, duration: .3 }, t + .2)
          .fromTo($('.rbq-row__rule', r), { scaleX: 0, '--rbq-rl': 0 }, { scaleX: 1, '--rbq-rl': 1, duration: .7, ease: IO }, t);
      };
      var rowOut = function (tl, r, t) {
        tl.to($('.rbq-row__n', r), { color: '#B5B5B5', duration: .4 }, t)
          .to([$('.rbq-row__t', r), $('.rbq-row__d', r)], { autoAlpha: .42, duration: .4 }, t)
          .to($('.rbq-row__mk', r), { scale: 0, duration: .3 }, t)
          .to($('.rbq-row__rule', r), { '--rbq-rl': 0, duration: .3 }, t);
      };
      if (desk && c.tall) {
        var sec = $('[data-rbq-prob]');
        var ptl = G.timeline({ defaults: { ease: 'none' } });
        rows.forEach(function (r) { G.set($('.rbq-row__n', r), { color: '#C9C9CE' }); });
        rows.forEach(function (r, i) {
          var t = i * 1.2;
          if (i) rowOut(ptl, rows[i - 1], t);
          rowIn(ptl, r, t);
        });
        ptl.to({}, { duration: .5 });
        ST.create({ trigger: sec, start: 'top top', end: '+=170%', pin: true, anticipatePin: 1 });
        ST.create({ trigger: sec, start: 'top 55%', end: function () { return '+=' + Math.round(window.innerHeight * 2.25); }, scrub: .5, animation: ptl });
      } else {
        rows.forEach(function (r) {
          var tl = G.timeline({ paused: true });
          rowIn(tl, r, 0);
          ST.create({ trigger: r, start: 'top 85%', once: true, onEnter: function () { tl.play(); } });
        });
      }

      /* 04 contact sheet: short horizontal move + assembly */
      var shots = $$('[data-rbq-shot]');
      var stl = G.timeline({ defaults: { ease: 'none' } });
      if (desk) {
        stl.fromTo('[data-rbq-track]', { x: '6vw' }, { x: 0, duration: 2.2, ease: 'power1.out' }, 0)
          .fromTo($('[data-rbq-shot-img]', shots[0]), { clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)', duration: .9 }, 0)
          .fromTo($('[data-rbq-shot-img]', shots[1]), { clipPath: 'inset(100% 0 0 0)', y: 40 }, { clipPath: 'inset(0% 0 0 0)', y: 0, duration: .9 }, .45)
          .fromTo($('[data-rbq-shot-img]', shots[2]), { clipPath: 'inset(0 100% 0 0)', x: 36 }, { clipPath: 'inset(0 0% 0 0)', x: 0, duration: .9 }, .9)
          .fromTo($$('[data-rbq-shot-cap] > :not(.rbq-shot__line)'), { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: .4, stagger: .05 }, 1.2)
          .fromTo($$('[data-rbq-shot-line]'), { scaleX: 0 }, { scaleX: 1, duration: .5, stagger: .25 }, 1.3);
        ST.create({ trigger: '[data-rbq-sheet]', start: 'top 88%', end: 'top 30%', scrub: .6, animation: stl });
      } else {
        stl.fromTo($$('[data-rbq-shot-img]'), { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: .7, stagger: .12, ease: E }, 0)
          .fromTo($$('[data-rbq-shot-line]'), { scaleX: 0 }, { scaleX: 1, duration: .5, stagger: .12, ease: E }, .4);
        stl.pause(0);
        ST.create({ trigger: '[data-rbq-sheet]', start: 'top 85%', once: true, onEnter: function () { stl.play(); } });
      }

      /* 05 product detail sequence */
      var pimg = $('[data-rbq-pimg]'), ptag = $('[data-rbq-ptag]');
      var qtl = G.timeline({ defaults: { ease: 'none' } });
      qtl.fromTo(pimg, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1 }, 0)
        .fromTo(ptag, { autoAlpha: 0, y: -6 }, { autoAlpha: 1, y: 0, duration: .4 }, .8)
        .fromTo(pdots, { scale: 0 }, { scale: 1, duration: .3, stagger: .6 }, 1.1);
      pdets.forEach(function (d, i) {
        var t = 1.1 + i * .6;
        if (desk) qtl.fromTo(pls[i], { strokeDasharray: '0 1', autoAlpha: 1 }, { strokeDasharray: '1 0', duration: .45 }, t);
        qtl.fromTo(d, { autoAlpha: 0, x: 12 }, { autoAlpha: 1, x: 0, duration: .4 }, t + .2);
        if (i && desk) qtl.to(pls[i - 1], { autoAlpha: .3, duration: .3 }, t);
      });
      if (desk) { qtl.to(pls[pls.length - 1], { autoAlpha: 1, duration: .01 }); ST.create({ trigger: '[data-rbq-prod]', start: 'top 75%', end: 'top 15%', scrub: .6, animation: qtl, onRefresh: linesLayout }); }
      else { qtl.pause(0); qtl.duration(2.2); ST.create({ trigger: '[data-rbq-prod]', start: 'top 75%', once: true, onEnter: function () { qtl.play(); } }); }

      /* 07 proof: precision reveal, once */
      var cols = $$('[data-rbq-pcol]'), ois = $$('[data-rbq-oi]');
      var otl = G.timeline({ paused: true, defaults: { ease: E } });
      otl.fromTo(cols, { autoAlpha: 0, y: desk ? 16 : 10 }, { autoAlpha: 1, y: 0, duration: .7, stagger: .12 }, 0)
        .fromTo('[data-rbq-pimg2]', { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: .9, ease: IO }, .15)
        .fromTo($$('[data-rbq-ph]'), { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: .5, stagger: .12 }, .35)
        .fromTo('[data-rbq-out]', { y: 8 }, { y: 0, duration: .6 }, .3)
        .fromTo($$('.rbq-out__dot'), { scale: 0 }, { scale: 1, duration: .35, stagger: .18, ease: 'back.out(2)' }, .7)
        .fromTo('[data-rbq-strip]', { clipPath: 'inset(0 100% 0 0 round 14px)' }, { clipPath: 'inset(0 0% 0 0 round 14px)', duration: .9, ease: IO }, .8)
        .call(function () { if (ois.length) ois[ois.length - 1].classList.add('is-final'); }, null, 1.5);
      ois.forEach(function (o) { o.classList.remove('is-final'); });
      ST.create({ trigger: '[data-rbq-proof]', start: 'top 72%', once: true, onEnter: function () { otl.play(); } });

      /* 08 voice + close */
      var vtl = G.timeline({ paused: true, defaults: { ease: E } });
      vtl.fromTo('[data-rbq-qm]', { scale: .6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: .5 }, 0)
        .fromTo($$('[data-rbq-q]'), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: .7, stagger: .15 }, .1)
        .fromTo('[data-rbq-vimg] .rbq-frame', { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: .9, ease: IO }, .2);
      ST.create({ trigger: '[data-rbq-voice]', start: 'top 75%', once: true, onEnter: function () { vtl.play(); } });
      var ntl = G.fromTo($$('[data-rbq-na]'), { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: .6, stagger: .08, ease: E, paused: true });
      ST.create({ trigger: '[data-rbq-close]', start: 'top 80%', once: true, onEnter: function () { ntl.play(); } });

      return function () { R.classList.remove('rbq--desk'); if (ois.length) ois[ois.length - 1].classList.add('is-final'); };
    });
    if (document.readyState === 'complete') ST.refresh(); else on(window, 'load', function () { ST.refresh(); });
  }
  // final state of the proof marker when nothing animates it
  if (!live) { var oi = $$('[data-rbq-oi]'); if (oi.length) oi[oi.length - 1].classList.add('is-final'); }

  window.RBOrganicsCaseStudy = {
    destroy: function () {
      if (mm) mm.revert();
      off.forEach(function (f) { f(); });
      off = [];
      R.classList.remove('rbq--live', 'rbq--desk', 'rbq--pre');
      R.__rbq = false;
    }
  };
})();
