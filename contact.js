/* =====================================================================
   CONTACT US — behaviour
   - Project enquiry: one form (name, email, phone, brand name, service,
     brand URL). Submit validates and sends it straight away as JSON to a
     Google Apps Script web app. Success is shown only after the endpoint
     answers {"ok": true}; nothing is faked when it is missing or fails.
   - Video testimonial carousel + player (same component as About).
   - Light motion with GSAP if present; IntersectionObserver for reveals
     (no pinning, no scroll measuring). Works without GSAP and without
     motion; without JavaScript the form reads top to bottom.
   ===================================================================== */
(function () {
  'use strict';
  var page = document.getElementById('contact-page');
  if (!page || page._contactInit) return;
  page._contactInit = true;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var mq = function (q) { return window.matchMedia ? window.matchMedia(q) : { matches: false }; };
  var reduced = mq('(prefers-reduced-motion: reduce)').matches;
  var G = window.gsap;
  var motion = !reduced;
  var cleanups = [];
  var on = function (el, ev, fn, opt) { if (!el) return; el.addEventListener(ev, fn, opt); cleanups.push(function () { el.removeEventListener(ev, fn, opt); }); };
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var canDialog = function (d) { return d && typeof d.showModal === 'function'; };
  var uuid = function () {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  };
  var scrollToEl = function (el, offset) {
    var y = el.getBoundingClientRect().top + window.pageYOffset - (offset || 24);
    window.scrollTo({ top: Math.max(0, y), behavior: reduced ? 'auto' : 'smooth' });
  };

  /* ================================================================== */
  /* Project enquiry — one simple form, sent the moment Submit is clicked */
  /* ================================================================== */
  var form = $('[data-contact-form]', page);
  var Enquiry = null;

  function makeEnquiry(form) {
    var wrap = $('[data-contact-formwrap]', page);
    var endpoint = (form.getAttribute('data-contact-endpoint') || '').trim();
    var alertBox = $('[data-contact-alert]', form), submitBtn = $('[data-contact-submit]', form);
    var submitLabel = $('[data-contact-submit-label]', form), submitText = submitLabel ? submitLabel.textContent : 'Submit';
    var done = $('[data-contact-done]', page), sending = false;
    var fields = $$('[data-contact-field]', form);

    form.noValidate = true;
    $('[data-contact-sid]', form).value = uuid();
    $('[data-contact-page-url]', form).value = location.href.split('#')[0];

    /* ---------- validation ---------- */
    var RX = {
      email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
      url: /^(https?:\/\/)?[^\s\/?#@]+\.[^\s\/?#@]{2,}(\/[^\s]*)?$/i
    };
    var REQ_MSG = { full_name: 'Please enter your name.', email: 'Please enter your email.', phone: 'Please enter your phone number.', company: 'Please enter your brand name.', service: 'Please choose a service.' };
    function phoneOk(code, num) {
      if (!/^\d+$/.test(num)) return false;
      if (code === '+91') return /^[6-9]\d{9}$/.test(num);
      return num.length >= 6 && num.length <= 14 && (code.length - 1 + num.length) <= 15;
    }
    function control(f) { return $('#contact-f-' + f.getAttribute('data-contact-field'), form); }
    function check(f) {
      var name = f.getAttribute('data-contact-field'), inp = control(f);
      if (!inp) return '';
      var val = inp.value.trim(), kind = inp.getAttribute('data-contact-kind');
      if (!val) return inp.required ? (REQ_MSG[name] || 'This field is required.') : '';
      if (kind === 'email' && !RX.email.test(val)) return 'Please enter a valid email, like name@brand.com.';
      if (kind === 'url' && !RX.url.test(val)) return 'Please enter a valid website, like yourbrand.com.';
      if (kind === 'phone') {
        var code = $('[data-contact-code]', f).value, num = val.replace(/[\s\-().]/g, '');
        if (!phoneOk(code, num)) return code === '+91' ? 'Please enter a 10-digit mobile number.' : 'Please enter a valid phone number (digits only).';
      }
      return '';
    }
    function show(f, msg) {
      var err = $('[data-contact-err]', f), inp = control(f);
      f.classList.toggle('contact-is-invalid', !!msg);
      if (err) { err.textContent = msg; err.hidden = !msg; }
      if (inp) { if (msg) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid'); }
    }
    function validate(f) { var m = check(f); show(f, m); return !m; }

    // errors appear after leaving a filled field or on submit, and clear as soon as they are fixed
    on(form, 'focusout', function (e) {
      var f = e.target.closest && e.target.closest('[data-contact-field]');
      if (f && e.target.value && e.target.value.trim()) validate(f);
    });
    on(form, 'input', function (e) {
      var f = e.target.closest && e.target.closest('[data-contact-field]');
      if (f && f.classList.contains('contact-is-invalid')) validate(f);
    });
    on(form, 'change', function (e) {
      var t = e.target, f = t.closest && t.closest('[data-contact-field]');
      if (t.matches('[data-contact-code]')) $('[data-contact-code-shown]', f).textContent = t.value;
      if (f && (t.tagName === 'SELECT' || f.classList.contains('contact-is-invalid'))) validate(f);
    });

    /* ---------- submit ---------- */
    function busy(b) {
      sending = b;
      submitBtn.disabled = b;
      submitBtn.classList.toggle('contact-is-busy', b);
      form.setAttribute('aria-busy', b ? 'true' : 'false');
      if (submitLabel) submitLabel.textContent = b ? 'Sending…' : submitText;
    }
    function fail(html) {
      alertBox.innerHTML = html;
      alertBox.hidden = false;
      alertBox.setAttribute('tabindex', '-1');
      alertBox.focus({ preventScroll: true });
    }
    var fallback = (function () {
      var m = (form.getAttribute('data-contact-fallback') || '').trim();
      if (!/^[^\s@\[<>"]+@[^\s@<>"]+$/.test(m)) return '';
      return '<a href="mailto:' + m + '">' + m + '</a>';
    })();
    function errText() {
      return alertBox.getAttribute('data-contact-error') + (fallback ? ' You can also email us at ' + fallback + '.' : '');
    }
    function payload() {
      var out = {};
      new FormData(form).forEach(function (v, k) { if (typeof v === 'string') out[k] = v.trim(); });
      return { submission_id: out.submission_id, page_url: out.page_url, fields: out };
    }

    on(form, 'submit', function (e) {
      e.preventDefault();
      if (sending) return;                                  // a second click while sending does nothing
      alertBox.hidden = true;
      var bad = fields.filter(function (f) { return !validate(f); });
      if (bad.length) {
        var i = control(bad[0]);
        scrollToEl(bad[0], 110);
        if (i) setTimeout(function () { i.focus({ preventScroll: true }); }, reduced ? 0 : 60);
        return;
      }
      if (!endpoint) {
        fail('This form is not connected yet, so your enquiry was <strong>not sent</strong>.' + (fallback ? ' Please email us at ' + fallback + '.' : ''));
        if (window.console) console.warn('Contact form: no endpoint. Paste the Apps Script /exec URL into data-contact-endpoint on <form id="contact-form">.');
        return;
      }
      busy(true);
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 25000);
      // text/plain keeps this a "simple" request: no CORS preflight, which Apps Script cannot answer
      fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload()), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (res) {
          clearTimeout(timer);
          if (res && res.ok === true) return succeed(res);
          busy(false);
          if (res && res.errors) {
            var first = null;
            Object.keys(res.errors).forEach(function (n) { var f = $('[data-contact-field="' + n + '"]', form); if (f) { show(f, res.errors[n]); first = first || f; } });
            if (first) scrollToEl(first, 110);
            fail('Please check the highlighted details and submit again.');
          } else fail(errText());
        })
        .catch(function (err) {
          clearTimeout(timer); busy(false);
          fail(errText());
          if (window.console) console.warn('Contact form: submission failed', err);
        });
    });

    function succeed(res) {
      busy(false);
      form.hidden = true;
      var ref = $('[data-contact-done-ref]', done);
      if (ref) ref.textContent = res.id ? 'Reference: ' + String(res.id).slice(0, 8).toUpperCase() : '';
      done.hidden = false;
      if (motion) done.classList.add('contact-is-new');
      if (wrap.getBoundingClientRect().top < 0) scrollToEl(wrap, 40);
      setTimeout(function () { done.focus({ preventScroll: true }); }, reduced ? 0 : 60);
    }

    return {
      endpoint: function (u) { if (u !== undefined) { endpoint = String(u).trim(); form.setAttribute('data-contact-endpoint', endpoint); } return endpoint; },
      focusCurrent: function () { var i = $('#contact-f-full_name', form); if (i && !form.hidden) i.focus({ preventScroll: true }); }
    };
  }
  if (form) Enquiry = makeEnquiry(form);

  // hero cue + final CTA: smooth scroll to the form and put the cursor in it
  $$('[data-contact-start]', page).forEach(function (a) {
    on(a, 'click', function (e) {
      var t = $('#contact-enquiry', page); if (!t) return;
      e.preventDefault();
      scrollToEl(t, 0);
      if (history.replaceState) history.replaceState(null, '', '#contact-enquiry');
      setTimeout(function () { if (Enquiry) Enquiry.focusCurrent(); }, reduced ? 0 : 700);
    });
  });

  /* ================================================================== */
  /* Video player + testimonial carousel (shared with About)            */
  /* ================================================================== */
  var lockN = 0, lockPrev = null;
  function lock() {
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
  }
  function trapTab(dlg, e) {
    if (e.key !== 'Tab') return false;
    var f = $$('button, a[href], video[controls]', dlg).filter(function (el) { return el.offsetParent !== null; });
    if (!f.length) return true;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    return true;
  }

  var tcar = null;
  var dlg = $('[data-contact-player]', page), video = $('[data-contact-player-video]', page), vpanel = $('[data-contact-player-panel]', page);
  var vstage = $('[data-contact-player-stage]', page);
  var films = $$('[data-contact-play]', page);
  var vIdx = 0, vOpener = null, vY = 0, vSwap = null;
  function loadFilm(i) {
    var a = films[i]; vIdx = i;
    $('[data-contact-player-label]', dlg).textContent = a.getAttribute('data-contact-label');
    $('[data-contact-player-client]', dlg).textContent = a.getAttribute('data-contact-client');
    $('[data-contact-player-detail]', dlg).textContent = a.getAttribute('data-contact-detail') || '';
    $('[data-contact-player-count]', dlg).textContent = pad2(i + 1) + ' / ' + pad2(films.length);
    video.setAttribute('aria-label', a.getAttribute('data-contact-label') + ': ' + a.getAttribute('data-contact-client'));
    video.pause();
    video.poster = a.getAttribute('data-contact-poster') || '';
    video.src = a.getAttribute('data-contact-video');
    var p = video.play(); if (p && p.catch) p.catch(function () {});
  }
  function openVideo(a) {
    if (!canDialog(dlg)) return false;
    vOpener = a; vY = window.pageYOffset;
    $$('video', document).forEach(function (v) { if (v !== video) v.pause(); });
    loadFilm(Math.max(0, films.indexOf(a)));
    dlg.showModal(); lock();
    if (G && motion) {
      var card = a.closest('[data-contact-tcard]');
      var from = ((card && $('[data-contact-film-media]', card)) || a).getBoundingClientRect(), to = vpanel.getBoundingClientRect();
      G.fromTo(vpanel, { x: from.left - to.left, y: from.top - to.top, scaleX: from.width / to.width, scaleY: from.height / to.height, transformOrigin: '0 0', opacity: 0.6 },
        { x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1, duration: 0.8, ease: 'expo.out', clearProps: 'transform,opacity' });
    }
    $('[data-contact-player-close]', dlg).focus({ preventScroll: true });
    return true;
  }
  function stepFilm(d) {
    if (!dlg || !dlg.open) return;
    var to = (vIdx + d + films.length) % films.length;
    if (reduced) { loadFilm(to); return; }
    clearTimeout(vSwap); video.pause();
    vstage.classList.add('contact-is-swapping');
    vSwap = setTimeout(function () { loadFilm(to); vstage.classList.remove('contact-is-swapping'); }, 300);
  }
  function closeVideo() { if (dlg && dlg.open) dlg.close(); }
  if (dlg && films.length) {
    films.forEach(function (a) { on(a, 'click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; if (openVideo(a)) e.preventDefault(); }); });
    on($('[data-contact-player-close]', dlg), 'click', closeVideo);
    on($('[data-contact-player-prev]', dlg), 'click', function () { stepFilm(-1); });
    on($('[data-contact-player-next]', dlg), 'click', function () { stepFilm(1); });
    on(dlg, 'keydown', function (e) {
      if (trapTab(dlg, e)) return;
      if (e.target && e.target.tagName === 'VIDEO') return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepFilm(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepFilm(1); }
    });
    on(dlg, 'click', function (e) { if (e.target === dlg) closeVideo(); });
    on(dlg, 'close', function () {
      clearTimeout(vSwap); vstage.classList.remove('contact-is-swapping');
      video.pause(); video.removeAttribute('src'); video.load();
      unlock();
      if (Math.abs(window.pageYOffset - vY) > 2) window.scrollTo(0, vY);
      var watched = films[vIdx], wc = watched && watched.closest('[data-contact-tcard]');
      if (tcar && wc) { tcar.reveal(tcar.indexOf(wc)); watched.focus({ preventScroll: true }); }
      else if (vOpener) vOpener.focus({ preventScroll: true });
    });
  }

  function makeCarousel(root) {
    var vp = root && $('[data-contact-tcar-viewport]', root), track = root && $('[data-contact-tcar-track]', root);
    var cards = track ? $$('[data-contact-tcard]', track) : [], n = cards.length;
    if (!n) return null;
    var bar = $('[data-contact-tcar-bar]', root), range = $('[data-contact-tcar-range]', root), total = $('[data-contact-tcar-total]', root);
    var thumb = $('[data-contact-tcar-thumb]', root), prevB = $('[data-contact-tcar-prev]', root), nextB = $('[data-contact-tcar-next]', root);
    var status = $('[data-contact-tcar-status]', root), idx = 0, instT = null;
    root.classList.add('contact-tcar--ready');
    vp.scrollLeft = 0;
    if (total) total.textContent = pad2(n);
    function per() { var v = parseInt(getComputedStyle(root).getPropertyValue('--contact-tcar-n'), 10); return Math.max(1, Math.min(n, v || 1)); }
    function last() { return Math.max(0, n - per()); }
    function step() { var r0 = cards[0].getBoundingClientRect(); return n > 1 ? cards[1].getBoundingClientRect().left - r0.left : r0.width; }
    function setInert(c, off) {
      c.setAttribute('aria-hidden', off ? 'true' : 'false');
      if ('inert' in c) c.inert = off;
      else $$('a, button', c).forEach(function (el) { if (off) el.setAttribute('tabindex', '-1'); else el.removeAttribute('tabindex'); });
    }
    function paint(animate, dragPx) {
      var v = per();
      idx = Math.max(0, Math.min(idx, last()));
      track.classList.toggle('contact-is-instant', !animate || reduced);
      track.style.transform = 'translate3d(' + (-idx * step() + (dragPx || 0)) + 'px, 0, 0)';
      if (!animate || reduced) { clearTimeout(instT); instT = setTimeout(function () { track.classList.remove('contact-is-instant'); }, 30); }
      cards.forEach(function (c, j) { var vis = j >= idx && j < idx + v; c.classList.toggle('contact-is-visible', vis); setInert(c, !vis); });
      if (range) range.textContent = v > 1 ? pad2(idx + 1) + '–' + pad2(idx + v) : pad2(idx + 1);
      if (thumb) { thumb.style.left = (idx / n * 100).toFixed(3) + '%'; thumb.style.width = (v / n * 100).toFixed(3) + '%'; }
      var had = document.activeElement;
      if (prevB) prevB.disabled = idx <= 0;
      if (nextB) nextB.disabled = idx >= last();
      if (had === prevB && prevB.disabled && nextB && !nextB.disabled) nextB.focus();
      else if (had === nextB && nextB.disabled && prevB && !prevB.disabled) prevB.focus();
      if (bar) bar.hidden = n <= v;
    }
    function say() {
      var v = per(), names = cards.slice(idx, idx + v).map(function (c) { var nm = $('.contact-tcard__name', c); return nm ? nm.textContent : ''; });
      if (status) status.textContent = (v > 1 ? 'Testimonials ' + (idx + 1) + ' to ' + (idx + v) : 'Testimonial ' + (idx + 1)) + ' of ' + n + (names.length ? ': ' + names.join(', ') : '');
    }
    function go(i) { var to = Math.max(0, Math.min(i, last())); if (to === idx) { paint(true); return; } idx = to; paint(true); say(); }
    function reveal(i) { var v = per(); if (i < idx) idx = i; else if (i >= idx + v) idx = i - v + 1; else return; paint(false); }
    on(prevB, 'click', function () { go(idx - 1); });
    on(nextB, 'click', function () { go(idx + 1); });
    on(root, 'keydown', function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1); }
      else if (e.key === 'Home') { e.preventDefault(); go(0); }
      else if (e.key === 'End') { e.preventDefault(); go(last()); }
    });
    on(track, 'focusin', function (e) { var c = e.target.closest('[data-contact-tcard]'); if (c) reveal(cards.indexOf(c)); });
    var sx = null, sy = 0, dx = 0, drag = null, swiped = false;
    on(vp, 'touchstart', function (e) { if (e.touches.length > 1 || n <= per()) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; drag = null; }, { passive: true });
    on(vp, 'touchmove', function (e) {
      if (sx === null) return;
      var x = e.touches[0].clientX - sx, y = e.touches[0].clientY - sy;
      if (drag === null) { if (Math.abs(x) < 8 && Math.abs(y) < 8) return; drag = Math.abs(x) > Math.abs(y); if (drag) track.classList.add('contact-is-dragging'); }
      if (!drag) return;
      dx = x;
      var edge = (x > 0 && idx === 0) || (x < 0 && idx >= last());
      track.style.transform = 'translate3d(' + (-idx * step() + x * (edge ? 0.25 : 0.9)) + 'px, 0, 0)';
    }, { passive: true });
    var endTouch = function () {
      if (drag) {
        track.classList.remove('contact-is-dragging');
        if (Math.abs(dx) > 50) { swiped = true; setTimeout(function () { swiped = false; }, 350); go(idx + (dx < 0 ? 1 : -1)); }
        else paint(true);
      }
      sx = null; drag = null;
    };
    on(vp, 'touchend', endTouch); on(vp, 'touchcancel', endTouch);
    on(vp, 'click', function (e) { if (swiped) { e.preventDefault(); e.stopPropagation(); } }, true);
    var rz = null;
    on(window, 'resize', function () { clearTimeout(rz); rz = setTimeout(function () { paint(false); }, 100); });
    paint(false);
    return {
      count: n, index: function () { return idx; }, visible: per,
      go: go, next: function () { go(idx + 1); }, prev: function () { go(idx - 1); },
      reveal: reveal, indexOf: function (c) { return cards.indexOf(c); },
      destroy: function () {
        clearTimeout(instT); clearTimeout(rz);
        root.classList.remove('contact-tcar--ready'); track.style.transform = '';
        cards.forEach(function (c) { c.classList.remove('contact-is-visible'); setInert(c, false); c.removeAttribute('aria-hidden'); });
        if (thumb) { thumb.style.left = ''; thumb.style.width = ''; }
        if (bar) bar.hidden = true;
      }
    };
  }
  tcar = makeCarousel($('[data-contact-tcar]', page));

  /* ================================================================== */
  /* Motion: hero mask reveal (GSAP if present) + quiet section fades     */
  /* ================================================================== */
  var fadeIO = null, heroTl = null;
  function initMotion() {
    page.classList.add('contact-motion');
    if ('IntersectionObserver' in window) {
      fadeIO = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('contact-is-in'); fadeIO.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -8% 0px' });
      $$('[data-contact-fade]', page).forEach(function (el) { fadeIO.observe(el); });
    } else $$('[data-contact-fade]', page).forEach(function (el) { el.classList.add('contact-is-in'); });

    var lines = $$('[data-contact-line] .contact-hero__inner', page), intro = $$('[data-contact-intro]', page);
    if (G) {
      heroTl = G.timeline({ defaults: { ease: 'expo.out' } });
      heroTl.set('.contact-hero__title', { opacity: 1 })
        .fromTo(lines, { yPercent: 108 }, { yPercent: 0, duration: 1.3, stagger: 0.14, clearProps: 'transform' }, 0.1)
        .fromTo(intro[0], { opacity: 0 }, { opacity: 1, duration: 1, clearProps: 'opacity' }, 0)
        .fromTo(intro.slice(1), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1.1, stagger: 0.12, clearProps: 'opacity,transform' }, 0.75);
    } else {
      intro.concat($$('.contact-hero__title', page)).forEach(function (el) { el.style.transition = 'opacity 0.9s ease'; });
    }
    page.classList.remove('contact-pre');
  }
  if (motion) { try { initMotion(); } catch (x) { page.classList.remove('contact-pre', 'contact-motion'); } }
  else page.classList.remove('contact-pre');
  page.setAttribute('data-contact-ready', '');

  function destroy() {
    closeVideo();
    cleanups.forEach(function (f) { f(); }); cleanups = [];
    while (lockN) unlock();
    if (fadeIO) fadeIO.disconnect();
    if (heroTl) heroTl.progress(1).kill();
    if (tcar) tcar.destroy();
    page.classList.remove('contact-motion', 'contact-pre');
    page.removeAttribute('data-contact-ready');
    page._contactInit = false;
  }

  window.ContactPage = {
    destroy: destroy,
    form: Enquiry,
    testimonials: tcar && { go: tcar.go, next: tcar.next, prev: tcar.prev, index: tcar.index, visible: tcar.visible, count: tcar.count }
  };
})();
