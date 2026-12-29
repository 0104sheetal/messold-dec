/* Careers page — "Inside the Studio".
   Data from the Google Sheet (Apps Script), opportunity grid + filters, role drawer with
   its own URL, sharing, applications, employee video carousel, FAQ, and scroll choreography.
   GSAP + ScrollTrigger are used for scroll-linked motion when present; everything works without them. */
(function () {
  'use strict';
  var page = document.querySelector('[data-careers-page]');
  if (!page) return;
  var CFG = JSON.parse(page.querySelector('[data-careers-config]').textContent);
  var TX = CFG.text;
  var $ = function (s, r) { return (r || page).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || page).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var motionOK = function () { return !reduce.matches; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pad = function (n) { return n < 10 ? '0' + n : String(n); };
  var ICON = {
    arrow: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h13M11 5l5 5-5 5"/></svg>',
    out: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4h9v9M16 4L5 15"/></svg>',
    link: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8.5 11.5l3-3M7 9l-2 2a2.8 2.8 0 0 0 4 4l2-2M13 11l2-2a2.8 2.8 0 0 0-4-4L9 7"/></svg>',
    share: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v10M6 7l4-4 4 4M4 12v5h12v-5"/></svg>',
    check: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8"/></svg>'
  };
  var tag = function (t, cls) { return '<span class="careers-tag' + (cls ? ' ' + cls : '') + '">' + esc(t) + '</span>'; };
  page.classList.add('careers-js');

  /* =================================================================
     MOTION
     1. hero intro: CSS choreography, released once the main photo is ready
     2. scroll reveals: one observer, section-specific CSS choreography
     3. scroll-linked motion (parallax, hero hand-off, hiring path): GSAP ScrollTrigger
     ================================================================= */
  (function intro() {
    if (!page.classList.contains('careers-pre')) { page.classList.add('careers-ready'); return; }
    page.classList.add('careers-ready');
    var img = $('.careers-hero__main img');
    var go = function () { requestAnimationFrame(function () { requestAnimationFrame(function () { page.classList.remove('careers-pre'); }); }); };
    var timer = setTimeout(go, 700);                      // never hold the page for a slow image
    if (img && img.decode) img.decode().then(function () { clearTimeout(timer); go(); }, function () {});
  })();

  var io = null;
  function observe(els) {
    if (!page.classList.contains('careers-motion') || !('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('careers-is-in'); }); return; }
    if (!io) io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('careers-is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    els.forEach(function (e) { io.observe(e); });
  }
  observe($$('[data-careers-lines], [data-careers-soft], [data-careers-folio], [data-careers-fig], [data-careers-say], [data-careers-perk], [data-careers-path], [data-careers-list]'));

  function scrollMotion() {
    var path = $('[data-careers-path]');
    var steps = path ? $$('[data-careers-step]', path) : [];
    var setPath = function (p) {
      path.style.setProperty('--careers-p', p.toFixed(3));
      steps.forEach(function (s, i) { s.classList.toggle('careers-is-active', p >= (steps.length > 1 ? i / (steps.length - 1) : 0) * 0.94 + 0.02); });
    };
    var G = window.gsap, ST = window.ScrollTrigger;
    if (!page.classList.contains('careers-motion') || !G || !ST) {
      // no ScrollTrigger: the path draws once when it comes into view
      if (path) {
        if (!page.classList.contains('careers-motion')) { setPath(1); return; }
        $('[data-careers-path-fill]', path).style.transition = 'transform 1.6s cubic-bezier(0.76, 0, 0.24, 1)';
        var o = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { setPath(1); o.disconnect(); } }, { threshold: 0.3 });
        o.observe(path);
      }
      return;
    }
    G.registerPlugin(ST);
    page.classList.add('careers-gsap');
    // gentle parallax inside framed photographs (the frame stays put; the photo drifts)
    $$('[data-careers-speed]').forEach(function (f) {
      var s = parseFloat(f.getAttribute('data-careers-speed')) || 0, im = $('img', f);
      G.fromTo(im, { yPercent: -s }, { yPercent: s, ease: 'none', scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    // hero hands over to the culture section: headline lifts away, photographs separate in depth
    var mm = G.matchMedia();
    mm.add('(min-width: 768px)', function () {
      var hero = $('[data-careers-hero]');
      var tl = G.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.4 } });
      tl.to($('.careers-hero__title', hero), { yPercent: -18, opacity: 0.35, ease: 'none' }, 0)
        .to($('.careers-hero__main img', hero), { yPercent: 7, ease: 'none' }, 0)
        .to($('.careers-hero__detail', hero), { y: -70, ease: 'none' }, 0);
    });
    // hiring path: the line draws with scroll, each stage lights as the line reaches it
    if (path) ST.create({ trigger: path, start: 'top 82%', end: 'bottom 55%', scrub: 0.5, onUpdate: function (self) { setPath(self.progress); } });
  }
  if (document.readyState === 'complete') scrollMotion(); else window.addEventListener('load', scrollMotion);
  var refreshST = function () { if (window.ScrollTrigger && page.classList.contains('careers-gsap')) window.ScrollTrigger.refresh(); };

  // in-page links scroll smoothly without touching the URL (the URL carries the role)
  page.addEventListener('click', function (e) {
    var a = e.target.closest('[data-careers-scroll]');
    if (!a) return;
    var t = document.querySelector(a.getAttribute('href'));
    if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: motionOK() ? 'smooth' : 'auto', block: 'start' });
    if (t.hasAttribute('tabindex')) t.focus({ preventScroll: true });
  });

  /* =================================================================
     DATA: published jobs, FAQs, perks
     Live: fetched from the Apps Script endpoint. The last good copy is kept in
     localStorage, shown instantly on the next visit and refreshed in the
     background; if the endpoint is down, the copy keeps the page working.
     ================================================================= */
  var KEY = 'careers-content:v1';
  var state = { q: '', cat: '', type: '' };
  var data = null, source = '', lastJSON = '';
  var today = (function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); })();

  function readCache() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (o && o.endpoint === CFG.endpoint && o.data && Date.now() - o.saved < CFG.cacheHours * 3600e3) return o;
    } catch (x) {}
    return null;
  }
  function writeCache(d) { try { localStorage.setItem(KEY, JSON.stringify({ saved: Date.now(), endpoint: CFG.endpoint, data: d })); } catch (x) {} }
  function fetchContent() {
    var ctl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, CFG.timeout * 1000);
    var url = CFG.endpoint + (CFG.endpoint.indexOf('?') > -1 ? '&' : '?') + 'action=content';
    return fetch(url, { signal: ctl ? ctl.signal : undefined, credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) { if (!d || d.ok !== true || !Array.isArray(d.jobs)) throw new Error('bad payload'); return d; })
      .finally(function () { clearTimeout(t); });
  }
  var strs = function (a) { return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && x.trim(); }) : []; };
  function clean(d) {
    var seen = {};
    var jobs = (d.jobs || []).filter(function (j) {
      if (!j || typeof j.title !== 'string' || !j.title.trim() || typeof j.slug !== 'string' || !/^[a-z0-9-]+$/.test(j.slug) || seen[j.slug]) return false;
      if (j.deadline && j.deadline < today) return false;       // expired since the data was cached
      seen[j.slug] = true;
      return true;
    }).map(function (j) {
      return { id: String(j.id || j.slug), slug: j.slug, title: j.title.trim(), department: j.department || 'Other', type: j.type || '', level: j.level || '', location: j.location || '', arrangement: j.arrangement || '', posted: j.posted || '', deadline: j.deadline || '', summary: j.summary || '', about: j.about || '', responsibilities: strs(j.responsibilities), requirements: strs(j.requirements), nice: strs(j.nice), benefits: strs(j.benefits), apply_url: /^https?:\/\//i.test(j.apply_url || '') ? j.apply_url : '', featured: !!j.featured };
    });
    var closed = (d.closed || []).filter(function (c) { return c && c.slug && !seen[c.slug]; });
    (d.jobs || []).forEach(function (j) { if (j && j.deadline && j.deadline < today && j.slug) closed.push({ slug: j.slug, title: j.title }); });
    return { jobs: jobs, closed: closed, faqs: (d.faqs || []).filter(function (f) { return f && f.q && f.a; }), perks: (d.perks || []).filter(function (p) { return p && p.group && strs(p.items).length; }) };
  }

  function boot() {
    if (!CFG.endpoint) {
      // hard-coded listings (content.json → static_jobs) until the Google Sheet is connected
      if (CFG.staticData && CFG.staticData.jobs && CFG.staticData.jobs.length) apply(CFG.staticData, 'static');
      else if (CFG.demo && CFG.demoData) apply(CFG.demoData, 'demo');
      else failed('Job listings aren\'t connected yet.');
      return;
    }
    var c = readCache();
    if (c) apply(c.data, 'live');
    if (c && Date.now() - c.saved < CFG.revalidateAfter * 1000) return;
    fetchContent().then(function (d) { writeCache(d); apply(d, 'live'); })
      .catch(function () { if (!c) failed(TX.jobs.error, true); });
  }

  function apply(raw, src) {
    var json = JSON.stringify(raw);
    if (json === lastJSON && src === source) return;
    lastJSON = json; source = src;
    data = clean(raw);
    $('[data-careers-demo-note]').hidden = src !== 'demo';
    renderCount();
    renderList(true);
    if (src === 'live') { renderPerks(data.perks); renderFaqs(data.faqs); }
    route(false);
    if (drawerOpen && currentJob && view === 'role') {
      var still = findJob(currentJob.slug);
      if (still) { currentJob = still; renderRole(still); } else showClosed(currentJob.slug);
    }
    refreshST();
  }

  function failed(msg, retry) {
    data = null; source = 'error';
    var list = $('[data-careers-list]');
    list.innerHTML = ''; list.setAttribute('aria-busy', 'false');
    $('[data-careers-tools]').hidden = true;
    $('[data-careers-none]').hidden = true;
    $('[data-careers-empty]').hidden = false;
    $('[data-careers-empty-text]').textContent = msg;
    $('[data-careers-empty-reset]').hidden = true;
    $('[data-careers-retry]').hidden = !retry;
    $('[data-careers-count]').textContent = '–';
    $('[data-careers-count-label]').textContent = 'view open positions';
  }
  $('[data-careers-retry]').addEventListener('click', function () {
    $('[data-careers-empty]').hidden = true;
    $('[data-careers-list]').innerHTML = '<li class="careers-card careers-card--ghost" aria-hidden="true"></li><li class="careers-card careers-card--ghost" aria-hidden="true"></li><li class="careers-card careers-card--ghost" aria-hidden="true"></li>';
    boot();
  });

  function renderCount() {
    var n = data.jobs.length;
    $('[data-careers-count]').textContent = pad(n);
    $('[data-careers-count-label]').textContent = (n === 1 ? 'open position' : 'open positions') + (source === 'demo' ? ' (sample)' : '');
  }

  /* =================================================================
     OPPORTUNITY GRID + FILTERS
     Primary: area (a group of departments). Secondary: employment type.
     Both work together with search; only options that have roles are shown.
     ================================================================= */
  var CATS = (CFG.taxonomy.categories || []).map(function (c) { return { name: c.name, deps: c.departments || [] }; });
  var catOf = function (j) {
    for (var i = 0; i < CATS.length; i++) if (CATS[i].deps.indexOf(j.department) > -1) return CATS[i].name;
    var other = CATS.filter(function (c) { return !c.deps.length; })[0];
    return other ? other.name : 'Other';
  };
  var typeLabel = function (t) { return (CFG.taxonomy.type_labels || {})[t] || t; };
  var fmt = function (iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
    var p = iso.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  function place(j) { return [j.arrangement, j.location].filter(Boolean).join(', '); }
  function matches(j, skip) {
    if (skip !== 'cat' && state.cat && catOf(j) !== state.cat) return false;
    if (skip !== 'type' && state.type && j.type !== state.type) return false;
    if (state.q) {
      var hay = [j.title, j.department, catOf(j), j.type, j.level, j.location, j.arrangement, j.summary].join(' ').toLowerCase();
      var terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var t = 0; t < terms.length; t++) if (hay.indexOf(terms[t]) < 0) return false;
    }
    return true;
  }
  function renderFilters() {
    var cats = CATS.map(function (c) { return c.name; }).filter(function (n) { return data.jobs.some(function (j) { return catOf(j) === n; }); });
    var types = CFG.taxonomy.types.filter(function (t) { return data.jobs.some(function (j) { return j.type === t; }); });
    if (state.cat && cats.indexOf(state.cat) < 0) state.cat = '';
    if (state.type && types.indexOf(state.type) < 0) state.type = '';
    var nCat = function (n) { return data.jobs.filter(function (j) { return matches(j, 'cat') && (!n || catOf(j) === n); }).length; };
    var nType = function (t) { return data.jobs.filter(function (j) { return matches(j, 'type') && j.type === t; }).length; };
    $('[data-careers-cats]').innerHTML = [''].concat(cats).map(function (n) {
      var k = nCat(n);
      return '<button type="button" class="careers-cat' + (k ? '' : ' careers-is-zero') + '" data-careers-cat="' + esc(n) + '" aria-pressed="' + (state.cat === n) + '">' + esc(n || 'All positions') + '<span class="careers-cat__n" aria-label="(' + k + ')">' + pad(k) + '</span></button>';
    }).join('');
    $('[data-careers-types]').innerHTML = types.length > 1 ? '<span class="careers-types__label" aria-hidden="true">Type</span>' + types.map(function (t) {
      var k = nType(t);
      return '<button type="button" class="careers-type' + (k ? '' : ' careers-is-zero') + '" data-careers-type="' + esc(t) + '" aria-pressed="' + (state.type === t) + '">' + esc(typeLabel(t)) + '<span class="careers-type__n" aria-label="(' + k + ')">' + k + '</span></button>';
    }).join('') : '';
  }
  function card(j, i) {
    var cat = catOf(j);
    var meta = [j.level, place(j)].filter(Boolean).map(function (m) { return '<span>' + esc(m) + '</span>'; }).join('');
    return '<li class="careers-card' + (j.featured ? ' careers-card--featured' : '') + '" style="--i:' + i + '">' +
      '<a class="careers-card__link" href="' + esc(jobURL(j.slug)) + '" data-careers-open="' + esc(j.slug) + '">' +
        '<span class="careers-card__top"><span class="careers-card__idx"><b>' + pad(i + 1) + '</b> — ' + esc(cat) + '</span>' +
          (j.featured ? '<span class="careers-card__type careers-card__flag">Featured</span>' : (j.type ? '<span class="careers-card__type">' + esc(typeLabel(j.type)) + '</span>' : '')) + '</span>' +
        '<span class="careers-card__dept">' + esc(j.department) + (source === 'demo' ? tag('Sample', 'careers-tag--soft') : '') + '</span>' +
        '<span class="careers-card__title">' + esc(j.title) + '</span>' +
        (j.summary ? '<span class="careers-card__desc">' + esc(j.summary) + '</span>' : '') +
        '<span class="careers-card__foot"><span class="careers-card__meta">' + (j.featured && j.type ? '<span>' + esc(typeLabel(j.type)) + '</span>' : '') + meta + '</span>' +
          '<span class="careers-card__go"><span>View Position</span><span class="careers-card__arrow">' + ICON.arrow + '</span></span></span>' +
      '</a></li>';
  }
  function renderList(first) {
    if (!data) return;
    var list = $('[data-careers-list]');
    var total = data.jobs.length;
    $('[data-careers-tools]').hidden = !total;
    $('[data-careers-none]').hidden = !!total;
    $('[data-careers-retry]').hidden = true;
    renderFilters();
    var res = data.jobs.filter(function (j) { return matches(j); });
    var active = (state.cat ? 1 : 0) + (state.type ? 1 : 0) + (state.q ? 1 : 0);
    list.setAttribute('aria-busy', 'false');
    list.innerHTML = res.map(card).join('');
    if (motionOK()) $$('.careers-card', list).forEach(function (c) { c.classList.add('careers-is-entering'); });
    $('[data-careers-result]').innerHTML = active ? 'Showing <strong>' + res.length + '</strong> of ' + total + (total === 1 ? ' position' : ' positions') : '<strong>' + total + '</strong> ' + (total === 1 ? 'open position' : 'open positions');
    $('.careers-status__clear').hidden = !active;
    var em = $('[data-careers-empty]');
    em.hidden = !(total && !res.length);
    if (!em.hidden) { $('[data-careers-empty-text]').textContent = TX.jobs.empty; $('[data-careers-empty-reset]').hidden = false; }
    if (!first) refreshST();
  }

  var qTimer;
  $('[data-careers-q]').addEventListener('input', function (e) {
    clearTimeout(qTimer);
    qTimer = setTimeout(function () { state.q = e.target.value.trim(); renderList(); }, 160);
  });
  function clearAll() {
    state = { q: '', cat: '', type: '' };
    $('[data-careers-q]').value = '';
    renderList();
  }
  page.addEventListener('click', function (e) {
    var c = e.target.closest('[data-careers-clear]');
    if (c) { clearAll(); if (c.hasAttribute('data-careers-empty-reset')) { var f = $('[data-careers-cat]'); if (f) f.focus(); } return; }
    var b = e.target.closest('[data-careers-cat]');
    if (b) { state.cat = b.getAttribute('data-careers-cat'); renderList(); var nb = $('[data-careers-cat="' + cssq(state.cat) + '"]'); if (nb) { nb.focus(); nb.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } return; }
    var t = e.target.closest('[data-careers-type]');
    if (t) { var v = t.getAttribute('data-careers-type'); state.type = state.type === v ? '' : v; renderList(); var nt = $('[data-careers-type="' + cssq(v) + '"]'); if (nt) nt.focus(); }
  });
  var cssq = function (s) { return String(s).replace(/["\\]/g, '\\$&'); };

  /* =================================================================
     ROUTING: every role has its own URL
     path mode: /careers/<slug> (needs the server rewrite in the README); used when the
     page itself lives under the path prefix, otherwise ?job=<slug> (always works)
     ================================================================= */
  var S = CFG.share;
  var prefix = (S.path_prefix || '/careers/').replace(/\/?$/, '/');
  function pathMode() {
    if (S.mode !== 'path') return false;
    if (S.base_url) return true;
    var p = location.pathname.replace(/\/?$/, '/');
    return p.indexOf(prefix) === 0;
  }
  function baseURL() {
    if (S.base_url) return S.base_url.replace(/\/?$/, pathMode() ? '/' : '');
    if (pathMode()) return location.origin + prefix;
    return location.origin + location.pathname;
  }
  function jobURL(slug) {
    if (pathMode()) return baseURL() + encodeURIComponent(slug);
    var u = new URL(baseURL(), location.href); u.searchParams.set('job', slug); return u.toString();
  }
  function slugFromURL() {
    var u = new URL(location.href);
    var q = u.searchParams.get('job');
    if (q) return q.toLowerCase();
    if (S.mode === 'path' && u.pathname.indexOf(prefix) === 0) {
      var rest = u.pathname.slice(prefix.length).replace(/\/+$/, '');
      if (rest && rest.indexOf('/') < 0 && !/\.html?$/.test(rest)) return decodeURIComponent(rest).toLowerCase();
    }
    return '';
  }
  function cleanURL() {
    if (pathMode() && !new URL(location.href).searchParams.get('job')) return baseURL();
    var u = new URL(location.href); u.searchParams.delete('job'); return u.toString();
  }
  var pushed = false;
  function route(fromPop) {
    var slug = slugFromURL();
    if (!slug) { if (drawerOpen && view !== 'form' && view !== 'done') closeDrawer(true); return; }
    if (!data) return;                                   // still loading, or failed: the grid area shows the error + retry
    if (drawerOpen && currentJob && currentJob.slug === slug) return;
    var j = findJob(slug);
    if (j) openJob(j, { push: false });
    else showClosed(slug);
    if (fromPop) pushed = false;
  }
  window.addEventListener('popstate', function () { pushed = false; route(true); });
  function findJob(slug) { return data && data.jobs.filter(function (j) { return j.slug === slug; })[0]; }

  /* ---------- per-role title, meta and structured data ---------- */
  var meta = {
    title: document.title,
    desc: (document.querySelector('meta[name="description"]') || {}).content,
    ogt: (document.querySelector('meta[property="og:title"]') || {}).content,
    ogd: (document.querySelector('meta[property="og:description"]') || {}).content,
    ogu: (document.querySelector('meta[property="og:url"]') || {}).content
  };
  function setMeta(sel, val) {
    var m = document.querySelector(sel);
    if (!m && val) { var a = sel.match(/\[(name|property)="([^"]+)"\]/); if (a) { m = document.createElement('meta'); m.setAttribute(a[1], a[2]); document.head.appendChild(m); } }
    if (m && val != null) { if (val) m.setAttribute('content', val); else m.remove(); }
  }
  function setPageMeta(j) {
    var org = CFG.agency.name;
    if (j) {
      document.title = j.title + ' | Careers' + (org ? ' at ' + org : '');
      setMeta('meta[name="description"]', j.summary || meta.desc);
      setMeta('meta[property="og:title"]', j.title + (org ? ' at ' + org : ''));
      setMeta('meta[property="og:description"]', j.summary || meta.ogd);
      setMeta('meta[property="og:url"]', jobURL(j.slug));
    } else {
      document.title = meta.title;
      setMeta('meta[name="description"]', meta.desc); setMeta('meta[property="og:title"]', meta.ogt);
      setMeta('meta[property="og:description"]', meta.ogd); setMeta('meta[property="og:url"]', meta.ogu || '');
    }
    var old = document.querySelector('script[data-careers-jsonld]');
    if (old) old.remove();
    // structured data only for real, open roles (never sample data) and only once the agency name is set
    if (j && source === 'live' && org) ld('data-careers-jsonld', jobPosting(j));
  }
  function ld(attr, obj) {
    var s = document.createElement('script');
    s.type = 'application/ld+json'; s.setAttribute(attr, '');
    s.textContent = JSON.stringify(obj).replace(/</g, '\\u003c');
    document.head.appendChild(s);
  }
  function jobPosting(j) {
    var types = { 'Full Time': 'FULL_TIME', 'Full-time': 'FULL_TIME', 'Part Time': 'PART_TIME', 'Part-time': 'PART_TIME', 'Internship': 'INTERN', 'Contract': 'CONTRACTOR', 'Contract / Freelance': 'CONTRACTOR' };
    var li = function (h, a) { return a.length ? '<p><strong>' + h + '</strong></p><ul>' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : ''; };
    var o = {
      '@context': 'https://schema.org', '@type': 'JobPosting',
      title: j.title,
      description: '<p>' + esc(j.about || j.summary) + '</p>' + li('Responsibilities', j.responsibilities) + li('Requirements', j.requirements) + li('Good to have', j.nice),
      identifier: { '@type': 'PropertyValue', name: CFG.agency.name, value: j.id },
      datePosted: j.posted,
      hiringOrganization: { '@type': 'Organization', name: CFG.agency.name },
      directApply: !j.apply_url,
      url: jobURL(j.slug)
    };
    if (j.benefits.length) o.jobBenefits = j.benefits.join('; ');
    if (CFG.agency.site_url) o.hiringOrganization.sameAs = CFG.agency.site_url;
    if (CFG.agency.logo_url) o.hiringOrganization.logo = CFG.agency.logo_url;
    if (types[j.type]) o.employmentType = types[j.type];
    if (j.deadline) o.validThrough = j.deadline + 'T23:59:59';
    if (j.location) o.jobLocation = { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: j.location } };
    if (j.arrangement === 'Remote') o.jobLocationType = 'TELECOMMUTE';
    return o;
  }

  /* =================================================================
     DRAWER
     ================================================================= */
  var drawer = $('[data-careers-drawer]'), panel = $('[data-careers-panel]'), body = $('[data-careers-drawer-body]');
  var drawerOpen = false, currentJob = null, view = '', lastFocus = null, closeTimer = null, formKind = 'job';
  function openDrawer() {
    clearTimeout(closeTimer);
    if (drawerOpen) return;
    drawerOpen = true;
    lastFocus = document.activeElement;
    drawer.hidden = false;
    $$(':scope > section', page).forEach(function (s) { s.inert = true; });
    requestAnimationFrame(function () { requestAnimationFrame(function () { drawer.classList.add('careers-is-open'); }); });
  }
  function closeDrawer(fromRoute) {
    if (!drawerOpen) return;
    drawerOpen = false;
    drawer.classList.remove('careers-is-open');
    $$(':scope > section', page).forEach(function (s) { s.inert = false; });
    closeTimer = setTimeout(function () { drawer.hidden = true; }, motionOK() ? 700 : 0);
    setPageMeta(null);
    if (!fromRoute && slugFromURL()) {
      if (pushed) { pushed = false; history.back(); }
      else history.replaceState(null, '', cleanURL());
    }
    currentJob = null; view = '';
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  function show(v, focusSel) {
    $$('[data-careers-view]', body).forEach(function (el) {
      var on = el.getAttribute('data-careers-view') === v;
      el.hidden = !on;
      el.classList.remove('careers-is-entering');
      if (on && motionOK()) { void el.offsetWidth; el.classList.add('careers-is-entering'); }
    });
    view = v;
    body.scrollTop = 0;
    var labels = { role: 'careers-drawer-title', closed: 'careers-drawer-title-closed', form: 'careers-form-title', done: 'careers-form-title' };
    panel.setAttribute('aria-labelledby', labels[v]);
    var f = focusSel && $(focusSel, body);
    setTimeout(function () { (f || panel).focus({ preventScroll: true }); }, drawerOpen ? 40 : 0);
  }
  function openJob(j, o) {
    currentJob = j;
    renderRole(j);
    openDrawer();
    $('[data-careers-crumb]').textContent = catOf(j) + ' · ' + (typeLabel(j.type) || 'Open position');
    show('role', '#careers-drawer-title');
    setPageMeta(j);
    if (o && o.push) {
      var url = jobURL(j.slug);
      if (url.indexOf(location.origin) === 0) { history.pushState({ careersJob: j.slug }, '', url); pushed = true; }
    }
  }
  function showClosed(slug) {
    var c = data && data.closed.filter(function (x) { return x.slug === slug; })[0];
    currentJob = null;
    openDrawer();
    $('[data-careers-crumb]').textContent = 'Careers';
    $('[data-careers-closed-title]').textContent = c ? '“' + c.title + '” has closed.' : 'This opening is no longer available.';
    show('closed', '[data-careers-closed-title]');
    setPageMeta(null);
  }
  function list(a) { return '<ul class="careers-role__list">' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; }
  function renderRole(j) {
    var url = jobURL(j.slug), org = CFG.agency.name, enc = encodeURIComponent;
    var text = j.title + (org ? ' at ' + org : '') + ' — ' + url;
    var native = !!navigator.share;
    var chips = [['Employment type', j.type], ['Experience', j.level], ['Location', j.location], ['Work arrangement', j.arrangement]].filter(function (c) { return c[1]; });
    var dates = [j.posted ? 'Posted ' + fmt(j.posted) : '', j.deadline ? 'Apply by ' + fmt(j.deadline) : ''].filter(Boolean).join(' · ');
    var secs = [
      ['About the role', j.about ? '<p>' + esc(j.about) + '</p>' : ''],
      ['What you\'ll do', j.responsibilities.length ? list(j.responsibilities) : ''],
      ['What we\'re looking for', j.requirements.length ? list(j.requirements) : ''],
      ['Good to have', j.nice.length ? list(j.nice) : ''],
      ['What we offer', j.benefits.length ? list(j.benefits) : ''],
      ['Application information', list((j.apply_url ? ['Applications for this role are handled on a separate page; the button below opens it.'] : TX.jobs.apply_info).concat(j.deadline ? ['Applications close on ' + fmt(j.deadline) + '.'] : []))]
    ].filter(function (s) { return s[1]; });
    var shareBtns =
      (native ? '<button type="button" class="careers-share__btn careers-share__btn--main" data-careers-native>Share…' + ICON.share + '</button>' : '') +
      '<button type="button" class="careers-share__btn' + (native ? '' : ' careers-share__btn--main') + '" data-careers-copy>Copy link' + ICON.link + '</button>' +
      '<a class="careers-share__btn" href="https://wa.me/?text=' + enc(text) + '" target="_blank" rel="noopener noreferrer" data-careers-share="whatsapp">WhatsApp' + ICON.out + '</a>' +
      '<a class="careers-share__btn" href="https://www.linkedin.com/sharing/share-offsite/?url=' + enc(url) + '" target="_blank" rel="noopener noreferrer" data-careers-share="linkedin">LinkedIn' + ICON.out + '</a>' +
      '<a class="careers-share__btn" href="mailto:?subject=' + enc(j.title + (org ? ' at ' + org : '')) + '&amp;body=' + enc(text) + '" data-careers-share="email">Email' + ICON.out + '</a>';
    var mail = !CFG.endpoint && !j.apply_url && CFG.applyEmail
      ? 'mailto:' + CFG.applyEmail + '?subject=' + enc('Application: ' + j.title) + '&body=' + enc('Hi,\n\nI\'d like to apply for the ' + j.title + ' role (' + jobURL(j.slug) + ').\nMy resume is attached.\n\nName:\nPhone:\nLinkedIn:\nPortfolio:\n') : '';
    var apply = mail
      ? '<a class="careers-btn ms-interaction-btn-split" data-ms-btn style="--ms-ix-fg: #111111; --ms-ix-bg: #ffffff" href="' + esc(mail) + '">Apply for This Role</a>'
      : j.apply_url
      ? '<a class="careers-btn ms-interaction-btn-split" data-ms-btn style="--ms-ix-fg: #111111; --ms-ix-bg: #ffffff" href="' + esc(j.apply_url) + '" target="_blank" rel="noopener noreferrer">Apply for This Role</a>'
      : '<button type="button" class="careers-btn ms-interaction-btn-split" data-ms-btn style="--ms-ix-fg: #111111; --ms-ix-bg: #ffffff" data-careers-apply>Apply for This Role</button>';
    $('[data-careers-view="role"]', body).innerHTML =
      '<header class="careers-role__head">' +
        '<div class="careers-role__dept"><span class="careers-kicker">' + esc(j.department) + '</span>' + (j.featured ? tag('Featured') : '') + (source === 'demo' ? tag('Sample listing') : '') + '</div>' +
        '<h2 class="careers-role__title" id="careers-drawer-title" tabindex="-1">' + esc(j.title) + '</h2>' +
        (j.summary ? '<p class="careers-role__lede">' + esc(j.summary) + '</p>' : '') +
        '<div class="careers-role__meta">' + chips.map(function (c) { return '<span class="careers-role__chip"><small>' + esc(c[0]) + '</small>' + esc(c[1]) + '</span>'; }).join('') + '</div>' +
        (dates ? '<p class="careers-role__dates">' + esc(dates) + '</p>' : '') +
      '</header>' +
      '<div class="careers-role__body">' + secs.map(function (s, i) {
        return '<section class="careers-role__sec"><h3 class="careers-role__h"><span>' + pad(i + 1) + '</span>' + esc(s[0]) + '</h3><div>' + s[1] + '</div></section>';
      }).join('') + '</div>' +
      '<div class="careers-dock">' +
        '<div class="careers-share" id="careers-share" role="region" aria-labelledby="careers-share-h" data-careers-sharepanel hidden><h3 class="careers-share__h" id="careers-share-h">Share this opening</h3><div class="careers-share__grid">' + shareBtns + '</div>' +
        '<p class="careers-share__note">Instagram doesn\'t accept links shared from websites. To post this role there, copy the link' + (native ? ' or use Share…' : '') + ' and paste it into a story or message.</p></div>' +
        apply +
        '<button type="button" class="careers-btn careers-dock__share ms-interaction-btn-split" data-ms-btn style="--ms-ix-fg: #3a3a38; --ms-ix-bg: #ffffff" aria-expanded="false" aria-controls="careers-share" aria-label="Share This Opening" data-careers-sharetoggle>Share This Opening</button>' +
      '</div>';
  }
  function toggleShare(on) {
    var p = $('[data-careers-sharepanel]', body), b = $('[data-careers-sharetoggle]', body);
    if (!p || !b) return;
    if (on === undefined) on = p.hidden;
    p.hidden = !on; b.setAttribute('aria-expanded', String(on));
    if (on) { var f = $('button, a', p); if (f) f.focus({ preventScroll: true }); }
  }

  page.addEventListener('click', function (e) {
    var o = e.target.closest('[data-careers-open]');
    if (o) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
      e.preventDefault();
      var j = findJob(o.getAttribute('data-careers-open'));
      if (j) openJob(j, { push: true });
      return;
    }
    if (e.target.closest('[data-careers-close]')) { closeDrawer(false); return; }
    if (e.target.closest('[data-careers-sharetoggle]')) { toggleShare(); return; }
    if (drawerOpen && !e.target.closest('[data-careers-sharepanel]')) { var sp = $('[data-careers-sharepanel]', body); if (sp && !sp.hidden) toggleShare(false); }
    if (e.target.closest('[data-careers-apply]')) { setForm('job', currentJob); show('form', '#careers-form-title'); return; }
    if (e.target.closest('[data-careers-back-role]')) { show('role', '#careers-drawer-title'); return; }
    if (e.target.closest('[data-careers-general]')) {
      if (drawerOpen && slugFromURL()) { if (pushed) { pushed = false; history.back(); } else history.replaceState(null, '', cleanURL()); }
      currentJob = null; setPageMeta(null);
      setForm('general');
      openDrawer();
      $('[data-careers-crumb]').textContent = 'General application';
      show('form', '#careers-form-title');
      return;
    }
    if (e.target.closest('[data-careers-copy]')) { copy(e.target.closest('[data-careers-copy]')); return; }
    if (e.target.closest('[data-careers-native]') && currentJob) {
      var j2 = currentJob;
      navigator.share({ title: j2.title, text: j2.title + (CFG.agency.name ? ' at ' + CFG.agency.name : ''), url: jobURL(j2.slug) }).catch(function () {});
    }
  });
  function copy(btn) {
    if (!currentJob) return;
    var url = jobURL(currentJob.slug);
    var done = function () {
      btn.classList.add('careers-is-done');
      btn.innerHTML = 'Link copied' + ICON.check;
      toast('Job link copied to clipboard');
      setTimeout(function () { btn.classList.remove('careers-is-done'); btn.innerHTML = 'Copy link' + ICON.link; }, 2200);
    };
    var fallback = function () {
      var t = document.createElement('textarea');
      t.value = url; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      panel.appendChild(t); t.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (x) {}
      t.remove();
      if (ok) done(); else toast('Copy this link: ' + url, 6000);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(done, fallback);
    else fallback();
  }
  var toastTimer;
  function toast(msg, ms) {
    var t = $('[data-careers-toast]');
    t.textContent = msg; t.hidden = false;
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, ms || 2400);
  }

  // keyboard: Esc closes (share panel first), Tab stays inside the open dialog
  function trap(e, root) {
    if (e.key !== 'Tab') return;
    var f = $$('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', root)
      .filter(function (el) { return el.offsetParent !== null && !el.closest('[hidden]') && !el.closest('.careers-hp'); });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === root)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function escape() {
    var sp = $('[data-careers-sharepanel]', body);
    if (sp && !sp.hidden) { toggleShare(false); $('[data-careers-sharetoggle]', body).focus(); return; }
    closeDrawer(false);
  }
  drawer.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { e.stopPropagation(); escape(); return; }
    trap(e, panel);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && drawerOpen && $('[data-careers-modal]').hidden && !drawer.contains(e.target)) escape();
  });

  /* =================================================================
     APPLICATION FORM — job or general; nothing is "sent" unless the
     backend confirms it stored the application.
     ================================================================= */
  var form = $('[data-careers-form]');
  var A = CFG.application, MAX = A.max_mb * 1024 * 1024;
  var MAGIC = { pdf: [0x25, 0x50, 0x44, 0x46], docx: [0x50, 0x4b, 0x03, 0x04], doc: [0xd0, 0xcf, 0x11, 0xe0] };
  var file = null, fileProblem = '', tried = false, busy = false, subId = uuid();
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  }
  function setForm(kind, job) {
    var changed = kind !== formKind || (job && form.getAttribute('data-careers-job') !== job.id);
    formKind = kind;
    form.setAttribute('data-careers-job', job ? job.id : '');
    $$('[data-careers-only]', form).forEach(function (f) {
      var on = f.getAttribute('data-careers-only') === kind;
      f.hidden = !on;
      $$('input, select', f).forEach(function (i) { i.disabled = !on; });
    });
    $('[data-careers-form-title]').textContent = kind === 'job' ? 'Apply: ' + job.title : TX.form.general_title;
    $('[data-careers-form-kicker]').textContent = kind === 'job' ? job.department + ' · ' + typeLabel(job.type) : 'Introduce yourself';
    $('[data-careers-form-note]').hidden = kind !== 'general';
    $('[data-careers-back-role]').hidden = kind !== 'job';
    $('[data-careers-intro-label]').textContent = kind === 'job' ? 'Why are you interested in this role?' : 'Short introduction';
    if (changed) { subId = uuid(); clearErrors(); $('[data-careers-alert]').hidden = true; }
  }
  var MSG = {
    name: 'Please enter your full name.',
    email: 'Please enter a valid email address.',
    phone: 'Please enter a valid phone number (7–15 digits, with country code if outside India).',
    linkedin: 'Please enter your LinkedIn profile link, e.g. linkedin.com/in/your-name.',
    portfolio: 'Please enter a valid link, or leave this empty.',
    expertise: 'Please choose your area of expertise.',
    resume: 'Please attach your resume.',
    resume_type: 'Please upload a PDF, DOC or DOCX file.',
    resume_size: 'This file is larger than ' + A.max_mb + ' MB. Please upload a smaller file.',
    intro: 'Please write at least ' + A.intro_min + ' characters.',
    intro_max: 'Please keep this under ' + A.intro_max + ' characters.',
    consent: 'Please confirm you agree so we can process your application.'
  };
  var URLRE = /^https?:\/\/[^\s/$.?#][^\s]*\.[^\s]{2,}/i;
  function normURL(v) { v = v.trim(); return v && !/^[a-z]+:\/\//i.test(v) && /^[^\s]+\.[^\s]{2,}/.test(v) ? 'https://' + v : v; }
  function val(n) { var el = form.elements[n]; return el ? el.value.trim() : ''; }
  function validate() {
    var e = {};
    var on = function (n) { var f = $('[data-careers-field="' + n + '"]', form); return f && !f.hidden; };
    ['linkedin', 'portfolio'].forEach(function (n) { form.elements[n].value = normURL(form.elements[n].value); });
    if (val('name').length < 2) e.name = MSG.name;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val('email'))) e.email = MSG.email;
    var ph = val('phone'), d = ph.replace(/\D/g, '');
    if (!/^[+()\d\s.-]+$/.test(ph) || d.length < 7 || d.length > 15) e.phone = MSG.phone;
    if (on('expertise') && !val('expertise')) e.expertise = MSG.expertise;
    if (!(URLRE.test(val('linkedin')) && /^https?:\/\/([a-z0-9-]+\.)*linkedin\.com\//i.test(val('linkedin')))) e.linkedin = MSG.linkedin;
    if (val('portfolio') && !URLRE.test(val('portfolio'))) e.portfolio = MSG.portfolio;
    if (!file) e.resume = fileProblem || MSG.resume;
    var intro = form.elements.intro.value.trim();
    if (intro.length < A.intro_min) e.intro = MSG.intro; else if (intro.length > A.intro_max) e.intro = MSG.intro_max;
    if (!form.elements.consent.checked) e.consent = MSG.consent;
    return e;
  }
  function clearErrors() { $$('[data-careers-field]', form).forEach(function (f) { showErr(f.getAttribute('data-careers-field'), ''); }); }
  function showErr(n, msg) {
    var f = $('[data-careers-field="' + n + '"]', form);
    if (!f) return;
    var p = $('[data-careers-err]', f);
    f.classList.toggle('careers-is-invalid', !!msg);
    p.textContent = msg || ''; p.hidden = !msg;
    $$('input, select, textarea', f).forEach(function (i) { if (i.type !== 'hidden') i.setAttribute('aria-invalid', msg ? 'true' : 'false'); });
  }
  function paint(errs) { $$('[data-careers-field]', form).forEach(function (f) { var n = f.getAttribute('data-careers-field'); if (!f.hidden) showErr(n, errs[n]); }); }
  form.addEventListener('input', function (e) {
    if (e.target.name === 'intro') $('[data-careers-intro-count]').textContent = e.target.value.length + ' / ' + A.intro_max;
    if (tried) paint(validate());
  });
  form.addEventListener('change', function () { if (tried) paint(validate()); });
  $$('input[type=url]', form).forEach(function (i) { i.addEventListener('blur', function () { i.value = normURL(i.value); }); });

  // resume: type, size and real file signature are checked before upload (and again on the server)
  var drop = $('[data-careers-drop]'), finput = form.elements.resume;
  function size(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function setFile(f) {
    file = null; fileProblem = '';
    var txt = $('[data-careers-file-text]');
    drop.classList.remove('careers-has-file');
    $('[data-careers-file-clear]').hidden = true;
    txt.innerHTML = '<span class="careers-drop__main">Choose a file or drag it here</span><span class="careers-drop__sub" id="careers-a-resume-hint">PDF preferred · ' + A.types.map(function (t) { return t.toUpperCase(); }).join(', ') + ' · up to ' + A.max_mb + ' MB</span>';
    if (!f) { if (tried) paint(validate()); return Promise.resolve(); }
    var ext = (f.name.split('.').pop() || '').toLowerCase();
    var bad = function (m) { fileProblem = m; finput.value = ''; showErr('resume', m); };
    if (A.types.indexOf(ext) < 0) { bad(MSG.resume_type); return Promise.resolve(); }
    if (f.size > MAX) { bad(MSG.resume_size); return Promise.resolve(); }
    if (!f.size) { bad(MSG.resume_type); return Promise.resolve(); }
    return f.slice(0, 4).arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf);
      if (!MAGIC[ext].every(function (m, i) { return b[i] === m; })) { bad(MSG.resume_type); return; }
      file = f;
      drop.classList.add('careers-has-file');
      $('[data-careers-file-clear]').hidden = false;
      txt.innerHTML = '<span class="careers-drop__main">' + esc(f.name) + '</span><span class="careers-drop__sub" id="careers-a-resume-hint">' + size(f.size) + ' · ready to upload</span>';
      showErr('resume', '');
    });
  }
  finput.addEventListener('change', function () { setFile(finput.files && finput.files[0]); });
  $('[data-careers-file-clear]').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); finput.value = ''; setFile(null); finput.focus(); });
  ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('careers-is-over'); }); });
  ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove('careers-is-over'); }); });
  drop.addEventListener('drop', function (e) { var f = e.dataTransfer && e.dataTransfer.files[0]; if (f) setFile(f); });

  function alertMsg(msg) { var a = $('[data-careers-alert]'); a.textContent = msg; a.hidden = !msg; if (msg) a.focus(); }
  function setBusy(on) {
    busy = on;
    var b = $('[data-careers-submit]');
    b.disabled = on; b.classList.toggle('careers-is-busy', on);
    b.setAttribute('aria-busy', on ? 'true' : 'false');
    $('[data-careers-submit-label]').textContent = on ? 'Sending your application…' : 'Submit application';
  }
  function b64(f) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result).split(',')[1] || ''); };
      r.onerror = function () { rej(r.error); };
      r.readAsDataURL(f);
    });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;                                        // no double submissions
    tried = true;
    var errs = validate();
    paint(errs);
    var first = Object.keys(errs)[0];
    if (first) {
      alertMsg('');
      var el = $('[data-careers-field="' + first + '"] input, [data-careers-field="' + first + '"] select, [data-careers-field="' + first + '"] textarea', form);
      if (el) { el.focus({ preventScroll: true }); el.closest('[data-careers-field]').scrollIntoView({ block: 'center', behavior: motionOK() ? 'smooth' : 'auto' }); }
      return;
    }
    if (!CFG.endpoint) { alertMsg(CFG.applyEmail ? 'Online applications aren\'t open yet, so this form was not sent. Please email your resume and details to ' + CFG.applyEmail + '.' : TX.form.unconfigured); return; }   // never pretend
    setBusy(true); alertMsg('');
    var job = formKind === 'job' ? findJob(currentJob ? currentJob.slug : '') || currentJob : null;
    b64(file).then(function (data64) {
      var payload = {
        submission_id: subId, kind: formKind, job_id: job ? job.id : '', job_slug: job ? job.slug : '',
        name: val('name'), email: val('email'), phone: val('phone'),
        linkedin: val('linkedin'), portfolio: val('portfolio'),
        expertise: formKind === 'general' ? val('expertise') : '',
        intro: form.elements.intro.value.trim(), consent: form.elements.consent.checked,
        website_hp: form.elements.website_hp.value,
        resume: { name: file.name, type: file.type, size: file.size, data: data64 },
        page_url: job ? jobURL(job.slug) : location.href
      };
      var ctl = window.AbortController ? new AbortController() : null;
      var t = setTimeout(function () { if (ctl) ctl.abort(); }, 120000);
      return fetch(CFG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), signal: ctl ? ctl.signal : undefined, credentials: 'omit' })
        .then(function (r) { return r.json(); })
        .finally(function () { clearTimeout(t); });
    }).then(function (res) {
      setBusy(false);
      if (res && res.ok === true) return succeed(res);
      var code = res && res.error;
      if (code === 'invalid' && res.fields) {
        var map = {};
        Object.keys(res.fields).forEach(function (k) { map[k] = k === 'resume' ? (res.fields[k] === 'size' ? MSG.resume_size : MSG.resume_type) : MSG[k] || 'Please check this field.'; });
        if (map.resume) { file = null; fileProblem = map.resume; }
        paint(map);
        alertMsg('Please check the highlighted fields.');
      } else if (code === 'job_closed') alertMsg('This role closed while you were applying, so your application was not sent. You can still send a general application.');
      else if (code === 'external_only') alertMsg('Applications for this role are handled on a separate page. Please use the link on the role details.');
      else if (code === 'not_set_up') alertMsg(TX.form.unconfigured);
      else alertMsg(TX.form.error);
    }).catch(function () {
      setBusy(false);
      alertMsg(TX.form.error + ' Your details are still here.');
    });
  });
  function succeed(res) {
    $('[data-careers-done-ref]').textContent = res.id ? 'Reference: ' + res.id : '';
    form.reset(); finput.value = ''; setFile(null);
    $('[data-careers-intro-count]').textContent = '0 / ' + A.intro_max;
    tried = false; subId = uuid(); clearErrors();
    show('done', '.careers-done');
    var d = $('.careers-done', body);
    $('[data-careers-crumb]').textContent = 'Application sent';
    d.classList.remove('careers-is-entering'); void d.offsetWidth; d.classList.add('careers-is-entering');
  }

  /* =================================================================
     PERKS + FAQ from the sheet (live only; the preview keeps its marked fallback)
     ================================================================= */
  function renderPerks(groups) {
    var sec = $('[data-careers-perks-section]');
    if (!groups.length) { sec.hidden = true; return; }
    sec.hidden = false;
    $('[data-careers-perks-note]').hidden = true;
    $('[data-careers-perks]').innerHTML = groups.map(function (g, i) {
      var items = strs(g.items);
      return '<li class="careers-perk" data-careers-perk><span class="careers-perk__n" aria-hidden="true">' + pad(i + 1) + '</span>' +
        '<h3 class="careers-perk__title">' + esc(g.group) + '</h3>' + (g.detail ? '<p class="careers-perk__detail">' + esc(g.detail) + '</p>' : '') +
        (items.length ? '<ul class="careers-perk__list">' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '</li>';
    }).join('');
    observe($$('[data-careers-perk]'));
  }
  function renderFaqs(items) {
    var sec = $('[data-careers-faq-section]');
    var old = document.querySelector('script[data-careers-faqld]');
    if (old) old.remove();
    if (!items.length) { sec.hidden = true; return; }
    sec.hidden = false;
    $('[data-careers-faq-note]').hidden = true;
    $('[data-careers-faq]').innerHTML = items.map(function (f, i) {
      return '<div class="careers-faq__item"><h3 class="careers-faq__q"><button type="button" class="careers-faq__btn" aria-expanded="false" aria-controls="careers-faq-' + i + '" id="careers-faq-b' + i + '" data-careers-faq-btn><span class="careers-faq__n">' + pad(i + 1) + '</span><span class="careers-faq__text">' + esc(f.q) + '</span><span class="careers-faq__icon" aria-hidden="true"><i></i><i></i></span></button></h3>' +
        '<div class="careers-faq__a" id="careers-faq-' + i + '" role="region" aria-labelledby="careers-faq-b' + i + '" data-careers-faq-panel inert><div class="careers-faq__in"><p>' + esc(f.a) + '</p></div></div></div>';
    }).join('');
    // FAQPage structured data: only for the agency's own published answers
    ld('data-careers-faqld', { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map(function (f) { return { '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }; }) });
  }
  $$('[data-careers-faq-panel]').forEach(function (p) { p.inert = true; });
  page.addEventListener('click', function (e) {
    var b = e.target.closest('[data-careers-faq-btn]');
    if (!b) return;
    var open = b.getAttribute('aria-expanded') !== 'true';
    var p = document.getElementById(b.getAttribute('aria-controls'));
    b.setAttribute('aria-expanded', String(open));
    p.classList.toggle('careers-is-open', open);
    p.inert = !open;
    if (window.ScrollTrigger) setTimeout(refreshST, 600);
  });
  page.addEventListener('keydown', function (e) {
    var b = e.target.closest && e.target.closest('[data-careers-faq-btn]');
    if (!b || ['ArrowDown', 'ArrowUp', 'Home', 'End'].indexOf(e.key) < 0) return;
    var all = $$('[data-careers-faq-btn]'), i = all.indexOf(b);
    var n = e.key === 'ArrowDown' ? (i + 1) % all.length : e.key === 'ArrowUp' ? (i - 1 + all.length) % all.length : e.key === 'Home' ? 0 : all.length - 1;
    e.preventDefault(); all[n].focus();
  });

  /* =================================================================
     EMPLOYEE VIDEOS (approved component): looping carousel, one card per step + modal player
     ================================================================= */
  (function carousel() {
    var car = $('[data-careers-car]');
    if (!car) return;
    var track = $('[data-careers-car-track]', car);
    var slides = $$('[data-careers-slide]', track), N = slides.length;
    var prev = $('[data-careers-car-prev]'), next = $('[data-careers-car-next]'), now = $('[data-careers-car-now]'), live = $('[data-careers-car-live]');
    if (N < 2) { prev.hidden = next.hidden = true; return; }
    slides.forEach(function (s) {
      var c = s.cloneNode(true);
      c.setAttribute('aria-hidden', 'true'); c.setAttribute('data-careers-clone', '');
      c.removeAttribute('data-careers-slide');
      track.appendChild(c);
    });
    var all = $$(':scope > li', track), pos = 0, moving = false;
    var per = function () { return parseInt(getComputedStyle(car).getPropertyValue('--careers-per'), 10) || 1; };
    var step = function () { return all[1].offsetLeft - all[0].offsetLeft; };
    function set(p, anim) {
      track.classList.toggle('careers-is-jump', !anim || !motionOK());
      track.style.transform = 'translate3d(' + (-p * step()) + 'px,0,0)';
    }
    function update() {
      var k = per();
      all.forEach(function (li, i) { var vis = i >= pos && i < pos + k; li.inert = !vis; if (!li.hasAttribute('data-careers-clone')) li.setAttribute('aria-hidden', vis ? 'false' : 'true'); });
      var n = (pos % N) + 1;
      now.textContent = pad(n);
      live.textContent = 'Video ' + n + ' of ' + N;
    }
    function go(d) {
      if (moving) return;
      if (d < 0 && pos === 0) { pos = N; set(pos, false); void track.offsetWidth; }
      pos += d;
      moving = true;
      set(pos, true);
      var done = function () {
        moving = false;
        if (pos >= N) { pos -= N; set(pos, false); }
        update();
      };
      if (motionOK()) setTimeout(done, 780); else done();
    }
    prev.addEventListener('click', function () { go(-1); });
    next.addEventListener('click', function () { go(1); });
    car.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } });
    var x0 = null, y0 = 0, swiped = false;
    car.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') return; x0 = e.clientX; y0 = e.clientY; swiped = false; });
    car.addEventListener('pointerup', function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { swiped = true; go(dx < 0 ? 1 : -1); }
    });
    car.addEventListener('pointercancel', function () { x0 = null; });
    car.addEventListener('click', function (e) { if (swiped) { e.preventDefault(); e.stopPropagation(); swiped = false; } }, true);
    window.addEventListener('resize', function () { set(pos, false); update(); });
    set(0, false); update();
  })();

  (function modal() {
    var m = $('[data-careers-modal]'), v = $('[data-careers-modal-video]'), who = $('[data-careers-modal-who]'), opener = null;
    var mpanel = $('.careers-modal__panel', m);
    page.addEventListener('click', function (e) {
      var b = e.target.closest('[data-careers-play]');
      if (!b) return;
      opener = b;
      v.poster = b.getAttribute('data-careers-poster');
      v.src = b.getAttribute('data-careers-video');
      who.textContent = b.getAttribute('data-careers-who');
      m.hidden = false; m.classList.remove('careers-is-closing');
      $$(':scope > section', page).forEach(function (s) { s.inert = true; });
      $('.careers-modal__close', m).focus();
      var p = v.play(); if (p && p.catch) p.catch(function () {});   // started by the visitor's click; never autoplays
    });
    function close() {
      if (m.hidden) return;
      v.pause();
      m.classList.add('careers-is-closing');
      $$(':scope > section', page).forEach(function (s) { s.inert = false; });
      setTimeout(function () { m.hidden = true; v.removeAttribute('src'); v.load(); }, motionOK() ? 260 : 0);
      if (opener) opener.focus({ preventScroll: true });
    }
    m.addEventListener('click', function (e) { if (e.target.closest('[data-careers-modal-close]')) close(); });
    m.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } else trap(e, mpanel); });
  })();

  boot();
  window.CareersPage = { state: function () { return state; }, data: function () { return data; }, source: function () { return source; }, jobURL: jobURL };
})();
