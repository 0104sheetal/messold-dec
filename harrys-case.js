/* Harry's case study — scroll scenes, storefront demo, campaign sequence.
 * Plain JS. The hero and product sections play frame sequences rendered from the 3D models (assets/seq).
 * The live 3D layer (harrys-case-3d.js) serves the storefront panel only; it loads as that panel approaches,
 * with motion allowed and WebGL2 available. */
(function () {
  'use strict';
  var root = document.getElementById('hr-case');
  if (!root) return;
  var mm = window.matchMedia;
  var reduce = !!(mm && mm('(prefers-reduced-motion: reduce)').matches);
  var motion = !reduce;
  var $ = function (s, el) { return (el || root).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var smooth = function (t) { return t * t * (3 - 2 * t); };
  var vh = window.innerHeight, vw = window.innerWidth;
  var pin = false;

  function setPin() {
    vh = window.innerHeight; vw = window.innerWidth;
    var want = motion && vw > 900 && vh >= 560;
    if (want !== pin) {
      pin = want;
      root.classList.toggle('hr-case--pin', pin);
      root.classList.toggle('hr-case--flow', motion && !pin);
      if (!pin) {
        $$('[data-hr-pin]').forEach(function (s) { s.style.removeProperty('--p'); s.style.removeProperty('--q'); s.style.removeProperty('--chi'); });
      }
    }
  }
  pin = root.classList.contains('hr-case--pin');
  var glOn = root.classList.contains('hr-case--gl');
  var mix = function (a, b, t) { // two #rrggbb colours
    var x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16), o = '#';
    [16, 8, 0].forEach(function (sh) { var c = Math.round(((x >> sh) & 255) * (1 - t) + ((y >> sh) & 255) * t); o += (c < 16 ? '0' : '') + c.toString(16); });
    return o;
  };

  /* ---------- live 3D for the storefront panel: loaded when the panel is a screen or so away */
  var sfPanel = $('[data-hr-3dhost="sf"]');
  if (glOn && sfPanel) {
    var load3d = function () {
      if (load3d.done) return; load3d.done = true;
      var sc = document.createElement('script');
      sc.src = root.getAttribute('data-hr-3d'); sc.async = true;
      sc.onerror = function () { root.classList.remove('hr-case--gl'); glOn = false; };
      root.appendChild(sc);
    };
    if ('IntersectionObserver' in window) {
      var lio = new IntersectionObserver(function (es) {
        if (es.some(function (e) { return e.isIntersecting; })) { lio.disconnect(); load3d(); }
      }, { rootMargin: '150% 0px 150% 0px' });
      lio.observe(sfPanel.closest('[data-hr-demo]') || sfPanel.parentElement);   // the panel itself is display:none until 3D is ready
    } else window.addEventListener('load', load3d);
  }

  /* ---------- frame sequences: frames rendered from the 3D models, drawn to a canvas as the page scrolls.
   * The <img> underneath is one frame (and the still for reduced motion or no JavaScript). */
  function Seq(el) {
    var n = +el.getAttribute('data-hr-n'), base = el.getAttribute('data-hr-base');
    var frames = [], cur = -1, want = 0, cv = null, ctx = null, size = '', started = false;
    var self = { el: el, n: n };
    function pick() {
      var w = el.clientWidth * Math.min(window.devicePixelRatio || 1, 2);
      return w > 380 ? 'd' : 'm';
    }
    function url(i) { return base + size + ('00' + i).slice(-3) + '.webp'; }
    function load(i) {
      if (frames[i]) return;
      var im = new Image(); im.decoding = 'async';
      im.onload = function () { im.ok = true; if (cur < 0 || Math.abs(i - want) <= Math.abs(cur - want)) { cur = -1; draw(want); } };
      im.src = url(i); frames[i] = im;
    }
    function start() {
      if (started) return; started = true;
      size = pick();
      cv = document.createElement('canvas'); cv.className = 'hr-case-seq__cv'; cv.setAttribute('aria-hidden', 'true');
      el.appendChild(cv); ctx = cv.getContext('2d');
      fit();
      load(want);                                   // the frame needed now first, then the rest in order
      for (var k = 0; k < n; k++) load(k);
    }
    function fit() {
      if (!cv) return;
      var d = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.round(el.clientWidth * d)); cv.height = Math.max(1, Math.round(el.clientHeight * d));
      cur = -1; draw(want);
    }
    function nearest(i) {                          // the nearest frame that has arrived: scrubbing never shows a gap
      for (var o = 0; o < n; o++) {
        if (frames[i - o] && frames[i - o].ok) return i - o;
        if (frames[i + o] && frames[i + o].ok) return i + o;
      }
      return -1;
    }
    function draw(i) {
      if (!ctx) return;
      var j = nearest(i);
      if (j < 0 || j === cur) return;
      cur = j;
      var f = frames[j];
      ctx.clearRect(0, 0, cv.width, cv.height);
      var k = Math.min(cv.width / f.naturalWidth, cv.height / f.naturalHeight), w = f.naturalWidth * k, h = f.naturalHeight * k;
      ctx.drawImage(f, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
      el.classList.add('is-live');
    }
    self.set = function (p) { want = Math.round(clamp(p, 0, 1) * (n - 1)); if (started) draw(want); };
    self.start = start; self.fit = fit;
    self.frame = function () { return cur; };
    return self;
  }
  var seqs = {};
  if (motion) $$('[data-hr-frames]').forEach(function (el) { seqs[el.getAttribute('data-hr-frames')] = Seq(el); });
  if (motion && 'IntersectionObserver' in window) {
    var sio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { seqs[e.target.getAttribute('data-hr-frames')].start(); sio.unobserve(e.target); } });
    }, { rootMargin: '100% 0px 100% 0px' });
    Object.keys(seqs).forEach(function (k) { sio.observe(seqs[k].el); });
  } else Object.keys(seqs).forEach(function (k) { seqs[k].start(); });
  root.__hrSeq = seqs;
  // progress of an element crossing the viewport: 0 as its top enters, 1 as its bottom leaves
  function crossP(el) {
    var r = el.getBoundingClientRect();
    return clamp((vh - r.top) / Math.max(1, vh + r.height), 0, 1);
  }

  /* ---------- scroll progress for scrubbed elements: --a arrival (0 as the top enters, 1 at 40% down the screen), --m crossing */
  var mEls = motion ? $$('[data-hr-m]') : [];
  function mUpdate() {
    mEls.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -vh * 0.5 || r.top > vh * 1.5) return;
      // arrival completes 40% down the screen, or wherever the element sits when the page can scroll no further
      var maxY = Math.max(0, document.documentElement.scrollHeight - vh), y = window.pageYOffset || 0;
      var end = clamp(r.top - (maxY - y), vh * 0.4, vh * 0.85);
      var a = clamp((vh - r.top) / (vh - end), 0, 1), m = clamp((vh - r.top) / (vh + r.height), 0, 1);
      if (el.__a !== a) { el.__a = a; el.style.setProperty('--a', a.toFixed(3)); }
      if (el.__m !== m) { el.__m = m; el.style.setProperty('--m', m.toFixed(3)); }
    });
  }

  /* ---------- reveal on view */
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }) : null;
  $$('[data-hr-in]').forEach(function (el) { io ? io.observe(el) : el.classList.add('is-in'); });

  /* ---------- hero: the razor turns once, upright from a 16 degree tilt, through Onyx, Tide and Moss */
  var hero = $('[data-hr-pin="hero"]'), deg = $('[data-hr-deg]'), fins = $$('[data-hr-finat]');
  var heroFig = $('.hr-case-hero__fig'), lastFin = 0;
  function heroUpdate() {
    if (!seqs.rz) return;
    // pinned: the turn plays over the pinned travel; otherwise while the razor crosses the screen
    var t = pin ? clamp(sceneP(hero) / 0.92, 0, 1) : clamp((crossP(heroFig) - 0.12) / 0.7, 0, 1);
    seqs.rz.set(t);
    if (deg) deg.textContent = ('00' + Math.round(t * 360)).slice(-3) + '\u00b0';
    var fi = t < 0.32 ? 0 : t < 0.7 ? 1 : 2;
    if (fi !== lastFin) { lastFin = fi; fins.forEach(function (f, i) { f.classList.toggle('is-on', i === fi); }); }
  }

  /* ---------- the product: the cap comes down and seats, the claims light, hairlines find them on the label */
  var en = $('[data-hr-pin="en"]'), enFig = $('.hr-case-en__fig'), claims = $$('[data-hr-claim]'), leads = $('[data-hr-leads]');
  var leadEls = [], SVGNS = 'http://www.w3.org/2000/svg';
  function leadsBuild() {
    if (!leads) return;
    while (leads.firstChild) leads.removeChild(leads.firstChild);
    leadEls = claims.map(function () {
      var g = document.createElementNS(SVGNS, 'g');
      var pth = document.createElementNS(SVGNS, 'path');
      pth.setAttribute('class', 'hr-case-en__lead'); pth.setAttribute('pathLength', '1');
      pth.style.strokeDasharray = '1'; pth.style.strokeDashoffset = '1';
      var dot = document.createElementNS(SVGNS, 'circle');
      dot.setAttribute('class', 'hr-case-en__dot'); dot.setAttribute('r', '2.2'); dot.style.opacity = '0';
      g.appendChild(pth); g.appendChild(dot); leads.appendChild(g);
      return { p: pth, d: dot };
    });
  }
  function leadsPlace() {
    if (!leads || !pin || !seqs.gl || !leadEls.length) return;
    var box = leads.getBoundingClientRect(), st = seqs.gl.el.getBoundingClientRect();
    var a = 560 / 1120, dw = Math.min(st.width, st.height * a), dh = dw / a;   // the frame, contained in the stage
    var ox = st.left + (st.width - dw) / 2 - box.left, oy = st.top + (st.height - dh) / 2 - box.top;
    claims.forEach(function (c, i) {
      var at = c.getAttribute('data-hr-at').split(',').map(Number), t = c.querySelector('.hr-case-en__ct').getBoundingClientRect();
      var x0 = t.right - box.left + 14, y0 = t.top + t.height / 2 - box.top;
      var x1 = ox + at[0] * dw, y1 = oy + at[1] * dh, xm = x1 - 26;
      leadEls[i].p.setAttribute('d', 'M' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' H' + Math.max(x0, xm - 18).toFixed(1) + ' L' + xm.toFixed(1) + ' ' + y1.toFixed(1) + ' H' + x1.toFixed(1));
      leadEls[i].d.setAttribute('cx', x1.toFixed(1)); leadEls[i].d.setAttribute('cy', y1.toFixed(1));
    });
  }
  function enUpdate() {
    if (!seqs.gl) return;
    var t = pin ? clamp((sceneP(en) - 0.04) / 0.8, 0, 1) : clamp((crossP(enFig) - 0.1) / 0.66, 0, 1);
    seqs.gl.set(t);
    claims.forEach(function (c, i) { c.classList.toggle('is-on', pin ? t > 0.3 + i * 0.18 : c.getBoundingClientRect().top < vh * 0.8); });
    if (pin) leadEls.forEach(function (l, i) {
      var r = clamp((t - 0.86 - i * 0.025) / 0.06, 0, 1);
      l.p.style.strokeDashoffset = (1 - r).toFixed(3); l.d.style.opacity = r >= 1 ? '1' : '0';
    });
  }
  if (motion) leadsBuild();

  /* ---------- light and dark surfaces: dark sections arrive by deepening, not by a hard edge */
  var dusk = $$('[data-hr-dusk]').map(function (el) { var c = el.getAttribute('data-hr-dusk').split(','); return [el, c[0], c[1]]; });
  function duskUpdate() {
    dusk.forEach(function (d) {
      if (!motion) { d[0].style.backgroundColor = ''; return; }
      var r = d[0].getBoundingClientRect();
      if (r.top > vh || r.bottom < 0) return;
      d[0].style.backgroundColor = mix(d[1], d[2], smooth(clamp((vh - r.top) / (vh * 0.55), 0, 1)));
    });
  }

  /* ---------- challenge */
  var ch = $('[data-hr-pin="ch"]'), chaps = $$('[data-hr-chap]'), ticks = $$('[data-hr-tick]');
  var AP = [ // aperture per chapter: inset t r b l, scale, origin
    ['0%', '0%', '0%', '0%', 1, '50% 50%'],
    ['8%', '16%', '8%', '0%', 1.22, '35% 20%'],
    ['0%', '0%', '22%', '14%', 1.32, '50% 75%'],
    ['14%', '0%', '0%', '18%', 1.16, '70% 40%']
  ];
  var chIdx = -1;
  function chUpdate(p) {
    ch.style.setProperty('--p', p.toFixed(4));
    var i = clamp(Math.floor(p * 4), 0, 3);
    if (i === chIdx) return;
    chIdx = i;
    ch.style.setProperty('--chi', i);
    chaps.forEach(function (c, k) { c.classList.toggle('is-on', k === i); });
    ticks.forEach(function (t, k) { t.style.opacity = k <= i ? '1' : ''; });
    var a = AP[i], fig = $('[data-hr-ap]', ch);
    fig.style.setProperty('--ap-s', a[4]); fig.style.setProperty('--ap-o', a[5]);
  }
  function chFlow() {
    var best = -1, bd = 1e9;
    chaps.forEach(function (c, k) { var r = c.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - vh * 0.5); if (r.bottom > 0 && r.top < vh && d < bd) { bd = d; best = k; } });
    chaps.forEach(function (c, k) { c.classList.toggle('is-on', k === best); });
  }
  function chReset() {
    chIdx = -1;
    chaps.forEach(function (c, k) { c.classList.toggle('is-on', k === 0); });
    var fig = $('[data-hr-ap]', ch);
    ['--ap-t', '--ap-r', '--ap-b', '--ap-l', '--ap-s', '--ap-o'].forEach(function (v) { fig.style.removeProperty(v); });
    ticks.forEach(function (t) { t.style.opacity = ''; });
  }

  /* ---------- product systems: assembly in real proportions (cm) */
  var sy = $('[data-hr-pin="sy"]'), box = $('[data-hr-stagebox]');
  var SIZE = { razor: [4.2, 13.9], cart1: [4.0, 2.2], cart2: [4.0, 2.2], gel: [5.0, 18.1], cover: [4.3, 2.05], stand: [5.5, 4.87] };
  // keyframes: [p, x, y, z, rotateZ, opacity]
  var K = {
    razor: [[0, 0, 7, -500, -34, 0], [0.12, 0, 3, 0, -10, 1], [0.28, 0, 2.4, 0, 0, 1], [0.46, -3.6, 1.4, 0, 0, 1], [0.7, -3.6, 1.4, 0, 0, 1], [0.86, -4.4, 1.4, 0, 0, 1], [1, -4.4, 1.4, 0, 0, 1]],
    gel:   [[0, 9, 10, -700, 14, 0], [0.32, 9, 10, -700, 14, 0], [0.5, 2.6, 0, 0, 0, 1], [0.7, 2.6, 0, 0, 0, 1], [0.86, 1.8, 0, 0, 0, 1], [1, 1.8, 0, 0, 0, 1]],
    cart1: [[0, -12, 9, -400, -40, 0], [0.36, -12, 9, -400, -40, 0], [0.54, -9.4, 0, 60, 0, 1], [0.7, -9.4, 0, 60, 0, 1], [0.86, -10, 0, 60, 0, 1], [1, -10, 0, 60, 0, 1]],
    cart2: [[0, -14, 12, -400, 30, 0], [0.4, -14, 12, -400, 30, 0], [0.58, -9.4, 2.35, 60, 0, 1], [0.7, -9.4, 2.35, 60, 0, 1], [0.86, -10, 2.35, 60, 0, 1], [1, -10, 2.35, 60, 0, 1]],
    cover: [[0, 13, 8, -300, 40, 0], [0.42, 13, 8, -300, 40, 0], [0.6, 8.2, 0, 40, -6, 1], [0.7, 8.2, 0, 40, -6, 1], [0.86, 6.6, 0, 40, -6, 1], [1, 6.6, 0, 40, -6, 1]],
    stand: [[0, 14, 12, -600, 0, 0], [0.72, 14, 12, -600, 0, 0], [0.88, 11.2, 0, -40, 0, 1], [1, 11.2, 0, -40, 0, 1]]
  };
  var objs = {}, shs = {}, roomy = true, U = 20, FLOOR = 400, SW = 600;
  $$('[data-hr-obj]').forEach(function (o) { objs[o.getAttribute('data-hr-obj')] = o; });
  $$('[data-hr-sh]').forEach(function (o) { shs[o.getAttribute('data-hr-sh')] = o; });
  var floorEl = $('.hr-case-sy__floor'), tagrow = $('[data-hr-tagrow]'), refills = $('[data-hr-refills]'), tags = $$('[data-hr-tag]'), shipFig = $('[data-hr-shipfig]'), stages = $$('[data-hr-stage]');
  function syMeasure() {
    var r = box.getBoundingClientRect();
    roomy = r.height >= 600 && r.width >= 640;
    SW = r.width; U = Math.min(r.height / 26, r.width / 28); FLOOR = Math.min(r.height / 2 + 10 * U, r.height - 5.2 * U);
    floorEl.style.transform = 'translateY(' + FLOOR.toFixed(1) + 'px)';
    tagrow.style.transform = 'translateY(' + (FLOOR + 2.8 * U).toFixed(1) + 'px)';
    Object.keys(objs).forEach(function (k) {
      objs[k].style.width = (SIZE[k][0] * U).toFixed(1) + 'px';
      shs[k].style.width = (SIZE[k][0] * U * 1.25).toFixed(1) + 'px';
    });
    refills.style.width = (8 * 2.6 * U).toFixed(1) + 'px';
  }
  function interp(kf, p) {
    if (p <= kf[0][0]) return kf[0];
    for (var i = 1; i < kf.length; i++) {
      if (p <= kf[i][0]) {
        var a = kf[i - 1], b = kf[i], t = smooth((p - a[0]) / (b[0] - a[0] || 1)), o = [p];
        for (var j = 1; j < a.length; j++) o.push(a[j] + (b[j] - a[j]) * t);
        return o;
      }
    }
    return kf[kf.length - 1];
  }
  var syLast = -1, world = $('[data-hr-world]');
  function syUpdate(p) {
    if (Math.abs(p - syLast) < 0.0005) return;
    syLast = p;
    // camera: starts wide and off-axis, dollies in as the set assembles and settles on the routine
    var cz = motion ? -360 * (1 - smooth(clamp(p / 0.62, 0, 1))) : 0;
    if (world && motion) world.style.perspectiveOrigin = (58 - 12 * smooth(p)).toFixed(1) + '% ' + (20 + 12 * smooth(p)).toFixed(1) + '%';
    Object.keys(objs).forEach(function (k) {
      var v = interp(K[k], p), w = SIZE[k][0] * U, h = SIZE[k][1] * U;
      var x = SW / 2 + v[1] * U - w / 2, y = FLOOR - v[2] * U - h;
      objs[k].style.transform = 'translate3d(' + (x - SW / 2).toFixed(1) + 'px,' + y.toFixed(1) + 'px,' + (v[3] + cz).toFixed(0) + 'px) rotate(' + v[4].toFixed(2) + 'deg)';
      objs[k].style.opacity = v[5].toFixed(3);
      var lift = clamp(v[2] / 10, 0, 1), sw = w * 1.25;
      shs[k].style.transform = 'translate3d(' + (SW / 2 + v[1] * U - sw / 2 - SW / 2).toFixed(1) + 'px,' + (FLOOR - 7).toFixed(1) + 'px,' + (v[3] + cz).toFixed(0) + 'px) scale(' + (1 - lift * 0.4).toFixed(3) + ')';
      shs[k].style.opacity = (v[5] * (1 - lift * 0.75)).toFixed(3);
    });
    var st = p < 0.33 ? 0 : p < 0.7 ? 1 : 2;
    var ry = FLOOR + 0.6 * U;
    refills.style.transform = 'translate3d(-50%,' + ry.toFixed(1) + 'px,' + (120 + cz).toFixed(0) + 'px)';
    refills.classList.toggle('is-on', p > 0.9);
    tags.forEach(function (t, i) { t.classList.toggle('is-on', i === 0 ? p > 0.14 : i === 1 ? p > 0.6 : p > 0.9); });
    if (shipFig) shipFig.classList.toggle('is-on', roomy && p > 0.56 && p < 0.7);
    stages.forEach(function (s, i) { s.classList.toggle('is-on', i === st); });
  }
  // phones and tablets: the assembly is scrubbed by the stage crossing the screen, complete as its top reaches the top
  // starts as the stage's top passes 85% of the screen; complete when its top reaches the top, or, for a stage taller than the screen, when its bottom reaches the bottom
  function syFlowP() { var r = box.getBoundingClientRect(), end = Math.min(0, vh - r.height); return clamp((vh * 0.85 - r.top) / (vh * 0.85 - end), 0, 1); }

  /* ---------- retention path */
  var rt = $('[data-hr-track]'), stations = $$('[data-hr-station]'), pts = $$('[data-hr-pt]');
  var hpath = $('.hr-case-rt__svg--h .hr-case-rt__base'), map = $('.hr-case-rt__map'), SAMP = [];
  if (hpath && hpath.getTotalLength) {
    var L = hpath.getTotalLength();
    for (var si = 0; si <= 240; si++) { var pt = hpath.getPointAtLength(L * si / 240); SAMP.push([pt.x, pt.y]); }
  }
  function rtPlace() { // dots sit on the drawn line above each station (desktop) or on the rail (phones)
    var mr = map.getBoundingClientRect(), horiz = vw > 900;
    stations.forEach(function (s, i) {
      var r = s.getBoundingClientRect(), x, y, drop = 0;
      if (horiz && SAMP.length) {
        x = r.left - mr.left + 5;
        var fx = x / mr.width * 1200, best = SAMP[0];
        SAMP.forEach(function (q) { if (Math.abs(q[0] - fx) < Math.abs(best[0] - fx)) best = q; });
        y = best[1];
        drop = Math.max(0, r.top - mr.top - y - 26);
      } else { x = 11; y = r.top - mr.top + 9; }
      pts[i].style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      pts[i].style.setProperty('--drop', drop.toFixed(0) + 'px');
    });
  }
  function rtUpdate() {
    var r = rt.getBoundingClientRect();
    var p = motion ? clamp((vh * 0.78 - r.top) / (r.height * 0.75), 0, 1) : 1;
    rt.style.setProperty('--rp', p.toFixed(4));
    stations.forEach(function (s, i) { var on = p > 0.18 + i * 0.2; s.classList.toggle('is-on', on); if (pts[i]) pts[i].classList.toggle('is-on', on); });
  }

  /* ---------- results: the camera settles onto a dimensional 4.3x as the count rises with scroll */
  var rs = $('[data-hr-pin="rs"]'), cam = $('[data-hr-cam]'), lys = $$('.hr-case-rs__ly'), lyn = $$('.hr-case-rs__lyn');
  var rsNum = $('[data-hr-count]'), rsScale = $('.hr-case-rs__scale'), rsHero = $('.hr-case-rs__hero'), rsHead = $('.hr-case-rs__head');
  lys.forEach(function (l, i) {
    var k = (i + 1) / lys.length;
    l.style.transform = 'translateZ(' + (-(i + 1) * 2.6).toFixed(1) + 'px)';
    l.style.color = mix('#3a3a3a', '#0c0c0c', k);
  });
  function setCount(v) { var t = v.toFixed(1); if (rsNum.textContent !== t) { rsNum.textContent = t; lyn.forEach(function (n) { n.textContent = t; }); } }
  function rsUpdate(p) {
    var c = smooth(clamp(p / 0.62, 0, 1));
    rs.style.setProperty('--rx', (40 * (1 - c)).toFixed(2) + 'deg');
    rs.style.setProperty('--ry', (-26 * (1 - c)).toFixed(2) + 'deg');
    rs.style.setProperty('--tz', (-340 * (1 - c)).toFixed(1) + 'px');
    rs.style.setProperty('--sweep', (1 - smooth(clamp((p - 0.1) / 0.7, 0, 1))).toFixed(3));
    rs.style.setProperty('--rh', (1 - smooth(clamp(p / 0.12, 0, 1))).toFixed(3));
    rs.style.setProperty('--rl', smooth(clamp((p - 0.5) / 0.14, 0, 1)).toFixed(3));
    setCount(1 + 3.3 * smooth(clamp((p - 0.08) / 0.5, 0, 1)));
    rsHero.classList.add('is-in');
    if (rsScale) rsScale.classList.toggle('is-in', p > 0.6);
  }
  function rsReset() {
    ['--rx', '--ry', '--tz', '--sweep', '--rh', '--rl'].forEach(function (v) { rs.style.removeProperty(v); });
    setCount(4.3);
    if (rsScale) rsScale.classList.add('is-in');
  }

  /* ---------- acquisition: a horizontal track in depth, driven by scroll (desktop) */
  var aqSeq = $('[data-hr-seq]'), aqView = $('[data-hr-hz]'), aqBoard = aqView && $('.hr-case-aq__board', aqView), aqCards = $$('[data-hr-card]');
  var aqStick = $('.hr-case-aq__stick'), hz = false, aqCur = -1;
  function hzOn() { return pin && vw > 900; }
  function aqP() {
    var r = aqSeq.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - vh), 0, 1);
  }
  function aqUpdate() {
    if (!hz) return;
    var p = aqP(), n = aqCards.length, c = p * (n - 1) * 1.08 - 0.04 * (n - 1);
    c = clamp(c, 0, n - 1);
    var i = Math.floor(c), f = c - i, a = aqCards[i], b = aqCards[Math.min(n - 1, i + 1)];
    var ca = a.offsetLeft + a.offsetWidth / 2, cb = b.offsetLeft + b.offsetWidth / 2;
    var tx = aqView.clientWidth / 2 - (ca + (cb - ca) * smooth(f));
    aqBoard.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,0,0)';
    var mid = aqView.clientWidth / 2;
    aqCards.forEach(function (card) {
      var cc = card.offsetLeft + card.offsetWidth / 2 + tx, d = (cc - mid) / Math.max(200, card.offsetWidth + 60);
      var ad = Math.min(Math.abs(d), 2.4);
      // receding cards move outward as they move back, so depth never stacks them on the card in focus
      var sx = (d < 0 ? -1 : 1) * Math.min(ad, 1.6) * 70;
      card.style.transform = 'translate3d(' + sx.toFixed(1) + 'px,0,' + (-Math.min(ad, 1.6) * 130).toFixed(0) + 'px) rotateY(' + clamp(-d * 11, -18, 18).toFixed(2) + 'deg)';
      card.style.opacity = (1 - Math.min(ad, 2) * 0.3).toFixed(3);
    });
    var k = Math.round(c);
    if (k !== aqCur) { aqCur = k; show(k); }
  }
  function hzSet() {
    var want = hzOn();
    if (want === hz) return;
    hz = want;
    aqSeq.classList.toggle('is-hz', hz);
    if (hz) { stop(); aqSeq.classList.remove('is-run'); aqCur = -1; }
    else {
      aqBoard.style.transform = '';
      aqCards.forEach(function (c) { c.style.transform = ''; c.style.opacity = ''; });
      if (motion) { aqSeq.classList.add('is-run'); show(cur); }
    }
  }

  /* ---------- the quote turns from grey to black word by word as it is read down the screen */
  var bq = $('[data-hr-words]'), words = [], wLit = -1;
  if (bq && motion) {
    $$('.hr-case-pt__s', bq).forEach(function (sn) {
      var parts = sn.textContent.split(/(\s+)/);
      sn.textContent = '';
      parts.forEach(function (w) {
        if (!w) return;
        if (/^\s+$/.test(w)) { sn.appendChild(document.createTextNode(w)); return; }
        var e = document.createElement('span'); e.className = 'hr-case-pt__w'; e.textContent = w; sn.appendChild(e); words.push(e);
      });
    });
    bq.classList.add('is-words');
  }
  function wordsUpdate() {
    if (!words.length) return;
    var r = bq.getBoundingClientRect();
    var q = clamp((vh * 0.86 - r.top) / (r.height + vh * 0.3), 0, 1), n = Math.round(q * words.length);
    if (n === wLit) return;
    wLit = n;
    words.forEach(function (w, i) { w.classList.toggle('is-on', i < n); });
  }

  /* ---------- brand parallax */
  var par = $$('[data-hr-speed]');
  function parUpdate() {
    var on = motion, k = vw > 900 ? 1 : 0.5;
    par.forEach(function (f) {
      if (!on) { f.style.transform = ''; return; }
      var r = f.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      var c = r.top + r.height / 2 - vh / 2, s = parseFloat(f.getAttribute('data-hr-speed')) || 0;
      f.style.transform = 'translate3d(0,' + (-c * s * k).toFixed(1) + 'px,0)';
    });
  }

  /* ---------- frame loop */
  function sceneP(s) {
    var r = s.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - vh), 0, 1);
  }
  var ticking = false;
  function frame() {
    ticking = false;
    if (motion) { heroUpdate(); enUpdate(); }
    if (pin) {
      chUpdate(sceneP(ch));
      syUpdate(sceneP(sy));
      rsUpdate(sceneP(rs));
    } else if (motion) {
      chFlow();
      syUpdate(syFlowP());
      rsUpdate(clamp((crossP(rsHero) - 0.1) / 0.45, 0, 1));
    }
    if (motion) { mUpdate(); wordsUpdate(); }
    duskUpdate();
    aqUpdate();
    sfUpdate();
    rtUpdate();
    parUpdate();
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  function onResize() {
    var was = pin;
    setPin();
    syMeasure(); syLast = -1; rtPlace(); hzSet();
    Object.keys(seqs).forEach(function (k) { seqs[k].fit(); });
    leadsPlace();
    if (!pin && !motion) syUpdate(1);
    if (!pin && was) chReset();
    onScroll();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);
  syMeasure(); rtPlace();
  if (!motion) syUpdate(1);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { syMeasure(); rtPlace(); leadsPlace(); syLast = -1; onScroll(); });
  leadsPlace();

  /* ---------- storefront demo */
  var demo = $('[data-hr-demo]');
  var S = { mode: 'clear', fin: 'onyx', start: 'set', sub: 'sub', cad: '3' };
  var PRICE = { handle: 12, set: 20 }, REFILL = 25, FREE = 30;
  var CADN = { '2': 'every 2 months', '3': 'every 3 months', '6': 'every 6 months' };
  var pills = $$('[data-hr-pl]');
  function sfUpdate() {
    if (!demo || !motion) return;
    var r = demo.getBoundingClientRect();
    if (r.top > vh || r.bottom < 0) return;
    demo.style.setProperty('--sfq', clamp((vh - r.top) / (vh * 0.7), 0, 1).toFixed(3));
  }
  function lightPillars(list) { pills.forEach(function (p, i) { p.classList.toggle('is-on', list.indexOf(i) > -1); }); }
  function render() {
    demo.classList.toggle('is-frag', S.mode === 'frag');
    $$('[data-hr-mode]', demo).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-hr-mode') === S.mode)); });
    $$('[data-hr-fin]', demo).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-hr-fin') === S.fin)); });
    $$('[data-hr-start]', demo).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-hr-start') === S.start)); });
    $$('[data-hr-sub]', demo).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-hr-sub') === S.sub)); });
    $$('[data-hr-cad]', demo).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-hr-cad') === S.cad)); });
    $('.hr-case-sf__cad', demo).hidden = S.sub !== 'sub';
    var has3d = root.classList.contains('hr-case--3d') && S.fin !== 'clay';
    demo.classList.toggle('is-3d', has3d);
    if (demo.getAttribute('data-hr-fin-cur') !== S.fin) {
      demo.setAttribute('data-hr-fin-cur', S.fin);
      root.dispatchEvent(new CustomEvent('hrcase:finish', { detail: S.fin }));
    }
    $$('[data-hr-img]', demo).forEach(function (im) {
      var k = im.getAttribute('data-hr-img');
      im.classList.toggle('is-on', k === 'set' ? (S.start === 'set' && S.fin === 'onyx') : k === S.fin);
    });
    var today = PRICE[S.start] + (S.sub === 'once' ? REFILL : 0);
    var t = $('[data-hr-today]', demo);
    t.innerHTML = '$' + today + (S.start === 'set' ? ' <s>$' + (27 + (S.sub === 'once' ? REFILL : 0)) + '</s>' : '');
    var then = S.sub === 'sub' ? '8 cartridges, $25, ' + CADN[S.cad] + ', 5% off every subscribed order' :
      S.sub === 'once' ? 'Refills added to this order. No repeat delivery.' : 'Nothing scheduled.';
    $('[data-hr-then]', demo).textContent = then;
    var gap = FREE - today;
    $('[data-hr-fill]', demo).style.setProperty('--fill', clamp(today / FREE, 0, 1).toFixed(3));
    $('[data-hr-ship]', demo).textContent = gap > 0 ? '$' + gap + ' away from free shipping (orders over $30)' : 'Free shipping unlocked (orders over $30)';
  }
  if (demo) {
    demo.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !demo.contains(b)) return;
      if (b.hasAttribute('data-hr-mode')) { S.mode = b.getAttribute('data-hr-mode'); lightPillars(S.mode === 'clear' ? [0, 1, 2, 4] : []); }
      else if (b.hasAttribute('data-hr-fin')) { S.fin = b.getAttribute('data-hr-fin'); lightPillars([3, 7]); }
      else if (b.hasAttribute('data-hr-start')) { S.start = b.getAttribute('data-hr-start'); lightPillars([4, 5]); }
      else if (b.hasAttribute('data-hr-sub')) { S.sub = b.getAttribute('data-hr-sub'); lightPillars([6, 4]); }
      else if (b.hasAttribute('data-hr-cad')) { S.cad = b.getAttribute('data-hr-cad'); lightPillars([6]); }
      else return;
      render();
    });
    render();
    root.addEventListener('hrcase:3d', render);
  }

  /* ---------- acquisition sequence */
  var seq = $('[data-hr-seq]'), cards = $$('[data-hr-card]'), steps = $$('[data-hr-step]'), cur = 0, timer = null, seen = false, manual = false;
  function show(i) {
    cur = i;
    cards.forEach(function (c, k) { c.classList.toggle('is-on', k === i); c.classList.toggle('is-done', k < i); });
    steps.forEach(function (s, k) { s.setAttribute('aria-pressed', String(k === i)); });
  }
  function run() {
    if (timer || manual || !motion) return;
    if (hz) return;
    timer = setInterval(function () { show((cur + 1) % cards.length); }, 2600);
  }
  function stop() { clearInterval(timer); timer = null; }
  if (seq) {
    if (motion && !hz) { seq.classList.add('is-run'); show(0); }
    seq.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hr-step]');
      if (!b) return;
      var i = +b.getAttribute('data-hr-step');
      if (hz) { // scroll to where the track centres that card
        var r = seq.getBoundingClientRect(), n = cards.length;
        var p = clamp((i / (n - 1) + 0.04) / 1.08, 0, 1);
        window.scrollTo({ top: window.pageYOffset + r.top + p * (r.height - vh) + 2, behavior: 'smooth' });
        return;
      }
      manual = true; stop(); seq.classList.add('is-run');
      show(i);
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { if (!seen) { seen = true; } run(); } else stop(); });
      }, { threshold: 0.3 }).observe(seq);
    }
  }

  hzSet();
  frame();

  /* ---------- count-up */
  $$('[data-hr-count]').forEach(function (el) {
    var to = parseFloat(el.getAttribute('data-hr-count')), from = parseFloat(el.getAttribute('data-hr-from')) || 0;
    if (!motion || !('IntersectionObserver' in window)) return;
    el.textContent = from.toFixed(1);
    lyn.forEach(function (n) { n.textContent = from.toFixed(1); });
    var ob = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      ob.disconnect();
      var t0 = performance.now();
      if (motion) return; // the count follows scroll (pinned and flow)
      (function step(t) {
        var k = clamp((t - t0) / 2000, 0, 1), e = 1 - Math.pow(1 - k, 3);
        if (pin) return;
        setCount(from + (to - from) * e);
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    }, { threshold: 0.5 });
    ob.observe(el);
  });
})();
