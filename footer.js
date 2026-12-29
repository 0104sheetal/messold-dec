/* =====================================================================
   MESSOLD GLOBAL FOOTER — footer.js (loader + behaviour)

   The footer is three files in one folder:
     footer.html   markup: text, links, contact details
     footer.css    styles (every class starts with ms-footer-)
     footer.js     this file: loads the other two and runs the motion

   ADD TO EVERY PAGE (one line; nothing else is needed):
     <script src="/components/footer.js" defer></script>

   Where the footer appears, in this order:
     1. inside <div data-ms-footer></div>, if the page has one
     2. inside <div id="footer-container"></div>, if the page has one
     3. where the script line is
   footer.html and footer.css are fetched from the same folder as this
   file, so the page must be served over http(s) (not opened as file://).
   GSAP is not required. Arrival is CSS transitions started by one
   IntersectionObserver. Continuous motion (light surface, tagline band,
   rotating badge) is CSS and pauses whenever the footer is off screen.
   Cursor glow and magnetic buttons run only on mouse/trackpad devices.
   Reduced motion: everything is still and in place.
   ===================================================================== */
(function () {
  'use strict';
  if (window.MSFooter) return; // included twice: the first copy owns the footer

  var SCRIPT = document.currentScript;
  var BASE = (SCRIPT && SCRIPT.src) || window.location.href;
  var api = { ready: false };
  window.MSFooter = api;

  function url(rel) { try { return new URL(rel, BASE).href; } catch (e) { return rel; } }

  /* ---------------------------------------------------------------- styles */
  function loadStyles() {
    if (document.getElementById('ms-footer-styles')) return Promise.resolve();
    return new Promise(function (resolve) {
      var link = document.createElement('link');
      link.id = 'ms-footer-styles';
      link.rel = 'stylesheet';
      link.href = url('footer.css');
      link.onload = link.onerror = function () { resolve(); };
      document.head.appendChild(link);
    });
  }

  /* ---------------------------------------------------------------- markup */
  function loadMarkup() {
    return fetch(url('footer.html'), { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('footer.html: HTTP ' + r.status);
      return r.text();
    });
  }

  function mount(html) {
    if (document.querySelector('[data-ms-footer-root]')) return null;
    var tpl = document.createElement('template');
    tpl.innerHTML = html;
    var root = tpl.content.querySelector('[data-ms-footer-root]');
    if (!root) throw new Error('footer.html has no [data-ms-footer-root]');

    // asset paths in footer.html are relative to the components folder
    Array.prototype.forEach.call(root.querySelectorAll('[data-ms-footer-src]'), function (img) {
      img.src = url(img.getAttribute('data-ms-footer-src'));
      img.removeAttribute('data-ms-footer-src');
    });

    var slot = document.querySelector('[data-ms-footer]') || document.getElementById('footer-container');
    if (slot) slot.appendChild(root);
    else if (SCRIPT && SCRIPT.parentNode && document.body.contains(SCRIPT)) SCRIPT.parentNode.insertBefore(root, SCRIPT);
    else document.body.appendChild(root);
    return root;
  }

  /* ---------------------------------------------------------------- behaviour */
  // wrap each word of [data-ms-footer-split] in a mask so the statement can rise word by word
  function splitWords(el) {
    var n = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 1) { walk(c); return; }
        if (c.nodeType !== 3 || !c.nodeValue.trim()) return;
        var frag = document.createDocumentFragment();
        c.nodeValue.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          var outer = document.createElement('span'), inner = document.createElement('span');
          outer.className = 'ms-footer-w'; outer.style.setProperty('--ms-footer-w', n++);
          inner.textContent = part; outer.appendChild(inner); frag.appendChild(outer);
        });
        node.replaceChild(frag, c);
      });
    })(el);
  }

  function init(root) {
    var mq = function (q) { return window.matchMedia ? window.matchMedia(q) : { matches: false }; };
    var reduce = mq('(prefers-reduced-motion: reduce)');
    var fine = mq('(hover: hover) and (pointer: fine)');
    var listeners = [], observers = [];
    function on(el, type, fn, opts) { el.addEventListener(type, fn, opts); listeners.push([el, type, fn, opts]); }
    var motion = !reduce.matches && 'IntersectionObserver' in window;

    /* optional social buttons (Facebook, YouTube) show only once a real URL is filled in */
    Array.prototype.forEach.call(root.querySelectorAll('[data-ms-footer-optional]'), function (li) {
      var a = li.querySelector('a');
      if (!a || !(a.getAttribute('href') || '').trim()) li.parentNode.removeChild(li);
    });

    /* the contact call-to-action is left out on the contact page itself, and on pages that already
       close with their own contact section (marked data-ms-contact-cta), so the two never stack */
    if (/\/contact(\.html?)?\/?$/i.test(window.location.pathname) || document.querySelector('[data-ms-contact-cta]')) {
      Array.prototype.forEach.call(root.querySelectorAll('[data-ms-footer-cta]'), function (el) { el.parentNode.removeChild(el); });
    }

    var year = root.querySelector('[data-ms-footer-year]');
    if (year) year.textContent = String(new Date().getFullYear());

    if (motion) {
      Array.prototype.forEach.call(root.querySelectorAll('[data-ms-footer-split]'), splitWords);
      root.classList.add('ms-footer--motion');

      /* arrival: everything composes once, when the footer reaches the screen */
      var show = function () { root.classList.add('is-in'); };
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { show(); io.disconnect(); } });
      }, { threshold: 0 });
      io.observe(root);

      /* continuous motion (band, aura, sweep) runs only while the footer is visible */
      var live = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { root.classList.toggle('is-live', e.isIntersecting); });
      });
      live.observe(root);
      observers.push(io, live);

      /* the band leans with scroll speed, then settles */
      var lastY = window.pageYOffset, skewT = null;
      on(window, 'scroll', function () {
        var d = document.documentElement, y = window.pageYOffset || d.scrollTop || 0;
        if (window.innerHeight + y >= d.scrollHeight - 2) show();
        if (!root.classList.contains('is-live')) { lastY = y; return; }
        var v = Math.max(-10, Math.min(10, (y - lastY) * 0.25));
        lastY = y;
        root.style.setProperty('--ms-footer-skew', (-v).toFixed(2) + 'deg');
        clearTimeout(skewT);
        skewT = setTimeout(function () { root.style.setProperty('--ms-footer-skew', '0deg'); }, 120);
      }, { passive: true });
    } else {
      root.classList.add('is-in');
    }

    /* a soft glow follows the cursor across the footer (mouse/trackpad only) */
    if (motion && fine.matches) {
      var gx = 0, gy = 0, gp = false;
      var paintGlow = function () {
        gp = false;
        var r = root.getBoundingClientRect();
        root.style.setProperty('--ms-footer-gx', (gx - r.left).toFixed(0) + 'px');
        root.style.setProperty('--ms-footer-gy', (gy - r.top).toFixed(0) + 'px');
      };
      on(root, 'pointermove', function (e) { gx = e.clientX; gy = e.clientY; if (!gp) { gp = true; requestAnimationFrame(paintGlow); } }, { passive: true });

      /* magnetic buttons: social circles and the badge lean toward the cursor */
      Array.prototype.forEach.call(root.querySelectorAll('[data-ms-footer-magnet]'), function (el) {
        var pull = el.classList.contains('ms-footer-badge') ? 0.18 : 0.3;
        on(el, 'pointermove', function (e) {
          var r = el.getBoundingClientRect();
          el.style.setProperty('--ms-footer-tx', ((e.clientX - (r.left + r.width / 2)) * pull).toFixed(1) + 'px');
          el.style.setProperty('--ms-footer-ty', ((e.clientY - (r.top + r.height / 2)) * pull).toFixed(1) + 'px');
        });
        on(el, 'pointerleave', function () { el.style.setProperty('--ms-footer-tx', '0px'); el.style.setProperty('--ms-footer-ty', '0px'); });
      });
    }

    /* copy the email address; the label only says "Copied" if the clipboard accepted it */
    var copyBtn = root.querySelector('[data-ms-footer-copy]');
    if (copyBtn) {
      var label = copyBtn.querySelector('[data-ms-footer-copy-label]');
      var status = root.querySelector('[data-ms-footer-copy-status]');
      var resetT = null;
      var say = function (text, ok) {
        label.textContent = text; copyBtn.classList.toggle('is-copied', ok);
        if (status) status.textContent = ok ? 'Email address copied' : '';
        clearTimeout(resetT);
        resetT = setTimeout(function () { label.textContent = 'Copy'; copyBtn.classList.remove('is-copied'); if (status) status.textContent = ''; }, 2200);
      };
      if (!(navigator.clipboard && window.isSecureContext)) {
        copyBtn.hidden = true; // no clipboard here: the email link alone is shown
      } else {
        on(copyBtn, 'click', function () {
          navigator.clipboard.writeText(copyBtn.getAttribute('data-ms-footer-copy')).then(
            function () { say('Copied', true); },
            function () { say('Copy failed', false); });
        });
      }
    }

    /* back to top (the rotating badge): the arrow loops, the page travels up, focus returns to the top */
    var top = root.querySelector('[data-ms-footer-top]');
    if (top) {
      on(top, 'click', function () {
        if (!reduce.matches) {
          top.classList.remove('is-launching');
          void top.offsetWidth; // restart the animation on repeat clicks
          top.classList.add('is-launching');
        }
        window.scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
        var target = document.querySelector('.ms-header__logo, #ms-hdr-unique-app-root a, header a') ||
          document.querySelector('main, [role="main"]');
        if (target) {
          if (!target.matches('a, button, [tabindex]')) target.setAttribute('tabindex', '-1');
          try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
        }
      });
      on(top, 'animationend', function () { top.classList.remove('is-launching'); });
    }

    /* the footer arrives after the page has loaded: tell smooth-scroll libraries the page got taller */
    var refreshScroll = function () {
      try { if (window.ScrollTrigger && window.ScrollTrigger.refresh) window.ScrollTrigger.refresh(); } catch (e) {}
      try { if (window.lenis && window.lenis.resize) window.lenis.resize(); } catch (e) {}
      try { if (window.locomotiveScroll && window.locomotiveScroll.update) window.locomotiveScroll.update(); } catch (e) {}
      try { window.dispatchEvent(new Event('resize')); } catch (e) {}
    };
    requestAnimationFrame(refreshScroll);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refreshScroll);
    if (document.readyState !== 'complete') on(window, 'load', refreshScroll, { once: true });
    var logo = root.querySelector('.ms-footer-brand-logo');
    if (logo && !logo.complete) on(logo, 'load', refreshScroll, { once: true });

    /* if something on the page cuts the footer off, say which element in the console */
    setTimeout(function () {
      var fb = root.getBoundingClientRect().bottom;
      for (var el = root.parentElement; el && el !== document.documentElement; el = el.parentElement) {
        var cs = getComputedStyle(el);
        if (/(hidden|clip|auto|scroll)/.test(cs.overflow + cs.overflowY) && el.getBoundingClientRect().bottom < fb - 2) {
          if (window.console) console.warn('[Messold footer] the footer is cut off by this element (overflow: ' + cs.overflowY + ', height: ' + cs.height + '). Remove its fixed height or overflow:', el);
          break;
        }
      }
    }, 1500);

    api.root = root;
    api.destroy = function () {
      listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
      observers.forEach(function (o) { o.disconnect(); });
      listeners = []; observers = [];
      root.classList.remove('is-live');
      api.ready = false;
    };
    api.ready = true;
    root.dispatchEvent(new CustomEvent('msfooter:ready', { bubbles: true }));
  }

  function start() {
    Promise.all([loadStyles(), loadMarkup()]).then(function (res) {
      var root = mount(res[1]);
      if (root) init(root);
    }).catch(function (err) {
      if (window.console) console.warn('[Messold footer] not loaded: ' + err.message +
        '. footer.html and footer.css must sit next to footer.js and be served over http(s).');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
