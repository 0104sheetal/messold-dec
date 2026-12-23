/* PowerSutra case study (v8, "The Architecture of Power"): behaviour. Scoped to #ps-case; no libraries.
   Modules: modes, scroll driver, reveals, hero mirror, opening frames, fit problem, made-to-measure demo,
   product-page layers, system map, growth tape, strategy moments, quote, videos.
   Without JS the page is a complete static document; with reduced motion every state is shown at rest,
   nothing autoplays and nothing moves with the scroll. Nothing pins: sticky columns are plain CSS. */
(function () {
  'use strict';
  var root = document.getElementById('ps-case');
  if (!root) { return; }
  var $ = function (s, c) { return (c || root).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || root).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var mq = function (q) { return window.matchMedia ? window.matchMedia(q) : { matches: false }; };
  var reduce = mq('(prefers-reduced-motion: reduce)');
  var wideQ = mq('(min-width: 992px)');
  var motion = function () { return !reduce.matches; };
  var vh = function () { return window.innerHeight || document.documentElement.clientHeight; };
  var HAS_IO = 'IntersectionObserver' in window;
  function onChange(q, fn) { if (q.addEventListener) { q.addEventListener('change', fn); } else if (q.addListener) { q.addListener(fn); } }

  /* ------------------------------------------------------------ modes */
  function modes() { root.classList.toggle('ps-case--motion', motion()); }
  modes();
  function measureHeader() { /* the shared header is sticky; sticky columns sit below it */
    var h = document.querySelector('#ms-hdr-unique-app-root > *');
    var px = h ? Math.round(h.getBoundingClientRect().height) : 0;
    if (px > 20 && px < 200) { root.style.setProperty('--ps-hdr', px + 'px'); }
  }

  /* ------------------------------------------------------------ helpers */
  function viewP(el, a, b) { /* progress while the element's top travels from a·vh to b·vh */
    var r = el.getBoundingClientRect(), h = vh();
    return clamp((a * h - r.top) / ((a - b) * h), 0, 1);
  }
  function onView(els, fn, opts) {
    if (!els.length) { return; }
    if (!HAS_IO) { els.forEach(function (el) { fn(el, true); }); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { fn(e.target, e.isIntersecting, io); }); }, opts || { threshold: 0.2 });
    els.forEach(function (el) { io.observe(el); });
  }
  function nearestToMiddle(items) { /* the item whose box is closest to the middle of the viewport */
    var mid = vh() * 0.5, best = 0, bd = Infinity;
    items.forEach(function (el, i) { var r = el.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - mid); if (d < bd) { bd = d; best = i; } });
    return best;
  }

  /* ------------------------------------------------------------ scroll driver */
  var ticks = [], queued = false;
  function frame() { queued = false; ticks.forEach(function (f) { f(); }); }
  function request() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', function () { measureHeader(); request(); }, { passive: true });
  onChange(wideQ, request);
  onChange(reduce, function () { modes(); revealAll(); request(); });

  /* ------------------------------------------------------------ reveals */
  var REVEAL = '[data-ps-mask], [data-ps-slide], [data-ps-roas], [data-ps-tilt]';
  function revealAll() { if (!motion()) { $$(REVEAL).forEach(function (el) { el.classList.add('is-in'); }); } }
  revealAll();
  onView($$(REVEAL), function (el, on, io) { if (on) { el.classList.add('is-in'); if (io) { io.unobserve(el); } } }, { threshold: 0.2, rootMargin: '0px 0px -6% 0px' });

  /* ------------------------------------------------------------ 01 hero: the mirror's side panes open flat as the page moves on */
  var hero = $('.ps-case-hero'), mirror = $('[data-ps-mirror]');
  if (hero) { requestAnimationFrame(function () { requestAnimationFrame(function () { hero.classList.add('is-played'); }); }); }
  if (mirror) {
    ticks.push(function () {
      var r = hero.getBoundingClientRect();
      var p = motion() ? clamp(-r.top / (r.height * 0.7), 0, 1) : 0;
      mirror.style.setProperty('--ps-p', p.toFixed(3));
    });
  }

  /* ------------------------------------------------------------ opening frames */
  $$('[data-ps-open]').forEach(function (el) {
    ticks.push(function () { el.style.setProperty('--ps-o', motion() ? viewP(el, 1.02, 0.4).toFixed(3) : '1'); });
  });

  /* ------------------------------------------------------------ videos: source set near view; loop muted while visible */
  var vids = $$('video[data-ps-video]');
  vids.forEach(function (v) { v.muted = true; if (!motion() && !v.hasAttribute('controls')) { v.setAttribute('controls', ''); } });
  function loadVideo(v) { if (!v.getAttribute('src') && v.dataset.psSrc) { v.src = v.dataset.psSrc; } }
  onView(vids.filter(function (v) { return !v.closest('[data-ps-guide]'); }), function (v, on) {
    if (on) {
      if (v.offsetParent === null) { return; } /* hidden on this layout (side panes on a phone) */
      loadVideo(v);
      if (motion()) { var pr = v.play(); if (pr && pr.catch) { pr.catch(function () {}); } }
    } else if (!v.paused) { v.pause(); }
  }, { rootMargin: '200px 0px', threshold: 0 });

  /* ------------------------------------------------------------ 03 fit problem: the frame follows the challenge in view */
  var frameEl = $('[data-ps-frame]');
  if (frameEl) {
    var chs = $$('[data-ps-ch]'), fcap = $('[data-ps-fcap]'), lastCh = -1;
    ticks.push(function () {
      var i = nearestToMiddle(chs);
      if (i === lastCh) { return; }
      lastCh = i;
      frameEl.setAttribute('data-ps-at', String(i));
      chs.forEach(function (el, j) { el.classList.toggle('is-on', j === i); });
      if (fcap) { fcap.textContent = $('.ps-case-fp__src', chs[i]).textContent; }
    });
  }

  /* ------------------------------------------------------------ 04 made-to-measure demo */
  var scene = $('[data-ps-scene]');
  var FD = {};
  try { FD = JSON.parse(($('#ps-case-fd') || {}).textContent || '{}'); } catch (e) { FD = {}; }
  if (scene && FD.navy) {
    var sf = $('[data-ps-sf]', scene);
    var S = { step: 1, look: 'navy', path: 'custom', vals: {}, size: null, fit: 'Regular' };
    var msg = $('[data-ps-msg]', sf), guide = $('[data-ps-guide]', sf);
    var btn = { back: $('[data-ps-back]', sf), next: $('[data-ps-next]', sf), confirm: $('[data-ps-confirm]', sf), reset: $('[data-ps-reset]', sf) };
    var fieldDef = function (k) { return FD[S.look].f.filter(function (f) { return f.k === k; })[0]; };
    var say = function (t) { msg.textContent = t || ''; };
    var check = function (group, sel, val, attr) {
      $$(sel, group).forEach(function (b) { b.setAttribute('aria-checked', b.getAttribute(attr) === val ? 'true' : 'false'); b.tabIndex = b.getAttribute(attr) === val || (!val && b === $(sel, group)) ? 0 : -1; });
    };
    var readVals = function () {
      FD[S.look].f.forEach(function (f) { var inp = $('[data-ps-in="' + f.k + '"]', sf); S.vals[f.k] = inp.value === '' ? NaN : Number(inp.value); });
    };
    var applyLook = function (k) {
      S.look = k;
      check(sf, '[data-ps-pick]', k, 'data-ps-pick');
      $('[data-ps-title]', sf).textContent = FD[k].name;
      $$('[data-ps-look]', sf).forEach(function (el) { el.classList.toggle('is-on', el.getAttribute('data-ps-look') === k); });
      FD[k].f.forEach(function (f) {
        var inp = $('[data-ps-in="' + f.k + '"]', sf);
        $('[data-ps-flab="' + f.k + '"]', sf).textContent = f.l;
        $('[data-ps-dec="' + f.k + '"]', sf).setAttribute('aria-label', 'Decrease ' + f.l.toLowerCase());
        $('[data-ps-inc="' + f.k + '"]', sf).setAttribute('aria-label', 'Increase ' + f.l.toLowerCase());
        inp.min = f.min; inp.max = f.max; inp.value = f.v;
      });
    };
    var setPath = function (p) {
      S.path = p;
      check(sf, '[data-ps-path]', p, 'data-ps-path');
      $('[data-ps-custom]', sf).hidden = p !== 'custom';
      $('[data-ps-std]', sf).hidden = p !== 'standard';
      if (p !== 'custom') { closeGuide(); }
      say('');
    };
    var validate = function () {
      if (S.step !== 2) { return true; }
      if (S.path === 'standard') { if (!S.size) { say('Choose a size to continue.'); return false; } return true; }
      readVals();
      var bad = FD[S.look].f.filter(function (f) { var v = S.vals[f.k]; return !(v >= f.min && v <= f.max); })[0];
      if (bad) { say('Enter ' + bad.l.toLowerCase() + ' between ' + bad.min + ' and ' + bad.max + ' in.'); $('[data-ps-in="' + bad.k + '"]', sf).focus(); return false; }
      return true;
    };
    var summary = function () {
      var rows = [['Style', FD[S.look].name]];
      if (S.path === 'custom') { readVals(); FD[S.look].f.forEach(function (f) { rows.push([f.l, Math.round(S.vals[f.k]) + ' in']); }); } else { rows.push(['Size', S.size]); }
      rows.push(['Fit', S.fit]);
      var dl = $('[data-ps-sum]', sf);
      dl.textContent = '';
      rows.forEach(function (r) { var dt = document.createElement('dt'); dt.textContent = r[0]; var dd = document.createElement('dd'); dd.textContent = r[1]; dl.appendChild(dt); dl.appendChild(dd); });
    };
    var go = function (n, focus) {
      S.step = n;
      scene.setAttribute('data-ps-step', String(n));
      $$('[data-ps-pg]', sf).forEach(function (el) {
        var i = +el.getAttribute('data-ps-pg');
        el.classList.toggle('is-on', i === Math.min(n, 4));
        el.classList.toggle('is-done', i < n);
        if (i === Math.min(n, 4)) { el.setAttribute('aria-current', 'step'); } else { el.removeAttribute('aria-current'); }
      });
      if (n === 4) { summary(); }
      if (n !== 2) { closeGuide(); }
      btn.back.hidden = n === 1 || n === 5;
      btn.next.hidden = n >= 4;
      btn.confirm.hidden = n !== 4;
      btn.reset.hidden = n !== 5;
      $('[data-ps-done]', sf).hidden = n !== 5;
      if (focus) {
        var h = n === 5 ? btn.reset : $('[data-ps-s="' + n + '"] .ps-case-pd__h', sf);
        if (h) { h.focus({ preventScroll: true }); }
      }
    };
    function openGuide(k, b) {
      var f = fieldDef(k);
      $$('[data-ps-howbtn]', sf).forEach(function (x) { x.setAttribute('aria-expanded', x === b ? 'true' : 'false'); });
      $('[data-ps-gk]', guide).textContent = f.l;
      $('[data-ps-gh]', guide).textContent = f.h;
      var hasVideo = k === 'waist', v = $('video', guide);
      $('.ps-case-pd__g-media', guide).hidden = !hasVideo;
      $('.ps-case-pd__g-src', guide).hidden = !hasVideo;
      guide.hidden = false;
      if (hasVideo) { loadVideo(v); }
      guide.dataset.for = k;
      $('[data-ps-gclose]', guide).focus({ preventScroll: wideQ.matches });
    }
    function closeGuide(restore) {
      if (!guide || guide.hidden) { return; }
      var k = guide.dataset.for;
      guide.hidden = true;
      var v = $('video', guide); if (v && !v.paused) { v.pause(); }
      $$('[data-ps-howbtn]', sf).forEach(function (x) { x.setAttribute('aria-expanded', 'false'); });
      if (restore && k) { var b = $('[data-ps-howbtn="' + k + '"]', sf); if (b) { b.focus(); } }
    }
    var reset = function () {
      S.size = null; S.fit = 'Regular';
      applyLook('navy');
      setPath('custom');
      check(sf, '[data-ps-size]', '', 'data-ps-size');
      check(sf, '[data-ps-fit]', 'Regular', 'data-ps-fit');
      say('');
      go(1, true);
    };
    sf.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t || !sf.contains(t)) { return; }
      var a;
      if ((a = t.getAttribute('data-ps-pick'))) { applyLook(a); say(''); }
      else if ((a = t.getAttribute('data-ps-path'))) { setPath(a); }
      else if ((a = t.getAttribute('data-ps-size'))) { S.size = a; check(sf, '[data-ps-size]', a, 'data-ps-size'); say(''); }
      else if ((a = t.getAttribute('data-ps-fit'))) { S.fit = a; check(sf, '[data-ps-fit]', a, 'data-ps-fit'); }
      else if ((a = t.getAttribute('data-ps-dec')) || (a = t.getAttribute('data-ps-inc'))) {
        var f = fieldDef(a), inp = $('[data-ps-in="' + a + '"]', sf), v = Number(inp.value);
        if (isNaN(v) || inp.value === '') { v = f.v; } else { v += t.hasAttribute('data-ps-inc') ? 1 : -1; }
        inp.value = clamp(Math.round(v), f.min, f.max); say('');
      }
      else if ((a = t.getAttribute('data-ps-howbtn'))) { if (!guide.hidden && guide.dataset.for === a) { closeGuide(true); } else { openGuide(a, t); } }
      else if (t.hasAttribute('data-ps-gclose')) { closeGuide(true); }
      else if (t.hasAttribute('data-ps-next')) { if (validate()) { say(''); go(S.step + 1, true); } }
      else if (t.hasAttribute('data-ps-back')) { say(''); go(Math.max(1, S.step - 1), true); }
      else if (t.hasAttribute('data-ps-confirm')) { go(5, true); say('Fit confirmed. Nothing was sent or saved.'); }
      else if (t.hasAttribute('data-ps-reset')) { reset(); }
    });
    sf.addEventListener('change', function (e) {
      var k = e.target.getAttribute && e.target.getAttribute('data-ps-in'); if (!k) { return; }
      var f = fieldDef(k), v = Number(e.target.value);
      if (e.target.value === '' || isNaN(v) || v < f.min || v > f.max) { say(f.l + ' runs from ' + f.min + ' to ' + f.max + ' in.'); } else { say(''); }
    });
    sf.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && guide && !guide.hidden) { closeGuide(true); return; }
      var t = e.target; if (!t.getAttribute || t.getAttribute('role') !== 'radio') { return; }
      var dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!dir) { return; }
      e.preventDefault();
      var group = $$('[role="radio"]', t.closest('[role="radiogroup"]'));
      var nx = group[(group.indexOf(t) + dir + group.length) % group.length];
      nx.focus(); nx.click();
    });
    applyLook('navy');
    check(sf, '[data-ps-size]', '', 'data-ps-size');
    check(sf, '[data-ps-fit]', 'Regular', 'data-ps-fit');
    check(sf, '[data-ps-path]', 'custom', 'data-ps-path');
    go(1, false);
  }

  /* ------------------------------------------------------------ 05 product page in layers */
  var stack = $('.ps-case-xs__stack');
  if (stack) {
    var layers = $$('[data-ps-layer]', stack), prs = $$('[data-ps-pr]'), grid = $('.ps-case-xs__grid'), lastPr = -2;
    layers.forEach(function (l, i) { l.style.setProperty('--ps-z', String(Math.round((i - (layers.length - 1) / 2) * 60))); });
    ticks.push(function () {
      if (!wideQ.matches) {
        if (lastPr !== -1) { lastPr = -1; stack.style.removeProperty('--ps-x'); layers.forEach(function (l) { l.classList.remove('is-dim', 'is-hit'); }); prs.forEach(function (p) { p.classList.remove('is-on'); }); }
        return;
      }
      stack.style.setProperty('--ps-x', motion() ? viewP(grid, 0.85, 0.15).toFixed(3) : '1');
      var r = grid.getBoundingClientRect(), i = r.top > vh() * 0.35 ? -1 : nearestToMiddle(prs);
      if (i === lastPr) { return; }
      lastPr = i;
      var hit = i < 0 ? [] : prs[i].getAttribute('data-ps-hit').split(' ');
      prs.forEach(function (el, j) { el.classList.toggle('is-on', j === i); });
      layers.forEach(function (l) { var k = l.getAttribute('data-ps-layer'); l.classList.toggle('is-hit', hit.indexOf(k) > -1); l.classList.toggle('is-dim', i >= 0 && hit.indexOf(k) < 0); });
    });
  }

  /* ------------------------------------------------------------ 06 system map */
  var map = $('[data-ps-map]');
  if (map) {
    var svg = $('.ps-case-en__lines', map), screen = $('.ps-case-en__screen', map), enNodes = $$('[data-ps-node]', map);
    var nowT = $('[data-ps-now-t]', map), nowD = $('[data-ps-now-d]', map), paths = [], drawn = false;
    var NS = 'http://www.w3.org/2000/svg';
    enNodes.forEach(function () { var p = document.createElementNS(NS, 'path'); svg.appendChild(p); paths.push(p); });
    var drawLines = function () {
      if (!wideQ.matches) { return; }
      var m = map.getBoundingClientRect(), c = screen.getBoundingClientRect();
      svg.setAttribute('viewBox', '0 0 ' + m.width + ' ' + m.height);
      enNodes.forEach(function (n, i) {
        var b = $('.ps-case-en__t', n).getBoundingClientRect(), left = n.classList.contains('ps-case-en__node--l');
        var x1 = (left ? b.right + 14 : b.left - 14) - m.left, y1 = b.top + b.height / 2 - m.top;
        var x2 = (left ? c.left : c.right) - m.left, y2 = clamp(y1, c.top - m.top + 20, c.bottom - m.top - 20);
        var mx = (x1 + x2) / 2;
        paths[i].setAttribute('d', 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' C' + mx.toFixed(1) + ' ' + y1.toFixed(1) + ' ' + mx.toFixed(1) + ' ' + y2.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + y2.toFixed(1));
        var len = paths[i].getTotalLength ? paths[i].getTotalLength() : 600;
        paths[i].style.strokeDasharray = len.toFixed(0);
        if (!drawn && motion()) { paths[i].style.strokeDashoffset = len.toFixed(0); }
      });
    };
    var setNode = function (i) {
      enNodes.forEach(function (n, j) { $('button', n).setAttribute('aria-pressed', j === i ? 'true' : 'false'); paths[j].classList.toggle('is-on', j === i); });
      if (i < 0) { return; }
      nowT.textContent = $('.ps-case-en__t', enNodes[i]).textContent;
      nowD.textContent = $('.ps-case-en__d', enNodes[i]).textContent;
    };
    enNodes.forEach(function (n, j) {
      var b = $('button', n);
      b.addEventListener('click', function () { setNode(b.getAttribute('aria-pressed') === 'true' ? -1 : j); if (b.getAttribute('aria-pressed') !== 'true') { nowT.textContent = 'The storefront'; nowD.textContent = 'Every channel leads back to one Shopify storefront. Select a part of the system.'; } });
      b.addEventListener('keydown', function (e) {
        var d = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) { return; }
        e.preventDefault(); var k = (j + d + enNodes.length) % enNodes.length; $('button', enNodes[k]).focus(); setNode(k);
      });
    });
    drawLines();
    onView([map], function (el, on, io) {
      if (!on) { return; }
      drawn = true;
      paths.forEach(function (p, i) { p.style.transitionDelay = (i * 0.07) + 's'; p.style.strokeDashoffset = '0'; });
      if (io) { io.unobserve(el); }
    }, { threshold: 0.3 });
    window.addEventListener('resize', drawLines, { passive: true });
    window.addEventListener('load', drawLines);
    ticks.push(function () { map.style.setProperty('--ps-t', motion() && wideQ.matches ? viewP(map, 1, 0.45).toFixed(3) : '1'); });
  }

  /* ------------------------------------------------------------ 07 growth: the tape fills to scale; each figure counts to its own value */
  function fmt(v, unit) { return unit === 'L' ? '₹' + Math.round(v) + 'L' : unit === 'Cr' ? '₹' + v.toFixed(1) + 'Cr' : v.toFixed(1) + 'x'; }
  function count(el, ms) {
    var to = parseFloat(el.getAttribute('data-ps-count')), unit = el.getAttribute('data-ps-fmt'), t0 = performance.now();
    el.setAttribute('aria-label', fmt(to, unit));
    (function step(now) {
      var k = clamp((now - t0) / ms, 0, 1), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(to * e, unit);
      if (k < 1) { requestAnimationFrame(step); } else { el.removeAttribute('aria-label'); }
    }(t0));
  }
  function tween(el, prop, from, to, ms, done) {
    var t0 = performance.now();
    (function step(now) {
      var k = clamp((now - t0) / ms, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      el.style.setProperty(prop, (from + (to - from) * e).toFixed(4));
      if (k < 1) { requestAnimationFrame(step); } else if (done) { done(); }
    }(t0));
  }
  var tape = $('[data-ps-tape]');
  if (tape) {
    var mA = $('.ps-case-gr__mk--a', tape), mB = $('.ps-case-gr__mk--b', tape);
    if (motion()) {
      tape.style.setProperty('--ps-g', '0');
      onView([tape], function (el, on, io) {
        if (!on) { return; }
        if (io) { io.unobserve(el); }
        mA.classList.add('is-on'); count($('[data-ps-count]', mA), 700);
        tween(tape, '--ps-g', 0, 33 / 550, 700, function () {
          mB.classList.add('is-on'); count($('[data-ps-count]', mB), 1800);
          tween(tape, '--ps-g', 33 / 550, 1, 1800);
        });
      }, { threshold: 0.45 });
    } else { mA.classList.add('is-on'); mB.classList.add('is-on'); }
  }
  var roas = $('[data-ps-roas]');
  if (roas && motion()) {
    onView([roas], function (el, on, io) { if (on) { if (io) { io.unobserve(el); } $$('[data-ps-count]', el).forEach(function (c) { count(c, 1200); }); } }, { threshold: 0.5 });
  }

  /* ------------------------------------------------------------ 08 strategy */
  var tilt = $('[data-ps-tilt]');
  if (tilt) { ticks.push(function () { tilt.style.setProperty('--ps-t', motion() ? viewP(tilt, 1, 0.4).toFixed(3) : '1'); }); }
  var flow = $('[data-ps-flow]');
  if (flow) {
    var fsts = $$('[data-ps-st]', flow), fl = $('.ps-case-st__fl', flow);
    ticks.push(function () {
      var t = motion() ? viewP(flow, 0.85, 0.35) : 1;
      fl.style.setProperty('--ps-t', t.toFixed(3));
      fsts.forEach(function (s, i) { s.classList.toggle('is-on', !motion() || t >= i / fsts.length + 0.02); });
    });
  }

  /* ------------------------------------------------------------ 09 quote: words light as it is read */
  $$('[data-ps-quote]').forEach(function (bq) {
    var target = $('p', bq), text = target.textContent;
    target.textContent = '';
    var sr = document.createElement('span'); sr.className = 'ps-case-vh'; sr.textContent = text; target.appendChild(sr);
    text.split(/(\s+)/).forEach(function (w) {
      if (!w) { return; }
      if (/^\s+$/.test(w)) { target.appendChild(document.createTextNode(w)); return; }
      var s = document.createElement('span'); s.className = 'ps-case-w'; s.setAttribute('aria-hidden', 'true'); s.textContent = w; target.appendChild(s);
    });
    var ws = $$('.ps-case-w', target);
    ticks.push(function () {
      if (!motion()) { return; }
      var r = bq.getBoundingClientRect(), h = vh();
      var n = Math.round(clamp((h * 0.85 - r.top) / (r.height + h * 0.3), 0, 1) * ws.length * 1.1);
      ws.forEach(function (w, i) { w.classList.toggle('is-lit', i < n); });
    });
  });

  /* ------------------------------------------------------------ go */
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', function () { requestAnimationFrame(function () { measureHeader(); request(); }); }); } else { measureHeader(); }
  window.addEventListener('load', function () { measureHeader(); request(); });
  frame();
}());
