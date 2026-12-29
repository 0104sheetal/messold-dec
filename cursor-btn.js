/*! cursor-btn.js · Minimal Dot cursor + Split Text Reveal auto-split + action helper (optional use).
 * Load once per page, just before </body>. */

/*! ms-interaction · cursor core
 * Shared engine used by every ms-interaction cursor. It runs only inside one host element.
 *  - Activates only with a fine, hovering pointer (mouse / trackpad / pen). Touch keeps the system cursor.
 *  - Hides the native cursor only inside the host, and only while the custom cursor is visible.
 *  - Text fields, selects and contenteditable areas always get the native cursor back.
 *  - Hover is recomputed on every move, on scroll and on exit, so it can never stick.
 *  - One rAF loop per instance, stopped when everything has settled.
 *  - unmount(host) removes every listener, frame and element it added.
 *
 * Target markup (all optional):
 *   data-ms-cursor-target="button|link|image|drag|area"   kind (inferred for a[href], button, img)
 *   data-ms-cursor-label="VIEW"                           text for label cursors
 *   data-ms-cursor-dir="right|left|up|down|up-right|auto" direction for arrow cursors
 */
(function () {
  'use strict';
  var ns = window.msInteraction = window.msInteraction || {};
  if (ns.cursorCore) return;

  var FINE = '(hover: hover) and (pointer: fine)';
  var REDUCE = '(prefers-reduced-motion: reduce)';
  var NATIVE = 'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), textarea, select, [contenteditable=""], [contenteditable="true"]';
  var TARGET = '[data-ms-cursor-target], a[href], button, [role="button"], summary, img';
  var HOST_ON = 'ms-interaction-cursor-host--on';
  var instances = new WeakMap();

  function resolve(el, host) {
    if (!el || el.nodeType !== 1 || !host.contains(el)) return { kind: 'default', el: null };
    var n = el.closest(NATIVE);
    if (n && host.contains(n)) return { kind: 'native', el: n };
    var t = el.closest(TARGET);
    if (!t || !host.contains(t)) return { kind: 'default', el: null };
    if (t.matches(':disabled, [aria-disabled="true"]')) return { kind: 'default', el: null };
    var k = t.getAttribute('data-ms-cursor-target');
    if (!k) k = t.matches('a[href]') ? 'link' : t.matches('img') ? 'image' : 'button';
    return { kind: k, el: t };
  }

  function mount(host, spec) {
    if (!host || instances.has(host)) return instances.get(host) || null;
    var win = host.ownerDocument.defaultView;
    var mqFine = win.matchMedia(FINE), mqReduce = win.matchMedia(REDUCE);
    var layer = null, parts = [], raf = 0, last = 0, enabled = false, upBound = false;
    var st = {
      x: 0, y: 0, cx: 0, cy: 0, inside: false, visible: false,
      kind: 'default', target: null, rect: null, radius: 0,
      label: '', dir: '', pressed: false, dragging: false,
      reduced: mqReduce.matches, host: host
    };
    var api = { host: host, state: st, refresh: refresh, unmount: function () { unmount(host); } };

    function setAttr(name, val) { if (layer && layer.getAttribute(name) !== String(val)) layer.setAttribute(name, val); }
    function apply(prevKind, prevLabel) {
      if (!layer) return;
      setAttr('data-ms-visible', st.visible && st.kind !== 'native');
      setAttr('data-ms-kind', st.kind);
      setAttr('data-ms-pressed', st.pressed);
      setAttr('data-ms-dragging', st.dragging);
      setAttr('data-ms-dir', st.dir || '');
      if (st.reduced) layer.setAttribute('data-ms-reduced', ''); else layer.removeAttribute('data-ms-reduced');
      host.classList.toggle(HOST_ON, st.visible && st.kind !== 'native');
      if (st.rect) {
        layer.style.setProperty('--ms-tw', st.rect.width.toFixed(1) + 'px');
        layer.style.setProperty('--ms-th', st.rect.height.toFixed(1) + 'px');
        layer.style.setProperty('--ms-tr', st.radius + 'px');
      }
      if (spec.update) spec.update(st, prevKind, prevLabel, layer);
      host.dispatchEvent(new CustomEvent('ms-interaction:cursor', {
        detail: { kind: st.kind, pressed: st.pressed, dragging: st.dragging, visible: st.visible, label: st.label }
      }));
    }

    function hostRect() { return host.getBoundingClientRect(); }
    function locate(clientX, clientY, el) {
      var r = hostRect();
      st.cx = clientX; st.cy = clientY;
      st.x = clientX - r.left; st.y = clientY - r.top;
      var prevKind = st.kind, prevLabel = st.label, prevEl = st.target;
      var hit = resolve(el, host);
      st.kind = hit.kind === 'drag' && st.dragging ? 'drag' : hit.kind;
      if (st.dragging && hit.kind !== 'drag') st.kind = 'drag';
      st.target = st.dragging ? st.target : hit.el;
      if (st.target) {
        var tr = st.target.getBoundingClientRect();
        st.rect = { left: tr.left - r.left, top: tr.top - r.top, width: tr.width, height: tr.height };
        if (st.target !== prevEl) st.radius = parseFloat(win.getComputedStyle(st.target).borderTopLeftRadius) || 0;
        st.label = st.target.getAttribute('data-ms-cursor-label') || '';
        st.dir = st.target.getAttribute('data-ms-cursor-dir') || '';
      } else {
        st.rect = null; st.label = ''; st.dir = '';
      }
      if (prevKind !== st.kind || prevLabel !== st.label || prevEl !== st.target) apply(prevKind, prevLabel);
      kick();
    }

    function goal(part) { return part.goal ? part.goal(st) : { x: st.x, y: st.y }; }
    function place(part) {
      part.el.style.transform = 'translate3d(' + part.x.toFixed(2) + 'px,' + part.y.toFixed(2) + 'px,0)';
    }
    function snap() {
      for (var i = 0; i < parts.length; i++) { var g = goal(parts[i]); parts[i].x = g.x; parts[i].y = g.y; place(parts[i]); }
    }
    function frame(now) {
      var dt = Math.min(64, now - (last || now)); last = now;
      var moving = false;
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i], g = goal(p);
        var a = st.reduced ? 1 : 1 - Math.pow(1 - p.ease, Math.max(1, dt) / 16.667);
        p.x += (g.x - p.x) * a; p.y += (g.y - p.y) * a;
        if (Math.abs(g.x - p.x) < .05 && Math.abs(g.y - p.y) < .05) { p.x = g.x; p.y = g.y; } else moving = true;
        place(p);
      }
      if (spec.frame && spec.frame(st, dt, layer)) moving = true;
      raf = moving ? win.requestAnimationFrame(frame) : 0;
      if (!raf) last = 0;
    }
    function kick() { if (!raf && enabled) raf = win.requestAnimationFrame(frame); }

    function onEnter(e) {
      if (!enabled || e.pointerType === 'touch') return;
      st.inside = true; st.visible = true;
      locate(e.clientX, e.clientY, e.target);
      snap(); apply(st.kind, st.label);
      win.addEventListener('scroll', onScroll, { passive: true, capture: true });
    }
    function onMove(e) {
      if (!enabled || e.pointerType === 'touch') return;
      if (!st.inside) { onEnter(e); return; }
      locate(e.clientX, e.clientY, e.target);
    }
    function onLeave(e) {
      if (e && e.pointerType === 'touch') return;
      st.inside = false; st.visible = false;
      if (!st.dragging) { st.pressed = false; }
      st.kind = 'default'; st.target = null; st.rect = null; st.label = ''; st.dir = '';
      win.removeEventListener('scroll', onScroll, { capture: true });
      apply();
    }
    function onDown(e) {
      if (!enabled || e.pointerType === 'touch' || e.button !== 0) return;
      st.pressed = true;
      st.dragging = st.kind === 'drag';
      if (!upBound) { win.addEventListener('pointerup', onUp, true); win.addEventListener('pointercancel', onUp, true); upBound = true; }
      apply(st.kind, st.label); kick();
    }
    function onUp(e) {
      if (upBound) { win.removeEventListener('pointerup', onUp, true); win.removeEventListener('pointercancel', onUp, true); upBound = false; }
      var was = st.dragging;
      st.pressed = false; st.dragging = false;
      if (st.inside && e && e.clientX != null) {
        var el = host.ownerDocument.elementFromPoint(e.clientX, e.clientY);
        if (el && host.contains(el)) { locate(e.clientX, e.clientY, el); }
        else onLeave();
      }
      apply(was ? 'drag' : st.kind, st.label); kick();
    }
    function onScroll() {
      if (!st.inside) return;
      var el = host.ownerDocument.elementFromPoint(st.cx, st.cy);
      if (!el || !host.contains(el)) { onLeave(); return; }
      locate(st.cx, st.cy, el);
    }
    function onBlur() { if (st.pressed) onUp(); onLeave(); }
    function onVisibility() { if (host.ownerDocument.hidden) onBlur(); }
    function onReduce() { st.reduced = mqReduce.matches; apply(st.kind, st.label); }

    function enable() {
      if (enabled) return;
      enabled = true;
      layer = host.ownerDocument.createElement('div');
      layer.className = 'ms-interaction-cursor-layer ' + spec.cls;
      layer.setAttribute('aria-hidden', 'true');
      layer.setAttribute('data-ms-visible', 'false');
      parts = (spec.build(layer, st) || []).map(function (p) { return { el: p.el, ease: p.ease == null ? 1 : p.ease, goal: p.goal, x: 0, y: 0 }; });
      parts.forEach(function (p) { p.el.classList.add('ms-interaction-cursor-part'); });
      if (win.getComputedStyle(host).position === 'static') { host.style.position = 'relative'; host.setAttribute('data-ms-cursor-pos', ''); }
      host.appendChild(layer);
      host.addEventListener('pointerenter', onEnter);
      host.addEventListener('pointermove', onMove);
      host.addEventListener('pointerleave', onLeave);
      host.addEventListener('pointerdown', onDown);
      win.addEventListener('blur', onBlur);
      host.ownerDocument.addEventListener('visibilitychange', onVisibility);
      apply();
    }
    function disable() {
      if (!enabled) return;
      enabled = false;
      if (raf) win.cancelAnimationFrame(raf);
      raf = 0; last = 0;
      host.removeEventListener('pointerenter', onEnter);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      host.removeEventListener('pointerdown', onDown);
      win.removeEventListener('blur', onBlur);
      win.removeEventListener('scroll', onScroll, { capture: true });
      if (upBound) { win.removeEventListener('pointerup', onUp, true); win.removeEventListener('pointercancel', onUp, true); upBound = false; }
      host.ownerDocument.removeEventListener('visibilitychange', onVisibility);
      host.classList.remove(HOST_ON);
      if (host.hasAttribute('data-ms-cursor-pos')) { host.style.position = ''; host.removeAttribute('data-ms-cursor-pos'); }
      if (spec.teardown) spec.teardown(layer, st);
      if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
      layer = null; parts = [];
      st.inside = st.visible = st.pressed = st.dragging = false; st.kind = 'default'; st.target = null;
    }
    function onFine() { if (mqFine.matches) enable(); else disable(); }
    function refresh() { if (st.inside) locate(st.cx, st.cy, host.ownerDocument.elementFromPoint(st.cx, st.cy)); }

    mqFine.addEventListener('change', onFine);
    mqReduce.addEventListener('change', onReduce);
    api._teardown = function () {
      disable();
      mqFine.removeEventListener('change', onFine);
      mqReduce.removeEventListener('change', onReduce);
    };
    instances.set(host, api);
    onFine();
    return api;
  }

  function unmount(host) {
    var api = instances.get(host);
    if (!api) return;
    api._teardown();
    instances.delete(host);
  }

  function register(name, specFactory) {
    ns.cursors = ns.cursors || {};
    var sel = '[data-ms-cursor="' + name + '"]';
    var mod = {
      mount: function (host, opts) { return mount(host, specFactory(opts || {})); },
      unmount: unmount,
      init: function (root) {
        var list = (root || document).querySelectorAll(sel);
        for (var i = 0; i < list.length; i++) mod.mount(list[i]);
      }
    };
    ns.cursors[name] = mod;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { mod.init(); }, { once: true });
    else mod.init();
    return mod;
  }

  ns.cursorCore = { mount: mount, unmount: unmount, register: register, get: function (h) { return instances.get(h) || null; } };
})();

