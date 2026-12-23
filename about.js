/* =====================================================================
   ABOUT US — "Inside our world": behaviour and motion
   Interactions (work with or without GSAP, and under reduced motion):
   - Team profile modal: open from any portrait; close button, Esc,
     outside click; previous/next by button or arrow keys; Tab kept
     inside; background scroll locked; focus returned.
   - Journal lightbox with previous/next.
   - Video testimonial carousel: reads however many [data-about-tcard]
     items the page has; 3 visible on desktop, 2 on tablet, 1 on mobile
     (set in CSS by --about-tcar-n); every step moves exactly one card and
     stops at either end, so no view is ever half empty. Buttons, arrow
     keys, Home/End and swipe; "01–03 / 15" count and a progress line.
   - Video player: one native <video> in a <dialog>, source set only on
     open and removed on close (only one ever plays); previous/next video
     inside the player; the carousel brings the last one watched into
     view; scroll position restored.
   Motion (GSAP + ScrollTrigger, only when motion is allowed): hero
   sequence (headline lines, copy, one photograph) with a slight scroll
   drift, story canvas, pinned belief system (desktop), journal reveals and
   drift, portrait wall, testimonial entrance, journey, closing, marker.
   window.AboutPage.destroy() removes listeners, tweens and ScrollTriggers.
   ===================================================================== */
