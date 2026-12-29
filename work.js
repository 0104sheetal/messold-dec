/* =====================================================================
   WORK — the digital work archive · behaviour
   - Explorer: category (level 1), industry / channel dropdowns (level 2),
     search, URL state,
     layout engine (identical to gen_archive.py), load more, preview.
     Works without GSAP; without JS every project is simply shown.
   - Motion (GSAP + ScrollTrigger, only when motion is allowed): hero
     opening (lines, staged previews), a paced visual cycle with a pause
     control, scroll recession; tile reveals, FLIP filter transitions.
   window.WorkArchive.destroy() removes listeners and ScrollTriggers.
   ===================================================================== */
(function () {
  'use strict';
  var page = document.getElementById('work-page');
  if (!page) return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var mq = function (q) { return window.matchMedia ? window.matchMedia(q) : { matches: false, addEventListener: function () {} }; };
  var reduced = mq('(prefers-reduced-motion: reduce)').matches;
  var G = window.gsap, ST = window.ScrollTrigger;
  var motion = !!(G && ST) && !reduced;
  var cleanups = [];
  var on = function (el, ev, fn, opt) { if (!el) return; el.addEventListener(ev, fn, opt); cleanups.push(function () { el.removeEventListener(ev, fn, opt); }); };

  var grid = $('[data-work-grid]', page);
  if (!grid) return;
  var tiles = $$('.work-project-item', grid);
  var data = tiles.map(function (el) {
    return {
      el: el, id: el.getAttribute('data-work-id'), name: el.getAttribute('data-work-name'),
      cats: el.getAttribute('data-work-cats').split(' '), industry: el.getAttribute('data-work-industry'),
      industryLabel: el.getAttribute('data-work-industry-label'), services: el.getAttribute('data-work-services'), result: el.getAttribute('data-work-result'),
      featured: el.getAttribute('data-work-featured') === '1', index: +el.getAttribute('data-work-index'),
      search: (el.getAttribute('data-work-name') + ' ' + el.getAttribute('data-work-services')).toLowerCase()
    };
  });
  var catBtns = $$('[data-work-cat]', page), indBtns = $$('[data-work-ind]', page), chBtns = $$('[data-work-ch]', page);
  var dds = $$('[data-work-dd]', page), chDD = $('[data-work-dd="ch"]', page);
  var qInput = $('[data-work-q]', page), qClear = $('[data-work-clear]', page);
  var statusEl = $('[data-work-status]', page), resets = $$('[data-work-reset]', page);
  var moreWrap = $('[data-work-more-wrap]', page), moreBtn = $('[data-work-more]', page), shownEl = $('[data-work-shown]', page);
  var emptyEl = $('[data-work-empty]', page), line = $('[data-work-line]', page), controls = $('[data-work-controls]', page);

  var STEP = 12;
  var state = { cat: 'all', ind: 'all', ch: 'all', q: '', limit: STEP };
  var slug = function (t) { return t.toLowerCase().replace(/&/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  // marketing channels come from the services line of marketing projects
  data.forEach(function (d) { d.channels = d.cats.indexOf('mkt') >= 0 ? (d.services || '').split('·').map(function (x) { return slug(x.trim()); }) : []; });
  var current = [];      // filtered, in data order
  var bpDesk = mq('(min-width: 1001px)'), bpTab = mq('(min-width: 761px) and (max-width: 1000px)');

  /* ------------------------------------------------------------------ */
  /* Layout engine — keep identical to gen_archive.py                    */
  /* ------------------------------------------------------------------ */
  function layoutDesktop(items) {
    var q = items.slice(), rows = [], since = 1, side = 0;
    while (q.length) {
      if (since >= 2 && q.length >= 2) {
        var k = -1, j;
        for (j = 0; j < Math.min(3, q.length); j++) if (q[j].featured) { k = j; break; }
        if (k >= 0) {
          var f = q.splice(k, 1)[0], ci = 0;
          for (j = 0; j < Math.min(3, q.length); j++) if (q[j].cats.indexOf('mkt') >= 0 && !q[j].featured) { ci = j; break; }
          var c = q.splice(ci, 1)[0];
          rows.push(side === 0 ? [[f, 'feat'], [c, 'tall']] : [[c, 'tall'], [f, 'feat']]);
          side ^= 1; since = 0; continue;
        }
      }
      rows.push(q.splice(0, 3).map(function (x) { return [x, 'std']; })); since++;
    }
    return rows;
  }
  function layoutTablet(items) {
    var q = items.slice(), rows = [], since = 1;
    while (q.length) {
      if (since >= 2) {
        var k = -1;
        for (var j = 0; j < Math.min(2, q.length); j++) if (q[j].featured) { k = j; break; }
        if (k >= 0) { rows.push([[q.splice(k, 1)[0], 'feat']]); since = 0; continue; }
      }
      rows.push(q.splice(0, 2).map(function (x) { return [x, 'std']; })); since++;
    }
    return rows;
  }

  /* ------------------------------------------------------------------ */
  /* Filtering                                                           */
  /* ------------------------------------------------------------------ */
  function match(d, s, ignore) {
    if (ignore !== 'cat' && s.cat !== 'all' && d.cats.indexOf(s.cat) < 0) return false;
    if (ignore !== 'ind' && s.ind !== 'all' && d.industry !== s.ind) return false;
    if (s.ch && s.ch !== 'all' && d.channels.indexOf(s.ch) < 0) return false;
    if (s.q && d.search.indexOf(s.q) < 0) return false;
    return true;
  }
  // counts keep updating even while hidden (work-hide-counts in work.html / work.css), so they are right the moment they are shown again
  function counts() {
    catBtns.forEach(function (b) {
      var v = b.getAttribute('data-work-cat'), n = data.filter(function (d) { return match(d, { cat: v, ind: state.ind, ch: v === 'mkt' ? state.ch : 'all', q: state.q }); }).length;
      var c = $('[data-work-count]', b); if (c) c.textContent = n;
    });
    var opt = function (btns, key) {
      btns.forEach(function (b) {
        var v = b.getAttribute('data-work-' + key); if (v === 'all') return;
        var s2 = { cat: state.cat, ind: state.ind, ch: state.ch, q: state.q }; s2[key] = v;
        var n = data.filter(function (d) { return match(d, s2); }).length;
        var c = $('[data-work-count]', b); if (c) c.textContent = n;
        b.disabled = n === 0 && state[key] !== v;
      });
    };
    opt(indBtns, 'ind'); opt(chBtns, 'ch');
  }

  // which tiles are shown: whole rows until at least `limit` projects
  function shownSet(list) {
    var rows;
    if (bpDesk.matches) rows = layoutDesktop(list);
    else if (bpTab.matches) rows = layoutTablet(list);
    else rows = list.map(function (d) { return [[d, 'std']]; });
    var out = [], n = 0;
    for (var r = 0; r < rows.length && n < state.limit; r++) { rows[r].forEach(function (x) { out.push(x[0]); }); n += rows[r].length; }
    return out;
  }

  function applyLayout(list) {
    layoutDesktop(list).reduce(function (a, r) { return a.concat(r); }, []).forEach(function (x, o) { x[0].el.style.setProperty('--work-od', o); x[0].el.setAttribute('data-work-size', x[1]); });
    layoutTablet(list).reduce(function (a, r) { return a.concat(r); }, []).forEach(function (x, o) { x[0].el.style.setProperty('--work-ot', o); x[0].el.setAttribute('data-work-tsize', x[1]); });
  }

  var label = { all: 'All projects', web: 'Website development', mkt: 'Performance marketing' };
  function optLabel(btns, key) { var b = btns.filter(function (x) { return x.getAttribute('data-work-' + key) === state[key]; })[0]; return b ? $('.work-dd__txt', b).textContent : ''; }
  function describe(shown) {
    var total = current.length;
    statusEl.textContent = total === 0 ? 'No matching projects' : total + (total === 1 ? ' project' : ' projects');
  }

  function syncUI() {
    catBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-work-cat') === state.cat)); });
    [[indBtns, 'ind'], [chBtns, 'ch']].forEach(function (p) {
      p[0].forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-work-' + p[1]) === state[p[1]])); });
    });
    dds.forEach(function (dd) {
      var key = dd.getAttribute('data-work-dd'), btns = key === 'ind' ? indBtns : chBtns;
      var v = $('[data-work-dd-value]', dd); if (v) v.textContent = optLabel(btns, key);
      dd.classList.toggle('work-dd--set', state[key] !== 'all');
    });
    if (chDD) chDD.hidden = state.cat !== 'mkt';
    if (qClear) qClear.hidden = !state.q;
    var secondary = state.ind !== 'all' || state.ch !== 'all' || !!state.q;
    resets.forEach(function (r) { if (!r.closest('[data-work-empty]')) r.hidden = !secondary; });
    moveLine();
  }

  function writeURL() {
    if (!window.history || !history.replaceState) return;
    var u = new URL(window.location.href);
    ['category', 'industry', 'channel', 'q'].forEach(function (k) { u.searchParams.delete(k); });
    if (state.cat !== 'all') u.searchParams.set('category', state.cat === 'web' ? 'websites' : 'marketing');
    if (state.ind !== 'all') u.searchParams.set('industry', state.ind);
    if (state.ch !== 'all') u.searchParams.set('channel', state.ch);
    if (state.q) u.searchParams.set('q', qInput.value.trim());
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  }
  function readURL() {
    var p = new URLSearchParams(window.location.search);
    var c = p.get('category'); if (c === 'websites') state.cat = 'web'; else if (c === 'marketing') state.cat = 'mkt';
    var i = p.get('industry'); if (i && indBtns.some(function (b) { return b.getAttribute('data-work-ind') === i; })) state.ind = i;
    var ch = p.get('channel'); if (ch && state.cat === 'mkt' && chBtns.some(function (b) { return b.getAttribute('data-work-ch') === ch; })) state.ch = ch;
    var q = p.get('q'); if (q) { qInput.value = q; state.q = q.trim().toLowerCase(); }
  }

  /* the sticky filter bar sits under the shared header while its bar is showing
     (the header hides on reading down and returns on scroll up) */
  var headerMO = null;
  function syncHeader() {
    var hdr = document.querySelector('.ms-header'), bar = hdr && hdr.querySelector('.ms-header__bar');
    var h = bar && !hdr.classList.contains('is-hidden') ? Math.round(bar.getBoundingClientRect().height) : 0;
    page.style.setProperty('--work-sticky-top', h + 'px');
  }
  function watchHeader() {
    var hdr = document.querySelector('.ms-header');
    if (!hdr) return false;
    syncHeader();
    if ('MutationObserver' in window) { headerMO = new MutationObserver(syncHeader); headerMO.observe(hdr, { attributes: true, attributeFilter: ['class'] }); }
    on(window, 'resize', syncHeader);
    return true;
  }
  // the header script may run after this one
  if (!watchHeader()) on(window, 'msheader:ready', watchHeader);
  on(window, 'load', function () { if (!headerMO) watchHeader(); });

  /* render: mode = 'instant' | 'filter' | 'more' */
  var lastShown = [];
  function render(mode) {
    current = data.filter(function (d) { return match(d, state); });
    var shown = shownSet(current);
    var before = lastShown;
    var rects = {}, gTop = grid.getBoundingClientRect().top;
    var anim = motion && mode !== 'instant';
    if (anim && mode === 'filter') before.forEach(function (d) { var r = d.el.getBoundingClientRect(); rects[d.id] = { x: r.left, y: r.top - gTop, w: r.width, size: d.el.getAttribute('data-work-size') + d.el.getAttribute('data-work-tsize') }; });

    applyLayout(current);
    var set = {}; shown.forEach(function (d) { set[d.id] = 1; });
    data.forEach(function (d) { d.el.hidden = !set[d.id]; });
    lastShown = shown;

    emptyEl.hidden = current.length > 0;
    moreWrap.hidden = shown.length >= current.length;
    if (shownEl) shownEl.textContent = 'Showing ' + shown.length + ' of ' + current.length;
    describe(shown.length);
    counts(); syncUI();

    if (motion) ST.refresh();
    if (!anim) { shown.forEach(armReveal); return; }

    var gTop2 = grid.getBoundingClientRect().top;
    if (mode === 'filter') {
      var entering = [];
      shown.forEach(function (d) {
        var o = rects[d.id], r = d.el.getBoundingClientRect();
        var same = o && o.size === d.el.getAttribute('data-work-size') + d.el.getAttribute('data-work-tsize') && Math.abs(o.w - r.width) < 2;
        G.killTweensOf(d.el);
        if (same) {
          d.el._rev = true;
          G.fromTo(d.el, { x: o.x - r.left, y: o.y - (r.top - gTop2) }, { x: 0, y: 0, duration: 0.75, ease: 'expo.out', clearProps: 'transform' });
        } else if (r.top < window.innerHeight && r.bottom > 0) entering.push(d);
        else { d.el._rev = false; armReveal(d); }
      });
      entering.forEach(function (d) { d.el._rev = true; });
      if (entering.length) G.fromTo(entering.map(function (d) { return d.el; }), { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.8, ease: 'expo.out', stagger: 0.05, delay: 0.08, clearProps: 'opacity,transform' });
    } else if (mode === 'more') {
      var fresh = shown.filter(function (d) { return before.indexOf(d) < 0; });
      fresh.forEach(function (d) { d.el._rev = true; });
      var els = fresh.map(function (d) { return d.el; });
      G.fromTo(els, { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.06, clearProps: 'opacity,transform' });
      G.fromTo(els.map(function (e) { return $('.work-m__stage', e); }), { scale: 1.08 }, { scale: 1, duration: 1.4, ease: 'expo.out', stagger: 0.06, clearProps: 'transform' });
    }
  }

  function scrollToGrid() {
    var stickyH = controls && getComputedStyle(controls).position === 'sticky' ? controls.offsetHeight : 0;
    var top = grid.getBoundingClientRect().top + window.pageYOffset - stickyH - 96;
    if (window.pageYOffset > top + 4) window.scrollTo(0, top);
  }

  var swapping = null;
  function change(fn) {
    fn(); state.limit = STEP; writeURL();
    if (!motion) { render('instant'); scrollToGrid(); return; }
    if (swapping) { swapping.kill(); swapping = null; }
    var out = lastShown.filter(function (d) {
      var still = match(d, state); var r = d.el.getBoundingClientRect();
      return !still && r.top < window.innerHeight && r.bottom > 0;
    }).map(function (d) { return d.el; });
    if (!out.length) { scrollToGrid(); render('filter'); return; }
    swapping = G.to(out, { opacity: 0, y: 12, duration: 0.24, ease: 'power2.in', stagger: 0.015, onComplete: function () {
      swapping = null; G.set(out, { clearProps: 'opacity,transform' }); scrollToGrid(); render('filter');
    } });
  }

  /* ------------------------------------------------------------------ */
  /* Controls                                                            */
  /* ------------------------------------------------------------------ */
  function moveLine() {
    if (!line) return;
    var b = catBtns.filter(function (x) { return x.getAttribute('aria-pressed') === 'true'; })[0];
    if (!b) return;
    var nav = b.parentNode.getBoundingClientRect(), r = b.getBoundingClientRect();
    var x = r.left - nav.left, w = r.width;
    if (motion) G.to(line, { x: x, scaleX: w / 100, duration: 0.6, ease: 'expo.out', overwrite: true });
    else line.style.transform = 'translateX(' + x + 'px) scaleX(' + (w / 100) + ')';
  }
  function roving(btns) {
    btns.forEach(function (b, i) {
      on(b, 'keydown', function (e) {
        var k = e.key, j = k === 'ArrowRight' ? i + 1 : k === 'ArrowLeft' ? i - 1 : k === 'Home' ? 0 : k === 'End' ? btns.length - 1 : null;
        if (j === null) return;
        e.preventDefault();
        var n = btns.length, t = (j + n) % n, guard = 0;
        while (btns[t].disabled && guard++ < n) t = (t + (k === 'ArrowLeft' ? -1 : 1) + n) % n;
        btns[t].focus();
        if (btns[t].scrollIntoView && btns[t].parentNode.scrollWidth > btns[t].parentNode.clientWidth) btns[t].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
    });
  }
  catBtns.forEach(function (b) { on(b, 'click', function () { var v = b.getAttribute('data-work-cat'); if (v !== state.cat) change(function () { state.cat = v; if (v !== 'mkt') state.ch = 'all'; }); }); });
  roving(catBtns);

  /* level 2 dropdowns: button + radio list; Esc / outside click close; arrows move */
  var openDD = null;
  function closeDD(focusBtn) {
    if (!openDD) return;
    var dd = openDD; openDD = null;
    var btn = $('.work-dd__btn', dd), menu = $('[data-work-dd-menu]', dd);
    btn.setAttribute('aria-expanded', 'false'); menu.hidden = true;
    if (focusBtn) btn.focus();
  }
  function openMenu(dd, focusWhich) {
    if (openDD && openDD !== dd) closeDD(false);
    openDD = dd;
    var btn = $('.work-dd__btn', dd), menu = $('[data-work-dd-menu]', dd);
    btn.setAttribute('aria-expanded', 'true'); menu.hidden = false;
    var opts = $$('.work-dd__opt:not(:disabled)', menu);
    var cur = opts.filter(function (o) { return o.getAttribute('aria-checked') === 'true'; })[0] || opts[0];
    var t = focusWhich === 'last' ? opts[opts.length - 1] : cur;
    if (t) t.focus();
    if (motion) G.fromTo(menu, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.35, ease: 'expo.out', clearProps: 'opacity,transform' });
  }
  dds.forEach(function (dd) {
    var key = dd.getAttribute('data-work-dd'), btn = $('.work-dd__btn', dd), menu = $('[data-work-dd-menu]', dd);
    var btns = key === 'ind' ? indBtns : chBtns;
    on(btn, 'click', function () { if (openDD === dd) closeDD(false); else openMenu(dd); });
    on(btn, 'keydown', function (e) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openMenu(dd, e.key === 'ArrowUp' ? 'last' : null); } });
    btns.forEach(function (o) {
      on(o, 'click', function () {
        var v = o.getAttribute('data-work-' + key);
        closeDD(true);
        if (v !== state[key] && !o.disabled) change(function () { state[key] = v; });
      });
    });
    on(menu, 'keydown', function (e) {
      var opts = $$('.work-dd__opt:not(:disabled)', menu), i = opts.indexOf(document.activeElement), k = e.key;
      if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDD(true); return; }
      if (k === 'Tab') { closeDD(false); return; }
      var j = k === 'ArrowDown' ? i + 1 : k === 'ArrowUp' ? i - 1 : k === 'Home' ? 0 : k === 'End' ? opts.length - 1 : null;
      if (j === null) return;
      e.preventDefault(); opts[(j + opts.length) % opts.length].focus();
    });
  });
  on(document, 'pointerdown', function (e) { if (openDD && !openDD.contains(e.target)) closeDD(false); });
  on(document, 'focusin', function (e) { if (openDD && !openDD.contains(e.target)) closeDD(false); });

  var qt;
  on(qInput, 'input', function () {
    clearTimeout(qt);
    qt = setTimeout(function () { var v = qInput.value.trim().toLowerCase(); if (v !== state.q) change(function () { state.q = v; }); }, 180);
  });
  on(qInput, 'keydown', function (e) { if (e.key === 'Escape' && qInput.value) { e.preventDefault(); qInput.value = ''; change(function () { state.q = ''; }); } });
  on(qClear, 'click', function () { qInput.value = ''; change(function () { state.q = ''; }); qInput.focus(); });
  // "Clear filters" clears level 2 + search and keeps the category; the empty-state button resets everything
  resets.forEach(function (r) {
    var all = !!r.closest('[data-work-empty]');
    on(r, 'click', function () {
      qInput.value = '';
      change(function () { if (all) state.cat = 'all'; state.ind = 'all'; state.ch = 'all'; state.q = ''; });
      var f = all ? catBtns[0] : catBtns.filter(function (b) { return b.getAttribute('data-work-cat') === state.cat; })[0];
      if (f) f.focus();
    });
  });
  on(moreBtn, 'click', function () {
    var prev = lastShown.slice();
    state.limit += STEP;
    render('more');
    var first = lastShown.filter(function (d) { return prev.indexOf(d) < 0; })[0];
    if (first) { var t = $('.work-project-open, .work-project-link', first.el); if (t) t.focus({ preventScroll: true }); }
  });
  var bpChange = function () { render('instant'); };
  [bpDesk, bpTab].forEach(function (m) { if (m.addEventListener) { m.addEventListener('change', bpChange); cleanups.push(function () { m.removeEventListener('change', bpChange); }); } });
  on(window, 'resize', function () { moveLine(); });


  /* ------------------------------------------------------------------ */
  /* Preview (projects without a case study)                             */
  /* ------------------------------------------------------------------ */
  var dlg = $('[data-work-preview]', page), pv = null, opener = null;
  var ARROW_R = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h13M11 5l5 5-5 5"/></svg>';
  var ARROW_UR = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 15L15 5M7 5h8v8"/></svg>';
  function fill(d) {
    var list = current.length ? current : data, i = list.indexOf(d);
    $('[data-work-pv-count]', dlg).textContent = String(i + 1).padStart(2, '0') + ' / ' + String(list.length).padStart(2, '0');
    var media = $('[data-work-pv-media]', dlg); media.innerHTML = '';
    var m = $('.work-m', d.el).cloneNode(true);
    $$('img', m).forEach(function (im) { im.loading = 'eager'; im.sizes = '(min-width: 761px) 560px, 100vw'; });
    media.appendChild(m);
    var cats = d.cats.map(function (c) { return label[c]; }).join(' + ');
    $('[data-work-pv-meta]', dlg).textContent = cats + ' / ' + (d.industryLabel || '');
    $('[data-work-pv-title]', dlg).textContent = d.name;
    $('[data-work-pv-industry]', dlg).textContent = d.industryLabel || '—';
    $('[data-work-pv-services]', dlg).textContent = d.services;
    var rr = $('[data-work-pv-result-row]', dlg); if (rr) { rr.hidden = !d.result; $('[data-work-pv-result]', dlg).textContent = d.result || ''; }
    var sum = $('[data-work-pv-summary]', dlg), s = d.el.getAttribute('data-work-summary');
    sum.textContent = s || 'Project summary to be added.';
    sum.className = 'work-preview__summary' + (s ? '' : ' work-preview__summary--pending');
    var links = $('[data-work-pv-links]', dlg), site = d.el.getAttribute('data-work-site');
    links.innerHTML = '';
    if (site) { var a = document.createElement('a'); a.className = 'work-preview__link ms-interaction-btn-split'; a.setAttribute('data-ms-btn', ''); a.style.cssText = '--ms-ix-fg: #111111; --ms-ix-bg: #ffffff'; a.href = site; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Visit Website'; links.appendChild(a); }
    else { var p = document.createElement('p'); p.className = 'work-preview__pending'; p.textContent = d.el.hasAttribute('data-work-placeholder') ? 'Placeholder project — case study or website link to be added.' : 'No public link for this project.'; links.appendChild(p); }
    pv = d;
  }
  function openPreview(d, btn) {
    if (!dlg) return;
    opener = btn; fill(d);
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    if (motion) {
      var mob = !bpDesk.matches && !bpTab.matches;
      G.fromTo(dlg, mob ? { y: 40, opacity: 0 } : { x: 48, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: 0.6, ease: 'expo.out', clearProps: 'transform,opacity' });
      G.fromTo($('[data-work-pv-media]', dlg), { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9, ease: 'expo.out', delay: 0.1, clearProps: 'clipPath' });
    }
    var c = $('[data-work-pv-close]', dlg); if (c) c.focus();
  }
  function closePreview() {
    if (!dlg || !dlg.open) return;
    if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
  }
  function step(n) {
    var list = current.length ? current : data, i = list.indexOf(pv);
    var d = list[(i + n + list.length) % list.length];
    if (motion) {
      var c = $('[data-work-pv-content]', dlg);
      G.to(c, { opacity: 0, x: -14 * n, duration: 0.18, ease: 'power2.in', onComplete: function () { fill(d); G.fromTo(c, { opacity: 0, x: 14 * n }, { opacity: 1, x: 0, duration: 0.45, ease: 'expo.out', clearProps: 'opacity,transform' }); } });
    } else fill(d);
  }
  if (dlg) {
    data.forEach(function (d) {
      var b = $('.work-project-open', d.el);
      if (!b) return;
      b.hidden = false;
      on(b, 'click', function () { openPreview(d, b); });
    });
    on($('[data-work-pv-close]', dlg), 'click', closePreview);
    on($('[data-work-pv-prev]', dlg), 'click', function () { step(-1); });
    on($('[data-work-pv-next]', dlg), 'click', function () { step(1); });
    on(dlg, 'click', function (e) { if (e.target === dlg) closePreview(); });
    on(dlg, 'keydown', function (e) { if (e.key === 'ArrowRight' && e.target.tagName !== 'INPUT') step(1); else if (e.key === 'ArrowLeft') step(-1); });
    on(dlg, 'close', function () {
      var t = opener; opener = null;
      if (pv && t && pv.el.contains(t) && !pv.el.hidden) t.focus();
      else if (pv) { var b = $('.work-project-open', pv.el); if (b && !pv.el.hidden) b.focus(); else if (t) t.focus(); }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Motion                                                              */
  /* ------------------------------------------------------------------ */
  function splitWords(h) {
    if (!h || h.getAttribute('data-work-split')) return;
    h.setAttribute('data-work-split', '1');
    h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    var frag = document.createDocumentFragment();
    h.textContent.trim().split(/\s+/).forEach(function (w, i) {
      if (i) frag.appendChild(document.createTextNode(' '));
      var o = document.createElement('span'); o.className = 'work-word'; o.setAttribute('aria-hidden', 'true');
      var n = document.createElement('span'); n.textContent = w; o.appendChild(n); frag.appendChild(o);
    });
    h.textContent = ''; h.appendChild(frag);
  }

  // tile reveal on scroll: mask the media, settle the composition, bring in the text
  function armReveal(d) {
    if (!motion || d.el._rev || d.el._st || d.el.hidden) return;
    var r = d.el.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.92) { d.el._rev = true; return; }
    var media = $('.work-project-media', d.el), stage = $('.work-m__stage', d.el), info = $$('.work-project-info > *', d.el);
    G.set(media, { clipPath: 'inset(100% 0% 0% 0%)' }); G.set(stage, { scale: 1.12 }); G.set(info, { opacity: 0, y: 12 });
    d.el._st = ST.create({ trigger: d.el, start: 'top 90%', once: true, onEnter: function () {
      d.el._st = null; d.el._rev = true;
      var delay = (+getComputedStyle(d.el).getPropertyValue('--work-col') || 0) * 0.08;
      var tl = G.timeline({ delay: delay, defaults: { ease: 'expo.out' } });
      tl.to(media, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, clearProps: 'clipPath' }, 0)
        .to(stage, { scale: 1, duration: 1.6, clearProps: 'transform' }, 0)
        .to(info, { opacity: 1, y: 0, duration: 0.8, stagger: 0.06, clearProps: 'opacity,transform' }, 0.3);
    } });
  }
  function disarmAll() {
    data.forEach(function (d) {
      if (d.el._st) { d.el._st.kill(); d.el._st = null; }
      G.set([$('.work-project-media', d.el), $('.work-m__stage', d.el)].concat($$('.work-project-info > *', d.el), [d.el]), { clearProps: 'clipPath,transform,opacity' });
      d.el._rev = false;
    });
  }

  /* ------------------------------------------------------------------ */
  /* Hero — the work in motion                                           */
  /* ------------------------------------------------------------------ */
  var hx = $('[data-work-hx]', page), heroTitle = $('.work-hero__title', page), titleHTML = heroTitle ? heroTitle.innerHTML : '';
  // headline: group words into rendered lines, each in its own mask; restored to plain text afterwards
  function splitLines(h) {
    var text = h.textContent.replace(/\s+/g, ' ').trim();
    h.setAttribute('aria-label', text);
    h.innerHTML = text.split(' ').map(function (w) { return '<span class="work-hx-w">' + w + '</span>'; }).join(' ');
    var lines = [], top = null;
    $$('.work-hx-w', h).forEach(function (w) { if (w.offsetTop !== top) { lines.push([]); top = w.offsetTop; } lines[lines.length - 1].push(w.textContent); });
    h.innerHTML = lines.map(function (l) { return '<span class="work-hx-line" aria-hidden="true"><span>' + l.join(' ') + '</span></span>'; }).join('');
    return $$('.work-hx-line > span', h);
  }
  function unsplit() { if (heroTitle && heroTitle.querySelector('.work-hx-line')) { heroTitle.innerHTML = titleHTML; heroTitle.removeAttribute('aria-label'); } }

  // continuous: the website stage and the campaign slot take turns changing visual
  var cyc = { tl: null, paused: false, visible: true, slots: [], turn: 0, timer: null };
  var capKind = $('[data-work-hx-kind]', page), capWhat = $('[data-work-hx-what]', page), prog = $('[data-work-hx-progress]', page), pauseBtn = $('[data-work-hx-pause]', page);
  var HOLD = 3.6;
  function setCaption(slide) {
    if (!slide) return;
    var k = slide.getAttribute('data-work-kind'), w = slide.getAttribute('data-work-what');
    if (capKind.textContent === k && capWhat.textContent === w) return;
    G.to([capKind, capWhat], { opacity: 0, y: -6, duration: 0.25, ease: 'power2.in', onComplete: function () {
      capKind.textContent = k; capWhat.textContent = w;
      G.fromTo([capKind, capWhat], { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out', stagger: 0.05, clearProps: 'opacity,transform' });
    } });
  }
  function advance() {
    var slot = cyc.slots[cyc.turn % cyc.slots.length]; cyc.turn++;
    var sl = $$('[data-work-hx-slide]', slot), i = sl.findIndex(function (x) { return x.classList.contains('work-hx__slide--on'); });
    var cur = sl[i], nx = sl[(i + 1) % sl.length];
    var vertical = slot.getAttribute('data-work-hx-slot') === 'story';
    nx.classList.add('work-hx__slide--on'); nx.style.zIndex = 2; cur.style.zIndex = 1;
    G.fromTo(nx, { clipPath: vertical ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.25, ease: 'expo.inOut', clearProps: 'clipPath' });
    G.fromTo($('img', nx), { scale: 1.12 }, { scale: 1, duration: 1.9, ease: 'expo.out', clearProps: 'transform' });
    G.to($('img', cur), { scale: 1.04, duration: 1.25, ease: 'expo.inOut', onComplete: function () { cur.classList.remove('work-hx__slide--on'); cur.style.zIndex = ''; nx.style.zIndex = ''; G.set($('img', cur), { clearProps: 'transform' }); } });
    setCaption(nx);
    runProgress();
  }
  function runProgress() {
    if (cyc.tl) cyc.tl.kill();
    cyc.tl = G.timeline({ onComplete: advance });
    cyc.tl.fromTo(prog, { scaleX: 0 }, { scaleX: 1, duration: HOLD + 1.25, ease: 'none' });
    if (cyc.paused || !cyc.visible || document.hidden) cyc.tl.pause();
  }
  function syncCycle() { if (!cyc.tl) return; if (cyc.paused || !cyc.visible || document.hidden) cyc.tl.pause(); else cyc.tl.resume(); }
  function startCycle() {
    if (!hx) return;
    cyc.slots = $$('[data-work-hx-slot]', hx).filter(function (s) { return $$('[data-work-hx-slide]', s).length > 1; });
    if (!cyc.slots.length) return;
    if (pauseBtn) {
      pauseBtn.hidden = false;
      on(pauseBtn, 'click', function () {
        cyc.paused = !cyc.paused;
        pauseBtn.setAttribute('aria-pressed', String(cyc.paused));
        pauseBtn.setAttribute('aria-label', cyc.paused ? 'Play project visuals' : 'Pause project visuals');
        syncCycle();
      });
    }
    on(document, 'visibilitychange', syncCycle);
    ST.create({ trigger: hx, start: 'top bottom', end: 'bottom top', onToggle: function (self) { cyc.visible = self.isActive; syncCycle(); } });
    runProgress();
  }

  function heroIntro() {
    var pieces = $$('[data-work-hx-piece]', page), bg = $('[data-work-hx-bg]', page), cap = $('[data-work-hx-cap]', page);
    var lines = heroTitle ? splitLines(heroTitle) : [];
    var from = { bottom: 'inset(100% 0% 0% 0%)', top: 'inset(0% 0% 100% 0%)', left: 'inset(0% 100% 0% 0%)', right: 'inset(0% 0% 0% 100%)' };
    var shift = { bottom: [0, 40], top: [0, -40], left: [-40, 0], right: [40, 0] };
    G.set(heroTitle, { opacity: 1 });
    var tl = G.timeline({ defaults: { ease: 'expo.out' }, onComplete: function () { unsplit(); startCycle(); } });
    // 01 · background and headline
    tl.fromTo(bg, { opacity: 1, clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut', clearProps: 'clipPath' }, 0)
      .fromTo($('.work-hero__rule', page), { scaleX: 0 }, { scaleX: 1, duration: 1.1, clearProps: 'transform' }, 0.1)
      .fromTo(lines, { yPercent: 110 }, { yPercent: 0, duration: 1.25, stagger: 0.12, clearProps: 'transform' }, 0.2)
      .fromTo($$('[data-work-intro]', page), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1, stagger: 0.1, clearProps: 'opacity,transform' }, 0.45);
    // 02 · previews arrive one after another, each from its own side
    pieces.forEach(function (p, i) {
      var dir = p.getAttribute('data-work-from') || 'bottom', f = $('.work-hx__frame', p), im = $('.work-hx__slide--on img, .work-hx__frame > img', p);
      var at = 0.55 + i * 0.16;
      G.set(p, { opacity: 1 });
      tl.fromTo(f, { x: shift[dir][0], y: shift[dir][1], clipPath: from[dir] }, { x: 0, y: 0, clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut', clearProps: 'clipPath,transform' }, at)
        .fromTo(im, { scale: 1.22 }, { scale: 1, duration: 1.9, clearProps: 'transform' }, at);
    });
    tl.fromTo(cap, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.9, clearProps: 'opacity,transform' }, 1.3);
    page.classList.remove('work-pre');
    return tl;
  }

  var mm = null, fadeIO = null, heroTl = null;
  function initMotion() {
    G.registerPlugin(ST);
    page.classList.add('work-motion');
    heroTl = heroIntro();

    $$('[data-work-words]', page).forEach(function (h) {
      splitWords(h);
      var w = $$('.work-word > span', h);
      G.set(w, { yPercent: 115 });
      ST.create({ trigger: h, start: 'top 90%', once: true, onEnter: function () { G.to(w, { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.05, clearProps: 'transform' }); } });
    });
    if ('IntersectionObserver' in window) {
      fadeIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('work-is-in'); fadeIO.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
      $$('[data-work-fade]', page).forEach(function (el) { fadeIO.observe(el); });
    } else $$('[data-work-fade]', page).forEach(function (el) { el.classList.add('work-is-in'); });

    // 04 · scroll: the composition drifts apart, recedes and softens as the archive comes up
    mm = G.matchMedia();
    mm.add('(min-width: 761px)', function () {
      var st = { trigger: '.work-hero', start: 'top top', end: 'bottom top', scrub: 0.6 };
      var sp = { stage: -6, story: -16, phone: -22, feed: -12 };
      $$('[data-work-hx-piece]', page).forEach(function (p) {
        var k = (p.className.match(/--(stage|story|phone|feed)/) || [])[1];
        G.to(p, { yPercent: sp[k] || -8, ease: 'none', scrollTrigger: st });
      });
      G.to(hx, { scale: 0.95, opacity: 0.35, transformOrigin: '50% 30%', ease: 'none', scrollTrigger: st });
      G.to($('[data-work-hero-text]', page), { y: -50, opacity: 0.2, ease: 'none', scrollTrigger: st });
    });
    mm.add('(max-width: 760px)', function () {
      G.to(hx, { y: -30, scale: 0.97, opacity: 0.5, ease: 'none', scrollTrigger: { trigger: hx, start: 'top 40%', end: 'bottom top', scrub: 0.6 } });
    });
  }

  /* stagger tiles of one row a little when they reveal */
  function markColumns() {
    var top = null, col = 0;
    lastShown.slice().sort(function (a, b) { return a.el.offsetTop - b.el.offsetTop || a.el.offsetLeft - b.el.offsetLeft; }).forEach(function (d) {
      if (d.el.offsetTop !== top) { top = d.el.offsetTop; col = 0; }
      d.el.style.setProperty('--work-col', col++);
    });
  }

  function init() {
    readURL();
    page.classList.add('work-line-on');
    if (motion) { try { initMotion(); } catch (e) { page.classList.remove('work-pre', 'work-motion'); motion = false; } }
    else page.classList.remove('work-pre');
    render('instant');
    markColumns();
    page.setAttribute('data-work-ready', '');
  }

  function destroy() {
    cleanups.forEach(function (f) { f(); }); cleanups = [];
    if (headerMO) { headerMO.disconnect(); headerMO = null; } page.style.removeProperty('--work-sticky-top');
    if (fadeIO) fadeIO.disconnect();
    if (G && ST && motion) {
      disarmAll(); if (mm) mm.revert(); if (heroTl) heroTl.kill(); if (cyc.tl) cyc.tl.kill(); unsplit();
      ST.getAll().forEach(function (t) { t.kill(); }); G.set($$('.work-word > span', page), { clearProps: 'transform' });
      G.set($$('[data-work-hx-piece], [data-work-hx-piece] *, [data-work-hx-bg], [data-work-hx-cap], [data-work-intro]', page), { clearProps: 'all' });
    }
    closeDD(false);
    page.classList.remove('work-motion', 'work-pre', 'work-line-on');
    page.removeAttribute('data-work-ready');
  }

  window.WorkArchive = {
    destroy: destroy,
    filter: function (o) { change(function () { if (o.category) { state.cat = o.category; if (o.category !== 'mkt') state.ch = 'all'; } if (o.industry) state.ind = o.industry; if (o.channel) state.ch = o.channel; if (o.q !== undefined) { qInput.value = o.q; state.q = o.q.trim().toLowerCase(); } }); },
    state: function () { return { cat: state.cat, ind: state.ind, ch: state.ch, q: state.q, total: current.length, shown: lastShown.length }; }
  };
  init();
})();