/*! ms-interaction · Minimal Dot cursor
 * Needs cursor-core.js (included at the top of the standalone bundle). Auto-mounts on every
 * [data-ms-cursor="dot"] host; msInteraction.cursors['dot'].mount(host) / .unmount(host) by hand. */
(function () {
  'use strict';
  var ns = window.msInteraction;
  if (!ns || !ns.cursorCore || (ns.cursors && ns.cursors['dot'])) return;
  var C = 'ms-interaction-cursor-dot';
  function el(cls, parent, html) {
    var n = document.createElement('span');
    n.className = C + '__' + cls;
    if (html) n.innerHTML = html;
    parent.appendChild(n);
    return n;
  }
  ns.cursorCore.register('dot', function () {
    return {
      cls: C,
      build: function (layer) {
        var p = el('p', layer); el('dot', p);
        return [{ el: p, ease: 1 }];
      }
    };
  });
})();


/*! ms-interaction · action helper (optional)
 * Puts any ms-interaction button into loading → success / error while a real task runs.
 * It sets aria-busy, aria-disabled and data-ms-state, so no button needs its own state code.
 * Success is only shown when the promise you pass resolves; a rejection shows the error state.
 * A second press while busy is ignored, so a request can never be sent twice.
 *
 *   msInteraction.action.bind(buttonEl, function (ctx) { return fetch(url).then(check); });
 *   ctx.progress(0..1) reports real progress (used by the Progress button).
 */
