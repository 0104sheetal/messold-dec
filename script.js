/* Messold homepage — v5 behaviour (script.js). No dependencies.
   1. hero film: poster first; video attached after window load (never blocks render), portrait file on portrait phones;
      not autoplayed for reduced motion or Save-Data (the play button still offers it); pause/play with timecode;
      paused when covered, off-screen or in a background tab; if the video fails, the poster stays
   2. scroll engine (one rAF): hero cover (--home-cover); every [data-home-scrub] gets --p from 0 to 1 as it arrives
      (data-home-span = how much of the viewport the arrival takes), or across its whole pass (data-home-scrub="pass")
   3. reveals: IntersectionObserver adds .home-is-in; impact figures count up in sequence
   4. client-logo pause; impact ambient film; client stories (3 / 2 / 1 in view, one step, keys, swipe) + video modal
   5. journal: the posts are in the page; optionally refreshed from content.json → journal.source */
(function () {
  'use strict';
  var page = document.querySelector('.home-page');
  if (!page) return;
  page.classList.add('home-js');
  var $ = function (s, r) { return (r || page).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || page).querySelectorAll(s)); };
  var CFG = {};
  try { CFG = JSON.parse($('[data-home-config]').textContent); } catch (e) {}
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var motion = page.classList.contains('home-motion');
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  var hasIO = 'IntersectionObserver' in window;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ARROW = '<svg class="home-arrow" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h13M11 5l5 5-5 5"/></svg>';
  var play = function (v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); return p; };
  var clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };

  /* ---------------- 1. hero film ---------------- */
  var hero = $('[data-home-hero]'), poster = $('.home-hero__poster'), video = $('[data-home-video]');
  var toggle = $('[data-home-film-toggle]'), tLabel = $('[data-home-film-label]'), tc = $('[data-home-film-tc]'), tBar = $('[data-home-film-bar]');
  var started = false;
  function start() {
    if (started) return; started = true;
    requestAnimationFrame(function () { requestAnimationFrame(function () { page.classList.remove('home-pre'); }); });
    // once the opening has played, the film frame follows the scroll without easing lag
    setTimeout(function () { page.classList.add('home-ready'); }, 1800);
  }
  if (poster && !poster.complete) {
    var guard = setTimeout(start, 700);
    poster.addEventListener('load', function () { clearTimeout(guard); start(); }, { once: true });
    poster.addEventListener('error', function () { clearTimeout(guard); start(); }, { once: true });
  } else start();

  var heroVisible = true, heroCovered = false, userPaused = reduce || saveData, attached = false;
  function setToggle() {
    if (!toggle) return;
    toggle.setAttribute('aria-pressed', String(userPaused));
    tLabel.textContent = userPaused ? 'Play background film' : 'Pause background film';
  }
  function attach() {
    if (attached || !video) return;
    attached = true;
    var portrait = window.innerWidth < 768 && window.innerHeight > window.innerWidth;
    video.addEventListener('playing', function () { hero.classList.add('home-is-playing', 'home-has-film'); });
    video.addEventListener('error', function () { hero.classList.remove('home-is-playing'); hero.classList.add('home-film-failed'); if (toggle) toggle.hidden = true; });
    video.addEventListener('timeupdate', function () {
      var t = Math.floor(video.currentTime || 0);
      if (tc) tc.textContent = '00:' + (t < 10 ? '0' : '') + t;
      if (tBar && video.duration) tBar.style.transform = 'scaleX(' + (video.currentTime / video.duration) + ')';
    });
    video.src = video.getAttribute(portrait ? 'data-src-mobile' : 'data-src-desktop');
    sync();
  }
  function sync() {
    if (video && attached) {
      if (!userPaused && heroVisible && !heroCovered && !document.hidden) play(video); else video.pause();
    }
    syncAmbient();
  }
  if (toggle) toggle.addEventListener('click', function () {
    userPaused = !userPaused;
    setToggle();
    if (!userPaused) attach();
    sync();
  });
  setToggle();
  var loaded = false;
  function boot() { loaded = true; setTimeout(function () { if (!userPaused) attach(); }, 150); }
  if (document.readyState === 'complete') boot(); else window.addEventListener('load', boot);
  document.addEventListener('visibilitychange', sync);

  /* impact ambient film: only near the viewport, never for reduced motion or Save-Data (the still stays) */
  var air = $('.home-impact__air'), amb = $('[data-home-ambient]'), ambVisible = false, ambAttached = false;
  function syncAmbient() {
    if (!amb || reduce || saveData || !loaded) return;
    if (ambVisible && !document.hidden) {
      if (!ambAttached) {
        ambAttached = true;
        amb.addEventListener('playing', function () { air.classList.add('home-is-playing'); });
        amb.addEventListener('error', function () { air.classList.remove('home-is-playing'); });
        amb.src = amb.getAttribute('data-src');
      }
      play(amb);
    } else if (ambAttached) amb.pause();
  }

  var clientsEl = $('[data-home-clients]'), impactEl = $('[data-home-impact]');
  if (hasIO) {
    var vis = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        e.target.classList.toggle('home-is-visible', e.isIntersecting);
        if (e.target === hero) heroVisible = e.isIntersecting;
        if (e.target === impactEl) ambVisible = e.isIntersecting;
      });
      sync();
    }, { rootMargin: '100px 0px' });
    [hero, clientsEl, impactEl].forEach(function (el) { if (el) vis.observe(el); });
  } else if (clientsEl) clientsEl.classList.add('home-is-visible');

  /* ---------------- 2. scroll engine ---------------- */
  var statement = $('[data-home-manifesto]'), scrubs = $$('[data-home-scrub]');
  var vh = window.innerHeight, raf = 0;
  function frame() {
    raf = 0;
    if (statement) {
      var top = statement.getBoundingClientRect().top;
      var covered = top <= 1;
      if (covered !== heroCovered) { heroCovered = covered; hero.classList.toggle('home-is-covered', covered); sync(); }
      if (motion) hero.style.setProperty('--home-cover', clamp(1 - top / vh).toFixed(4));
    }
    if (!motion) return;
    scrubs.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -vh * 0.5 || r.top > vh * 1.5) return;
      var p = el.getAttribute('data-home-scrub') === 'pass'
        ? (vh - r.top) / (vh + r.height)
        : (vh - r.top) / (vh * (parseFloat(el.getAttribute('data-home-span')) || 0.8));
      el.style.setProperty('--p', clamp(p).toFixed(4));
    });
  }
  function onScroll() { if (!raf) raf = requestAnimationFrame(frame); }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { vh = window.innerHeight; onScroll(); });
  frame();

  /* ---------------- 3. reveals ---------------- */
  var pending = [];
  var io = hasIO ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); reveal(e.target); } });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 }) : null;
  function reveal(el) {
    pending = pending.filter(function (x) { return x !== el; });
    el.classList.add('home-is-in');
    if (el === impactEl) runCounts();
  }
  function observe(els) { els.forEach(function (el) { if (!(io && motion)) { reveal(el); return; } pending.push(el); io.observe(el); }); }
  // at the very end of the page the bottom margin can't be crossed: reveal whatever is already on screen
  window.addEventListener('scroll', function () {
    if (!pending.length || window.scrollY + window.innerHeight < document.documentElement.scrollHeight - 4) return;
    pending.slice().forEach(function (el) { if (el.getBoundingClientRect().top < window.innerHeight) { if (io) io.unobserve(el); reveal(el); } });
  }, { passive: true });
  observe($$('[data-home-lines], [data-home-words], [data-home-reveal], [data-home-proj], [data-home-group], [data-home-stage], [data-home-post], .home-head, .home-clients__head, .home-impact__head, .home-closing__grid, .home-manifesto__text'));
  if (impactEl) observe([impactEl]);

  // impact: the lead figure counts first, then each supporting figure in turn
  var counted = false;
  function runCounts() {
    if (counted) return; counted = true;
    $$('[data-home-metric]', impactEl).forEach(function (m, i) {
      var go = function () { m.classList.add('home-is-counting'); countUp(m); };
      if (!motion) go(); else setTimeout(go, i === 0 ? 150 : 650 + i * 420);
    });
  }
  function countUp(el) {
    $$('[data-home-count]', el).forEach(function (n) {
      var end = parseFloat(n.getAttribute('data-home-count')), dec = +n.getAttribute('data-home-dec') || 0, final = n.getAttribute('data-home-count');
      if (!motion) { n.textContent = final; return; }
      var t0 = null, dur = el.getAttribute('data-home-seq') === '0' ? 2000 : 1300;
      n.textContent = (0).toFixed(dec);
      (function step(t) {
        if (t0 === null) t0 = t;
        var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(2, -10 * p);
        n.textContent = p < 1 ? (end * e).toFixed(dec) : final;
        if (p < 1) requestAnimationFrame(step);
      })(performance.now());
    });
  }

  // in-page links (hero CTA, scroll cue)
  page.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#home-"]');
    if (!a) return;
    var t = document.getElementById(a.getAttribute('href').slice(1));
    if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
    t.focus({ preventScroll: true });
  });

  /* ---------------- 4a. client logos pause ---------------- */
  var rBtn = $('[data-home-clients-toggle]');
  if (rBtn && clientsEl) rBtn.addEventListener('click', function () {
    var paused = rBtn.getAttribute('aria-pressed') !== 'true';
    rBtn.setAttribute('aria-pressed', String(paused));
    clientsEl.classList.toggle('home-is-paused', paused);
    $('[data-home-clients-label]', rBtn).textContent = paused ? 'Play logo animation' : 'Pause logo animation';
    $('svg path', rBtn).setAttribute('d', paused ? 'M6.5 4.5v11l9-5.5z' : 'M7 5v10M13 5v10');
  });

  /* ---------------- 4b. client stories: as many as fit (3 / 2 / 1), one step at a time ---------------- */
  var stage = $('[data-home-stage]'), vtrack = $('[data-home-vtrack]');
  if (stage && vtrack) {
    var items = $$('[data-home-voice]', vtrack), n = items.length, at = 0;
    var now = $('[data-home-v-now]'), live = $('[data-home-v-live]'), vbar = $('[data-home-v-bar]');
    var prev = $('[data-home-v-prev]'), next = $('[data-home-v-next]'), nav = $('[data-home-vnav]');
    var pad = function (k) { return (k < 10 ? '0' : '') + k; };
    var inView = function () { var w = items[0].getBoundingClientRect().width || 1; return Math.max(1, Math.min(n, Math.round((stage.clientWidth + 1) / w))); };
    function show(i, say) {
      var fit = inView(), last = Math.max(0, n - fit);
      at = Math.max(0, Math.min(last, i));
      var x = items[at].offsetLeft - items[0].offsetLeft;
      vtrack.style.transform = x ? 'translateX(' + (-x) + 'px)' : '';
      items.forEach(function (it, k) {
        var shown = k >= at && k < at + fit;
        it.toggleAttribute('inert', !shown && fit < n);
        it.setAttribute('aria-hidden', String(!shown && fit < n));
      });
      if (nav) nav.hidden = last === 0;
      prev.disabled = at === 0; next.disabled = at === last;
      if (now) now.textContent = fit > 1 ? pad(at + 1) + '–' + pad(at + fit) : pad(at + 1);
      if (vbar) vbar.style.transform = 'scaleX(' + ((at + fit) / n) + ')';
      if (say && live) live.textContent = 'Showing video ' + (at + 1) + (fit > 1 ? ' to ' + (at + fit) : '') + ' of ' + n;
    }
    prev.addEventListener('click', function () { show(at - 1, true); });
    next.addEventListener('click', function () { show(at + 1, true); });
    stage.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1, true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1, true); }
    });
    var x0 = null, y0 = 0, swiped = false;
    stage.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') { x0 = e.clientX; y0 = e.clientY; } });
    stage.addEventListener('pointerup', function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { swiped = true; show(at + (dx < 0 ? 1 : -1), true); }
    });
    stage.addEventListener('pointercancel', function () { x0 = null; });
    stage.addEventListener('click', function (e) { if (swiped) { swiped = false; e.stopPropagation(); e.preventDefault(); } }, true);
    window.addEventListener('resize', function () { show(at, false); });
    show(0, false);
    window.HomeVoices = { show: function (i) { show(i, true); }, at: function () { return at; }, fit: inView };
  }

  /* ---------------- 4c. video modal ---------------- */
  var modal = $('[data-home-modal]'), mv = $('[data-home-modal-video]'), opener = null;
  function openModal(b) {
    opener = b;
    mv.poster = b.getAttribute('data-home-poster') || '';
    mv.src = b.getAttribute('data-home-src');             // the clip loads only now
    $('[data-home-modal-who]').textContent = b.getAttribute('data-home-who') || '';
    modal.hidden = false;
    requestAnimationFrame(function () { requestAnimationFrame(function () { modal.classList.add('home-is-open'); }); });
    $('.home-modal__panel', modal).focus();
    play(mv);
    document.addEventListener('keydown', modalKeys, true);
  }
  function closeModal() {
    if (modal.hidden) return;
    mv.pause(); mv.removeAttribute('src'); mv.load();     // stop and release the clip
    modal.classList.remove('home-is-open');
    document.removeEventListener('keydown', modalKeys, true);
    setTimeout(function () { modal.hidden = true; }, reduce ? 0 : 400);
    if (opener) opener.focus({ preventScroll: true });
  }
  function modalKeys(e) {
    if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
    if (e.key !== 'Tab') return;
    var f = $$('button, video', modal).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
  page.addEventListener('click', function (e) {
    var b = e.target.closest('[data-home-play]');
    if (b) { openModal(b); return; }
    if (e.target.closest('[data-home-modal-close]')) closeModal();
  });

  /* ---------------- 5. journal: optional live refresh (the page already holds the latest posts) ---------------- */
  var list = $('[data-home-posts]'), src = CFG.journal || {};
  var strip = function (h) { var d = document.createElement('div'); d.innerHTML = String(h || ''); return (d.textContent || '').replace(/\s+/g, ' ').trim(); };
  var safeURL = function (u) { return /^https?:\/\//i.test(u || '') || /^\/(?!\/)/.test(u || '') ? u : ''; };
  var fmt = function (d) { var x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
  var cut = function (s, k) { s = String(s || ''); return s.length > k ? s.slice(0, k).replace(/\s+\S*$/, '') + '…' : s; };
  function fromFeed(url) {
    return fetch(url, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw r.status; return r.text(); }).then(function (xml) {
      var doc = new DOMParser().parseFromString(xml, 'application/xml');
      var txt = function (el, sel) { var x = el.querySelector(sel); return x ? x.textContent : ''; };
      return Array.prototype.slice.call(doc.querySelectorAll('item, entry')).map(function (it) {
        var link = it.querySelector('link[rel="alternate"], link[href]'), body = txt(it, 'encoded') || txt(it, 'content') || txt(it, 'description') || txt(it, 'summary');
        var media = it.querySelector('thumbnail[url], content[url], enclosure[type^="image"]'), cat = it.querySelector('category');
        return { title: strip(txt(it, 'title')), url: link && link.getAttribute('href') ? link.getAttribute('href') : txt(it, 'link').trim(),
          date: txt(it, 'pubDate') || txt(it, 'published') || txt(it, 'updated'), category: cat ? (cat.getAttribute('term') || cat.textContent) : '',
          excerpt: strip(body), image: media ? media.getAttribute('url') : '' };
      });
    });
  }
  function postHTML(p, i) {
    var meta = [p.category, fmt(p.date)].filter(Boolean).map(function (m) { return '<span>' + esc(m) + '</span>'; }).join('');
    return '<li class="home-post home-post--' + (i + 1) + ' home-is-in" data-home-post><a class="home-post__link" href="' + esc(safeURL(p.url)) + '">' +
      '<span class="home-post__media"><img src="' + esc(safeURL(p.image)) + '" alt="" loading="lazy" decoding="async"></span><span class="home-post__body">' +
      (meta ? '<span class="home-post__meta">' + meta + '</span>' : '') + '<span class="home-post__title">' + esc(p.title) + '</span>' +
      (p.excerpt ? '<span class="home-post__ex">' + esc(cut(p.excerpt, i === 0 ? 190 : 120)) + '</span>' : '') +
      '<span class="home-post__more">Read Article' + ARROW + '</span></span></a></li>';
  }
  if (list && src.type && src.url) {
    fromFeed(src.url).then(function (posts) {
      posts = posts.filter(function (p) { return p && p.title && safeURL(p.url) && safeURL(p.image); }).slice(0, src.limit || 3);
      if (posts.length === 3) list.innerHTML = posts.map(postHTML).join('');   // otherwise keep the posts already in the page
    }).catch(function () {});
  }
})();
