/* =====================================================================
   SWD · Shopify Website Development — interactions (v7)
   ---------------------------------------------------------------------
   Vanilla JS, no dependencies. Scoped to #swd-page. Scroll is the main
   interaction; every selection also works by click, tap and keyboard.
   Each module no-ops when its markup is absent.

   Cleanup: window.SWDServicePage.destroy() removes every listener and
   observer this file adds (useful in themes that swap page content).
   ===================================================================== */
(function () {
  "use strict";

  var root = document.getElementById("swd-page");
  if (!root || root.hasAttribute("data-swd-ready")) return;
  root.setAttribute("data-swd-ready", "");

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasIO = "IntersectionObserver" in window;
  root.classList.add("swd-js");
  if (reduced) root.classList.add("swd-rm"); /* reduced motion: no pinned scenes */

  /* ---------- registry (for destroy) ---------- */
  var cleanups = [];
  function on(target, type, fn, opts) { target.addEventListener(type, fn, opts); cleanups.push(function () { target.removeEventListener(type, fn, opts); }); }
  function observe(io) { cleanups.push(function () { io.disconnect(); }); return io; }
  function mq(q, fn) {
    var m = window.matchMedia(q);
    if (fn) { if (m.addEventListener) { m.addEventListener("change", fn); cleanups.push(function () { m.removeEventListener("change", fn); }); } else if (m.addListener) { m.addListener(fn); cleanups.push(function () { m.removeListener(fn); }); } }
    return m;
  }

  /* ---------- helpers ---------- */
  function $(sel, ctx) { return (ctx || root).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || root).querySelectorAll(sel)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function ease(t) { return 1 - Math.pow(1 - t, 3); }
  function vh() { return window.innerHeight || document.documentElement.clientHeight; }
  /* progress of an element through the viewport: 0 = top edge at the bottom of the screen, 1 = bottom edge at the top */
  function through(r, h) { return clamp((h - r.top) / (h + r.height), 0, 1); }
  function visible(r, h, pad) { pad = pad || 0; return r.bottom > -pad && r.top < h + pad; }
  var desktopMQ = mq("(min-width: 1001px)");
  var phoneMQ = mq("(max-width: 760px)");

  /* Shared scroll loop: modules register an update function */
  var scrollFns = [], ticking = false;
  function onScroll(fn) { scrollFns.push(fn); }
  function requestTick() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { ticking = false; for (var i = 0; i < scrollFns.length; i++) scrollFns[i](); });
  }
  on(window, "scroll", requestTick, { passive: true });
  on(window, "resize", requestTick);

  /* ===================================================================
     1. Headings: line-by-line masked reveal; word-by-word fill
     =================================================================== */
  function splitWords(node, make) {
    Array.prototype.slice.call(node.childNodes).forEach(function (child) {
      if (child.nodeType === 3) {
        var frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
          frag.appendChild(make(part));
        });
        node.replaceChild(frag, child);
      } else if (child.nodeType === 1 && child.tagName !== "BR") {
        splitWords(child, make);
      }
    });
  }
  var splitEls = $$("[data-swd-split]");
  splitEls.forEach(function (el) {
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    splitWords(el, function (word) {
      var o = document.createElement("span"); o.className = "swd-word"; o.setAttribute("aria-hidden", "true");
      var n = document.createElement("span"); n.textContent = word;
      o.appendChild(n); return o;
    });
  });
  function markLines() {
    splitEls.forEach(function (el) {
      var line = -1, lastTop = null;
      $$(".swd-word", el).forEach(function (w) {
        var t = w.getBoundingClientRect().top;
        if (lastTop === null || Math.abs(t - lastTop) > 4) { line++; lastTop = t; }
        w.firstChild.style.setProperty("--swd-line", line);
      });
    });
  }
  markLines();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(markLines);
  var lineTimer;
  on(window, "resize", function () { clearTimeout(lineTimer); lineTimer = setTimeout(markLines, 200); });
  cleanups.push(function () { clearTimeout(lineTimer); });

  var fills = [];
  $$("[data-swd-fill]").forEach(function (el) {
    var words = [];
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    splitWords(el, function (word) { var s = document.createElement("span"); s.className = "swd-fill-word"; s.setAttribute("aria-hidden", "true"); s.textContent = word; words.push(s); return s; });
    fills.push({ el: el, words: words });
    if (reduced) words.forEach(function (w) { w.classList.add("is-on"); });
  });
  if (!reduced && fills.length) {
    onScroll(function () {
      var h = vh();
      fills.forEach(function (f) {
        var r = f.el.getBoundingClientRect();
        if (!visible(r, h, h)) return;
        var lit = Math.round(clamp((h * 0.82 - r.top) / (h * 0.45), 0, 1) * f.words.length);
        f.words.forEach(function (w, i) { w.classList.toggle("is-on", i < lit); });
      });
    });
  }

  /* ===================================================================
     2. Reveal on scroll — .swd-reveal, [data-swd-reveal], headings,
        stacked devices and code layers (small screens)
     =================================================================== */
  var revealEls = $$("[data-swd-reveal], .swd-reveal, [data-swd-split], .swd-devices .swd-device, .swd-layers__frag");
  function reveal(el) { el.classList.add("is-in"); }
  if (!hasIO || reduced) {
    revealEls.forEach(reveal);
  } else {
    var revealIO = observe(new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { reveal(e.target); revealIO.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 }));
    revealEls.forEach(function (el) {
      if (el.closest(".swd-hero")) window.requestAnimationFrame(function () { window.requestAnimationFrame(function () { reveal(el); }); });
      else revealIO.observe(el);
    });
  }

  /* ===================================================================
     3. Hero: the storefront opens from a cropped letterbox at text
        width to the full stage, and the footage settles from a zoom
     =================================================================== */
  var stage = $("[data-swd-hero-stage]");
  if (stage) {
    var heroBrowser = $(".swd-hero__browser", stage);
    var heroVideo = $(".swd-hero__video", stage);
    var heroContainer = $(".swd-hero .swd-container");
    onScroll(function () {
      var r = stage.getBoundingClientRect(), h = vh();
      if (!visible(r, h)) return;
      var cs = window.getComputedStyle(heroContainer);
      var textW = heroContainer.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      var m0 = Math.max(0, (r.width - textW) / 2);
      var p = reduced ? 1 : ease(clamp((h - r.top) / (h * 0.85), 0, 1));
      var small = phoneMQ.matches;
      heroBrowser.style.setProperty("--swd-mask", (small ? 0 : m0 * (1 - p)).toFixed(1) + "px");
      heroBrowser.style.setProperty("--swd-mask-y", (r.height * (small ? 0.04 : 0.07) * (1 - p)).toFixed(1) + "px");
      if (heroVideo) heroVideo.style.setProperty("--swd-hero-z", (1 + (small ? 0.03 : 0.05) * (1 - p)).toFixed(4));
    });
  }

  /* ===================================================================
     4. Typographic drift, feature scale-in, closing title settle
     =================================================================== */
  var drifts = reduced ? [] : $$("[data-swd-drift]");
  var scaleIns = reduced ? [] : $$("[data-swd-scale-in]");
  var settles = reduced ? [] : $$("[data-swd-settle]");
  if (drifts.length || scaleIns.length || settles.length) {
    onScroll(function () {
      var h = vh(), w = window.innerWidth, small = phoneMQ.matches;
      drifts.forEach(function (el) {
        if (small) { el.style.transform = ""; return; }
        var r = el.getBoundingClientRect(); if (!visible(r, h)) return;
        var k = parseFloat(el.getAttribute("data-swd-drift")) || 0;
        el.style.transform = "translate3d(" + ((through(r, h) - 0.5) * k * w).toFixed(1) + "px,0,0)";
      });
      scaleIns.forEach(function (el) {
        if (small) { el.style.removeProperty("--swd-scale"); return; }
        var r = el.getBoundingClientRect(); if (!visible(r, h, 200)) return;
        el.style.setProperty("--swd-scale", (0.84 + 0.16 * ease(clamp((h - r.top) / (h * 0.9), 0, 1))).toFixed(4));
      });
      settles.forEach(function (el) {
        var r = el.getBoundingClientRect(); if (!visible(r, h)) return;
        el.style.setProperty("--swd-settle", (1.07 - 0.07 * ease(clamp((h - r.top) / (h * 0.7), 0, 1))).toFixed(4));
      });
    });
  }
  /* ===================================================================
     5. Lines that light up as they cross the reading line (statement)
     =================================================================== */
  var lits = $$("[data-swd-lit]");
  if (lits.length) {
    if (reduced) lits.forEach(function (el) { el.classList.add("is-on"); });
    else onScroll(function () {
      var h = vh();
      lits.forEach(function (el) { var r = el.getBoundingClientRect(); el.classList.toggle("is-on", r.top + r.height / 2 < h * 0.72); });
    });
  }

  /* ===================================================================
     6. Dark panels expand from an inset ("wide" = from a narrow band)
     =================================================================== */
  var expands = $$("[data-swd-expand]");
  if (expands.length) {
    onScroll(function () {
      var h = vh(), w = window.innerWidth;
      expands.forEach(function (el) {
        var r = el.getBoundingClientRect(); if (!visible(r, h)) return;
        var wide = el.getAttribute("data-swd-expand") === "wide";
        var p = reduced ? 1 : ease(clamp((h - r.top) / (h * (wide ? 0.9 : 0.75)), 0, 1));
        var maxX = wide ? Math.min(260, w * 0.16) : Math.min(56, w * 0.04);
        el.style.setProperty("--swd-ex-x", (maxX * (1 - p)).toFixed(1) + "px");
        el.style.setProperty("--swd-ex-r", ((wide ? 48 : 28) * (1 - p)).toFixed(1) + "px");
      });
    });
  }

  /* ===================================================================
     7. Selected work: horizontal gallery.
        Pinned (desktop): page scroll moves the row sideways; the section
        height is set from the row's width. Otherwise: a swipeable row.
        In both modes each project scales and pans by its position.
     =================================================================== */
  var gal = $("[data-swd-gallery]");
  if (gal) {
    var galPin = $(".swd-gallery__pin", gal), rail = $(".swd-gallery__rail", gal), track = $(".swd-gallery__track", gal);
    var projs = $$(".swd-proj", gal), gpans = $$("[data-swd-gpan]", gal);
    var galCount = $("[data-swd-gallery-count]", gal), galDist = 0, galCur = -1;
    function galPinned() { return window.getComputedStyle(galPin).position === "sticky"; }
    function measureGallery() {
      if (galPinned()) {
        rail.style.transform = "none";
        galDist = Math.max(0, rail.scrollWidth - window.innerWidth);
        rail.style.transform = "";
        gal.style.setProperty("--swd-gallery-h", (galDist + vh()) + "px");
      } else { galDist = 0; gal.style.removeProperty("--swd-gallery-h"); rail.style.removeProperty("--swd-gx"); }
      gpans.forEach(function (box) { var im = box.querySelector("img"); if (im && im.naturalWidth) box._pan = Math.min(0, box.clientHeight - box.clientWidth * (im.naturalHeight / im.naturalWidth)); });
      requestTick();
    }
    gpans.forEach(function (box) { var im = box.querySelector("img"); if (im) on(im, "load", measureGallery); });
    var galTimer;
    on(window, "resize", function () { clearTimeout(galTimer); galTimer = setTimeout(measureGallery, 120); });
    cleanups.push(function () { clearTimeout(galTimer); });
    measureGallery();
    function galUpdate() {
      var w = window.innerWidth, h = vh(), r = gal.getBoundingClientRect();
      if (!visible(r, h, 200)) return;
      var pinned = galPinned(), p;
      if (pinned) {
        p = clamp(-r.top / Math.max(1, r.height - h), 0, 1);
        rail.style.setProperty("--swd-gx", (-galDist * p).toFixed(1) + "px");
      } else {
        var max = track.scrollWidth - track.clientWidth;
        p = max > 0 ? track.scrollLeft / max : 0;
      }
      gal.style.setProperty("--swd-gp", p.toFixed(4));
      var best = 0, bestD = Infinity;
      projs.forEach(function (el, i) {
        var b = el.getBoundingClientRect(), cx = (b.left + b.width / 2) / w;
        var d = Math.abs(cx - 0.5); if (d < bestD) { bestD = d; best = i; }
        var media = el.firstElementChild;
        if (pinned && !reduced) media.style.setProperty("--swd-ps", (1 - 0.04 * clamp(Math.abs(cx - 0.5) / 0.6, 0, 1)).toFixed(4));
        else media.style.removeProperty("--swd-ps");
        var box = $("[data-swd-gpan]", el);
        if (box && box._pan && !reduced) $("img", box).style.transform = "translate3d(0," + (box._pan * ease(clamp((1.05 - cx) / 0.9, 0, 1)) * 0.8).toFixed(1) + "px,0)";
      });
      if (best !== galCur && galCount) { galCur = best; galCount.textContent = "0" + (best + 1); }
    }
    onScroll(galUpdate);
    on(track, "scroll", requestTick, { passive: true });
    /* keyboard: keep focused links in view by scrolling the page, not the hidden overflow */
    on(gal, "focusin", function (e) {
      if (!galPinned() || !galDist) return;
      galPin.scrollLeft = 0;
      var item = e.target.closest(".swd-proj, .swd-gallery__end, .swd-gallery__head"); if (!item) return;
      var left = item.offsetLeft + (item.offsetParent === track ? track.offsetLeft : 0);
      var want = clamp((left - window.innerWidth * 0.2) / galDist, 0, 1);
      var top = gal.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, top + want * (gal.offsetHeight - vh()));
    });
    on(window, "load", measureGallery);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureGallery);
  }

  /* ===================================================================
     8. Shopify expertise studio. Pinned (desktop): page scroll moves
        through eight areas on a horizontal strip; the storefront holds
        still while the admin inset, description and count follow. Labels
        are buttons: a click scrolls to that area. Otherwise: a vertical
        list, every description visible; the item at the reading line is
        highlighted.
     =================================================================== */
  var xpScene = $("[data-swd-experts]");
  if (xpScene) {
    var xpSticky = $(".swd-experts__sticky", xpScene), xps = $$(".swd-xp", xpScene), xpBtns = xps.map(function (x) { return $(".swd-xp__label", x); });
    var xpShots = $$(".swd-studio__shot", xpScene), xpCount = $("[data-swd-xp-count]", xpScene);
    var xpCur = -1, xpMode = null;
    function xpPinned() { return window.getComputedStyle(xpSticky).position === "sticky"; }
    function setXp(i) {
      if (i === xpCur) return; xpCur = i;
      xps.forEach(function (el, j) { el.classList.toggle("is-active", j === i); el.classList.toggle("is-done", j < i); });
      xpBtns.forEach(function (b, j) { if (j === i) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
      xpShots.forEach(function (el, j) { el.classList.toggle("is-active", j === i); });
      if (xpCount) xpCount.textContent = (i < 9 ? "0" : "") + (i + 1);
    }
    setXp(0);
    xpBtns.forEach(function (btn, i) {
      on(btn, "click", function () {
        if (!xpPinned()) return;
        var top = xpScene.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: top + (i + 0.5) / xps.length * (xpScene.offsetHeight - vh()), behavior: reduced ? "auto" : "smooth" });
      });
    });
    onScroll(function () {
      var r = xpScene.getBoundingClientRect(), h = vh();
      var pinned = xpPinned();
      if (pinned !== xpMode) { xpMode = pinned; xpBtns.forEach(function (b) { if (pinned) b.removeAttribute("tabindex"); else b.setAttribute("tabindex", "-1"); }); }
      if (!visible(r, h)) return;
      if (pinned) { setXp(Math.floor(clamp(-r.top / Math.max(1, r.height - h), 0, 0.9999) * xps.length)); return; }
      var cur = 0;
      xps.forEach(function (el, j) { if (el.getBoundingClientRect().top < h * 0.6) cur = j; });
      setXp(cur);
    });
  }

  /* ===================================================================
     9. How we build: four principles on one product page. Scroll (or a
        click / tap / Enter on a principle) moves the focus frame across
        the page, onto the phone for Mobile-first, and widens that
        principle's column. Phones: a vertical sequence, revealed in turn.
     =================================================================== */
  var build = $("[data-swd-build]");
  if (build) {
    var bStage = $(".swd-build__stage", build), bps = $$(".swd-bp", build), bBtns = bps.map(function (b) { return $(".swd-bp__trigger", b); });
    var bNum = $("[data-swd-build-num]", build), bNote = $("[data-swd-build-note]", build), bRead = $(".swd-build__readout", build);
    var bCur = -1, bScroll = -1, bTimer;
    function setBp(i) {
      if (i === bCur) return; bCur = i;
      build.setAttribute("data-active", i); bStage.setAttribute("data-active", i);
      var box = bps[i].getAttribute("data-box");
      if (box && box !== "phone") {
        var v = box.split(",");
        ["--fx", "--fy", "--fw", "--fh"].forEach(function (k, j) { bStage.style.setProperty(k, v[j]); });
      }
      bps.forEach(function (b, j) { b.classList.toggle("is-active", j === i); bBtns[j].setAttribute("aria-pressed", j === i ? "true" : "false"); });
      if (bNum) bNum.textContent = "0" + (i + 1);
      if (bRead) {
        bRead.classList.add("is-swapping"); clearTimeout(bTimer);
        bTimer = setTimeout(function () { bNote.textContent = bps[i].getAttribute("data-note"); bRead.classList.remove("is-swapping"); }, reduced ? 0 : 200);
      }
    }
    cleanups.push(function () { clearTimeout(bTimer); });
    setBp(0);
    bBtns.forEach(function (btn, i) { on(btn, "click", function () { setBp(i); }); });
    if (reduced) bps.forEach(function (b) { b.classList.add("is-seen"); });
    onScroll(function () {
      var r = build.getBoundingClientRect(), h = vh();
      if (!visible(r, h)) return;
      var idx;
      if (phoneMQ.matches) {
        idx = 0;
        bps.forEach(function (b, j) { var t = b.getBoundingClientRect().top; if (t < h * 0.9) b.classList.add("is-seen"); if (t < h * 0.62) idx = j; });
      } else {
        if (reduced) return;
        idx = Math.floor(clamp((h * 0.62 - r.top) / (r.height * 0.8), 0, 0.9999) * bps.length);
      }
      /* scroll only takes over when its own position changes, so a chosen principle stays put */
      if (idx !== bScroll) { bScroll = idx; setBp(idx); }
    });
  }

  /* ===================================================================
     10. Responsive showcase: one live storefront in three devices.
        Pinned (>=1001 x 680): laptop first, tablet and phone enter, the
        readout follows. Smaller screens: static or vertical sequence.
     =================================================================== */
  var resp = $("[data-swd-responsive]");
  var devicesEl = $("[data-swd-devices]");
  if (resp && devicesEl) {
    var pin = $(".swd-responsive__pin", resp);
    var readPx = $("[data-swd-readout]", resp), readName = $("[data-swd-readout-name]", resp);
    var devs = {};
    $$(".swd-device", devicesEl).forEach(function (d) {
      var screen = $(".swd-device__screen", d), sf = $(".swd-sf", screen);
      var vw = parseFloat(screen.getAttribute("data-vw")) || 1440;
      if (sf) sf.style.width = vw + "px";
      devs[d.getAttribute("data-device")] = { el: d, screen: screen, sf: sf, vw: vw, k: 1, travel: 0 };
    });
    function measureDevices() {
      Object.keys(devs).forEach(function (key) {
        var d = devs[key]; if (!d.sf) return;
        d.k = d.screen.clientWidth / d.vw;
        d.travel = Math.max(0, d.sf.offsetHeight * d.k - d.screen.clientHeight);
      });
      requestTick();
    }
    if ("ResizeObserver" in window) {
      var devRO = new ResizeObserver(measureDevices);
      Object.keys(devs).forEach(function (k) { devRO.observe(devs[k].screen); });
      cleanups.push(function () { devRO.disconnect(); });
    }
    on(window, "load", measureDevices);
    measureDevices();
    var phases = [["1440", "Desktop"], ["820", "Tablet"], ["390", "Mobile"]], phase = -1;
    onScroll(function () {
      var r = resp.getBoundingClientRect(), h = vh();
      if (!visible(r, h, 100)) return;
      var pinned = pin && window.getComputedStyle(pin).position === "sticky" && !reduced;
      var stacked = phoneMQ.matches;
      var p = pinned ? clamp(-r.top / (r.height - h), 0, 1) : 1;
      var lap = ease(seg(p, 0, 0.22)), tab = ease(seg(p, 0.2, 0.5)), ph = ease(seg(p, 0.42, 0.72));
      var sync = pinned ? seg(p, 0.72, 1) : (reduced ? 0 : clamp((h * 0.5 - r.top) / r.height, 0, 1));
      Object.keys(devs).forEach(function (key) {
        var d = devs[key]; if (!d.sf) return;
        var dr = stacked ? d.el.getBoundingClientRect() : r;
        var s = stacked ? (reduced ? 0 : seg(through(dr, h), 0.3, 0.9)) : sync;
        d.sf.style.transform = "translate3d(0," + (-d.travel * s * 0.45).toFixed(1) + "px,0) scale(" + d.k.toFixed(5) + ")";
      });
      if (stacked || !pinned) {
        Object.keys(devs).forEach(function (k) { devs[k].el.style.transform = ""; devs[k].el.style.opacity = ""; });
        return;
      }
      devs.laptop.el.style.transform = "translate3d(0," + ((1 - lap) * 4).toFixed(2) + "%,0) scale(" + (1.08 - 0.08 * lap).toFixed(4) + ")";
      devs.tablet.el.style.transform = "translate3d(" + ((1 - tab) * -30).toFixed(2) + "%," + ((1 - tab) * 6).toFixed(2) + "%,0)";
      devs.tablet.el.style.opacity = tab.toFixed(3);
      devs.phone.el.style.transform = "translate3d(" + ((1 - ph) * 60).toFixed(2) + "%," + ((1 - ph) * 14).toFixed(2) + "%,0)";
      devs.phone.el.style.opacity = ph.toFixed(3);
      var ph2 = p < 0.36 ? 0 : p < 0.6 ? 1 : 2;
      if (ph2 !== phase && readPx) { phase = ph2; readPx.textContent = phases[ph2][0]; readName.textContent = phases[ph2][1]; }
    });
  }

  /* ===================================================================
     11. Our approach: a project journey. Pinned (desktop): page scroll
         fills a horizontal track; the active milestone's copy and visual
         sit beneath it; milestones are buttons that scroll to their stage.
         Otherwise: a vertical track; each stage is revealed and lit at
         the reading line.
     =================================================================== */
  var proc = $("[data-swd-process]");
  if (proc) {
    var jPin = $(".swd-journey__pin", proc), tl = $("[data-swd-timeline]", proc), stages = $$(".swd-stage", proc);
    var sMarks = stages.map(function (s) { return $(".swd-stage__marker", s); }), sCount = $("[data-swd-stage-count]", proc), stageCur = -1;
    function jPinned() { return window.getComputedStyle(jPin).position === "sticky"; }
    function setStage(i) {
      if (i === stageCur) return; stageCur = i;
      stages.forEach(function (s, j) { s.classList.toggle("is-active", j === i); s.classList.toggle("is-done", j < i); });
      sMarks.forEach(function (m, j) { if (j === i) m.setAttribute("aria-current", "step"); else m.removeAttribute("aria-current"); });
      if (sCount) sCount.textContent = "0" + (i + 1);
    }
    sMarks.forEach(function (m, i) {
      on(m, "click", function () {
        if (!jPinned()) return;
        var top = proc.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: top + (i + 0.5) / stages.length * (proc.offsetHeight - vh()), behavior: reduced ? "auto" : "smooth" });
      });
    });
    onScroll(function () {
      var h = vh(), r = proc.getBoundingClientRect(), n = stages.length;
      if (!visible(r, h)) return;
      if (jPinned()) {
        var p = clamp(-r.top / Math.max(1, r.height - h), 0, 0.9999);
        tl.style.setProperty("--swd-progress", clamp((p * n - 0.5) / (n - 1), 0, 1).toFixed(4));
        setStage(Math.floor(p * n));
        return;
      }
      var tr = tl.getBoundingClientRect();
      tl.style.setProperty("--swd-progress", (reduced ? 1 : clamp((h * 0.6 - tr.top) / tr.height, 0, 1)).toFixed(4));
      var cur = 0;
      stages.forEach(function (s, j) { var b = s.getBoundingClientRect(); if (b.top < h * 0.6) cur = j; s.classList.toggle("is-seen", reduced || b.top < h * 0.86); });
      setStage(cur);
    });
  }

  /* ===================================================================
     12. Principles: the visual opens from a cropped frame to full bleed;
         the four principles draw their rule and appear in sequence.
     =================================================================== */
  var openers = $$("[data-swd-open]");
  var prList = $("[data-swd-principles]");
  if (openers.length || prList) {
    var prs = prList ? $$(".swd-principle", prList) : [];
    if (reduced) prs.forEach(function (el) { el.classList.add("is-in"); });
    onScroll(function () {
      var h = vh();
      openers.forEach(function (el) {
        var r = el.getBoundingClientRect(); if (!visible(r, h)) return;
        el.style.setProperty("--swd-open", reduced ? "1" : ease(clamp((h - r.top) / (h * 0.85), 0, 1)).toFixed(4));
      });
      if (prList && !reduced) {
        var lr = prList.getBoundingClientRect(); if (!visible(lr, h)) return;
        var p = clamp((h * 0.92 - lr.top) / (h * 0.55), 0, 1);
        prs.forEach(function (el, i) {
          var q = seg(p, i * 0.14, i * 0.14 + 0.5);
          el.style.setProperty("--swd-r", q.toFixed(4));
          if (q > 0.35) el.classList.add("is-in");
        });
      }
    });
  }

  /* ===================================================================
     13. Under the hood: the code layers slide out of the storefront as
         the composition crosses the screen (desktop). Below 1001px the
         layers are a sequence revealed one by one (module 2).
     =================================================================== */
  var layers = $("[data-swd-layers]");
  if (layers) {
    var layMQ = desktopMQ;
    onScroll(function () {
      var r = layers.getBoundingClientRect(), h = vh();
      if (!visible(r, h)) return;
      if (!layMQ.matches || reduced) { layers.style.removeProperty("--swd-explode"); return; }
      layers.style.setProperty("--swd-explode", ease(seg(through(r, h), 0.12, 0.5)).toFixed(4));
    });
  }

  /* ===================================================================
     14. Commerce ecosystem. Desktop: the store appears, its ports and the
         two buses draw, then each system connects in turn; the latest is
         highlighted (a pulse travels along its line). <=900px: a vertical
         spine fills, and each system lights up at the reading line.
     =================================================================== */
  var eco = $("[data-swd-eco]");
  if (eco) {
    var ecoNodes = $$(".swd-eco__node", eco), ecoHub = $(".swd-eco__hub", eco), ecoMQ = mq("(max-width: 900px)"), ecoActive = -2;
    function setEcoActive(i) { if (i === ecoActive) return; ecoActive = i; ecoNodes.forEach(function (n, j) { n.classList.toggle("is-active", j === i); }); }
    onScroll(function () {
      var r = eco.getBoundingClientRect(), h = vh();
      if (!visible(r, h)) return;
      var last = -1;
      if (ecoMQ.matches) {
        var hb = ecoHub.getBoundingClientRect();
        eco.classList.toggle("is-hub", reduced || hb.top < h * 0.92);
        var spineTop = hb.bottom + 4, spineH = Math.max(1, r.bottom - 8 - spineTop);
        eco.style.setProperty("--swd-spine-top", (spineTop - r.top).toFixed(0) + "px");
        eco.style.setProperty("--swd-eco-p", (reduced ? 1 : clamp((h * 0.7 - spineTop) / spineH, 0, 1)).toFixed(4));
        ecoNodes.forEach(function (n, i) { var on_ = reduced || n.getBoundingClientRect().top < h * 0.7; n.classList.toggle("is-on", on_); if (on_) last = i; });
        setEcoActive(last);
        return;
      }
      var p = reduced ? 1 : clamp((h * 0.85 - r.top) / (r.height * 0.95), 0, 1);
      eco.classList.toggle("is-hub", p > 0.001);
      eco.style.setProperty("--swd-port", seg(p, 0.03, 0.12).toFixed(4));
      eco.style.setProperty("--swd-bus", ease(seg(p, 0.12, 0.26)).toFixed(4));
      ecoNodes.forEach(function (n, i) { var on_ = p >= 0.26 + i * 0.1; n.classList.toggle("is-on", on_); if (on_) last = i; });
      setEcoActive(last);
    });
  }

  /* ===================================================================
     15. Counters
     =================================================================== */
  var counters = $$("[data-swd-count]");
  var rafIds = [];
  function runCounter(el) {
    var to = parseFloat(el.getAttribute("data-swd-count")) || 0, suf = el.getAttribute("data-swd-suffix") || "";
    var start = null, dur = 1800;
    function frame(ts) {
      if (start === null) start = ts;
      var t = clamp((ts - start) / dur, 0, 1);
      el.textContent = Math.round(to * (1 - Math.pow(1 - t, 4))) + suf;
      if (t < 1) rafIds.push(window.requestAnimationFrame(frame));
    }
    rafIds.push(window.requestAnimationFrame(frame));
  }
  if (!reduced && hasIO && counters.length) {
    counters.forEach(function (el) { el.setAttribute("aria-label", el.textContent); el.textContent = "0" + (el.getAttribute("data-swd-suffix") || ""); });
    var countIO = observe(new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { runCounter(e.target); countIO.unobserve(e.target); } });
    }, { threshold: 0.5 }));
    counters.forEach(function (el) { countIO.observe(el); });
  }
  cleanups.push(function () { rafIds.forEach(function (id) { window.cancelAnimationFrame(id); }); });

  /* ===================================================================
     16. Accordion (one open at a time, arrow keys)
     =================================================================== */
  $$("[data-swd-accordion]").forEach(function (acc) {
    var items = $$(".swd-accordion__item", acc), triggers = items.map(function (it) { return $(".swd-accordion__trigger", it); });
    items.forEach(function (it, i) {
      on(triggers[i], "click", function () {
        var open = triggers[i].getAttribute("aria-expanded") !== "true";
        items.forEach(function (o, j) { o.classList.remove("is-open"); triggers[j].setAttribute("aria-expanded", "false"); });
        if (open) { it.classList.add("is-open"); triggers[i].setAttribute("aria-expanded", "true"); }
      });
    });
    on(acc, "keydown", function (e) {
      var i = triggers.indexOf(document.activeElement); if (i < 0) return;
      var n = null;
      if (e.key === "ArrowDown") n = triggers[(i + 1) % triggers.length];
      if (e.key === "ArrowUp") n = triggers[(i - 1 + triggers.length) % triggers.length];
      if (e.key === "Home") n = triggers[0];
      if (e.key === "End") n = triggers[triggers.length - 1];
      if (n) { e.preventDefault(); n.focus(); }
    });
  });

  /* ===================================================================
     17. Videos: lazy source, play only while visible, pause control
     =================================================================== */
  var videos = $$("[data-swd-video]"), userPaused = {};
  videos.forEach(function (v, i) { v.muted = true; v.setAttribute("data-swd-vid", i); if (reduced) { v.removeAttribute("autoplay"); v.pause(); } });
  function loadVideo(v) { var src = v.getAttribute("data-src"); if (src && !v.getAttribute("src")) v.setAttribute("src", src); }
  function play(v) { if (reduced || userPaused[v.getAttribute("data-swd-vid")]) return; loadVideo(v); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  if (hasIO) {
    var vidIO = observe(new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) play(e.target); else e.target.pause(); });
    }, { rootMargin: "120px 0px" }));
    videos.forEach(function (v) { vidIO.observe(v); });
  } else videos.forEach(play);
  $$("[data-swd-video-toggle]").forEach(function (btn) {
    var v = document.getElementById(btn.getAttribute("aria-controls")) || btn.parentElement.querySelector("video");
    if (!v) return;
    var id = v.getAttribute("data-swd-vid");
    if (reduced) { userPaused[id] = true; btn.textContent = "Play video"; btn.setAttribute("aria-pressed", "true"); }
    on(btn, "click", function () {
      userPaused[id] = !userPaused[id];
      btn.setAttribute("aria-pressed", userPaused[id] ? "true" : "false");
      btn.textContent = userPaused[id] ? "Play video" : "Pause video";
      if (userPaused[id]) v.pause(); else { loadVideo(v); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    });
  });

  /* ===================================================================
     18. Closing statement: engaging the button "loads" the next page in
         the outlined window (its address changes; a line runs across the
         bar). Decorative only; the link itself is unchanged.
     =================================================================== */
  var win = $("[data-swd-window]");
  if (win) {
    var winUrl = $("[data-swd-url]", win), winCta = $(".swd-final__cta", win), winBase = winUrl ? winUrl.textContent : "";
    function winOn() { win.classList.add("is-engaged"); if (winUrl) winUrl.textContent = winBase + "/start-a-project"; }
    function winOff() { win.classList.remove("is-engaged"); if (winUrl) winUrl.textContent = winBase; }
    if (winCta) {
      on(winCta, "pointerenter", winOn); on(winCta, "pointerleave", winOff);
      on(winCta, "focus", winOn); on(winCta, "blur", winOff);
      on(winCta, "touchstart", winOn, { passive: true });
    }
  }

  /* ---------- start ---------- */
  requestTick();
  on(window, "load", function () { markLines(); requestTick(); });

  window.SWDServicePage = {
    refresh: function () { markLines(); window.dispatchEvent(new Event("resize")); requestTick(); },
    destroy: function () {
      cleanups.forEach(function (fn) { try { fn(); } catch (e) {} });
      cleanups = []; scrollFns = [];
      root.classList.remove("swd-js"); root.removeAttribute("data-swd-ready");
    }
  };
})();