(function () {
  'use strict';
  var ns = window.msInteraction = window.msInteraction || {};
  if (ns.action) return;

  var timers = new WeakMap();
  var bound = new WeakMap();

  function emit(btn, type, detail) {
    btn.dispatchEvent(new CustomEvent('ms-interaction:' + type, { bubbles: true, detail: detail || {} }));
  }
  function settle(btn, state, ms) {
    btn.removeAttribute('aria-busy');
    btn.setAttribute('data-ms-state', state);
    clearTimeout(timers.get(btn));
    timers.set(btn, setTimeout(function () {
      btn.removeAttribute('data-ms-state');
      btn.removeAttribute('aria-disabled');
      emit(btn, 'state', { state: 'idle' });
    }, ms));
  }
  function busy(btn) {
    return btn.disabled || btn.getAttribute('aria-busy') === 'true' || btn.hasAttribute('data-ms-state');
  }

  function run(btn, task, opts) {
    opts = opts || {};
    if (busy(btn)) return null;
    btn.setAttribute('aria-busy', 'true');
    btn.setAttribute('aria-disabled', 'true');
    btn.setAttribute('data-ms-state', 'loading');
    emit(btn, 'state', { state: 'loading' });
    var ctx = {
      button: btn,
      progress: function (p) {
        emit(btn, 'progress', { progress: p == null ? null : Math.max(0, Math.min(1, p)) });
      }
    };
    return Promise.resolve().then(function () { return task(ctx); }).then(function (result) {
      settle(btn, 'success', opts.successMs || 1800);
      emit(btn, 'state', { state: 'success', result: result });
      return result;
    }, function (error) {
      settle(btn, 'error', opts.errorMs || 2400);
      emit(btn, 'state', { state: 'error', error: error });
      return null;
    });
  }

  function bind(btn, task, opts) {
    unbind(btn);
    var onClick = function (e) {
      if (busy(btn)) { e.preventDefault(); return; }
      run(btn, task, opts);
    };
    btn.addEventListener('click', onClick);
    bound.set(btn, onClick);
    return function () { unbind(btn); };
  }
  function unbind(btn) {
    var fn = bound.get(btn);
    if (fn) { btn.removeEventListener('click', fn); bound.delete(btn); }
    clearTimeout(timers.get(btn));
  }

  ns.action = { run: run, bind: bind, unbind: unbind };
})();