(function () {
  'use strict';
  var page = document.getElementById('about-page');
  if (!page) return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var mq = function (q) { return window.matchMedia ? window.matchMedia(q) : { matches: false }; };
  var reduced = mq('(prefers-reduced-motion: reduce)').matches;
  var G = window.gsap, ST = window.ScrollTrigger;
  var motion = !!(G && ST) && !reduced;
  var cleanups = [];
  var on = function (el, ev, fn, opt) { if (!el) return; el.addEventListener(ev, fn, opt); cleanups.push(function () { el.removeEventListener(ev, fn, opt); }); };
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var canDialog = function (d) { return d && typeof d.showModal === 'function'; };

  /* ------------------------------------------------------------------ */
  /* Scroll lock shared by the dialogs: inline on <html> only while open */
  /* ------------------------------------------------------------------ */
  var lockN = 0, lockPrev = null;
  function lock() {
    page.classList.add('about-modal-open');
    if (lockN++) return;
    var de = document.documentElement, sw = window.innerWidth - de.clientWidth;
    lockPrev = { o: de.style.overflow, p: de.style.paddingRight };
    de.style.overflow = 'hidden';
    if (sw > 0) de.style.paddingRight = sw + 'px';
  }
  function unlock() {
    if (!lockN || --lockN) return;
    var de = document.documentElement;
    de.style.overflow = lockPrev.o; de.style.paddingRight = lockPrev.p;
    page.classList.remove('about-modal-open');
  }
  // keep Tab inside an open dialog
  function trapTab(dlg, e) {
    if (e.key !== 'Tab') return false;
    var f = $$('button, a[href], video[controls]', dlg).filter(function (el) { return el.offsetParent !== null; });
    if (!f.length) return true;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Team profile modal                                                  */
  /* ------------------------------------------------------------------ */
  var tm = $('[data-about-team-modal]', page);
  var members = $$('[data-about-member]', page);
  var tmIdx = 0, tmOpener = null, tmY = 0, tmTimer = null, tmSwap = null;

  function fillTeam(i) {
    var li = members[i], prof = $('[data-about-profile]', li), n = members.length;
    tmIdx = i;
    $('[data-about-tm-name]', tm).textContent = prof.getAttribute('data-about-name');
    $('[data-about-tm-role]', tm).textContent = prof.getAttribute('data-about-role');
    $('[data-about-tm-count]', tm).textContent = 'Profile ' + pad2(i + 1) + ' / ' + pad2(n);
    $('[data-about-tm-demo]', tm).hidden = prof.getAttribute('data-about-demo') !== '1';
    var port = $('.about-team-member__photo img', li).cloneNode(true);
    port.setAttribute('sizes', '(min-width: 761px) 520px, 100vw'); port.removeAttribute('loading');
    var pBox = $('[data-about-tm-portrait]', tm); pBox.textContent = ''; pBox.appendChild(port);
    var sBox = $('[data-about-tm-second]', tm); sBox.textContent = '';
    var sec = $('[data-about-second] img', prof);
    if (sec) { sec = sec.cloneNode(true); sec.removeAttribute('loading'); sBox.appendChild(sec); }
    var copy = prof.cloneNode(true); copy.removeAttribute('id');
    var cs = $('[data-about-second]', copy); if (cs) cs.parentNode.removeChild(cs);
    var box = $('[data-about-tm-profile]', tm); box.textContent = ''; box.appendChild(copy);
    var pn = members[(i - 1 + n) % n], nn = members[(i + 1) % n];
    $('[data-about-tm-prev-name]', tm).textContent = ': ' + $('[data-about-profile]', pn).getAttribute('data-about-name');
    $('[data-about-tm-next-name]', tm).textContent = ': ' + $('[data-about-profile]', nn).getAttribute('data-about-name');
    $('[data-about-tm-content]', tm).scrollTop = 0;
    var panel = $('[data-about-team-panel]', tm); if (panel) panel.scrollTop = 0;
  }
  function openTeam(i, opener) {
    if (!canDialog(tm)) return false;
    clearTimeout(tmTimer);
    tmOpener = opener || null; tmY = window.pageYOffset;
    fillTeam(i);
    if (!tm.open) { tm.showModal(); lock(); }
    void tm.offsetWidth; // start the entrance from the closed state
    tm.classList.add('about-is-open');
    $('[data-about-tm-close]', tm).focus({ preventScroll: true });
    return true;
  }
  function stepTeam(d) {
    if (!tm || !tm.open) return;
    var to = (tmIdx + d + members.length) % members.length;
    if (reduced) { fillTeam(to); return; }
    clearTimeout(tmSwap);
    tm.style.setProperty('--about-swap', (d > 0 ? -18 : 18) + 'px');
    tm.classList.add('about-is-swapping');
    tmSwap = setTimeout(function () {
      fillTeam(to);
      tm.style.setProperty('--about-swap', (d > 0 ? 18 : -18) + 'px');
      requestAnimationFrame(function () { requestAnimationFrame(function () { tm.classList.remove('about-is-swapping'); }); });
    }, 230);
  }
  function closeTeam() {
    if (!tm || !tm.open) return;
    tm.classList.remove('about-is-open', 'about-is-swapping');
    clearTimeout(tmTimer); clearTimeout(tmSwap);
    tmTimer = setTimeout(function () { if (tm.open) tm.close(); }, reduced ? 0 : 420);
  }
  if (tm) {
    members.forEach(function (li, i) {
      var a = $('[data-about-member-open]', li);
      on(a, 'click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; if (openTeam(i, a)) e.preventDefault(); });
    });
    on($('[data-about-tm-close]', tm), 'click', closeTeam);
    on($('[data-about-tm-prev]', tm), 'click', function () { stepTeam(-1); });
    on($('[data-about-tm-next]', tm), 'click', function () { stepTeam(1); });
    on(tm, 'click', function (e) { if (e.target === tm) closeTeam(); });
    on(tm, 'cancel', function (e) { e.preventDefault(); closeTeam(); });
    on(tm, 'keydown', function (e) {
      if (trapTab(tm, e)) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepTeam(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepTeam(1); }
    });
    on(tm, 'close', function () {
      tm.classList.remove('about-is-open', 'about-is-swapping');
      unlock();
      if (Math.abs(window.pageYOffset - tmY) > 2) window.scrollTo(0, tmY);
      if (tmOpener) tmOpener.focus({ preventScroll: true });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Journal lightbox                                                    */
  /* ------------------------------------------------------------------ */
  var cv = $('[data-about-viewer]', page), moments = $$('[data-about-moment-open]', page), cvIdx = 0, cvOpener = null;
  function fillViewer(i, d) {
    cvIdx = i;
    var a = moments[i], src = $('img', a), im = new Image();
    im.src = a.getAttribute('href'); im.alt = src ? src.alt : ''; im.decoding = 'async';
    if (src) { im.width = src.width; im.height = src.height; }
    var st = $('[data-about-viewer-stage]', cv); st.textContent = ''; st.appendChild(im);
    $('[data-about-viewer-caption]', cv).innerHTML = $('.about-moment__text', a.parentNode).innerHTML;
    $('[data-about-viewer-count]', cv).textContent = pad2(i + 1) + ' / ' + pad2(moments.length);
    if (motion) G.fromTo(im, { opacity: 0, x: (d || 0) * 40, scale: d ? 1 : 0.96 }, { opacity: 1, x: 0, scale: 1, duration: 0.7, ease: 'expo.out', clearProps: 'opacity,transform' });
  }
  function stepViewer(d) { fillViewer((cvIdx + d + moments.length) % moments.length, d); }
  function openViewer(i, a) {
    if (!canDialog(cv)) return false;
    cvOpener = a; fillViewer(i, 0);
    cv.showModal(); lock();
    $('[data-about-viewer-close]', cv).focus({ preventScroll: true });
    return true;
  }
  function closeViewer() { if (cv && cv.open) cv.close(); }
  if (cv) {
    moments.forEach(function (a, i) { on(a, 'click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; if (openViewer(i, a)) e.preventDefault(); }); });
    on($('[data-about-viewer-close]', cv), 'click', closeViewer);
    on($('[data-about-viewer-prev]', cv), 'click', function () { stepViewer(-1); });
    on($('[data-about-viewer-next]', cv), 'click', function () { stepViewer(1); });
    on(cv, 'keydown', function (e) {
      if (trapTab(cv, e)) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepViewer(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepViewer(1); }
    });
    on(cv, 'click', function (e) { if (!e.target.closest('img, button, figcaption')) closeViewer(); });
    // swipe between photos on touch screens
    var sx = null;
    on(cv, 'touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    on(cv, 'touchend', function (e) { if (sx === null) return; var dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) stepViewer(dx < 0 ? 1 : -1); });
    on(cv, 'close', function () { unlock(); if (cvOpener) cvOpener.focus({ preventScroll: true }); });
  }

  /* ------------------------------------------------------------------ */
  /* Client film room                                                    */
  /* ------------------------------------------------------------------ */
  var dlg = $('[data-about-player]', page), video = $('[data-about-player-video]', page), vpanel = $('[data-about-player-panel]', page);
  var vstage = $('[data-about-player-stage]', page);
  var films = [], seen = {};
  $$('[data-about-play]', page).forEach(function (a) { var k = a.getAttribute('data-about-film'); if (!seen[k]) { seen[k] = 1; films[+k] = a; } });
  films = films.filter(Boolean);
  var vIdx = 0, vOpener = null, vY = 0, vSwap = null;
  function loadFilm(i) {
    var a = films[i]; vIdx = i;
    $('[data-about-player-label]', dlg).textContent = a.getAttribute('data-about-label');
    $('[data-about-player-client]', dlg).textContent = a.getAttribute('data-about-client');
    $('[data-about-player-detail]', dlg).textContent = a.getAttribute('data-about-detail') || '';
    $('[data-about-player-count]', dlg).textContent = pad2(i + 1) + ' / ' + pad2(films.length);
    video.setAttribute('aria-label', a.getAttribute('data-about-label') + ': ' + a.getAttribute('data-about-client'));
    video.pause();
    video.poster = a.getAttribute('data-about-poster') || '';
    video.src = a.getAttribute('data-about-video');
    var p = video.play(); if (p && p.catch) p.catch(function () {});
  }
  function openVideo(a) {
    if (!canDialog(dlg)) return false;
    vOpener = a; vY = window.pageYOffset;
    $$('video', page).forEach(function (v) { if (v !== video) v.pause(); });
    loadFilm(Math.max(0, films.indexOf(films.filter(function (f) { return f.getAttribute('data-about-film') === a.getAttribute('data-about-film'); })[0])));
    dlg.showModal(); lock();
    if (motion) {
      // the player expands out of the pressed preview
      var sl = a.closest('[data-about-tcard]');
      var from = ((sl && $('[data-about-film-media]', sl)) || a).getBoundingClientRect();
      var to = vpanel.getBoundingClientRect();
      G.fromTo(vpanel, { x: from.left - to.left, y: from.top - to.top, scaleX: from.width / to.width, scaleY: from.height / to.height, transformOrigin: '0 0', opacity: 0.6 },
        { x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1, duration: 0.8, ease: 'expo.out', clearProps: 'transform,opacity' });
    }
    $('[data-about-player-close]', dlg).focus({ preventScroll: true });
    return true;
  }
  function stepFilm(d) {
    if (!dlg || !dlg.open) return;
    var to = (vIdx + d + films.length) % films.length;
    if (reduced) { loadFilm(to); return; }
    clearTimeout(vSwap);
    video.pause();
    vstage.classList.add('about-is-swapping');
    vSwap = setTimeout(function () { loadFilm(to); vstage.classList.remove('about-is-swapping'); }, 300);
  }
  function closeVideo() { if (dlg && dlg.open) dlg.close(); }
  if (dlg) {
    $$('[data-about-play]', page).forEach(function (a) {
      on(a, 'click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; if (openVideo(a)) e.preventDefault(); });
    });
    on($('[data-about-player-close]', dlg), 'click', closeVideo);
    on($('[data-about-player-prev]', dlg), 'click', function () { stepFilm(-1); });
    on($('[data-about-player-next]', dlg), 'click', function () { stepFilm(1); });
    on(dlg, 'keydown', function (e) {
      if (trapTab(dlg, e)) return;
      // arrows move between stories, except while the native video controls have focus (they seek)
      if (e.target && e.target.tagName === 'VIDEO') return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepFilm(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepFilm(1); }
    });
    on(dlg, 'click', function (e) { if (e.target === dlg) closeVideo(); });
    on(dlg, 'close', function () {
      clearTimeout(vSwap); vstage.classList.remove('about-is-swapping');
      video.pause(); video.removeAttribute('src'); video.load();
      unlock();
      if (Math.abs(window.pageYOffset - vY) > 2) window.scrollTo(0, vY);
      // if the visitor moved to another video in the player, the slider follows it
      var watched = films[vIdx], wc = watched && watched.closest('[data-about-tcard]');
      if (tcar && wc) { tcar.reveal(tcar.indexOf(wc)); watched.focus({ preventScroll: true }); }
      else if (vOpener) vOpener.focus({ preventScroll: true });
    });
  }


  /* ------------------------------------------------------------------ */
  /* Video testimonial carousel — data-driven, one card per step          */
  /* ------------------------------------------------------------------ */
  var tcar = null;
  function makeCarousel(root) {
    var vp = root && $('[data-about-tcar-viewport]', root), track = root && $('[data-about-tcar-track]', root);
    var cards = track ? $$('[data-about-tcard]', track) : [], n = cards.length;
    if (!n) return null;
    var bar = $('[data-about-tcar-bar]', root), range = $('[data-about-tcar-range]', root), total = $('[data-about-tcar-total]', root);
    var thumb = $('[data-about-tcar-thumb]', root), prevB = $('[data-about-tcar-prev]', root), nextB = $('[data-about-tcar-next]', root);
    var status = $('[data-about-tcar-status]', root), idx = 0, instT = null;

    root.classList.add('about-tcar--ready');
    vp.scrollLeft = 0;
    if (total) total.textContent = pad2(n);

    // how many cards are visible comes from CSS (3 / 2 / 1), so layout and logic never disagree
    function per() { var v = parseInt(getComputedStyle(root).getPropertyValue('--about-tcar-n'), 10); return Math.max(1, Math.min(n, v || 1)); }
    function last() { return Math.max(0, n - per()); }
    // sub-pixel step (offsetLeft rounds, which drifts over many cards)
    function step() { var r0 = cards[0].getBoundingClientRect(); return n > 1 ? cards[1].getBoundingClientRect().left - r0.left : r0.width; }
    function setInert(c, off) {
      c.setAttribute('aria-hidden', off ? 'true' : 'false');
      if ('inert' in c) c.inert = off;
      else $$('a, button', c).forEach(function (el) { if (off) el.setAttribute('tabindex', '-1'); else el.removeAttribute('tabindex'); });
    }
    function paint(animate, dragPx) {
      var v = per();
      idx = Math.max(0, Math.min(idx, last()));
      track.classList.toggle('about-is-instant', !animate || reduced);
      track.style.transform = 'translate3d(' + (-idx * step() + (dragPx || 0)) + 'px, 0, 0)';
      if (!animate || reduced) { clearTimeout(instT); instT = setTimeout(function () { track.classList.remove('about-is-instant'); }, 30); }
      cards.forEach(function (c, j) { var on = j >= idx && j < idx + v; c.classList.toggle('about-is-visible', on); setInert(c, !on); });
      if (range) range.textContent = v > 1 ? pad2(idx + 1) + '–' + pad2(idx + v) : pad2(idx + 1);
      if (thumb) { thumb.style.left = (idx / n * 100).toFixed(3) + '%'; thumb.style.width = (v / n * 100).toFixed(3) + '%'; }
      // a button that becomes disabled while focused would drop focus to <body>: hand it to the other one
      var had = document.activeElement;
      if (prevB) prevB.disabled = idx <= 0;
      if (nextB) nextB.disabled = idx >= last();
      if (had === prevB && prevB.disabled && nextB && !nextB.disabled) nextB.focus();
      else if (had === nextB && nextB.disabled && prevB && !prevB.disabled) prevB.focus();
      if (bar) bar.hidden = n <= v;
    }
    function say() {
      var v = per(), names = cards.slice(idx, idx + v).map(function (c) { var nm = $('.about-tcard__name', c); return nm ? nm.textContent : ''; });
      if (status) status.textContent = (v > 1 ? 'Testimonials ' + (idx + 1) + ' to ' + (idx + v) : 'Testimonial ' + (idx + 1)) + ' of ' + n + (names.length ? ': ' + names.join(', ') : '');
    }
    function go(i, quiet) {
      var to = Math.max(0, Math.min(i, last()));
      if (to === idx) { paint(true); return; }
      idx = to; paint(true); if (!quiet) say();
    }
    // make card i visible with the least movement (used after watching videos in the player)
    function reveal(i) {
      var v = per();
      if (i < idx) idx = i; else if (i >= idx + v) idx = i - v + 1; else return;
      paint(false);
    }

    on(prevB, 'click', function () { go(idx - 1); });
    on(nextB, 'click', function () { go(idx + 1); });
    on(root, 'keydown', function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1); }
      else if (e.key === 'Home') { e.preventDefault(); go(0); }
      else if (e.key === 'End') { e.preventDefault(); go(last()); }
    });
    // a card that receives focus (Tab from outside, or the player) is brought fully into view
    on(track, 'focusin', function (e) { var c = e.target.closest('[data-about-tcard]'); if (c) reveal(cards.indexOf(c)); });
    // touch: the row follows the finger, one card per swipe, resistance at the ends, vertical scroll untouched
    var sx = null, sy = 0, dx = 0, drag = null, swiped = false;
    on(vp, 'touchstart', function (e) { if (e.touches.length > 1 || n <= per()) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; drag = null; }, { passive: true });
    on(vp, 'touchmove', function (e) {
      if (sx === null) return;
      var x = e.touches[0].clientX - sx, y = e.touches[0].clientY - sy;
      if (drag === null) { if (Math.abs(x) < 8 && Math.abs(y) < 8) return; drag = Math.abs(x) > Math.abs(y); if (drag) track.classList.add('about-is-dragging'); }
      if (!drag) return;
      dx = x;
      var edge = (x > 0 && idx === 0) || (x < 0 && idx >= last());
      track.style.transform = 'translate3d(' + (-idx * step() + x * (edge ? 0.25 : 0.9)) + 'px, 0, 0)';
    }, { passive: true });
    var endTouch = function () {
      if (drag) {
        track.classList.remove('about-is-dragging');
        if (Math.abs(dx) > 50) { swiped = true; setTimeout(function () { swiped = false; }, 350); go(idx + (dx < 0 ? 1 : -1)); }
        else paint(true);
      }
      sx = null; drag = null;
    };
    on(vp, 'touchend', endTouch); on(vp, 'touchcancel', endTouch);
    on(vp, 'click', function (e) { if (swiped) { e.preventDefault(); e.stopPropagation(); } }, true);
    // the row is re-measured when the viewport changes (3 → 2 → 1 cards)
    var rz = null;
    on(window, 'resize', function () { clearTimeout(rz); rz = setTimeout(function () { paint(false); }, 100); });

    paint(false);
    return {
      root: root, count: n,
      index: function () { return idx; }, visible: per,
      go: function (i) { go(i); }, next: function () { go(idx + 1); }, prev: function () { go(idx - 1); },
      reveal: reveal, indexOf: function (c) { return cards.indexOf(c); },
      destroy: function () {
        clearTimeout(instT); clearTimeout(rz);
        root.classList.remove('about-tcar--ready'); track.classList.remove('about-is-instant', 'about-is-dragging');
        track.style.transform = '';
        cards.forEach(function (c) { c.classList.remove('about-is-visible'); setInert(c, false); c.removeAttribute('aria-hidden'); });
        if (thumb) { thumb.style.left = ''; thumb.style.width = ''; }
        if (bar) bar.hidden = true;
      }
    };
  }
  tcar = makeCarousel($('[data-about-tcar]', page));

  /* ------------------------------------------------------------------ */
  /* Motion helpers                                                      */
  /* ------------------------------------------------------------------ */
  var restore = [];
  function keep(el) { if (el._orig === undefined) { el._orig = el.innerHTML; restore.push(el); } }
  function unsplit(el) { if (el._orig !== undefined) { el.innerHTML = el._orig; el.removeAttribute('aria-label'); el.removeAttribute('data-about-split'); delete el._orig; } }
  // words behind masks (headings)
  function splitWords(h) {
    if (!h || h.getAttribute('data-about-split')) return [];
    keep(h); h.setAttribute('data-about-split', '1');
    h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    var frag = document.createDocumentFragment();
    h.textContent.trim().split(/\s+/).forEach(function (w, i) {
      if (i) frag.appendChild(document.createTextNode(' '));
      var o = document.createElement('span'); o.className = 'about-word'; o.setAttribute('aria-hidden', 'true');
      var n = document.createElement('span'); n.textContent = w; o.appendChild(n); frag.appendChild(o);
    });
    h.textContent = ''; h.appendChild(frag);
    return $$('.about-word > span', h);
  }
  // rendered lines behind masks; returns [[word spans of line 1], ...]
  function splitLines(el, lineSel) {
    keep(el); el.setAttribute('data-about-split', '1');
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    var parts = lineSel ? $$(lineSel, el) : [el], lines = [];
    parts.forEach(function (l) {
      var cls = lineSel ? l.className : '', words = l.textContent.trim().split(/\s+/), top = null, cur;
      l.innerHTML = words.map(function (w) { return '<span class="about-w">' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>'; }).join(' ');
      $$('.about-w', l).forEach(function (w) { if (w.offsetTop !== top) { cur = []; lines.push({ cls: cls, w: cur }); top = w.offsetTop; } cur.push(w.textContent); });
    });
    el.innerHTML = lines.map(function (l) {
      return '<span class="about-mask-line" aria-hidden="true"><span class="' + l.cls + '">' + l.w.map(function (w) { return '<span class="about-hw" style="display:inline-block">' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>'; }).join(' ') + '</span></span>';
    }).join('');
    return $$('.about-mask-line > span', el).map(function (l) { return $$('.about-hw', l); });
  }

  var fadeIO = null, mm = null, heroTl = null, beliefsTl = null, bodyScrollFn = null, scrollHost = null;
  var CLIP = { bottom: 'inset(100% 0% 0% 0%)', top: 'inset(0% 0% 100% 0%)', left: 'inset(0% 100% 0% 0%)', right: 'inset(0% 0% 0% 100%)', center: 'inset(14% 30% 14% 30%)', cinema: 'inset(24% 0% 24% 0%)' };
  var FULL = 'inset(0% 0% 0% 0%)';

  function maskReveal(el, dir, delay, start) {
    var im = $('img', el);
    G.set(el, { clipPath: CLIP[dir || 'bottom'] }); if (im) G.set(im, { scale: 1.22 });
    ST.create({ trigger: el, start: start || 'top 86%', once: true, onEnter: function () {
      el.classList.add('about-is-revealing');
      G.to(el, { clipPath: FULL, duration: 1.4, delay: delay || 0, ease: 'expo.inOut', clearProps: 'clipPath' });
      if (im) G.to(im, { scale: 1, duration: 2, delay: delay || 0, ease: 'expo.out', clearProps: 'transform', onComplete: function () { el.classList.remove('about-is-revealing'); } });
    } });
  }

  /* hero — typography first, then one photograph ----------------------- */
  function hero() {
    var title = $('.about-hero__title', page), photo = $('[data-about-hero-photo]', page);
    var frame = $('[data-about-hero-frame]', page), im = frame && $('img', frame);
    var lines = splitLines(title, '.about-hero__l');
    G.set(title, { opacity: 1 });
    heroTl = G.timeline({ defaults: { ease: 'expo.out' }, onComplete: function () { unsplit(title); } });
    // 1 — the headline rises line by line behind its masks
    lines.forEach(function (ws, li) {
      heroTl.fromTo(ws, { yPercent: 112 }, { yPercent: 0, duration: 1.35, clearProps: 'transform' }, 0.2 + li * 0.16);
    });
    // 2 — identifier first, the supporting copy shortly after the headline, then the quieter details
    heroTl.fromTo($$('.about-hero__id, .about-hero__tagline', page), { opacity: 0 }, { opacity: 1, duration: 1.1, stagger: 0.1, clearProps: 'opacity' }, 0.05)
      .fromTo($('.about-hero__copy', page), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1.2, clearProps: 'opacity,transform' }, 0.8)
      .fromTo($('.about-hero__foot', page), { opacity: 0 }, { opacity: 1, duration: 1, clearProps: 'opacity' }, 1.1);
    // 3 — the photograph opens upward from its lower edge and settles
    if (photo && frame) {
      G.set(photo, { opacity: 1 });
      heroTl.fromTo(frame, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: FULL, duration: 1.7, ease: 'expo.inOut', clearProps: 'clipPath' }, 0.5)
        .fromTo(im, { scale: 1.2 }, { scale: HERO_SCALE(), duration: 2.3 }, 0.5)
        .fromTo($('.about-hero__cap', page), { opacity: 0 }, { opacity: 1, duration: 0.9, clearProps: 'opacity' }, 1.6);
    }
    page.classList.remove('about-pre');
  }
  // the photograph keeps a little headroom on wider screens for the scroll drift
  var HERO_SCALE = function () { return mq('(min-width: 761px)').matches ? 1.07 : 1; };

  // Host-page safety for pinning.
  // 1. Sites that set html, body { height: 100%; overflow-x: hidden } scroll <body>, not the window:
  //    ScrollTrigger is told to listen to <body>, otherwise nothing below the hero would trigger.
  // 2. A transform / filter / will-change / contain on any ancestor breaks position: fixed, so the
  //    pinned chapter would scroll away and leave an empty (white) gap: pin with transforms instead.
  // the element that actually scrolls the page: normally the window (null), but some sites scroll
  // <body> (html, body { height: 100%; overflow: … }) or a wrapper (.wrapper { height: 100vh; overflow-y: auto })
  function findScroller() {
    for (var e = page.parentElement; e && e !== document.documentElement; e = e.parentElement) {
      var cs = getComputedStyle(e);
      if (/auto|scroll|overlay/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1) return e;
    }
    return null;
  }
  function pinTypeFor(el) {
    for (var e = el.parentElement; e && e !== document.documentElement; e = e.parentElement) {
      var cs = getComputedStyle(e);
      if (cs.transform !== 'none' || cs.filter !== 'none' || cs.perspective !== 'none' || (cs.backdropFilter || 'none') !== 'none' ||
          /transform|filter|perspective/.test(cs.willChange) || /paint|layout|strict|content/.test(cs.contain || '')) return 'transform';
    }
    return undefined;
  }

  function initMotion() {
    G.registerPlugin(ST);
    var SC = findScroller();
    if (SC === document.body) {
      // ScrollTrigger treats <body> as the window, so give it a proxy that reads body.scrollTop
      ST.scrollerProxy(SC, {
        scrollTop: function (v) { if (arguments.length) SC.scrollTop = v; return SC.scrollTop; },
        getBoundingClientRect: function () { return { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight }; }
      });
    }
    if (SC) {
      ST.defaults({ scroller: SC });
      bodyScrollFn = function () { ST.update(); };
      scrollHost = SC;
      SC.addEventListener('scroll', bodyScrollFn, { passive: true });
    }
    page.classList.add('about-motion');
    hero();

    // headings: words behind masks
    $$('[data-about-words]', page).filter(function (h) { return !h.closest('[data-about-beliefs]'); }).forEach(function (h) {
      var w = splitWords(h);
      G.set(w, { yPercent: 118 });
      ST.create({ trigger: h, start: 'top 88%', once: true, onEnter: function () { G.to(w, { yPercent: 0, duration: 1.25, ease: 'expo.out', stagger: 0.045, clearProps: 'transform' }); } });
    });
    // short labels and supporting lines
    if ('IntersectionObserver' in window) {
      fadeIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('about-is-in'); fadeIO.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
      $$('[data-about-fade]', page).forEach(function (el) { fadeIO.observe(el); });
    } else $$('[data-about-fade]', page).forEach(function (el) { el.classList.add('about-is-in'); });

    /* story canvas: photo uncovered, small photos in sequence, text line by line */
    var sfig = $$('[data-about-story-fig] [data-about-reveal]', page);
    if (sfig[0]) maskReveal(sfig[0], 'left', 0, 'top 80%');
    if (sfig[1]) maskReveal(sfig[1], 'bottom', 0.25);
    if (sfig[2]) maskReveal(sfig[2], 'top', 0.15);
    $$('[data-about-story-block]', page).forEach(function (b) {
      var p = $('[data-about-lines-text]', b), num = $('.about-story__num', b);
      var simple = !p.children.length;
      var lines = simple ? splitLines(p) : null;
      if (lines) G.set(lines.map(function (ws) { return ws; }).reduce(function (a, ws) { return a.concat(ws); }, []), { yPercent: 110 });
      else G.set(p, { opacity: 0, y: 16 });
      G.set(num, { opacity: 0, x: -8 });
      ST.create({ trigger: b, start: 'top 84%', once: true, onEnter: function () {
        G.to(num, { opacity: 1, x: 0, duration: 0.8, ease: 'expo.out', clearProps: 'opacity,transform' });
        if (lines) lines.forEach(function (ws, i) { G.to(ws, { yPercent: 0, duration: 1.1, delay: 0.1 + i * 0.09, ease: 'expo.out', clearProps: 'transform', onComplete: i === lines.length - 1 ? function () { unsplit(p); } : null }); });
        else G.to(p, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', clearProps: 'opacity,transform' });
      } });
    });

    /* beliefs (chapter 2): no GSAP at all. CSS sticky + one IntersectionObserver (see beliefsStep) */
    var bel = $('[data-about-beliefs]', page);

    /* journal: cinematic reveals from varied directions */
    var jdirs = ['left', 'bottom', 'right', 'top', 'bottom', 'left', 'right', 'top'];
    $$('[data-about-moment]', page).forEach(function (m, i) {
      var f = $('.about-moment__frame', m), cap = $('.about-moment__cap', m);
      G.set(cap, { opacity: 0, y: 8 });
      maskReveal(f, jdirs[i % jdirs.length], (i % 3) * 0.14, 'top 90%');
      ST.create({ trigger: m, start: 'top 90%', once: true, onEnter: function () { G.to(cap, { opacity: 1, y: 0, duration: 0.8, delay: 0.7 + (i % 3) * 0.14, ease: 'expo.out', clearProps: 'opacity,transform' }); } });
    });

    /* portrait wall: images first, names after */
    var dirs = ['bottom', 'left', 'top', 'right', 'bottom', 'top'];
    members.forEach(function (m, i) {
      var ph = $('.about-team-member__photo', m), im = $('img', ph), txt = $('.about-team-member__text', m).children;
      G.set(ph, { clipPath: CLIP[dirs[i % dirs.length]] }); G.set(im, { scale: 1.22 }); G.set(txt, { opacity: 0, y: 12 });
      ST.create({ trigger: m, start: 'top 88%', once: true, onEnter: function () {
        var d = (i % 3) * 0.12;
        m.classList.add('about-is-revealing');
        G.to(ph, { clipPath: FULL, duration: 1.45, delay: d, ease: 'expo.inOut', clearProps: 'clipPath' });
        G.to(im, { scale: 1, duration: 2.1, delay: d, ease: 'expo.out', clearProps: 'transform', onComplete: function () { m.classList.remove('about-is-revealing'); } });
        G.to(txt, { opacity: 1, y: 0, duration: 0.9, delay: d + 0.75, stagger: 0.07, ease: 'expo.out', clearProps: 'opacity,transform' });
      } });
    });

    /* testimonials: the visible previews open one after another, names follow, then the controls */
    if (tcar) {
      var tvis = $$('.about-tcard.about-is-visible', tcar.root), tmeds = tvis.map(function (c) { return $('.about-tcard__media', c); });
      var tmeta = tvis.map(function (c) { return $('.about-tcard__meta', c); }), tbar2 = $('[data-about-tcar-bar]', tcar.root);
      G.set(tmeds, { clipPath: CLIP.cinema }); G.set(tmeds.map(function (m) { return $('img', m); }), { scale: 1.14 });
      G.set(tmeta, { opacity: 0, y: 12 }); G.set(tbar2, { opacity: 0 });
      ST.create({ trigger: tcar.root, start: 'top 82%', once: true, onEnter: function () {
        var tl = G.timeline({ defaults: { ease: 'expo.out' } });
        tmeds.forEach(function (m, i) {
          tl.to(m, { clipPath: FULL, duration: 1.4, ease: 'expo.inOut', clearProps: 'clipPath' }, i * 0.12)
            .to($('img', m), { scale: 1, duration: 1.9, clearProps: 'transform' }, i * 0.12)
            .to(tmeta[i], { opacity: 1, y: 0, duration: 1, clearProps: 'opacity,transform' }, 0.6 + i * 0.12);
        });
        tl.to(tbar2, { opacity: 1, duration: 1, clearProps: 'opacity' }, 0.8);
      } });
    }

    /* journey: the line draws, each milestone is reached in turn */
    var jt = $('[data-about-journey]', page);
    if (jt) {
      var ms = $$('[data-about-milestone]', jt), fill = $('[data-about-journey-fill]', jt), counted = false;
      $('.about-journey', page) && $('.about-journey', page).classList.add('about-journey--live');
      var setP = function (p) {
        var vertical = mq('(max-width: 760px)').matches;
        fill.style.transform = vertical ? 'scaleY(' + p + ')' : 'scaleX(' + p + ')';
        ms.forEach(function (m, i) {
          var reached = p >= (ms.length > 1 ? i / (ms.length - 1) : 0) - 0.02;
          m.classList.toggle('about-is-reached', reached);
          if (reached && !counted && $('[data-about-count]', m)) { counted = true; countUp($('[data-about-count]', m)); }
        });
      };
      setP(0);
      ST.create({ trigger: jt, start: 'top 78%', end: 'bottom 52%', scrub: true, onUpdate: function (s) { setP(s.progress); }, onRefresh: function (s) { setP(s.progress); } });
    }

    /* closing: the last frame */
    var ct = $('.about-closing__title', page);
    if (ct) {
      var cl = splitLines(ct, '.about-closing__l'), flat = cl.reduce(function (a, ws) { return a.concat(ws); }, []);
      G.set(flat, { yPercent: 118 });
      ST.create({ trigger: ct, start: 'top 82%', once: true, onEnter: function () {
        cl.forEach(function (ws, i) { G.to(ws, { yPercent: 0, duration: 1.4, delay: i * 0.14, stagger: 0.03, ease: 'expo.out', clearProps: 'transform', onComplete: i === cl.length - 1 ? function () { unsplit(ct); } : null }); });
      } });
      G.fromTo('[data-about-closing-bg] img', { scale: 1.22, yPercent: -6 }, { scale: 1, yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.about-closing', start: 'top bottom', end: 'bottom bottom', scrub: 0.8 } });
      var ce = $('.about-closing__end', page);
      if (ce) { G.set(ce, { clipPath: 'inset(0% 100% 0% 0%)' }); ST.create({ trigger: ce, start: 'top 99%', once: true, onEnter: function () { G.to(ce, { clipPath: FULL, duration: 1.6, delay: 0.3, ease: 'expo.inOut', clearProps: 'clipPath' }); } }); }
    }

    /* chapter marker */
    var marker = $('[data-about-marker]', page), mN = $('[data-about-marker-n]', page), mT = $('[data-about-marker-t]', page), mB = $('[data-about-marker-bar]', page), cur = null;
    $$('[data-about-chapter]', page).forEach(function (sec) {
      var n = sec.getAttribute('data-about-chapter');
      if (n === '00' || n === '07') return;
      ST.create({ trigger: sec, start: 'top 55%', end: 'bottom 55%',
        onToggle: function (s) {
          if (s.isActive) { cur = sec; mN.textContent = n; mT.textContent = sec.getAttribute('data-about-chapter-title'); marker.classList.add('about-is-on'); }
          else if (cur === sec) { cur = null; marker.classList.remove('about-is-on'); }
        },
        onUpdate: function (s) { if (cur === sec) mB.style.transform = 'scaleY(' + s.progress.toFixed(3) + ')'; } });
    });

    mm = G.matchMedia();
    mm.add('(min-width: 761px)', function () {
      // the hero photograph drifts a few pixels within its frame as the page moves on
      G.fromTo('[data-about-hero-frame] img', { yPercent: 0 }, { yPercent: 3.2, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '.about-hero', start: 'top top', end: 'bottom top', scrub: 0.6 } });
      // journal drifts sideways, row against row (scroll-driven, never idle)
      var dx = innerWidth > 1000 ? 36 : 14;
      $$('[data-about-journal-row]', page).forEach(function (r, i) {
        G.fromTo(r, { x: i % 2 ? -dx : dx }, { x: i % 2 ? dx : -dx, ease: 'none', scrollTrigger: { trigger: r, start: 'top bottom', end: 'bottom top', scrub: 0.9 } });
      });
      // portrait wall: selected portraits drift for depth
      members.forEach(function (m, i) {
        if (i !== 2 && i !== 4) return;
        G.fromTo(m, { y: 40 }, { y: -40, ease: 'none', scrollTrigger: { trigger: m, start: 'top bottom', end: 'bottom top', scrub: 0.8 } });
      });
    });
  }

  function countUp(n) {
    var end = +n.getAttribute('data-about-count'), o = { v: 0 };
    if (!motion) { n.textContent = end; return; }
    G.to(o, { v: end, duration: 1.6, ease: 'power3.out', onUpdate: function () { n.textContent = Math.round(o.v); }, onComplete: function () { n.textContent = end; } });
  }

  // Chapter 2: the left column is CSS-sticky; this only marks which statement is in the middle of the
  // screen (index + emphasis). Nothing is pinned, measured or hidden, so host-page layout can't break it.
  var beliefsIO = null;
  function beliefsStep() {
    var bel = $('[data-about-beliefs]', page); if (!bel || !('IntersectionObserver' in window)) return;
    var P = $$('[data-about-belief-panel]', bel), idx = $$('[data-about-beliefs-index] li', bel);
    var set = function (k) {
      P.forEach(function (p, j) { p.classList.toggle('about-is-current', j === k); if (j <= k) p.classList.add('about-is-seen'); });
      idx.forEach(function (li, j) { li.classList.toggle('about-is-active', j === k); });
    };
    set(0);
    beliefsIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) set(P.indexOf(e.target)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    P.forEach(function (p) { beliefsIO.observe(p); });
  }

  // Re-measure every scroll position when the page's height changes after start-up: late or broken
  // images, web fonts arriving, content injected by the host site. Without this the pinned chapter
  // starts and ends at stale positions, leaving an empty gap and overlapping the next chapter.
  var reflowRO = null, reflowT = null, reflowH = 0;
  function watchReflow() {
    reflowH = page.offsetHeight;
    var later = function () {
      clearTimeout(reflowT);
      reflowT = setTimeout(function () {
        var h = page.offsetHeight;
        if (Math.abs(h - reflowH) > 1) { reflowH = h; ST.refresh(); reflowH = page.offsetHeight; }
      }, 150);
    };
    if ('ResizeObserver' in window) { reflowRO = new ResizeObserver(later); reflowRO.observe(page); }
    $$('img', page).forEach(function (im) { if (!im.complete) { on(im, 'load', later); on(im, 'error', later); } });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
    on(window, 'load', later);
  }

  function init() {
    beliefsStep();
    if (motion) { try { initMotion(); ST.sort && ST.sort(); ST.refresh(); watchReflow(); } catch (e) { if (window.console) console.warn('About motion disabled:', e); page.classList.remove('about-pre', 'about-motion'); motion = false; } }
    else page.classList.remove('about-pre');
    page.setAttribute('data-about-ready', '');
  }

  function destroy() {
    if (beliefsIO) { beliefsIO.disconnect(); beliefsIO = null; }
    $$('[data-about-belief-panel]', page).forEach(function (p) { p.classList.remove('about-is-current', 'about-is-seen'); });
    if (tm && tm.open) tm.close();
    closeViewer(); closeVideo();
    cleanups.forEach(function (f) { f(); }); cleanups = [];
    while (lockN) unlock();
    if (fadeIO) fadeIO.disconnect();
    if (G && ST && motion) {
      if (heroTl) heroTl.progress(1).kill();
      if (mm) mm.revert();
      ST.getAll().forEach(function (t) { t.kill(); });
      if (reflowRO) { reflowRO.disconnect(); reflowRO = null; } clearTimeout(reflowT);
      if (bodyScrollFn) { scrollHost.removeEventListener('scroll', bodyScrollFn); scrollHost = null; bodyScrollFn = null; ST.defaults({ scroller: window }); }
      G.killTweensOf($$('#about-page *'));
      G.set($$('[style]', page).concat([page]), { clearProps: 'clipPath,transform,opacity,backgroundColor' });
    }
    restore.forEach(unsplit); restore = [];
    if (tcar) { tcar.destroy(); tcar = null; }
    page.classList.remove('about-motion', 'about-pre');
    var j = $('.about-journey', page); if (j) j.classList.remove('about-journey--live');
    page.removeAttribute('data-about-ready');
  }

  window.AboutPage = {
    destroy: destroy,
    openProfile: function (i) { if (members[i || 0]) openTeam(i || 0, $('[data-about-member-open]', members[i || 0])); },
    closeProfile: closeTeam,
    openVideo: function (i) { if (films[i || 0]) openVideo(films[i || 0]); },
    testimonials: { go: function (i) { if (tcar) tcar.go(i); }, next: function () { if (tcar) tcar.next(); }, prev: function () { if (tcar) tcar.prev(); }, index: function () { return tcar ? tcar.index() : 0; }, visible: function () { return tcar ? tcar.visible() : 0; }, count: function () { return tcar ? tcar.count : 0; } },
    closeVideo: closeVideo
  };
  init();
})();
