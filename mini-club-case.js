/* MiniKlub case study (v3). Plain JavaScript, no libraries.
   Root classes (set before first paint by the inline script, re-evaluated on resize):
   mk-case--js      the script runs
   mk-case--motion  the visitor allows motion
   mk-case--pin     motion + wider than 900px + at least 560px tall: pinned scenes run on scroll
   Without JavaScript, or with reduced motion, every section is a complete static layout. */
(function () {
  'use strict';
  var root = document.getElementById('mk-case');
  if (!root) return;
  var $ = function (s, el) { return (el || root).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); };
  var FD = {};
  try { FD = JSON.parse(document.getElementById('mk-case-fd').textContent); } catch (e) { FD = {}; }
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var MOTION = !mq.matches, PIN = false;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var smooth = function (a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  var rupee = function (n) { return '₹' + n.toLocaleString('en-IN'); };

  function setMode() {
    MOTION = !mq.matches;
    var pin = MOTION && window.innerWidth > 900 && window.innerHeight >= 560;
    root.classList.toggle('mk-case--motion', MOTION);
    if (pin !== PIN) {
      PIN = pin;
      root.classList.toggle('mk-case--pin', PIN);
      $$('[data-mk-pin]').forEach(function (s) { s.classList.toggle('is-film', PIN); });
      if (!PIN) clearFilm();
    }
  }
  function clearFilm() {
    ['--hp', '--ht', '--cx', '--cp', '--gp', '--par', '--tk'].forEach(function (v) { $$('[style]').forEach(function (el) { el.style.removeProperty(v); }); });
    var en = $('.mk-case-en');
    if (en) { en.style.removeProperty('--ee'); en.classList.remove('is-focus'); }
    $$('.mk-case-en__ly').forEach(function (l) { l.classList.remove('is-on'); });
  }

  /* ---------------- reveals ---------------- */
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      if (e.target.classList.contains('mk-case-dark')) e.target.classList.add('is-hemmed');
      if (e.target._mkIn) e.target._mkIn();
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 }) : null;
  function watch(el, fn) { if (!el) return; el._mkIn = fn || null; if (io) io.observe(el); else { el.classList.add('is-in'); if (fn) fn(); } }
  $$('[data-mk-rv], .mk-case-h2, .mk-case-dark, .mk-case-gl__grid').forEach(function (el) { watch(el); });

  /* ---------------- 01 hero: the folding garment ---------------- */
  var hero = $('.mk-case-hero'), foldBox = $('[data-mk-fold]'), fold = null, foldT = 0, heroVisible = true, autoRun = null;
  function startFold() {
    if (!foldBox || !window.MKFold || !FD.fold) return;
    var cv = $('.mk-case-hero__cv', foldBox);
    fold = window.MKFold(cv, FD.fold.front, FD.fold.back, FD.fold.aspect);
    if (!fold) return;
    fold.view(0.1, -0.05);
    fold.set(MOTION ? 0 : 1); foldT = MOTION ? 0 : 1;
    fold.load(function () { foldBox.classList.add('is-gl'); frame(); });
    if ('ResizeObserver' in window) new ResizeObserver(function () { fold.resize(); }).observe(cv);
  }
  function setFold(t) { foldT = t; if (hero) hero.style.setProperty('--ht', t.toFixed(4)); if (fold) fold.set(t); }
  /* without pinning, the garment unfolds by itself once it is on screen */
  function autoUnfold() {
    if (PIN || !MOTION) { if (!MOTION) setFold(1); return; }
    if (autoRun) return;
    var t0 = performance.now() + 500;
    autoRun = function (now) {
      var k = clamp((now - t0) / 2600, 0, 1);
      setFold(k < 0 ? 0 : 1 - Math.pow(1 - k, 3));
      if (k < 1 && !PIN) requestAnimationFrame(autoRun); else autoRun = null;
    };
    requestAnimationFrame(autoRun);
  }
  if (hero) {
    requestAnimationFrame(function () { hero.classList.add('is-in'); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { heroVisible = es[0].isIntersecting; if (heroVisible && !PIN) autoUnfold(); }).observe(hero);
  }
  /* a slow, slight sway while the hero is on screen */
  var swayOn = false;
  function sway(now) {
    if (!fold || !MOTION || !heroVisible) { swayOn = false; return; }
    fold.view(0.1 + 0.03 * Math.sin(now / 2300), -0.05 + 0.07 * Math.sin(now / 3100));
    requestAnimationFrame(sway);
  }
  function kickSway() { if (!swayOn && fold && MOTION) { swayOn = true; requestAnimationFrame(sway); } }

  /* ---------------- scroll film ---------------- */
  function prog(sec) {
    var r = sec.getBoundingClientRect(), len = sec.offsetHeight - window.innerHeight;
    return len > 0 ? clamp(-r.top / len, 0, 1) : 0;
  }
  var ch = $('.mk-case-ch'), track = $('[data-mk-track]'), chItems = $$('.mk-case-ch__it'), chCur = $('[data-mk-chcur]');
  var en = $('.mk-case-en'), layers = $$('.mk-case-en__ly'), layerBtns = $$('[data-mk-layer]');
  var gr = $('.mk-case-gr'), mocks = $$('[data-mk-mock]'), gBtns = $$('[data-mk-gstage]'), gPath = $('.mk-case-gr__path'), gPt = $('.mk-case-gr__pt');
  var gLen = gPath && gPath.getTotalLength ? gPath.getTotalLength() : 0;
  var tick = $('[data-mk-tick]'), pars = $$('[data-mk-par]');
  var gStage = 0, enLayer = -1;

  function setLayer(i, focus) {
    enLayer = i;
    layers.forEach(function (l, k) { l.classList.toggle('is-on', k === i); });
    layerBtns.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
    if (en) en.classList.toggle('is-focus', !!focus && i >= 0);
  }
  function setStage(i) {
    gStage = i;
    mocks.forEach(function (m, k) { m.classList.toggle('is-on', k === i); });
    $$('[data-mk-node]').forEach(function (m, k) { m.classList.toggle('is-on', k === i); });
    gBtns.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
  }

  function frame() {
    var vh = window.innerHeight;
    if (PIN) {
      if (hero) {
        var hp = prog(hero);
        hero.style.setProperty('--hp', hp.toFixed(4));
        setFold(smooth(0.04, 0.72, hp));
      }
      if (ch && track) {
        var cp = prog(ch), q = clamp((cp - 0.03) / 0.94, 0, 1), dist = track.scrollWidth - window.innerWidth;
        ch.style.setProperty('--cx', (-dist * q).toFixed(1));
        ch.style.setProperty('--cp', q.toFixed(4));
        var best = 0, bd = 1e9, mid = window.innerWidth * 0.5;
        chItems.forEach(function (it, k) { var r = it.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = k; } });
        var any = q > 0.12;
        chItems.forEach(function (it, k) { it.classList.toggle('is-on', any && k === best); });
        if (chCur) chCur.textContent = '0' + (best + 1);
      }
      if (en) {
        var ep = prog(en), ee = smooth(0.03, 0.22, ep);
        en.style.setProperty('--ee', ee.toFixed(4));
        en.classList.toggle('is-exploded', ee > 0.5);
        var li = ep < 0.25 ? -1 : (ep > 0.94 ? -1 : Math.min(5, Math.floor((ep - 0.25) / 0.66 * 6)));
        if (li !== enLayer) setLayer(li, true);
      }
      if (gr) {
        var gp = clamp((prog(gr) - 0.04) / 0.9, 0, 1);
        gr.style.setProperty('--gp', gp.toFixed(4));
        if (gPt && gLen) { var pt = gPath.getPointAtLength(gp * gLen); gPt.setAttribute('cx', pt.x.toFixed(1)); gPt.setAttribute('cy', pt.y.toFixed(1)); }
        var gi = Math.min(3, Math.floor(gp * 4));
        if (gi !== gStage) setStage(gi);
      }
      pars.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        el.style.setProperty('--par', ((r.top + r.height / 2 - vh / 2) * parseFloat(el.getAttribute('data-mk-par'))).toFixed(1));
      });
    }
    if (tick && MOTION) {
      var tr = tick.getBoundingClientRect();
      if (tr.bottom > -50 && tr.top < vh + 50) {
        var half = tick.scrollWidth / 2;
        tick.style.setProperty('--tk', (-(((vh - tr.top) * 0.45) % half + half) % half).toFixed(1));
      }
    }
  }
  var pend = false;
  function onScroll() { if (!pend) { pend = true; requestAnimationFrame(function () { pend = false; frame(); kickSway(); }); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { setMode(); onScroll(); });
  if (mq.addEventListener) mq.addEventListener('change', function () { setMode(); if (!MOTION) { setFold(1); finishCounts(); lightAll(); } onScroll(); });

  function scrollToProgress(sec, p) {
    var top = sec.getBoundingClientRect().top + window.pageYOffset, len = sec.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + len * p, behavior: MOTION ? 'smooth' : 'auto' });
  }
  layerBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var i = +b.getAttribute('data-mk-layer');
      if (PIN) scrollToProgress(en, 0.25 + (i + 0.5) / 6 * 0.66);
      else setLayer(enLayer === i ? -1 : i, true);
    });
  });
  gBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var i = +b.getAttribute('data-mk-gstage');
      if (PIN) { scrollToProgress(gr, 0.04 + (i + 0.5) / 4 * 0.9); return; }
      setStage(i);
      var m = mocks[i], wrap = $('[data-mk-gstage-wrap]');
      if (m && wrap) wrap.scrollTo({ left: m.offsetLeft - (wrap.clientWidth - m.offsetWidth) / 2, behavior: MOTION ? 'smooth' : 'auto' });
    });
  });
  var gWrap = $('[data-mk-gstage-wrap]');
  if (gWrap) gWrap.addEventListener('scroll', function () {
    if (PIN) return;
    var c = gWrap.scrollLeft + gWrap.clientWidth / 2, best = 0, bd = 1e9;
    mocks.forEach(function (m, k) { var d = Math.abs(m.offsetLeft + m.offsetWidth / 2 - c); if (d < bd) { bd = d; best = k; } });
    if (best !== gStage) setStage(best);
  }, { passive: true });
  setStage(0);

  /* ---------------- 04 the shopping journey ---------------- */
  var ex = $('[data-mk-ex]');
  if (ex) {
    var tabs = $$('[data-mk-step]', ex), screens = $$('[data-mk-sc]', ex), bag = {}, size = null;
    var bagN = $('[data-mk-bagn]', ex), bagList = $('[data-mk-bag]', ex), bagEmpty = $('[data-mk-bagempty]', ex), bagSum = $('[data-mk-bagsum]', ex);
    var go = function (k, focusTab) {
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-mk-step') === k;
        t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
        if (on && focusTab) t.focus();
        if (on && t.scrollIntoView && window.innerWidth <= 900) { var s = t.parentNode.parentNode; s.scrollTo({ left: t.parentNode.offsetLeft - 20, behavior: MOTION ? 'smooth' : 'auto' }); }
      });
      screens.forEach(function (s) { s.hidden = s.getAttribute('data-mk-sc') !== k; });
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { go(t.getAttribute('data-mk-step')); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return; e.preventDefault();
        go(tabs[(i + d + tabs.length) % tabs.length].getAttribute('data-mk-step'), true);
      });
    });
    /* discover: filters and opening the product */
    var fls = $$('[data-mk-filter]', ex), cards = $$('.mk-case-ui__card', ex);
    fls.forEach(function (f) {
      f.addEventListener('click', function () {
        var k = f.getAttribute('data-mk-filter');
        fls.forEach(function (x) { x.setAttribute('aria-checked', x === f ? 'true' : 'false'); });
        cards.forEach(function (c) { c.hidden = !(k === 'all' || c.getAttribute('data-mk-f') === k); });
      });
    });
    $$('[data-mk-open]', ex).forEach(function (b) { b.addEventListener('click', function () { go('understand'); }); });
    /* understand: views, sizes, size guide, add */
    var views = $$('[data-mk-view]', ex), thumbs = $$('[data-mk-thumb]', ex);
    thumbs.forEach(function (t) {
      t.addEventListener('click', function () {
        var k = t.getAttribute('data-mk-thumb');
        thumbs.forEach(function (x) { x.setAttribute('aria-checked', x === t ? 'true' : 'false'); });
        views.forEach(function (v) { v.classList.toggle('is-on', v.getAttribute('data-mk-view') === k); });
      });
    });
    var chipsEl = $$('[data-mk-size]', ex), fit = $('[data-mk-fit]', ex), add = $('[data-mk-add]', ex);
    chipsEl.forEach(function (c) {
      c.addEventListener('click', function () {
        size = c.getAttribute('data-mk-size');
        chipsEl.forEach(function (x) { x.setAttribute('aria-checked', x === c ? 'true' : 'false'); });
        var m = (FD.sizes || {})[size];
        fit.textContent = m ? size + ': half chest ' + m[0] + ' cm, half hip ' + m[1] + ' cm, full length ' + m[2] + ' cm.' : size + ': MiniKlub’s published chart starts at NB, so no measurements are shown for this size.';
        add.disabled = false; add.textContent = 'Add to bag · ' + size;
      });
    });
    var dlg = $('[data-mk-dlg]', ex);
    $('[data-mk-guide]', ex).addEventListener('click', function () { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); });
    $('[data-mk-close]', ex).addEventListener('click', function () { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg && dlg.close) dlg.close(); });
    function put(k, label, n) {
      var id = k + (label ? '|' + label : '');
      if (!bag[id]) bag[id] = { k: k, label: label, n: 0 };
      bag[id].n += n || 1;
      renderBag();
      bagN.classList.remove('is-bump'); void bagN.offsetWidth; bagN.classList.add('is-bump');
    }
    function renderBag() {
      var total = 0, count = 0;
      bagList.textContent = '';
      Object.keys(bag).forEach(function (id) {
        var it = bag[id], p = FD.products[it.k];
        if (!it.n) { delete bag[id]; return; }
        total += p.p * it.n; count += it.n;
        var li = document.createElement('li'); li.className = 'mk-case-bg__it';
        var im = document.createElement('img'); im.className = 'mk-case-bg__im'; im.src = p.img; im.alt = ''; im.width = 64; im.height = 64;
        var mid = document.createElement('div');
        var t = document.createElement('p'); t.className = 'mk-case-bg__t'; t.textContent = p.t + (it.label ? ' · ' + it.label : '');
        var q = document.createElement('div'); q.className = 'mk-case-bg__q';
        var minus = document.createElement('button'); minus.type = 'button'; minus.className = 'mk-case-bg__qb'; minus.textContent = '−'; minus.setAttribute('aria-label', 'One fewer: ' + p.t);
        var qn = document.createElement('span'); qn.textContent = 'Qty ' + it.n;
        var plus = document.createElement('button'); plus.type = 'button'; plus.className = 'mk-case-bg__qb'; plus.textContent = '+'; plus.setAttribute('aria-label', 'One more: ' + p.t);
        minus.addEventListener('click', function () { it.n -= 1; renderBag(); });
        plus.addEventListener('click', function () { it.n += 1; renderBag(); });
        q.appendChild(minus); q.appendChild(qn); q.appendChild(plus);
        mid.appendChild(t); mid.appendChild(q);
        var pr = document.createElement('p'); pr.className = 'mk-case-bg__p'; pr.textContent = rupee(p.p * it.n);
        li.appendChild(im); li.appendChild(mid); li.appendChild(pr); bagList.appendChild(li);
      });
      bagN.textContent = count; bagSum.textContent = rupee(total); bagEmpty.hidden = count > 0;
    }
    add.addEventListener('click', function () { if (!size) return; put('romper', size); go('set'); });
    /* complete the set */
    var setItems = $$('[data-mk-setitem]', ex), setN = $('[data-mk-setn]', ex), setSum = $('[data-mk-setsum]', ex);
    function setTotals() {
      var n = 1, sum = FD.products.romper.p;
      setItems.forEach(function (c) { if (c.checked) { n++; sum += FD.products[c.getAttribute('data-mk-setitem')].p; } });
      setN.textContent = n; setSum.textContent = rupee(sum);
    }
    setItems.forEach(function (c) { c.addEventListener('change', setTotals); });
    $('[data-mk-addset]', ex).addEventListener('click', function () {
      var hasRomper = Object.keys(bag).some(function (id) { return bag[id].k === 'romper'; });
      if (!hasRomper) put('romper', size);
      setItems.forEach(function (c) { if (c.checked) put(c.getAttribute('data-mk-setitem')); });
      go('bag');
    });
    $('[data-mk-gobag]', ex).addEventListener('click', function () { go('bag'); });
    setTotals(); renderBag();
  }

  /* ---------------- 07 markets ---------------- */
  var mBtns = $$('[data-mk-market]'), sf = $('.mk-case-sf');
  function setMarket(k) {
    var m = (FD.markets || {})[k]; if (!m) return;
    mBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-mk-market') === k ? 'true' : 'false'); });
    $$('[data-mk-route]').forEach(function (r) { r.classList.toggle('is-on', r.getAttribute('data-mk-route') === k); });
    $$('[data-mk-mark]').forEach(function (r) { r.classList.toggle('is-on', r.getAttribute('data-mk-mark') === k); });
    [['[data-mk-sfm]', m.n], ['[data-mk-sfm2]', m.n], ['[data-mk-sfc]', m.code], ['[data-mk-sfc2]', m.code], ['[data-mk-sfs]', m.sym]].forEach(function (a) { var el = $(a[0]); if (el) el.textContent = a[1]; });
    if (sf) { sf.classList.remove('is-swap'); void sf.offsetWidth; sf.classList.add('is-swap'); }
  }
  mBtns.forEach(function (b) { b.addEventListener('click', function () { setMarket(b.getAttribute('data-mk-market')); }); });
  /* once the routes are drawn, the markets step through by themselves until the visitor picks one */
  var gl = $('.mk-case-gl__grid'), mTimer = null;
  if (gl) {
    gl._mkIn = function () {
      if (!MOTION) return;
      var order = ['ae', 'sg', 'us', 'in'], k = 0;
      mTimer = setInterval(function () { setMarket(order[k++]); if (k >= order.length) clearInterval(mTimer); }, 2000);
    };
    mBtns.forEach(function (b) { b.addEventListener('click', function () { if (mTimer) clearInterval(mTimer); }); });
  }
  setMarket('in');

  /* ---------------- 08 results ---------------- */
  var counts = $$('[data-mk-count]');
  function fmt(el, v) {
    var f = el.getAttribute('data-mk-fmt');
    if (f === 'cr') return '₹' + v.toFixed(2) + ' Cr';
    if (f === 'x') return v.toFixed(1) + 'x';
    return Math.round(v).toLocaleString('en-IN');
  }
  function finishCounts() { counts.forEach(function (el) { el.textContent = fmt(el, parseFloat(el.getAttribute('data-mk-count'))); }); var r = $('.mk-case-rs'); if (r) r.classList.add('is-run'); }
  var rs = $('.mk-case-rs');
  if (rs) {
    var runCounts = function () {
      rs.classList.add('is-run');
      if (!MOTION) { finishCounts(); return; }
      var t0 = performance.now();
      counts.forEach(function (el) { el.textContent = fmt(el, parseFloat(el.getAttribute('data-mk-from'))); });
      (function step(now) {
        var k = clamp((now - t0) / 2000, 0, 1), e = 1 - Math.pow(1 - k, 3);
        counts.forEach(function (el) {
          var a = parseFloat(el.getAttribute('data-mk-from')), b = parseFloat(el.getAttribute('data-mk-count'));
          el.textContent = k >= 1 ? fmt(el, b) : fmt(el, a + (b - a) * e);
        });
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    };
    if ('IntersectionObserver' in window) {
      var rio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { rio.disconnect(); runCounts(); } }, { threshold: 0.25 });
      rio.observe($('.mk-case-rs__rev') || rs);
    } else finishCounts();
  }

  /* ---------------- 09 the quote, word by word ---------------- */
  var words = $$('.mk-case-vo__w');
  function lightAll() { words.forEach(function (w) { w.classList.add('is-lit'); }); }
  var bq = $('[data-mk-quote]');
  if (bq) watch(bq, function () {
    if (!MOTION) { lightAll(); return; }
    words.forEach(function (w, i) { setTimeout(function () { w.classList.add('is-lit'); }, 200 + i * 70); });
  });

  setMode();
  startFold();
  if (!MOTION) setFold(1);
  frame();
})();