/*! cursor-btn · auto-split for Split Text Reveal buttons
 * Write buttons as plain text:   <a class="ms-interaction-btn-split" href="/contact">Start a project</a>
 * This turns the label into the two rolling rows of letters (plus screen-reader text and the
 * status slot) when the page loads. Buttons already split, or with child elements (icons), are
 * left alone; add data-ms-split="off" to skip one. Without JS the plain label still shows.
 * New buttons added later: msInteraction.splitButtons(containerEl). */
(function () {
  'use strict';
  var ns = window.msInteraction = window.msInteraction || {};
  var P = 'ms-interaction-btn-split';
  function span(cls, attrs) { var s = document.createElement('span'); s.className = P + '__' + cls; if (attrs) for (var k in attrs) s.setAttribute(k, attrs[k]); return s; }
  function row(cls, label) {
    var r = span(cls, { 'aria-hidden': 'true' });
    Array.from(label).forEach(function (c, i) {
      if (c === ' ') { r.appendChild(span('sp')); return; }
      var ch = span('ch'); ch.style.setProperty('--i', i); ch.textContent = c; r.appendChild(ch);
    });
    return r;
  }
  function split(btn) {
    // Split buttons count as buttons for the cursor, even when written as links (<a href>), so the dot grows on them.
    if (!btn.hasAttribute('data-ms-cursor-target')) btn.setAttribute('data-ms-cursor-target', 'button');
    if (btn.getAttribute('data-ms-split') === 'off' || btn.hasAttribute('data-ms-btn') || btn.querySelector('.' + P + '__c')) return;
    if (btn.children.length) return;                       // has icons or other markup: leave as written
    var label = btn.textContent.replace(/\s+/g, ' ').trim();
    if (!label) return;
    var c = span('c'), sr = span('sr'); sr.textContent = label;
    c.appendChild(sr); c.appendChild(row('a', label)); c.appendChild(row('b', label));
    btn.textContent = '';
    btn.appendChild(c); btn.appendChild(span('status', { 'aria-hidden': 'true' }));
  }
  ns.splitButtons = function (root) {
    root = root || document;
    if (root.nodeType === 1 && root.classList.contains(P)) split(root);
    Array.prototype.forEach.call(root.querySelectorAll('.' + P), split);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { ns.splitButtons(); });
  else ns.splitButtons();
})();

