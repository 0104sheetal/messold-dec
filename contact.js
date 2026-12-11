/* =====================================================================
   CONTACT US — behaviour
   - Project enquiry: four steps, conditional questions per service,
     inline validation, answers kept while moving between steps (and in
     sessionStorage across a reload), JSON submission to a Google Apps
     Script web app. Success is shown only after the endpoint answers
     {"ok": true}; nothing is faked when it is missing or fails.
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
  /* Project enquiry                                                     */
  /* ================================================================== */
  var form = $('[data-contact-form]', page);
  var Enquiry = null;

  function makeEnquiry(form) {
    var wrap = $('[data-contact-formwrap]', page);
    var steps = $$('[data-contact-step]', form);
    var N = steps.length, cur = 1, maxSeen = 1, sending = false;
    var endpoint = (form.getAttribute('data-contact-endpoint') || '').trim();
    var KEY = 'contact-enquiry:v1';
    var svcsBox = $('[data-contact-svcs]', form), svcs = $$('[data-contact-svc]', form);
    var alertBox = $('[data-contact-alert]', form), submitBtn = $('[data-contact-submit]', form);
    var submitLabel = $('[data-contact-submit-label]', form), submitText = submitLabel ? submitLabel.textContent : '';
    var done = $('[data-contact-done]', page);
    var progress = $('[data-contact-progress]', page);
    var status = document.createElement('p');
    status.className = 'contact-sr'; status.setAttribute('aria-live', 'polite'); form.appendChild(status);
    var say = function (t) { status.textContent = ''; setTimeout(function () { status.textContent = t; }, 30); };

    form.noValidate = true;
    if (progress) progress.hidden = false;
    $$('[data-contact-nav]', form).forEach(function (n) { n.hidden = false; });
    $('[data-contact-sid]', form).value = uuid();
    $('[data-contact-page-url]', form).value = location.href.split('#')[0];

    /* ---------- fields ---------- */
    function fieldEl(name) { return $('[data-contact-field="' + name + '"]', form); }
    function inputsOf(f) { return $$('input:not([type=hidden]), select, textarea', f).filter(function (i) { return i.name && i.name.slice(-6) !== '_other' && i.name.slice(-5) !== '_code'; }); }
    function labelOf(f) { var l = $('.contact-field__label > span', f) || $('.contact-consent__text', f); return l ? l.textContent.trim() : f.getAttribute('data-contact-field'); }
    function active(f) {
      // a field counts only if it is not inside a disabled service group or a closed reveal
      var fs = f.closest('fieldset[disabled]'); if (fs) return false;
      var rv = f.closest('.contact-reveal'); if (rv && !rv.classList.contains('contact-is-open')) return false;
      var sv = f.closest('[data-contact-svc]'); if (sv && sv.hidden) return false;
      return true;
    }
    function value(name) {
      var els = $$('[name="' + name + '"]', form);
      if (!els.length) return '';
      if (els[0].type === 'radio') { var c = els.filter(function (e) { return e.checked; })[0]; return c ? c.value : ''; }
      if (els[0].type === 'checkbox') return els.filter(function (e) { return e.checked; }).map(function (e) { return e.value; });
      return els[0].value.trim();
    }
    var RX = {
      email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
      url: /^(https?:\/\/)?[^\s\/?#@]+\.[^\s\/?#@]{2,}(\/[^\s]*)?$/i,
      handle: /^@[A-Za-z0-9._]{1,30}$/
    };
    function phoneOk(code, num) {
      if (!/^\d+$/.test(num)) return false;
      if (code === '+91') return /^[6-9]\d{9}$/.test(num);
      return num.length >= 6 && num.length <= 14 && (code.length - 1 + num.length) <= 15;
    }
    var REQ_MSG = { full_name: 'Please enter your full name.', email: 'Please enter your work email.', phone: 'Please enter your phone number.', company: 'Please enter your company or brand name.', service: 'Please choose what we can help you with.', consent: 'Please agree to the privacy policy so we can reply.' };

    function check(f) {
      var name = f.getAttribute('data-contact-field');
      var group = f.getAttribute('data-contact-group') || (name === 'service' ? 'radio' : null);
      var reqd = f.hasAttribute('data-contact-required') || !!$('[data-contact-required]', f);
      if (name === 'consent') return $('input[name=consent]', f).checked ? '' : REQ_MSG.consent;
      if (group) {
        var v = value(name), empty = Array.isArray(v) ? !v.length : !v;
        if (empty && reqd) return REQ_MSG[name] || (group === 'checkbox' ? 'Please choose at least one option.' : 'Please choose an option.');
        return '';
      }
      var inp = $('#contact-f-' + name, form); if (!inp) return '';
      var val = inp.value.trim(), kind = inp.getAttribute('data-contact-kind');
      if (!val) return reqd ? (REQ_MSG[name] || 'This field is required.') : '';
      var max = +inp.getAttribute('maxlength') || 0;
      if (max && val.length > max) return 'Please keep this under ' + max + ' characters.';
      if (kind === 'email' && !RX.email.test(val)) return 'Please enter a valid email address, like name@company.com.';
      if (kind === 'url' && !RX.url.test(val)) return 'Please enter a valid website address, like yourbrand.com.';
      if (kind === 'social' && !RX.url.test(val) && !RX.handle.test(val)) return 'Please enter a profile link or an @handle.';
      if (kind === 'phone') {
        var code = $('[data-contact-code]', f).value, num = val.replace(/[\s\-().]/g, '');
        if (!phoneOk(code, num)) return code === '+91' ? 'Please enter a 10-digit mobile number.' : 'Please enter a valid phone number (digits only).';
      }
      return '';
    }
    function show(f, msg) {
      var err = $('[data-contact-err]', f);
      f.classList.toggle('contact-is-invalid', !!msg);
      if (err) { err.textContent = msg; err.hidden = !msg; }
      inputsOf(f).forEach(function (i) { if (msg) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); });
    }
    function validate(f) { var m = active(f) ? check(f) : ''; show(f, m); return !m; }
    function fieldsIn(scope) { return $$('[data-contact-field]', scope).filter(active); }

    // validate a text field when leaving it (once touched); clear errors as soon as they are fixed
    on(form, 'focusout', function (e) {
      var f = e.target.closest && e.target.closest('[data-contact-field]');
      if (!f || f.hasAttribute('data-contact-group') || f.getAttribute('data-contact-field') === 'service') return;
      if (e.target.value && e.target.value.trim()) { f._touched = true; validate(f); }
    });
    on(form, 'input', function (e) {
      var f = e.target.closest && e.target.closest('[data-contact-field]');
      if (f && f.classList.contains('contact-is-invalid')) validate(f);
      save();
    });
    on(form, 'change', function (e) {
      var t = e.target, f = t.closest && t.closest('[data-contact-field]');
      if (t.name === 'service') applyService(true);
      if (t.matches('[data-contact-code]')) { $('[data-contact-code-shown]', f).textContent = t.value; if (f._touched) validate(f); }
      reveals();
      if (f && (f.hasAttribute('data-contact-group') || f.classList.contains('contact-is-invalid'))) validate(f);
      groupStatus();
      save();
    });

    /* ---------- conditional reveals (show_if, "Other — please specify") ---------- */
    function reveals(instant) {
      $$('[data-contact-show]', form).forEach(function (r) {
        var kv = r.getAttribute('data-contact-show').split('='), want = kv.slice(1).join('=');
        var v = value(kv[0]), open = Array.isArray(v) ? v.indexOf(want) >= 0 : v === want;
        if (open === r.classList.contains('contact-is-open')) return;
        r.classList.toggle('contact-is-open', open);
        r.classList.remove('contact-is-settled');
        var inner = $('.contact-reveal__in', r);
        if ('inert' in inner) inner.inert = !open;
        $$('input, select, textarea', r).forEach(function (i) { i.disabled = !open; });
        if (open) {
          // prefill an existing-site URL from step 1 if it was given there
          $$('[data-contact-prefill]', r).forEach(function (i) { if (!i.value) i.value = value(i.getAttribute('data-contact-prefill')) || ''; });
          if (instant || reduced) r.classList.add('contact-is-settled');
          else setTimeout(function () { if (r.classList.contains('contact-is-open')) r.classList.add('contact-is-settled'); }, 480);
        } else {
          var f = $('[data-contact-field]', r); if (f) show(f, '');
        }
      });
    }

    /* ---------- service selection drives step 3 ---------- */
    var SVC_IDS = svcs.map(function (s) { return s.getAttribute('data-contact-svc'); });
    function chosen() { var s = value('service'); return s === 'all' ? SVC_IDS.slice() : (s ? [s] : []); }
    function applyService(animate) {
      var s = value('service'), list = chosen(), all = s === 'all';
      svcsBox.setAttribute('data-contact-mode', all ? 'all' : 'single');
      svcs.forEach(function (box, k) {
        var id = box.getAttribute('data-contact-svc'), on1 = list.indexOf(id) >= 0;
        var was = !box.hidden;
        box.hidden = !on1;
        $('[data-contact-svc-set]', box).disabled = !on1;
        $('[data-contact-svc-head]', box).hidden = !all;
        var nx = $('[data-contact-svc-next]', box); if (nx) nx.hidden = !all;
        if (!all) setOpen(box, true, true);
        if (on1 && !was && animate && motion) { box.classList.remove('contact-is-entering'); void box.offsetWidth; box.classList.add('contact-is-entering'); }
      });
      if (all) {
        // open the first group that still needs answers, close the rest
        var first = svcs.filter(function (b) { return !b.classList.contains('contact-is-complete'); })[0] || svcs[0];
        groupStatus();
        first = svcs.filter(function (b) { return !b.classList.contains('contact-is-complete'); })[0] || svcs[0];
        svcs.forEach(function (b) { setOpen(b, b === first, true); });
      }
      var i3 = $('[data-contact-step3-intro]', form);
      if (i3) i3.textContent = i3.getAttribute('data-contact-intro-' + (s || 'none')) || i3.textContent;
      groupStatus();
    }
    function setOpen(box, open, instant) {
      var col = $('[data-contact-svc-body]', box), btn = $('[data-contact-svc-toggle]', box), inn = $('.contact-collapse__in', col);
      col.classList.toggle('contact-is-closed', !open);
      if ('inert' in inn) inn.inert = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (!instant && !reduced) { col.classList.add('contact-is-moving'); setTimeout(function () { col.classList.remove('contact-is-moving'); }, 600); }
    }
    svcs.forEach(function (box, k) {
      on($('[data-contact-svc-toggle]', box), 'click', function () { setOpen(box, $('[data-contact-svc-body]', box).classList.contains('contact-is-closed')); });
      var go2 = $('[data-contact-svc-go]', box);
      on(go2, 'click', function () {
        var bad = fieldsIn(box).filter(function (f) { return !validate(f); });
        groupStatus();
        if (bad.length) { focusField(bad[0]); say(bad.length + (bad.length > 1 ? ' answers need' : ' answer needs') + ' attention.'); return; }
        var nb = svcs[k + 1]; setOpen(box, false); setOpen(nb, true);
        setTimeout(function () { scrollToEl(nb, 24); $('[data-contact-svc-toggle]', nb).focus({ preventScroll: true }); }, reduced ? 0 : 320);
      });
    });
    function groupStatus() {
      if (svcsBox.getAttribute('data-contact-mode') !== 'all') return;
      svcs.forEach(function (box) {
        var fs = $$('[data-contact-field]', box).filter(function (f) { var rv = f.closest('.contact-reveal'); return !rv || rv.classList.contains('contact-is-open'); });
        var req = fs.filter(function (f) { return f.hasAttribute('data-contact-required') || $('[data-contact-required]', f); });
        var answered = function (f) { var v = value(f.getAttribute('data-contact-field')); return Array.isArray(v) ? v.length > 0 : !!v; };
        var okReq = req.filter(answered).length, bad = fs.some(function (f) { return f.classList.contains('contact-is-invalid'); });
        var complete = okReq === req.length;
        box.classList.toggle('contact-is-complete', complete);
        box.classList.toggle('contact-has-errors', bad);
        box.style.setProperty('--contact-done', req.length ? okReq / req.length : 1);
        $('[data-contact-svc-status]', box).textContent = bad ? 'Needs attention' : complete ? 'Complete' : okReq + ' / ' + req.length;
      });
    }

    /* ---------- steps ---------- */
    function stepOf(el) { var s = el.closest('[data-contact-step]'); return s ? +s.getAttribute('data-contact-step') : 1; }
    function focusField(f) {
      var box = f.closest('[data-contact-svc]');
      if (box && svcsBox.getAttribute('data-contact-mode') === 'all' && $('[data-contact-svc-body]', box).classList.contains('contact-is-closed')) setOpen(box, true, true);
      var i = f.classList.contains('contact-q') || f.classList.contains('contact-svc-pick') ? $('input', f) : ($('#contact-f-' + f.getAttribute('data-contact-field'), form) || $('input', f));
      scrollToEl(f, 90);
      if (i) setTimeout(function () { i.focus({ preventScroll: true }); }, reduced ? 0 : 60);
    }
    function validateStep(n) {
      var bad = fieldsIn(steps[n - 1]).filter(function (f) { return !validate(f); });
      groupStatus();
      return bad;
    }
    function paintProgress() {
      $$('[data-contact-progress-item]', page).forEach(function (li, j) {
        var k = j + 1, b = $('button', li);
        li.classList.toggle('contact-is-current', k === cur);
        li.classList.toggle('contact-is-done', k !== cur && (k < cur || k < maxSeen));
        b.disabled = k > maxSeen || k === cur;
        if (k === cur) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      });
      var now = $('[data-contact-step-now]', page), nm = $('[data-contact-step-name]', page), fill = $('[data-contact-progress-fill]', page);
      if (now) now.textContent = pad2(cur);
      if (nm) nm.textContent = $$('.contact-progress__name', page)[cur - 1].textContent;
      if (fill) fill.style.transform = 'scaleX(' + (cur / N) + ')';
      if (progress) { progress.style.setProperty('--contact-step', cur - 1); progress.style.setProperty('--contact-steps', N); }
    }
    function go(n, opts) {
      opts = opts || {};
      n = Math.max(1, Math.min(N, n));
      // moving forward checks every step on the way; stop at the first one that needs answers
      if (n > cur && !opts.force) {
        for (var k = cur; k < n; k++) {
          var bad = validateStep(k);
          if (bad.length) {
            if (k !== cur) show1(k, -1);
            focusField(bad[0]);
            say(bad.length + (bad.length > 1 ? ' answers need' : ' answer needs') + ' attention before you continue.');
            return false;
          }
        }
      }
      show1(n, n > cur ? 1 : -1);
      if (opts.focus !== false) {
        var h = $('.contact-step__title', steps[n - 1]);
        if (wrap.getBoundingClientRect().top < 0 || opts.scroll) scrollToEl(wrap, 24);
        setTimeout(function () { h.focus({ preventScroll: true }); }, reduced ? 0 : 40);
      }
      return true;
    }
    function show1(n, dir) {
      if (n === 3 || n === 4) { reveals(true); $$('[data-contact-prefill]', form).forEach(function (i) { if (!i.disabled && !i.value && !i.closest('.contact-reveal')) i.value = value(i.getAttribute('data-contact-prefill')) || ''; }); }
      if (n === 4) summary();
      steps.forEach(function (s, j) { s.hidden = j !== n - 1; });
      var st = steps[n - 1];
      if (motion && dir) { st.classList.remove('contact-is-entering', 'contact-is-back'); void st.offsetWidth; st.classList.add('contact-is-entering'); if (dir < 0) st.classList.add('contact-is-back'); }
      cur = n; maxSeen = Math.max(maxSeen, n);
      paintProgress();
    }
    $$('[data-contact-next]', form).forEach(function (b) { on(b, 'click', function () { go(stepOf(b) + 1); }); });
    $$('[data-contact-back]', form).forEach(function (b) { on(b, 'click', function () { go(stepOf(b) - 1); }); });
    $$('[data-contact-goto]', page).forEach(function (b) { on(b, 'click', function () { go(+b.getAttribute('data-contact-goto'), { scroll: true }); }); });
    // Enter in a one-line field moves on instead of submitting half a form
    on(form, 'keydown', function (e) {
      if (e.key !== 'Enter' || e.isComposing) return;
      var t = e.target;
      if (t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON' || t.type === 'checkbox' || t.type === 'radio') return;
      e.preventDefault();
      if (cur < N) go(cur + 1);
    });

    /* ---------- step 4 summary ---------- */
    function summary() {
      var box = $('[data-contact-summary]', form); if (!box) return;
      var esc = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
      var all = svcsBox.getAttribute('data-contact-mode') === 'all';
      var shown = function (f, name) {
        var v = value(name);
        if (Array.isArray(v)) v = v.map(function (x) { return displayOf(f, x); }).join(', ');
        else if (f.hasAttribute('data-contact-group')) v = displayOf(f, v);
        if (name === 'phone' && v) v = $('[data-contact-code]', f).value + ' ' + v;
        var oth = $('[name="' + name + '_other"]', form); if (oth && !oth.disabled && oth.value.trim()) v += ': ' + oth.value.trim();
        if (v.length > 160) v = v.slice(0, 157) + '…';
        return v;
      };
      var rows = function (fs, prefix) {
        return fs.map(function (f) {
          var name = f.getAttribute('data-contact-field'), v = shown(f, name);
          if (!v) return '';
          return '<div class="contact-summary__row"><dt>' + (prefix ? '<span class="contact-summary__pre">' + esc(prefix) + '</span>' : '') + esc(labelOf(f)) + '</dt><dd>' + esc(v) + '</dd></div>';
        }).join('');
      };
      var section = function (n, title, step, html) {
        return '<section class="contact-summary__group"><header class="contact-summary__head"><p class="contact-summary__title"><span class="contact-summary__n">' + n + '</span>' + esc(title) + '</p><button type="button" class="contact-summary__edit" data-contact-edit="' + step + '">Edit<span class="contact-sr"> ' + esc(title) + '</span></button></header>' +
          (html ? '<dl class="contact-summary__list">' + html + '</dl>' : '<p class="contact-summary__empty">Nothing added yet.</p>') + '</section>';
      };
      var s = value('service'), card = s && $('input[name=service][value="' + s + '"]', form);
      var live = svcs.filter(function (b) { return !b.hidden; });
      var svcNames = live.map(function (b) { return $('.contact-svc__title', b).textContent; });
      var svcHtml = card ? '<div class="contact-summary__row"><dt>' + (all ? 'Services' : 'Service') + '</dt><dd>' + esc(all ? svcNames.join(', ') : card.closest('label').querySelector('.contact-svc-opt__name').textContent) + '</dd></div>' : '';
      var reqHtml = live.map(function (b) {
        var fs = fieldsIn(b).filter(function (f) { return !f.hasAttribute('data-contact-summary-group'); });
        var r = rows(fs);
        return all && r ? '<div class="contact-summary__sub">' + esc($('.contact-svc__title', b).textContent) + '</div>' + r : r;
      }).join('');
      var planHtml = live.map(function (b) {
        var fs = fieldsIn(b).filter(function (f) { return f.getAttribute('data-contact-summary-group') === 'plan'; });
        return rows(fs, all ? $('.contact-svc__title', b).textContent : '');
      }).join('');
      box.innerHTML = section('01', 'Your details', 1, rows(fieldsIn(steps[0]))) +
        section('02', 'Selected services', 2, svcHtml) +
        section('03', 'Project requirements', 3, reqHtml) +
        section('04', 'Budget and timeline', 3, planHtml);
      box.hidden = false;
      if (motion) { box.classList.remove('contact-is-revealed'); void box.offsetWidth; box.classList.add('contact-is-revealed'); }
      $$('[data-contact-edit]', box).forEach(function (b) { b.addEventListener('click', function () { go(+b.getAttribute('data-contact-edit'), { scroll: true }); }); });
    }
    function displayOf(f, v) {
      if (!v) return v;
      var i = $('input[value="' + (window.CSS && CSS.escape ? CSS.escape(v) : v) + '"]', f);
      var t = i && i.parentNode.querySelector('.contact-choice__text');
      return t ? t.textContent : v;
    }

    /* ---------- keep answers across a reload (this tab only) ---------- */
    var saveT = null;
    function save() {
      clearTimeout(saveT);
      saveT = setTimeout(function () {
        try {
          var data = {};
          $$('input, select, textarea', form).forEach(function (i) {
            if (!i.name || i.type === 'hidden' || i.name === 'contact_hp' || i.name === 'consent') return;
            if (i.type === 'radio' || i.type === 'checkbox') { if (i.checked) (data[i.name] = data[i.name] || []).push(i.value); }
            else if (i.value) data[i.name] = i.value;
          });
          sessionStorage.setItem(KEY, JSON.stringify({ d: data, step: cur, max: maxSeen }));
        } catch (x) {}
      }, 250);
    }
    function restore() {
      var raw = null; try { raw = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (x) {}
      if (!raw || !raw.d) return null;
      Object.keys(raw.d).forEach(function (name) {
        var v = raw.d[name], els = $$('[name="' + name + '"]', form);
        els.forEach(function (i) {
          if (i.type === 'radio' || i.type === 'checkbox') i.checked = [].concat(v).indexOf(i.value) >= 0;
          else i.value = v;
        });
      });
      var code = $('[data-contact-code]', form); if (code) $('[data-contact-code-shown]', form).textContent = code.value;
      return raw;
    }

    /* ---------- submit ---------- */
    function busy(b) {
      sending = b;
      submitBtn.disabled = b;
      submitBtn.classList.toggle('contact-is-busy', b);
      form.setAttribute('aria-busy', b ? 'true' : 'false');
      if (submitLabel) submitLabel.textContent = b ? 'Sending…' : submitText;
    }
    function fail(msg) {
      alertBox.innerHTML = msg;
      alertBox.hidden = false;
    }
    function payload() {
      var fd = new FormData(form), fields = {};
      fd.forEach(function (v, k) {
        if (typeof v !== 'string') return;
        if (fields.hasOwnProperty(k)) fields[k] = [].concat(fields[k], v);
        else fields[k] = v;
      });
      // checkbox groups always travel as lists
      $$('[data-contact-group="checkbox"]', form).forEach(function (f) { var n = f.getAttribute('data-contact-field'); if (fields[n] !== undefined) fields[n] = [].concat(fields[n]); });
      return { submission_id: fields.submission_id, page_url: fields.page_url, fields: fields };
    }
    var fallback = (function () {
      var m = (form.getAttribute('data-contact-fallback') || '').trim();
      if (!m) return '';
      var safe = m.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
      return /^[^\s@\[]+@[^\s@]+$/.test(m) ? '<a href="mailto:' + safe + '">' + safe + '</a>' : safe;
    })();
    on(form, 'submit', function (e) {
      e.preventDefault();
      if (sending) return;                          // a second click while sending does nothing
      alertBox.hidden = true;
      for (var k = 1; k <= N; k++) {
        var bad = validateStep(k);
        if (bad.length) {
          if (k !== cur) show1(k, -1);
          focusField(bad[0]);
          say(bad.length + (bad.length > 1 ? ' answers need' : ' answer needs') + ' attention.');
          return;
        }
      }
      if (!endpoint) {
        fail('This form is not connected yet, so your enquiry was <strong>not sent</strong>.' + (fallback ? ' Please email us at ' + fallback + '.' : ' Please try again later.'));
        if (window.console) console.warn('Contact form: no endpoint configured. Set content.json → form.endpoint (Apps Script /exec URL) or data-contact-endpoint on the form.');
        alertBox.focus && alertBox.setAttribute('tabindex', '-1'); alertBox.focus();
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
            var names = Object.keys(res.errors), first = null;
            names.forEach(function (n) { var f = fieldEl(n); if (f) { show(f, res.errors[n]); if (!first) first = f; } });
            if (first) { var s = stepOf(first); if (s !== cur) show1(s, -1); focusField(first); }
            fail('Please check the highlighted ' + (names.length > 1 ? 'answers' : 'answer') + ' and send again.');
          } else fail(errText());
        })
        .catch(function (err) {
          clearTimeout(timer); busy(false);
          fail(errText());
          if (window.console) console.warn('Contact form: submission failed', err);
        });
    });
    function errText() { return $('[data-contact-alert]', form).getAttribute('data-contact-error') || ('We couldn’t send your enquiry. Your answers are still here — please try again' + (fallback ? ', or email us at ' + fallback : '') + '.'); }
    function succeed(res) {
      const note = document.querySelector('[data-contact-note]');
      if (note && note.getAttribute('data-contact-note-done')) note.textContent = note.getAttribute('data-contact-note-done');
      busy(false);
      try { sessionStorage.removeItem(KEY); } catch (x) {}
      form.hidden = true;
      if (progress) {
        progress.classList.add('contact-is-complete');
        $$('[data-contact-progress-item]', page).forEach(function (li) { li.classList.remove('contact-is-current'); li.classList.add('contact-is-done'); $('button', li).disabled = true; $('button', li).removeAttribute('aria-current'); });
        progress.style.setProperty('--contact-step', N - 1);
      }
      var ref = $('[data-contact-done-ref]', done);
      if (ref) ref.textContent = res.id ? 'Reference: ' + String(res.id).slice(0, 8).toUpperCase() : '';
      done.hidden = false;
      if (motion) done.classList.add('contact-is-new');
      scrollToEl(wrap, 40);
      setTimeout(function () { done.focus({ preventScroll: true }); }, reduced ? 0 : 60);
    }

    /* ---------- start ---------- */
    var saved = restore();
    reveals(true);
    applyService(false);
    // every reveal starts closed in the markup; make the closed ones inert/disabled now
    $$('[data-contact-show]', form).forEach(function (r) { if (!r.classList.contains('contact-is-open')) { var inn = $('.contact-reveal__in', r); if ('inert' in inn) inn.inert = true; $$('input, select, textarea', r).forEach(function (i) { i.disabled = true; }); } });
    steps.forEach(function (s, j) { s.hidden = j !== 0; });
    if (saved && saved.max > 1) { maxSeen = Math.min(saved.max, N); }
    paintProgress();
    if (saved && saved.step > 1) show1(Math.min(saved.step, N), 0);

    return {
      go: function (n) { return go(n); }, step: function () { return cur; },
      service: function () { return value('service'); },
      endpoint: function (u) { if (u !== undefined) { endpoint = String(u).trim(); form.setAttribute('data-contact-endpoint', endpoint); } return endpoint; },
      focusCurrent: function () {
        var st = steps[cur - 1], i = $('input:not([type=hidden]):not([disabled]), select, textarea', st);
        if (i) i.focus({ preventScroll: true });
      }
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
