/* Janasya case study: motion and the interactive demos. Plain JavaScript, no libraries.
   Everything is queried inside #jn-case. Without this file the page is complete and static: every panel is
   visible and every figure is printed in the markup. */
(function () {
  'use strict';
  var root = document.getElementById('jn-case');
  if (!root) return;
  var $ = function (s, c) { return (c || root).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || root).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var seg = function (p, a, b) { return clamp((p - a) / (b - a), 0, 1); };
  var ease = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeIO = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var motion = !(mq && mq.matches);
  var pinned = false;
  var data = {};
  try { data = JSON.parse(($('#jn-case-fd') || {}).textContent || '{}'); } catch (e) { data = {}; }
  var fmtINR = function (n) { return '₹' + Math.round(n).toLocaleString('en-IN'); };

  function setMode() {
    motion = !(mq && mq.matches);
    root.classList.toggle('jn-case--motion', motion);
    var want = motion && window.innerWidth > 900 && window.innerHeight >= 560;
    if (want !== pinned) {
      pinned = want;
      root.classList.toggle('jn-case--pin', want);
      if (!want) clearPinned();
    }
  }
  pinned = root.classList.contains('jn-case--pin');

  /* ---------------------------------------------------------------- reveals */
  var counted = [];
  function countUp(el) {
    if (counted.indexOf(el) > -1) return;
    counted.push(el);
    var to = parseFloat(el.getAttribute('data-jn-count')), from = parseFloat(el.getAttribute('data-jn-from') || '0');
    var f = el.getAttribute('data-jn-fmt'), final = el.textContent;
    var out = function (v) {
      if (f === 'cr') return '₹' + v.toFixed(1) + ' Cr';
      if (f === 'x') return v.toFixed(1) + 'x';
      if (f === 'in') return Math.round(v).toLocaleString('en-IN');
      return String(v);
    };
    if (!motion) { el.textContent = final; return; }
    var t0 = null, dur = 2000;
    var dial = el.closest('.jn-case-rs__roas');
    var step = function (t) {
      if (t0 === null) t0 = t;
      var k = ease(clamp((t - t0) / dur, 0, 1)), v = from + (to - from) * k;
      el.textContent = k >= 1 ? final : out(v);
      if (dial) dial.style.setProperty('--nv', v.toFixed(3));
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = out(from);
    if (dial) dial.style.setProperty('--nv', from);
    requestAnimationFrame(step);
  }

  function lightQuote(q) {
    var w = $$('.jn-case-vo__w', q);
    if (!motion) { w.forEach(function (x) { x.classList.add('is-lit'); }); return; }
    w.forEach(function (x, i) { setTimeout(function () { x.classList.add('is-lit'); }, 260 + i * 70); });
  }

  var revealSel = '[data-jn-rv], .jn-case-h2, .jn-case-br__triad, .jn-case-rs__bolts, [data-jn-quote], .jn-case-rs [data-jn-count]';
  function onIn(el) {
    el.classList.add('is-in');
    if (el.hasAttribute('data-jn-count') && el.closest('.jn-case-rs')) countUp(el);
    if (el.hasAttribute('data-jn-quote')) lightQuote(el);
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { onIn(e.target); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
    $$(revealSel).forEach(function (el) { io.observe(el); });
  } else {
    $$(revealSel).forEach(onIn);
  }

  /* ---------------------------------------------------------------- hero: pleats open on load */
  var hero = $('.jn-case-hero');
  var openHero = function () { hero.classList.add('is-open'); $$('.jn-case-ml, [data-jn-rv]', hero).forEach(function (x) { x.classList.add('is-in'); }); };
  var himg = $('.jn-case-hero__img');
  if (!motion || !himg || himg.complete) requestAnimationFrame(function () { requestAnimationFrame(openHero); });
  else { himg.addEventListener('load', openHero, { once: true }); himg.addEventListener('error', openHero, { once: true }); setTimeout(openHero, 1600); }

  /* ---------------------------------------------------------------- pinned scroll engine */
  var vh = window.innerHeight;
  var progress = function (sec) {
    var r = sec.getBoundingClientRect(), run = r.height - vh;
    return run > 0 ? clamp(-r.top / run, 0, 1) : 0;
  };
  var visible = function (el) { var r = el.getBoundingClientRect(); return r.bottom > -vh * .2 && r.top < vh * 1.2; };

  // challenge
  var ch = $('.jn-case-ch'), chFrames = $$('[data-jn-chf]'), chItems = $$('[data-jn-ch]'), chNodes = $$('.jn-case-ch__rn'), chCur = $('[data-jn-chcur]');
  var chLast = -1;
  function frameCh(p) {
    ch.style.setProperty('--ck', p.toFixed(4));
    var n = chFrames.length;
    // each chapter after the first is cut in by a slanted wipe; the cut sits around the chapter boundary
    for (var i = 1; i < n; i++) {
      var c = i / n, rv = easeIO(seg(p, c - .07, c + .05));
      chFrames[i].style.setProperty('--rv', rv.toFixed(4));
    }
    var k = clamp(Math.floor(p * n + .02), 0, n - 1);
    if (k !== chLast) {
      chLast = k;
      chItems.forEach(function (it, j) { it.classList.toggle('is-on', j === k); it.setAttribute('aria-hidden', j === k ? 'false' : 'true'); });
      chNodes.forEach(function (nd, j) { nd.classList.toggle('is-on', j <= k); });
      if (chCur) chCur.textContent = '0' + (k + 1);
    }
  }

  // catalogue → campaign
  var cc = $('.jn-case-cc'), ccStage = $('[data-jn-ccstage]'), tiles = $$('[data-jn-tile]'), segsEl = $$('[data-jn-seg]'), phases = $$('[data-jn-phase]'), frames = $$('[data-jn-fr]');
  var ccTiles = $('.jn-case-cc__tiles');
  var slots = {};
  $$('[data-jn-slot]').forEach(function (s) { slots[s.getAttribute('data-jn-slot')] = s; });
  var ccBox = null;
  function measureCc() {
    if (!ccStage) return;
    var sr = ccStage.getBoundingClientRect(), W = sr.width, H = sr.height;
    var cols = 5, gap = 10;
    // A: a dense catalogue grid
    var tw = Math.min((W - gap * (cols - 1)) / cols, (H - gap * 4) / 5 * .75), th = tw / .75;
    var gx = (W - (tw * cols + gap * (cols - 1))) / 2, gy = (H - (th * 5 + gap * 4)) / 2;
    // B: five segment columns, tiles stacked as a fanned pile
    var colW = W / 5, sw = Math.min(colW * .62, 120), sh = sw / .75;
    // C (feed) uses the B position with tags. D: the first two tiles of each segment fly into ad slots
    var box = { A: {}, B: {}, D: {}, segX: [] };
    for (var s = 0; s < 5; s++) box.segX.push(colW * s + colW / 2);
    tiles.forEach(function (t) {
      var id = t.getAttribute('data-jn-tile').split('-'), s = +id[0], k = +id[1];
      var idx = s * 5 + k, r = Math.floor(idx / cols), c = idx % cols;
      box.A[t.getAttribute('data-jn-tile')] = { x: gx + c * (tw + gap), y: gy + r * (th + gap), w: tw, h: th, rot: 0 };
      box.B[t.getAttribute('data-jn-tile')] = { x: colW * s + (colW - sw) / 2 + (k - 2) * 3, y: H * .14 + k * (sh * .2), w: sw, h: sh, rot: (k - 2) * 1.6 };
    });
    // measure the ad slots with every frame at its resting place (the entrance offset would skew the landing point)
    var prev = frames.map(function (f) { return f.style.getPropertyValue('--frv'); });
    frames.forEach(function (f) { f.style.setProperty('--frv', '1'); });
    Object.keys(slots).forEach(function (key) {
      var r = slots[key].getBoundingClientRect();
      if (r.width) box.D[key] = { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height, rot: 0 };
    });
    frames.forEach(function (f, i) { f.style.setProperty('--frv', prev[i] || '0'); });
    segsEl.forEach(function (el, s) { el.style.left = (box.segX[s] - el.offsetWidth / 2) + 'px'; el.style.top = (H * .14 - 30) + 'px'; });
    ccBox = box;
  }
  var lerpBox = function (a, b, t) { return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t, rot: a.rot + (b.rot - a.rot) * t }; };
  var ccPhase = -1;
  function frameCc(p) {
    if (!ccBox) measureCc();
    if (!ccBox) return;
    // 0–.18 grid · .18–.38 → segments · .38–.58 feed tags · .58–.82 → ad formats · .82–1 hold
    var tB = easeIO(seg(p, .16, .36)), tag = seg(p, .4, .5) * (1 - seg(p, .6, .66)), tD = easeIO(seg(p, .58, .8));
    var tilt = Math.sin(Math.PI * seg(p, .14, .62)) * .9;
    ccTiles.style.setProperty('--tilt', tilt.toFixed(3));
    tiles.forEach(function (t, i) {
      var key = t.getAttribute('data-jn-tile');
      var a = ccBox.A[key], b = ccBox.B[key], d = ccBox.D[key];
      var cur = lerpBox(a, b, tB), op = 1;
      if (tD > 0) {
        if (d) { var lag = clamp(tD * 1.25 - (i % 5) * .05, 0, 1); cur = lerpBox(cur, d, easeIO(lag)); }
        else op = 1 - seg(tD, 0, .5);
      }
      t.style.transform = 'translate(' + cur.x.toFixed(1) + 'px,' + cur.y.toFixed(1) + 'px) rotate(' + cur.rot.toFixed(2) + 'deg)';
      t.style.width = cur.w.toFixed(1) + 'px';
      t.style.height = cur.h.toFixed(1) + 'px';
      t.style.opacity = op.toFixed(3);
      t.style.setProperty('--tagv', tag.toFixed(3));
    });
    segsEl.forEach(function (el) { el.classList.toggle('is-on', p > .3 && p < .62); });
    frames.forEach(function (f, i) { f.style.setProperty('--frv', seg(p, .6 + i * .04, .74 + i * .04).toFixed(3)); });
    var ph = p < .18 ? 0 : p < .4 ? 1 : p < .58 ? 2 : 3;
    if (ph !== ccPhase) { ccPhase = ph; phases.forEach(function (x, j) { x.classList.toggle('is-on', j === ph); }); }
  }

  // global commerce
  var gl = $('.jn-case-gl'), glStage = $('[data-jn-glstage]'), stops = $$('[data-jn-market]'), words = $$('[data-jn-word]'), card = $('[data-jn-glcard]');
  var stitch = $('.jn-case-gl__stitch');
  var marketKeys = stops.map(function (b) { return b.getAttribute('data-jn-market'); });
  var glCur = -1, glManual = false;
  function setMarket(i, fromUser) {
    if (i === glCur) return;
    glCur = i;
    var key = marketKeys[i], m = (data.markets || {})[key] || {};
    stops.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); b.classList.toggle('is-past', j < i); });
    words.forEach(function (w) { w.classList.toggle('is-on', w.getAttribute('data-jn-word') === key); });
    if (card) {
      $('[data-jn-cur]', card).textContent = m.cur || '';
      $('[data-jn-ship]', card).textContent = 'Shipping to ' + (m.n || '');
      $('[data-jn-price]', card).textContent = 'Prices in ' + (m.cur || '');
      $('[data-jn-what]', card).textContent = m.what || '';
      card.classList.remove('is-swap'); void card.offsetWidth; card.classList.add('is-swap');
      placeCard(i);
    }
    if (fromUser && glStage && !pinned) stitchTo(i);
  }
  function placeCard(i) {
    if (!card || !glStage || window.innerWidth <= 900) { if (card) card.style.removeProperty('--gx'); return; }
    var sr = glStage.getBoundingClientRect(), br = stops[i].getBoundingClientRect();
    var cx = (i === 0 ? br.left : i === stops.length - 1 ? br.right : br.left + br.width / 2) - sr.left;
    var x = clamp(cx - card.offsetWidth / 2, 0, sr.width - card.offsetWidth);
    card.style.setProperty('--gx', x.toFixed(1) + 'px');
  }
  var stitchPos = [0, .36, .64, 1];
  function stitchTo(i) { if (glStage) glStage.style.setProperty('--gs', stitchPos[i]); }
  function frameGl(p) {
    var s = clamp(p * 1.12, 0, 1);
    glStage.style.setProperty('--gs', s.toFixed(4));
    if (glManual) return;
    var i = s >= .98 ? 3 : s >= .64 ? 2 : s >= .36 ? 1 : 0;
    setMarket(i);
  }
  stops.forEach(function (b, i) {
    b.addEventListener('click', function () {
      if (pinned) {
        // jump the scroll to the point where the thread reaches that market
        var r = gl.getBoundingClientRect(), run = r.height - vh, target = window.scrollY + r.top + run * (stitchPos[i] / 1.12) + 2;
        window.scrollTo({ top: target, behavior: motion ? 'smooth' : 'auto' });
      } else { glManual = true; setMarket(i, true); }
    });
  });

  // retention ring
  var rt = $('.jn-case-rt'), faces = $$('[data-jn-face]'), stageBtns = $$('[data-jn-stagebtn]'), stagesLi = $$('[data-jn-stage]');
  var rtCur = -1;
  function setStage(i) {
    if (i === rtCur) return;
    rtCur = i;
    stageBtns.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
    stagesLi.forEach(function (l, j) { l.classList.toggle('is-on', j === i); });
    faces.forEach(function (f, j) { f.classList.toggle('is-front', j === i); });
  }
  function frameRt(p) {
    // hold on each face, turn between them
    var q = p * 3, base = Math.floor(q), f = q - base, turn = base + easeIO(seg(f, .45, .9));
    if (p >= 1) turn = 3;
    rt.style.setProperty('--rr', (turn / 3).toFixed(4));
    setStage(clamp(Math.round(turn), 0, 3));
  }
  stageBtns.forEach(function (b, i) {
    b.addEventListener('click', function () {
      if (pinned) {
        var r = rt.getBoundingClientRect(), run = r.height - vh;
        window.scrollTo({ top: window.scrollY + r.top + run * (i / 3) + 2, behavior: motion ? 'smooth' : 'auto' });
      } else {
        setStage(i);
        var stage = $('.jn-case-rt__stage'), face = faces[i];
        if (stage && face) stage.scrollTo({ left: face.offsetLeft - stage.offsetLeft - 20, behavior: motion ? 'smooth' : 'auto' });
      }
    });
  });

  // hero
  function frameHero(p) {
    var t = easeIO(seg(p, .05, .7));
    hero.style.setProperty('--hp', t.toFixed(4));
    hero.style.setProperty('--hm', ease(seg(p, .45, .85)).toFixed(4));
  }

  // parallax (brand)
  var pars = $$('[data-jn-par]');
  function framePar() {
    pars.forEach(function (el) {
      if (!visible(el)) return;
      var r = el.getBoundingClientRect(), c = r.top + r.height / 2 - vh / 2;
      el.style.setProperty('--par', (c * parseFloat(el.getAttribute('data-jn-par'))).toFixed(1));
    });
  }

  function clearPinned() {
    [hero, ch, cc, gl, rt].forEach(function (s) { if (s) ['--hp', '--hm', '--ck', '--rr'].forEach(function (v) { s.style.removeProperty(v); }); });
    chFrames.forEach(function (f) { f.style.removeProperty('--rv'); });
    tiles.forEach(function (t) { t.removeAttribute('style'); });
    frames.forEach(function (f) { f.style.removeProperty('--frv'); });
    segsEl.forEach(function (s) { s.removeAttribute('style'); });
    if (ccTiles) ccTiles.style.removeProperty('--tilt');
    if (glStage) glStage.style.removeProperty('--gs');
    if (card) card.style.removeProperty('--gx');
    chItems.forEach(function (it) { it.removeAttribute('aria-hidden'); });
    chLast = -1; ccPhase = -1;
  }

  var ticking = false;
  function frame() {
    ticking = false;
    if (motion) framePar();
    if (!pinned) return;
    if (visible(hero)) frameHero(progress(hero));
    if (ch && visible(ch)) frameCh(progress(ch));
    if (cc && visible(cc)) frameCc(progress(cc));
    if (gl && visible(gl)) frameGl(progress(gl));
    if (rt && visible(rt)) frameRt(progress(rt));
  }
  var request = function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  window.addEventListener('scroll', request, { passive: true });
  var rz;
  window.addEventListener('resize', function () {
    clearTimeout(rz);
    rz = setTimeout(function () {
      vh = window.innerHeight; setMode(); ccBox = null; glManual = false;
      if (glCur > -1) placeCard(glCur);
      request();
    }, 120);
  });
  if (mq) {
    var onMq = function () { setMode(); request(); };
    if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
  }

  /* ---------------------------------------------------------------- the shopping journey (phone) */
  var ui = $('[data-jn-ui]');
  if (ui) {
    var tabs = $$('[data-jn-step]'), screens = $$('[data-jn-sc]', ui), notes = $$('[data-jn-note]');
    var order = tabs.map(function (t) { return t.getAttribute('data-jn-step'); });
    var toast = $('[data-jn-toast]', ui), bagN = $('[data-jn-bagn]', ui), bag = 0, toastT;
    var show = function (step, focus) {
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-jn-step') === step;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        if (on && focus) t.focus();
      });
      screens.forEach(function (s) { s.hidden = s.getAttribute('data-jn-sc') !== step; if (!s.hidden) s.scrollTop = 0; });
      notes.forEach(function (n) { n.hidden = n.getAttribute('data-jn-note') !== step; });
      if (toast) toast.hidden = true;
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(t.getAttribute('data-jn-step')); });
      t.addEventListener('keydown', function (e) {
        var k = e.key, n = null;
        if (k === 'ArrowDown' || k === 'ArrowRight') n = (i + 1) % tabs.length;
        else if (k === 'ArrowUp' || k === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
        else if (k === 'Home') n = 0;
        else if (k === 'End') n = tabs.length - 1;
        if (n !== null) { e.preventDefault(); show(order[n], true); }
      });
    });
    var say = function (msg) {
      if (!toast) return;
      toast.textContent = msg; toast.hidden = false;
      clearTimeout(toastT); toastT = setTimeout(function () { toast.hidden = true; }, 3200);
    };
    var addBag = function () {
      bag += 1;
      if (bagN) { bagN.textContent = bag; bagN.classList.remove('is-bump'); void bagN.offsetWidth; bagN.classList.add('is-bump'); }
    };

    // filters
    var chips = $$('[data-jn-filter]', ui), cards = $$('.jn-case-ui__card', ui), countEl = $('[data-jn-count]', ui);
    var match = function (c, f) {
      if (f === 'pink') return c.getAttribute('data-jn-c') === 'pink';
      if (f === 'silk') return c.getAttribute('data-jn-fab') === 'silk';
      if (f === 'u1500') return +c.getAttribute('data-jn-pr') <= 1500;
      return true;
    };
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var f = chip.getAttribute('data-jn-filter'), n = 0;
        chips.forEach(function (c) { c.setAttribute('aria-checked', c === chip ? 'true' : 'false'); });
        cards.forEach(function (c) { var on = match(c, f); c.hidden = !on; if (on) n++; });
        if (countEl) countEl.textContent = n;
      });
    });
    $$('[data-jn-open]', ui).forEach(function (b) { b.addEventListener('click', function () { show('product'); }); });

    // gallery dots follow the swipe
    var gal = $('[data-jn-gal]', ui), dots = $$('.jn-case-pd__dots span', ui);
    if (gal && dots.length) {
      gal.addEventListener('scroll', function () {
        var i = Math.round(gal.scrollLeft / Math.max(1, gal.clientWidth));
        dots.forEach(function (d, j) { d.classList.toggle('is-on', j === i); });
      }, { passive: true });
      gal.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          gal.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * gal.clientWidth, behavior: motion ? 'smooth' : 'auto' });
        }
      });
    }
    var toFit = $('[data-jn-tofit]', ui);
    if (toFit) toFit.addEventListener('click', function () { show('fit'); });

    // size → add
    var sizes = $$('[data-jn-size]', ui), sel = $('[data-jn-sizesel]', ui), add = $('[data-jn-add]', ui), size = null;
    sizes.forEach(function (b) {
      b.addEventListener('click', function () {
        size = b.getAttribute('data-jn-size');
        sizes.forEach(function (x) { x.setAttribute('aria-checked', x === b ? 'true' : 'false'); });
        if (sel) sel.textContent = 'Size ' + size + ' selected.';
        if (add) { add.disabled = false; add.textContent = 'Add to bag · ' + size; }
      });
    });
    var p17 = (data.products || {})['17'] || {};
    if (add) add.addEventListener('click', function () {
      if (!size) return;
      addBag();
      say('Added to the demo bag: ' + (p17.t || 'kurta set') + ', size ' + size + ', ' + fmtINR(p17.p || 0) + '. Nothing is ordered.');
    });
    $$('[data-jn-lookadd]', ui).forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.classList.contains('is-added')) return;
        var p = (data.products || {})[b.getAttribute('data-jn-lookadd')] || {};
        b.classList.add('is-added'); b.textContent = 'Added'; b.setAttribute('aria-pressed', 'true');
        addBag();
        say('Added to the demo bag: ' + (p.t || 'kurta set') + ', ' + fmtINR(p.p || 0) + '. Nothing is ordered.');
      });
    });
    var goBag = $('[data-jn-gobag]', ui);
    if (goBag) goBag.addEventListener('click', function () {
      say(bag ? bag + (bag === 1 ? ' item' : ' items') + ' in the demo bag. This is an illustration; there is no checkout here.' : 'The demo bag is empty. Pick a size on the fit screen to add the set.');
    });
  }

  /* ---------------------------------------------------------------- start */
  if (stops.length) setMarket(0);
  if (faces.length) setStage(0);
  if (chItems.length) { chItems.forEach(function (it, j) { it.classList.toggle('is-on', j === 0); }); }
  setMode();
  request();
  window.addEventListener('load', function () { ccBox = null; request(); });
})();