/*! cursor-btn · split text on the site's own buttons
 * Rolls only the letters of a button and leaves everything else as the page styled it
 * (background, border, padding, arrow icon). Text links are not touched.
 * Which buttons: BUTTONS below, any element with data-ms-split-text, and .ms-interaction-btn-split
 * buttons that hold an icon. Add data-ms-split="off" to skip one.
 * Buttons added later by a script (Careers drawer, Work preview, footer) are picked up automatically,
 * and so are labels a script rewrites (e.g. "Copied", "Sending…"). */
(function () {
  'use strict';
  var ns = window.msInteraction = window.msInteraction || {};
  var BUTTONS = [
    '[data-ms-split-text]',
    '[data-ms-btn]',                                  // the site's own buttons, styled as split buttons (see cursor-btn.css)
    '.ms-footer-mail-copy'                            // footer: small Copy email button (keeps its own look)
  ].join(', ');
  var SKIP = 'svg, img, video, canvas, picture, input, textarea, select, .ms-st, .ms-interaction-btn-split__c, .ms-interaction-btn-split__status, [aria-hidden="true"], [data-ms-split="off"]';
  var HIDDEN = /(^|\s)([\w-]*[-_])?(sr|sr-only|visually-hidden|screen-reader-text)(\s|$)/;
  ns.splitTextSelector = BUTTONS;

  function isHost(el) {
    if (!el || el.nodeType !== 1 || el.getAttribute('data-ms-split') === 'off') return false;
    if (el.matches(BUTTONS)) return true;
    if (el.hasAttribute('data-ms-btn')) return true;   // the site's own buttons: letters roll, text stays as written
    return el.classList.contains('ms-interaction-btn-split') && el.children.length > 0 && !el.querySelector('.ms-interaction-btn-split__c');
  }
  function build(text, counter) {
    var out = document.createDocumentFragment(), wrap = document.createElement('span');
    var lead = text.match(/^\s*/)[0], tail = text.match(/\s*$/)[0], body = text.trim();
    wrap.className = 'ms-st';
    body.split(/(\s+)/).forEach(function (part) {
      if (!part) return;
      if (/^\s+$/.test(part)) { wrap.appendChild(document.createTextNode(' ')); return; }
      var w = document.createElement('span'); w.className = 'ms-st__w';
      Array.from(part).forEach(function (c) {
        var ch = document.createElement('span'); ch.className = 'ms-st__ch';
        ch.setAttribute('data-c', c); ch.style.setProperty('--i', counter.i++); ch.textContent = c;
        w.appendChild(ch);
      });
      wrap.appendChild(w);
    });
    if (lead) out.appendChild(document.createTextNode(lead));
    out.appendChild(wrap);
    if (tail) out.appendChild(document.createTextNode(tail));
    return out;
  }
  function walk(node, counter) {
    Array.prototype.slice.call(node.childNodes).forEach(function (n) {
      if (n.nodeType === 3) { if (n.data.trim()) node.replaceChild(build(n.data, counter), n); return; }
      if (n.nodeType !== 1 || n.matches(SKIP) || HIDDEN.test(n.getAttribute('class') || '')) return;
      walk(n, counter);
    });
  }
  function needs(el) {                               // any visible letters not yet split?
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      if (!n.data.trim()) continue;
      var p = n.parentNode, skip = false;
      while (p && p !== el) { if (p.nodeType === 1 && (p.matches(SKIP) || HIDDEN.test(p.getAttribute('class') || ''))) { skip = true; break; } p = p.parentNode; }
      if (!skip) return true;
    }
    return false;
  }
  function splitText(el) {
    if (!isHost(el)) return;
    if (!el.hasAttribute('data-ms-split-text')) el.setAttribute('data-ms-split-text', '');
    if (!el.hasAttribute('data-ms-cursor-target')) el.setAttribute('data-ms-cursor-target', 'button');
    if (needs(el)) walk(el, { i: 0 });
  }
  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    if (ns.splitButtons) ns.splitButtons(root);      // plain-text split buttons added later (header, footer)
    if (isHost(root)) splitText(root);
    Array.prototype.forEach.call(root.querySelectorAll(BUTTONS + ', .ms-interaction-btn-split'), splitText);
  }
  ns.splitText = scan;

  var queued = [], pending = false;
  function flush() {
    pending = false;
    var list = queued; queued = [];
    list.forEach(function (item) {
      var n = item[0], el = n.nodeType === 1 ? n : n.parentNode;
      if (!el || !el.isConnected) return;
      var host = el.closest ? el.closest(BUTTONS + ', .ms-interaction-btn-split') : null;
      if (host) { if (ns.splitButtons) ns.splitButtons(host); splitText(host); }   // a label inside a button changed
      if (item[1]) scan(n);                          // a new block of markup was added
    });
  }
  function start() {
    scan(document.body);
    if (!window.MutationObserver) return;
    new MutationObserver(function (records) {
      records.forEach(function (r) {
        if (r.type === 'characterData') queued.push([r.target, false]);
        else { queued.push([r.target, false]); Array.prototype.forEach.call(r.addedNodes, function (n) { if (n.nodeType === 1) queued.push([n, true]); }); }
      });
      if (!pending && queued.length) { pending = true; Promise.resolve().then(flush); }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
