/* =====================================================================
   UDD STUDIO × MESSOLD — CASE STUDY · page behaviour
   No libraries. If the host page already runs GSAP ScrollTrigger, it is
   refreshed after layout changes; nothing here depends on it.
   Root state classes (set inline in the markup, kept in sync here):
     .udd-case--js      script running
     .udd-case--reveal  script running and motion allowed
     .udd-case--motion  reveal + viewport wider than 900px: pinned stories
   Everything is scoped to #udd-case.
   ===================================================================== */
(function () {
  'use strict';
  var root = document.getElementById('udd-case');
  if (!root) return;

  var NS = 'http://www.w3.org/2000/svg';
  var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduced = mq.matches;
  var $ = function (s, c) { return (c || root).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || root).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var r1 = function (n) { return Math.round(n * 10) / 10; };
  var r2 = function (n) { return Math.round(n * 100) / 100; };
  var easeIO = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var el = function (tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  var mobile = function () { return window.innerWidth <= 760; };
  var motion = function () { return root.classList.contains('udd-case--motion'); };
  function syncState() {
    root.classList.add('udd-case--js');
    root.classList.toggle('udd-case--reveal', !reduced);
    root.classList.toggle('udd-case--motion', !reduced && window.innerWidth > 900);
  }

  /* ------------------------------------------------------------------
     1. HERO — the photograph is uncovered by a flowing fabric edge
     ------------------------------------------------------------------ */
  var hero = $('.udd-case-hero');
  var heroReveal = $('.udd-case-hero__reveal');
  var hem = $('.udd-case-hero__hem');
  var hemPath = hem ? $('path', hem) : null;
  var heroDone = false;

  function fabricEdge(t, start, end) {
    /* the edge is a soft diagonal with a travelling ripple, like cloth drawn across */
    var base = start + (end - start) * easeIO(t);
    var slope = -22 * (1 - t);
    var amp = 6.5 * (1 - t * .7);
    var ph = t * 6.2;
    var pts = [], N = 32;
    for (var i = 0; i <= N; i++) {
      var y = i / N;
      var x = base + slope * (y - .5) + amp * Math.sin(Math.PI * 2 * 1.15 * y + ph) + amp * .35 * Math.sin(Math.PI * 2 * 2.7 * y - ph * 1.3);
      pts.push([r2(x), r2(y * 100)]);
    }
    return pts;
  }
  function drawHero(t) {
    var start = motion() ? 30 : -30, end = 140;
    var pts = fabricEdge(t, start, end);
    var poly = ['-20% -5%'].concat(pts.map(function (p, i) {
      var y = i === 0 ? -5 : i === pts.length - 1 ? 105 : p[1];
      return p[0] + '% ' + y + '%';
    })).concat(['-20% 105%']);
    heroReveal.style.clipPath = 'polygon(' + poly.join(',') + ')';
    if (hemPath) hemPath.setAttribute('d', 'M' + pts.map(function (p) { return p[0] + ' ' + p[1]; }).join('L'));
    hero.style.setProperty('--udd-r', easeOut(t).toFixed(4));
    hero.style.setProperty('--udd-hem', t < .08 ? (t / .08).toFixed(3) : t > .8 ? ((1 - t) / .2).toFixed(3) : '1');
  }
  function startHero() {
    if (!hero || !heroReveal) return;
    if (reduced) { finishHero(); return; }
    var dur = 1900, t0 = null, typed = false;
    drawHero(0);
    function step(now) {
      if (t0 === null) t0 = now;
      var t = clamp((now - t0) / dur, 0, 1);
      drawHero(t);
      if (!typed && t > .32) { typed = true; hero.classList.add('is-in'); }
      if (t < 1) requestAnimationFrame(step); else finishHero();
    }
    /* wait for the photograph so the reveal never uncovers an empty frame */
    var img = $('.udd-case-hero__img');
    var go = function () { requestAnimationFrame(step); };
    if (img && !img.complete) {
      var started = false;
      var once = function () { if (!started) { started = true; go(); } };
      img.addEventListener('load', once, { once: true });
      img.addEventListener('error', once, { once: true });
      setTimeout(once, 1200);
    } else go();
  }
  function finishHero() {
    heroDone = true;
    if (!hero) return;
    hero.classList.add('is-in');
    if (heroReveal) heroReveal.style.clipPath = 'none';
    hero.style.setProperty('--udd-r', '1');
    hero.style.setProperty('--udd-hem', '0');
  }

  /* ------------------------------------------------------------------
     2. SPLITTING — words for the quote, characters for the figures
     ------------------------------------------------------------------ */
  function splitWords(node) {
    $$('p', node).forEach(function (p) {
      if (p._uddSplit) return; p._uddSplit = true;
      var text = p.textContent.trim().replace(/\s+/g, ' ');
      var words = text.split(' ');
      p.setAttribute('aria-label', text);
      p.textContent = '';
      words.forEach(function (w, i) {
        var o = document.createElement('span'); o.className = 'udd-case-word'; o.setAttribute('aria-hidden', 'true');
        var s = document.createElement('span'); s.textContent = w; s.style.setProperty('--udd-i', i);
        o.appendChild(s); p.appendChild(o);
        if (i < words.length - 1) p.appendChild(document.createTextNode(' '));
      });
    });
  }
  /* figures roll in character by character: the final value is the only value ever shown */
  function splitDigits(scope) {
    var n = 0;
    $$('[data-udd-value]', scope).forEach(function (v) {
      if (v._uddSplit) return; v._uddSplit = true;
      var text = v.textContent;
      var sr = document.createElement('span'); sr.className = 'udd-case-sr'; sr.textContent = text;
      var vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true'); vis.style.display = 'inline-flex';
      Array.from(text).forEach(function (ch) {
        var m = document.createElement('span'); m.className = 'udd-case-chm';
        var c = document.createElement('span'); c.className = 'udd-case-ch'; c.textContent = ch === ' ' ? ' ' : ch;
        c.style.setProperty('--udd-i', n++);
        m.appendChild(c); vis.appendChild(m);
      });
      v.textContent = ''; v.appendChild(sr); v.appendChild(vis);
    });
  }
  $$('[data-udd-reveal="lines"]').forEach(function (n) { $$('.udd-case-mask > span', n).forEach(function (s, i) { s.style.setProperty('--udd-i', i); }); });
  $$('[data-udd-reveal="words"]').forEach(splitWords);
  $$('[data-udd-reveal="digits"]').forEach(splitDigits);
  $$('.udd-case-globe__routes path').forEach(function (p, i) { p.style.setProperty('--udd-i', i); });
  $$('.udd-case-globe__pin:not(.udd-case-globe__pin--home)').forEach(function (p, i) { p.style.setProperty('--udd-i', i); });

  /* ------------------------------------------------------------------
     3. ONE-SHOT REVEALS
     ------------------------------------------------------------------ */
  /* elements clipped to nothing never intersect: those are watched through their parent */
  var CLIPPED = '.udd-case-story__inline, .udd-case-eco__shot, .udd-case-challenge__stage';
  var reveals = $$('[data-udd-reveal], [data-udd-chart], .udd-case-craft__piece, .udd-case-story__inline, .udd-case-eco__shot, .udd-case-challenge__stage');
  if (reduced || !('IntersectionObserver' in window)) {
    reveals.forEach(function (n) { n.classList.add('is-in', 'is-live'); });
  } else {
    var watch = new Map();
    reveals.forEach(function (n) {
      var w = n.matches(CLIPPED) ? n.parentElement : n;
      if (!watch.has(w)) watch.set(w, []);
      watch.get(w).push(n);
    });
    var rio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        (watch.get(e.target) || []).forEach(function (t) {
          t.classList.add('is-in');
          if (t.getAttribute('data-udd-reveal') === 'map') setTimeout(function () { t.classList.add('is-live'); }, 3000);
        });
        rio.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.06 });
    watch.forEach(function (_, w) { rio.observe(w); });
  }

  /* ------------------------------------------------------------------
     4. SCROLL ENGINE
     ------------------------------------------------------------------ */
  var vh = window.innerHeight;
  var hooks = [];
  var ticking = false;
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  function frame() {
    ticking = false;
    vh = window.innerHeight;
    if (reduced) return;
    for (var i = 0; i < hooks.length; i++) hooks[i]();
  }
  window.addEventListener('scroll', request, { passive: true });
  /* progress through a pinned section: 0 when it reaches the top, 1 when it lets go */
  function pinP(node) {
    var r = node.getBoundingClientRect();
    return { p: clamp(-r.top / Math.max(1, r.height - vh), 0, 1), top: r.top, bottom: r.bottom, h: r.height };
  }
  function near(r) { return r.bottom > -vh * .5 && r.top < vh * 1.5; }

  /* hero: the framed photograph opens to full bleed, the type lifts away */
  hooks.push(function () {
    if (!hero) return;
    var r = hero.getBoundingClientRect();
    if (!near(r)) return;
    var e = motion() ? easeIO(clamp(-r.top / Math.max(1, (r.height - vh) * .85), 0, 1)) : clamp(-r.top / Math.max(1, r.height), 0, 1);
    hero.style.setProperty('--udd-e', e.toFixed(4));
  });

  /* craft: three details open from their crop into the whole garment */
  var craft = $('.udd-case-craft');
  var craftPieces = craft ? $$('.udd-case-craft__piece', craft) : [];
  function cropOf(piece) {
    var cs = getComputedStyle(piece);
    return ['--udd-ct', '--udd-cr', '--udd-cb', '--udd-cl'].map(function (k) { return parseFloat(cs.getPropertyValue(k)) || 0; });
  }
  craftPieces.forEach(function (p) { p._uddCrop = cropOf(p); });
  hooks.push(function () {
    if (!craft || !motion()) return;
    var s = pinP(craft);
    if (!near(s)) return;
    var seg = .26;
    craftPieces.forEach(function (piece, i) {
      var t = easeIO(clamp((s.p - .04 - i * seg) / seg, 0, 1));
      var c = piece._uddCrop, k = 1 - t;
      var frameEl = $('.udd-case-craft__frame', piece), img = $('img', piece);
      frameEl.style.clipPath = 'inset(' + c.map(function (v) { return r2(v * k) + '%'; }).join(' ') + ')';
      /* zoom: the crop starts enlarged, then settles into the full composition */
      var ox = c[3] + (100 - c[1] - c[3]) / 2, oy = c[0] + (100 - c[0] - c[2]) / 2;
      img.style.transformOrigin = r1(ox) + '% ' + r1(oy) + '%';
      img.style.transform = 'scale(' + (1 + .55 * k).toFixed(4) + ')';
      piece.style.setProperty('--udd-o', t.toFixed(3));
    });
  });
  function craftReset() {
    craftPieces.forEach(function (piece) {
      var f = $('.udd-case-craft__frame', piece), img = $('img', piece);
      f.style.clipPath = ''; img.style.transform = ''; img.style.transformOrigin = '';
      piece.style.removeProperty('--udd-o');
    });
  }

  /* sticky stories: the photograph changes as each chapter reaches the reading line */
  var stepGroups = $$('[data-udd-steps]').map(function (g) {
    var kind = g.getAttribute('data-udd-steps');
    var texts = kind === 'story' ? $$('.udd-case-story__chapter', g) : $$('.udd-case-challenge__item', g);
    var shots = kind === 'story' ? $$('.udd-case-story__shot', g) : $$('.udd-case-challenge__stage img', g);
    return { g: g, texts: texts, shots: shots, roll: $('.udd-case-roll', g), last: -1 };
  });
  function setStep(o, idx) {
    if (idx === o.last) return;
    o.last = idx;
    o.texts.forEach(function (t, i) { t.classList.toggle('is-active', i === idx); t.classList.toggle('is-past', i < idx); });
    o.shots.forEach(function (t, i) { t.classList.toggle('is-active', i === idx); t.classList.toggle('is-past', i < idx); });
    if (o.roll) o.roll.style.setProperty('--udd-step', idx);
  }
  hooks.push(function () {
    if (!motion()) return;
    stepGroups.forEach(function (o) {
      var r = o.g.getBoundingClientRect();
      if (!near(r)) return;
      var idx = 0;
      o.texts.forEach(function (t, i) { if (t.getBoundingClientRect().top < vh * .55) idx = i; });
      setStep(o, idx);
      /* a slow drift on the active photograph */
      var shot = o.shots[idx];
      var img = shot && (shot.tagName === 'IMG' ? null : $('img', shot));
      if (img) img.style.setProperty('--udd-dr', r1(clamp((vh / 2 - r.top) / r.height, 0, 1) * -24));
    });
  });

  /* ecosystem: seven disciplines, one at a time, joined by a drawn rail */
  var eco = $('.udd-case-eco');
  var ecoStages = eco ? $$('.udd-case-eco__stage', eco) : [];
  var ecoNodes = eco ? $$('.udd-case-eco__nodes li', eco) : [];
  var ecoRail = eco ? $('.udd-case-eco__rail', eco) : null;
  var ecoList = eco ? $('.udd-case-eco__stages', eco) : null;
  var ecoLast = -2;
  hooks.push(function () {
    if (!eco) return;
    var s = pinP(eco);
    if (!near(s)) return;
    if (motion()) {
      var n = ecoStages.length;
      var idx = s.top > vh * .42 ? -1 : clamp(Math.floor(s.p * n * .9999), 0, n - 1);
      if (ecoRail) ecoRail.style.setProperty('--udd-rail', clamp((s.p * n - .5) / (n - 1), 0, 1).toFixed(4));
      if (idx === ecoLast) return;
      ecoLast = idx;
      ecoStages.forEach(function (st, i) { st.classList.toggle('is-active', i === idx); st.setAttribute('aria-current', i === idx ? 'step' : 'false'); });
      ecoNodes.forEach(function (nd, i) { nd.classList.toggle('is-lit', i <= idx); nd.classList.toggle('is-active', i === idx); });
    } else if (ecoList) {
      /* stacked layout: a vertical line draws down the list as you read */
      var r = ecoList.getBoundingClientRect();
      ecoList.style.setProperty('--udd-rail', clamp((vh * .7 - r.top) / r.height, 0, 1).toFixed(4));
      ecoStages.forEach(function (st) { st.classList.toggle('is-lit', st.getBoundingClientRect().top < vh * .7); });
    }
  });
  function ecoReset() {
    ecoLast = -2;
    ecoStages.forEach(function (st, i) { st.classList.toggle('is-active', i === 0); st.classList.remove('is-lit'); st.removeAttribute('aria-current'); });
    ecoNodes.forEach(function (nd) { nd.classList.remove('is-lit', 'is-active'); });
  }

  /* archive: a full-bleed festive photograph narrows into a split with its story */
  var wide = $('[data-udd-pin="wide"]');
  hooks.push(function () {
    if (!wide || !motion()) return;
    var s = pinP(wide);
    if (!near(s)) return;
    var r = wide.getBoundingClientRect();
    /* framed while approaching, full bleed as it pins, then it splits */
    var a = s.top > 0 ? clamp(s.top / vh, 0, 1) : 0;
    var split = easeIO(clamp((s.p - .3) / .45, 0, 1));
    wide.style.setProperty('--udd-a', (1 - easeOut(1 - a)).toFixed(4));
    wide.style.setProperty('--udd-s', split.toFixed(4));
    void r;
  });

  /* growth: four verified figures, one composition each */
  var growth = $('[data-udd-pin="growth"]');
  var figs = growth ? $$('.udd-case-fig', growth) : [];
  var gIndex = growth ? $$('.udd-case-growth__index li', growth) : [];
  var gLast = -2;
  hooks.push(function () {
    if (!growth || !motion()) return;
    var s = pinP(growth);
    if (!near(s)) return;
    var n = figs.length;
    var idx = s.top > vh * .35 ? -1 : clamp(Math.floor(s.p * n * .9999), 0, n - 1);
    if (idx === gLast) return;
    gLast = idx;
    figs.forEach(function (f, i) { f.classList.toggle('is-active', i === idx); f.classList.toggle('is-past', idx > -1 && i < idx); });
    gIndex.forEach(function (li, i) { li.classList.toggle('is-active', i === idx); });
  });
  function growthReset() {
    gLast = -2;
    figs.forEach(function (f, i) { f.classList.toggle('is-active', i === 0); f.classList.remove('is-past'); });
    gIndex.forEach(function (li) { li.classList.remove('is-active'); });
  }

  /* sections that arrive with a curved, fabric-like top edge */
  var waves = $$('[data-udd-wave]');
  hooks.push(function () {
    waves.forEach(function (w, wi) {
      var r = w.getBoundingClientRect();
      if (r.top > vh * 1.2 || r.bottom < 0) return;
      var e = clamp((vh - r.top) / (vh * .85), 0, 1);
      if (e >= 1) { if (w.style.clipPath) w.style.clipPath = ''; return; }
      var amp = Math.min(150, vh * .17) * (1 - easeOut(e));
      var ph = wi * 1.7 + e * 2.4, pts = [];
      for (var i = 0; i <= 20; i++) {
        var x = i / 20;
        var y = amp * (.55 + .45 * Math.sin(Math.PI * 2 * (x * 1.1) + ph)) * (.6 + .4 * Math.sin(Math.PI * x));
        pts.push(r1(x * 100) + '% ' + r1(y) + 'px');
      }
      w.style.clipPath = 'polygon(' + pts.join(',') + ',100% 100%,0 100%)';
    });
  });
  function wavesReset() { waves.forEach(function (w) { w.style.clipPath = ''; }); }

  /* controlled parallax on gallery plates (desktop and tablet only) */
  var drifts = $$('[data-udd-drift]');
  hooks.push(function () {
    if (mobile()) return;
    drifts.forEach(function (n) {
      var r = n.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      var k = parseFloat(n.getAttribute('data-udd-drift')) || 0;
      var c = (r.top + r.height / 2 - vh / 2) / vh;
      n.style.transform = 'translate3d(0,' + r1(c * k * -120) + 'px,0)';
    });
  });
  function driftReset() { drifts.forEach(function (n) { n.style.transform = ''; }); }

  /* storefront: the screens settle into a composed stack as the section arrives */
  var store = $('.udd-case-store');
  var stage = $('.udd-case-store__stage');
  hooks.push(function () {
    if (!stage || mobile()) return;
    var r = store.getBoundingClientRect();
    if (!near(r)) return;
    var p = clamp((vh - r.top) / (vh + r.height), 0, 1);
    stage.style.setProperty('--udd-q', easeOut(clamp(p / .45, 0, 1)).toFixed(4));
  });

  /* ------------------------------------------------------------------
     5. CONVERSION PATH — a line drawn through four stations
     ------------------------------------------------------------------ */
  var threads = $$('[data-udd-thread]').map(function (field) {
    var svg = $('svg', field);
    var knots = $$('[data-udd-knot]', field);
    var needle = $('.udd-case-path__needle', field);
    var section = field.closest('section');
    var o = { field: field, svg: svg, knots: knots, needle: needle, section: section, path: null, len: 0, stops: [] };
    o.build = function () {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var fb = field.getBoundingClientRect();
      var W = fb.width, H = fb.height;
      svg.setAttribute('viewBox', '0 0 ' + r1(W) + ' ' + r1(H));
      var pts = knots.map(function (k) {
        var d = $('.udd-case-station__dot', k).getBoundingClientRect();
        return [d.left + d.width / 2 - fb.left, d.top + d.height / 2 - fb.top];
      });
      if (!pts.length) return;
      var vertical = pts.length > 1 && Math.abs(pts[pts.length - 1][0] - pts[0][0]) < 4;
      var list = knots[0].parentElement;
      var cg = parseFloat(getComputedStyle(list).columnGap) || 24;
      var R = 14, d, i;
      /* orthogonal routing: along the top of each station, down the gutter, never across text */
      var start = vertical ? [pts[0][0], pts[0][1] - 40] : [pts[0][0] - Math.min(48, pts[0][0] + 40), pts[0][1]];
      d = 'M' + r1(start[0]) + ' ' + r1(start[1]) + 'L' + r1(pts[0][0]) + ' ' + r1(pts[0][1]);
      for (i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i];
        if (vertical || Math.abs(a[1] - b[1]) < 2) { d += 'L' + r1(b[0]) + ' ' + r1(b[1]); continue; }
        var gx = b[0] - cg / 2, dir = b[1] > a[1] ? 1 : -1;
        var rr = Math.min(R, Math.abs(b[1] - a[1]) / 2, Math.max(2, gx - a[0]) / 2);
        d += 'L' + r1(gx - rr) + ' ' + r1(a[1]) + 'Q' + r1(gx) + ' ' + r1(a[1]) + ' ' + r1(gx) + ' ' + r1(a[1] + dir * rr);
        d += 'L' + r1(gx) + ' ' + r1(b[1] - dir * rr) + 'Q' + r1(gx) + ' ' + r1(b[1]) + ' ' + r1(gx + rr) + ' ' + r1(b[1]);
        d += 'L' + r1(b[0]) + ' ' + r1(b[1]);
      }
      var last = pts[pts.length - 1];
      d += vertical ? 'L' + r1(last[0]) + ' ' + r1(Math.min(H, last[1] + 40)) : 'L' + r1(Math.max(W, last[0] + 40)) + ' ' + r1(last[1]);
      el('path', { 'class': 'udd-case-path-ghost', d: d }, svg);
      var path = el('path', { 'class': 'udd-case-path-line', d: d, pathLength: 1 }, svg);
      o.path = path;
      o.len = path.getTotalLength();
      var stops = [], k = 0, steps = 500;
      for (i = 0; i <= steps && k < pts.length; i++) {
        var pt = path.getPointAtLength(o.len * i / steps);
        if (Math.hypot(pt.x - pts[k][0], pt.y - pts[k][1]) < 3) { stops.push(i / steps); k++; }
      }
      while (stops.length < pts.length) stops.push(stops.length / pts.length);
      o.stops = stops;
      o.tick();
    };
    o.tick = function () {
      if (!o.path) return;
      var fb = field.getBoundingClientRect();
      var t = reduced ? 1 : clamp((vh * .8 - fb.top) / (fb.height + vh * .05), 0, 1);
      field.style.setProperty('--udd-t', t.toFixed(4));
      knots.forEach(function (kn, i) { kn.classList.toggle('is-on', t >= o.stops[i] - .005); });
      if (needle) {
        var pt = o.path.getPointAtLength(o.len * t);
        needle.style.transform = 'translate3d(' + r1(pt.x) + 'px,' + r1(pt.y) + 'px,0)';
        if (section) section.classList.toggle('is-live', t > 0 && t < 1 && !reduced);
      }
    };
    return o;
  });
  hooks.push(function () { threads.forEach(function (t) { t.tick(); }); });

  /* ------------------------------------------------------------------
     6. CHARTS — monochrome, one axis each, hover + keyboard tooltip
     ------------------------------------------------------------------ */
  var FY = ['FY18-19', 'FY19-20', 'FY20-21', 'FY21-22', 'FY22-23', 'FY23-24', 'FY24-25'];
  var SALES = [0.0548, 0.18, 0.84, 1.08, 1.82, 3.00, 5.45]; /* ₹ crore */
  var SALES_T = ['₹5.48 L', '₹18 L', '₹84 L', '₹1.08 Cr', '₹1.82 Cr', '₹3.00 Cr', '₹5.45 Cr'];
  var ORDERS = ['58', '125', '766', null, '2,343', null, '4,592'];
  var ROAS = [4.10, 3.80, 4.10, 4.80, null, 5.09, 5.40];
  var INTL = [
    { fy: 'FY21-22', v: 50.8, t: '$50.8K', note: 'US · AOV $310' },
    { fy: 'FY22-23', v: 59.6, t: '$59.6K', note: 'Expanded to UK & Singapore' },
    { fy: 'FY23-24', v: 111.4, t: '$111.4K', note: '340+ orders · AOV $327' },
    { fy: 'FY24-25', v: 174.8, t: '$174.8K', note: 'ROAS 3.40x · AOV $361' }
  ];
  var tip = $('.udd-case-tip');
  var tipOwner = null;
  function showTip(target, html) {
    if (!tip) return;
    tip.innerHTML = html; tip.hidden = false;
    var r = target.getBoundingClientRect();
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var x = clamp(r.left + r.width / 2 - tw / 2, 8, window.innerWidth - tw - 8);
    var y = r.top - th - 10; if (y < 8) y = r.bottom + 10;
    tip.style.left = Math.round(x) + 'px'; tip.style.top = Math.round(y) + 'px';
    tipOwner = target;
  }
  function hideTip() { if (tip) { tip.hidden = true; tipOwner = null; } }
  window.addEventListener('scroll', function () { if (tipOwner && document.activeElement !== tipOwner) hideTip(); }, { passive: true });
  function hitTargets(svg, rects, ring) {
    rects.forEach(function (h) {
      var hit = el('rect', { 'class': 'udd-case-c-hit', x: h.x, y: h.y, width: h.w, height: h.h, tabindex: 0, role: 'button', 'aria-label': h.label }, svg);
      var on = function () { showTip(hit, h.html); ring.setAttribute('class', 'udd-case-c-focus is-on'); ring.setAttribute('cx', h.cx); ring.setAttribute('cy', h.cy); };
      var off = function () { hideTip(); ring.setAttribute('class', 'udd-case-c-focus'); };
      hit.addEventListener('pointerenter', on); hit.addEventListener('pointerleave', off);
      hit.addEventListener('focus', on); hit.addEventListener('blur', off);
      hit.addEventListener('click', on);
      hit.addEventListener('keydown', function (e) { if (e.key === 'Escape') { off(); hit.blur(); } });
    });
  }
  function chart(fig) {
    var kind = fig.getAttribute('data-udd-chart');
    var plot = $('.udd-case-trace__plot', fig);
    if (!plot) return;
    plot.innerHTML = '';
    var W = Math.max(280, Math.round(plot.clientWidth)), H = Math.max(160, Math.round(plot.clientHeight || W * .5));
    var small = W < 460;
    var m = { t: 28, r: small ? 10 : 18, b: 30, l: small ? 46 : 56 };
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true', focusable: 'false' }, plot);
    var iw = W - m.l - m.r, ih = H - m.t - m.b;
    var g = el('g', {}, svg);
    var labels = kind === 'intl' ? INTL.map(function (d) { return d.fy; }) : FY;
    var n = labels.length, band = iw / n;
    var X = function (i) { return m.l + band * (i + .5); };
    var max, ticks, fmt;
    if (kind === 'sales') { max = 6; ticks = [0, 2, 4, 6]; fmt = function (t) { return '₹' + t + ' Cr'; }; }
    else if (kind === 'roas') { max = 6; ticks = [0, 2, 4, 6]; fmt = function (t) { return t + 'x'; }; }
    else { max = 200; ticks = [0, 100, 200]; fmt = function (t) { return '$' + t + 'K'; }; }
    var Y = function (v) { return m.t + ih - (v / max) * ih; };
    ticks.forEach(function (t) {
      el('line', { 'class': t === 0 ? 'udd-case-c-base' : 'udd-case-c-grid', x1: m.l, x2: W - m.r, y1: r1(Y(t)), y2: r1(Y(t)) }, g);
      var tx = el('text', { 'class': 'udd-case-c-ax', x: m.l - 8, y: r1(Y(t) + 4), 'text-anchor': 'end' }, g); tx.textContent = fmt(t);
    });
    labels.forEach(function (l, i) {
      if (small && kind !== 'intl' && i % 2 === 1 && i !== n - 1) return;
      var tx = el('text', { 'class': 'udd-case-c-ax', x: r1(X(i)), y: H - 8, 'text-anchor': 'middle' }, g);
      tx.textContent = small ? l.replace('FY', '') : l;
    });
    var ring = el('circle', { 'class': 'udd-case-c-focus', r: 9, cx: 0, cy: 0 }, svg);
    var hits = [];
    if (kind === 'sales') {
      el('path', { 'class': 'udd-case-c-line', d: SALES.map(function (v, i) { return (i ? 'L' : 'M') + r1(X(i)) + ' ' + r1(Y(v)); }).join(''), pathLength: 1 }, g);
      SALES.forEach(function (v, i) {
        el('circle', { 'class': 'udd-case-c-knot', cx: r1(X(i)), cy: r1(Y(v)), r: 4 }, g).style.setProperty('--udd-i', i);
        if (i === 0 || i === n - 1 || (!small && i === 3)) {
          var t = el('text', { 'class': 'udd-case-c-val', x: r1(X(i)), y: r1(Y(v) - 12), 'text-anchor': i === n - 1 ? 'end' : 'middle' }, g);
          t.textContent = SALES_T[i]; t.style.setProperty('--udd-i', i);
        }
        hits.push({ x: r1(X(i) - band / 2), y: m.t, w: r1(band), h: ih, cx: r1(X(i)), cy: r1(Y(v)),
          label: FY[i] + ': India sales ' + SALES_T[i] + (ORDERS[i] ? ', ' + ORDERS[i] + ' domestic orders' : ''),
          html: '<b>' + FY[i] + '</b><span>India sales ' + SALES_T[i] + '</span>' + (ORDERS[i] ? '<span>' + ORDERS[i] + ' domestic orders</span>' : '<span>Orders not reported</span>') });
      });
    } else if (kind === 'roas') {
      /* the line breaks where the year was not reported: no bridging */
      var seg = '', pen = false;
      ROAS.forEach(function (v, i) { if (v == null) { pen = false; return; } seg += (pen ? 'L' : 'M') + r1(X(i)) + ' ' + r1(Y(v)); pen = true; });
      el('path', { 'class': 'udd-case-c-line', d: seg, pathLength: 1 }, g);
      ROAS.forEach(function (v, i) {
        if (v == null) {
          el('circle', { 'class': 'udd-case-c-na', cx: r1(X(i)), cy: r1(Y(4.4)), r: 4 }, g);
          el('text', { 'class': 'udd-case-c-ax', x: r1(X(i)), y: r1(Y(4.4) - 12), 'text-anchor': 'middle' }, g).textContent = 'n/r';
        } else {
          el('circle', { 'class': 'udd-case-c-knot', cx: r1(X(i)), cy: r1(Y(v)), r: 3.5 }, g).style.setProperty('--udd-i', i);
        }
        if (i === 0 || i === n - 1) {
          var t = el('text', { 'class': 'udd-case-c-val', x: r1(X(i)), y: r1(Y(v) - 12), 'text-anchor': i === n - 1 ? 'end' : 'start' }, g);
          t.textContent = v.toFixed(2) + 'x'; t.style.setProperty('--udd-i', i);
        }
        hits.push({ x: r1(X(i) - band / 2), y: m.t, w: r1(band), h: ih, cx: r1(X(i)), cy: r1(Y(v == null ? 4.4 : v)),
          label: FY[i] + ': domestic ROAS ' + (v == null ? 'not reported' : v.toFixed(2) + 'x'),
          html: '<b>' + FY[i] + '</b><span>Domestic ROAS ' + (v == null ? 'not reported' : v.toFixed(2) + 'x') + '</span>' });
      });
    } else {
      var bw = Math.min(56, band * .46);
      INTL.forEach(function (dd, i) {
        el('rect', { 'class': 'udd-case-c-bar', x: r1(X(i) - bw / 2), y: r1(Y(dd.v)), width: r1(bw), height: r1(Y(0) - Y(dd.v)) }, g).style.setProperty('--udd-i', i);
        var t = el('text', { 'class': 'udd-case-c-val', x: r1(X(i)), y: r1(Y(dd.v) - 8), 'text-anchor': 'middle' }, g);
        t.textContent = dd.t; t.style.setProperty('--udd-i', i + 2);
        hits.push({ x: r1(X(i) - band / 2), y: m.t, w: r1(band), h: ih, cx: r1(X(i)), cy: r1(Y(dd.v)),
          label: dd.fy + ': international sales ' + dd.t + ', ' + dd.note, html: '<b>' + dd.fy + '</b><span>International ' + dd.t + '</span><span>' + dd.note + '</span>' });
      });
    }
    hitTargets(svg, hits, ring);
    /* the description stays on the plot; its buttons stay reachable by keyboard */
    plot.setAttribute('role', 'group');
  }
  var charts = $$('[data-udd-chart]');

  /* ------------------------------------------------------------------
     7. MAP — centre India on narrow screens (the map scrolls sideways)
     ------------------------------------------------------------------ */
  function centreMap() {
    var map = $('.udd-case-globe__map');
    if (!map || !mobile()) return;
    var w = $('svg', map).getBoundingClientRect().width;
    map.scrollLeft = Math.max(0, w * .62 - map.clientWidth / 2);
  }

  /* ------------------------------------------------------------------
     8. LAYOUT — everything that depends on measured size or breakpoint
     ------------------------------------------------------------------ */
  var lastW = 0, lastMotion = null;
  function layout(force) {
    var w = window.innerWidth;
    if (!force && w === lastW) return; /* ignore mobile URL-bar height changes */
    lastW = w;
    vh = window.innerHeight;
    syncState();
    var m = motion();
    if (m !== lastMotion) {
      lastMotion = m;
      craftReset(); ecoReset(); growthReset(); stepGroups.forEach(function (o) { o.last = -1; setStep(o, 0); });
    }
    if (reduced) { wavesReset(); driftReset(); }
    if (mobile()) { driftReset(); if (stage) stage.style.removeProperty('--udd-q'); }
    threads.forEach(function (t) { t.build(); });
    charts.forEach(chart);
    centreMap();
    request();
    if (window.ScrollTrigger && typeof window.ScrollTrigger.refresh === 'function') window.ScrollTrigger.refresh();
  }
  var rz;
  window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { layout(false); }, 160); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layout(true); });
  window.addEventListener('load', function () { layout(true); });
  $$('img[loading="lazy"]').forEach(function (img) {
    if (!img.complete && img.closest('.udd-case-path')) img.addEventListener('load', function () { threads.forEach(function (t) { t.build(); }); }, { once: true });
  });

  var onReduce = function (e) {
    reduced = e.matches;
    if (reduced) {
      reveals.forEach(function (n) { n.classList.add('is-in', 'is-live'); });
      finishHero();
    }
    layout(true);
  };
  if (mq.addEventListener) mq.addEventListener('change', onReduce); else if (mq.addListener) mq.addListener(onReduce);

  layout(true);
  startHero();
})();
