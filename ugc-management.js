/* =====================================================================
   UGC MANAGEMENT — behaviour
   Everything is looked up inside #ugc-page; nothing global is touched
   except passive scroll / pointer listeners.
   ===================================================================== */
(function () {
  "use strict";
  var root = document.getElementById("ugc-page");
  if (!root) return;

  var reduce = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  function $(sel) { return root.querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || root).querySelectorAll(sel)); }
  function byId(id) { return document.getElementById("ugc-" + id); }
  function quietPlay(v) { if (!v) return; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  var hasIO = "IntersectionObserver" in window;

  /* ---------- hero: immediate reveal ---------- */
  $$(".ugc-hero .ugc-rv, .ugc-hero .ugc-ml").forEach(function (el, i) {
    setTimeout(function () { el.classList.add("in"); }, reduce ? 0 : 60 * i);
  });
  var vwrap = byId("vwrap");
  if (vwrap) vwrap.classList.add("in");

  /* ---------- scroll progress ---------- */
  var prog = byId("prog"), ticking = false;
  function onScroll() {
    ticking = false;
    var h = document.documentElement.scrollHeight - innerHeight;
    if (prog) prog.style.width = (h > 0 ? (scrollY / h) * 100 : 0) + "%";
  }
  addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ---------- scroll reveal ---------- */
  var revealEls = $$(".ugc-rv, .ugc-ml, .ugc-num");
  if (hasIO && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- counters ---------- */
  function fmt(el, n) { return el.dataset.sep ? n.toLocaleString("en-IN") : String(n); }
  var counters = $$(".ugc-ct");
  function runCounter(el) {
    var to = +el.dataset.to, t0 = null;
    if (reduce) { el.textContent = fmt(el, to); return; }
    requestAnimationFrame(function tick(t) {
      if (!t0) t0 = t;
      var p = Math.min((t - t0) / 1600, 1);
      el.textContent = fmt(el, Math.round(to * (1 - Math.pow(1 - p, 4))));
      if (p < 1) requestAnimationFrame(tick);
    });
  }
  if (hasIO) {
    var cio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        cio.unobserve(e.target);
        runCounter(e.target);
      });
    }, { threshold: 0.3 });
    counters.forEach(function (el) { cio.observe(el); });
  } else {
    counters.forEach(function (el) { el.textContent = fmt(el, +el.dataset.to); });
  }

  /* ---------- hero video + tabs ---------- */
  var hvid = byId("hvid"), hsrc = byId("hsrc"), vcat = byId("vcat"), vttl = byId("vttl"),
    vplay = byId("vplay"), vmute = byId("vmute");
  function setPlayLabel() {
    if (!vplay || !hvid) return;
    vplay.textContent = hvid.paused ? "▶" : "❚❚";
    vplay.setAttribute("aria-label", hvid.paused ? "Play video" : "Pause video");
  }
  if (hvid) {
    if (reduce) { hvid.removeAttribute("autoplay"); hvid.pause(); } else { quietPlay(hvid); }
    hvid.addEventListener("play", setPlayLabel);
    hvid.addEventListener("pause", setPlayLabel);
    setPlayLabel();

    $$(".ugc-vtab").forEach(function (b) {
      b.setAttribute("aria-pressed", b.classList.contains("on") ? "true" : "false");
      b.addEventListener("click", function () {
        $$(".ugc-vtab").forEach(function (t) { t.classList.remove("on"); t.setAttribute("aria-pressed", "false"); });
        b.classList.add("on");
        b.setAttribute("aria-pressed", "true");
        vcat.textContent = b.dataset.cat;
        vttl.textContent = b.dataset.ttl;
        hvid.pause();
        hvid.poster = b.dataset.poster;
        hsrc.src = b.dataset.src;
        hvid.load();
        if (!reduce) quietPlay(hvid);
        setPlayLabel();
      });
    });
    if (vplay) vplay.addEventListener("click", function () {
      if (hvid.paused) quietPlay(hvid); else hvid.pause();
    });
    if (vmute) vmute.addEventListener("click", function () {
      hvid.muted = !hvid.muted;
      vmute.textContent = hvid.muted ? "♪" : "✕";
      vmute.setAttribute("aria-label", hvid.muted ? "Turn sound on" : "Turn sound off");
    });
  }

  /* ---------- ticker strip ---------- */
  var items = [
    { t: "14-day delivery cycle", n: "CADENCE", img: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=120&q=70" },
    { t: "Native creator roster", n: "CASTING", img: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=120&q=70" },
    { t: "Whitelisted ad rights", n: "LICENSING", img: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=120&q=70" },
    { t: "Raw files + cut assets", n: "DELIVERY", img: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=120&q=70" },
    { t: "Ad account read-back", n: "DATA", img: "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=120&q=70" }
  ];
  function makeChips(copies) {
    var buf = "";
    for (var k = 0; k < copies; k++) {
      items.forEach(function (x) {
        buf += '<div class="ugc-chip"' + (k ? ' aria-hidden="true"' : "") + '><span class="ugc-th"><img src="' + x.img +
          '" alt="" loading="lazy" decoding="async"></span><span class="ugc-t">' + x.t + '</span><span class="ugc-n">' + x.n + "</span></div>";
      });
    }
    return buf;
  }
  var sr1 = byId("sr1"), sr2 = byId("sr2");
  if (sr1 && sr2) {
    /* an even number of copies keeps the -50% loop seamless */
    sr1.innerHTML = makeChips(reduce ? 1 : 4);
    sr2.innerHTML = makeChips(reduce ? 1 : 4);
    if (reduce) sr2.setAttribute("aria-hidden", "true");
  }

  /* ---------- 01 scope tabs ---------- */
  var sitems = $$(".ugc-sitem"), sps = $$(".ugc-sp");
  function setScope(idx) {
    sitems.forEach(function (b, i) { var on = i === idx; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    sps.forEach(function (p, i) { var on = i === idx; p.classList.toggle("on", on); p.setAttribute("aria-hidden", on ? "false" : "true"); });
  }
  sitems.forEach(function (btn) {
    btn.addEventListener("click", function () { setScope(+btn.dataset.i); });
  });
  if (sitems.length) setScope(Math.max(0, sitems.findIndex(function (b) { return b.classList.contains("on"); })));

  /* ---------- 02 cadence tracker ---------- */
  var crows = $$(".ugc-crow"), dialno = byId("dialno"), dialpg = byId("dialpg"),
    dialside = byId("dialside"), dialtxt = byId("dialtxt"), dticks = $$(".ugc-dial-tick");
  var C = 263.9, cadCur = -1;
  function updateCad(i) {
    if (i === cadCur) return;
    cadCur = i;
    crows.forEach(function (r, idx) { r.classList.toggle("on", idx === i); });
    dticks.forEach(function (t, idx) { t.classList.toggle("on", idx <= i); });
    if (dialno) dialno.textContent = "0" + (i + 1);
    if (dialpg) dialpg.style.strokeDashoffset = C - (C * (i + 1)) / 4;
    var cur = crows[i];
    if (cur && dialside && dialtxt) { dialside.textContent = cur.dataset.side; dialtxt.textContent = cur.dataset.txt; }
  }
  if (crows.length) {
    updateCad(0);
    if (hasIO) {
      /* the row crossing the middle band of the screen is the active week,
         whatever the row's height */
      var cadIo = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) updateCad(+e.target.dataset.i); });
      }, { rootMargin: "-45% 0px -45% 0px", threshold: 0 });
      crows.forEach(function (r) { cadIo.observe(r); });
    }
    crows.forEach(function (r) { r.addEventListener("click", function () { updateCad(+r.dataset.i); }); });
  }

  /* ---------- 04 work rail ---------- */
  var reelsData = [
    { cat: "Footwear", brand: "Ninobello", plat: "Meta / Instagram", t: "UGC Ad Campaign", vid: "https://cdn.shopify.com/videos/c/o/v/d8686803a5034f6aabd807bb98359acb.mp4", poster: "https://cdn.shopify.com/s/files/1/0522/6178/1673/files/Ninobello-poster.jpg" },
    { cat: "Apparel", brand: "Udd Studio", plat: "Meta / Instagram", t: "Collection Showcase", vid: "https://cdn.shopify.com/videos/c/o/v/2020506566e8473db92afea0a2701ce0.mp4", poster: "https://cdn.shopify.com/s/files/1/0522/6178/1673/files/Udd-poster.jpg" },
    { cat: "Health and Wellness", brand: "Nutrealis Wellness", plat: "Meta / Instagram", t: "Wellness Campaign 01", vid: "https://cdn.shopify.com/videos/c/o/v/96f06518b36c447487a6d4df35d118c1.mp4", poster: "https://cdn.shopify.com/s/files/1/0522/6178/1673/files/Ninobello-poster.jpg" },
    { cat: "Health and Wellness", brand: "Nutrealis Wellness", plat: "Meta / Instagram", t: "Wellness Campaign 02", vid: "https://cdn.shopify.com/videos/c/o/v/14de874fdfd84998af3ce2f49a85d4ba.mp4", poster: "https://cdn.shopify.com/s/files/1/0522/6178/1673/files/Nutrealis2.jpg" },
    { cat: "Health and Wellness", brand: "Nutrealis Wellness", plat: "Meta / Instagram", t: "Wellness Campaign 03", vid: "https://cdn.shopify.com/videos/c/o/v/0c7cb4136c4d456b8bdbc904e0a8c82b.mp4", poster: "https://cdn.shopify.com/s/files/1/0522/6178/1673/files/Nutrealis3.jpg" },
    { cat: "Health and Wellness", brand: "Nutrealis Wellness", plat: "Meta / Instagram", t: "Wellness Campaign 04", vid: "https://cdn.shopify.com/videos/c/o/v/9c51fd211c664528bb94f9a3da4f98c6.mp4", poster: "https://cdn.shopify.com/s/files/1/0522/6178/1673/files/Nutrealis4.jpg" },
    { cat: "Jewellery", brand: "Esme Crystals", plat: "Meta / Instagram", t: "Product Unboxing & Style", vid: "https://cdn.shopify.com/videos/c/o/v/3c980e0f8209498b90f5a0b4b872757a.mp4", poster: "https://cdn.shopify.com/s/files/1/0522/6178/1673/files/Esme-poster.jpg" },
    { cat: "Apparel", brand: "Sila Atelier", plat: "Meta / Instagram", t: "Lookbook Reel 01", vid: "https://cdn.shopify.com/videos/c/o/v/d86688f7fdee44928a073ac8bb7ea70f.mp4", poster: "https://cdn.shopify.com/s/files/1/0522/6178/1673/files/Sila.jpg" },
    { cat: "Apparel", brand: "Sila Atelier", plat: "Meta / Instagram", t: "Lookbook Reel 02", vid: "https://cdn.shopify.com/videos/c/o/v/70855ec6c78746fea86e7f1064079cd2.mp4", poster: "https://cdn.shopify.com/s/files/1/0522/6178/1673/files/Sila2.jpg" },
    { cat: "Health and Wellness", brand: "Ambic Wellness", plat: "Meta / Instagram", t: "Product Overview 01", vid: "https://cdn.shopify.com/videos/c/o/v/367c899e9503486bb003af718a44223c.mp4", poster: "https://cdn.shopify.com/s/files/1/0522/6178/1673/files/Ambic.jpg" },
    { cat: "Health and Wellness", brand: "Ambic Wellness", plat: "Meta / Instagram", t: "Product Overview 02", vid: "https://cdn.shopify.com/videos/c/o/v/d3d280841bac4f3c8b8eaa47f50aae51.mp4", poster: "https://cdn.shopify.com/s/files/1/0522/6178/1673/files/Ambic2.jpg" }
  ];
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }

  var railmove = byId("railmove"), rail = byId("rail");
  if (railmove && rail) {
    var rhtml = "", copies = reduce ? 1 : 2;
    for (var r = 0; r < copies; r++) {
      reelsData.forEach(function (item) {
        rhtml += '<a href="#ugc-contact" class="ugc-reel" draggable="false"' + (r ? ' aria-hidden="true" tabindex="-1"' : "") + ">" +
          '<video muted loop playsinline preload="' + (reduce ? "none" : "metadata") + '" poster="' + esc(item.poster) + '"><source src="' + esc(item.vid) + '" type="video/mp4"></video>' +
          '<div class="ugc-veil"></div>' +
          '<div class="ugc-top"><span class="ugc-plat">' + esc(item.plat) + '</span><span class="ugc-kpi">UGC</span></div>' +
          '<div class="ugc-bot"><div class="ugc-cat">' + esc(item.cat) + '</div><div class="ugc-t">' + esc(item.t) + '</div><div class="ugc-m">' + esc(item.brand) + "</div></div>" +
          "</a>";
      });
    }
    railmove.innerHTML = rhtml;
    var reels = $$(".ugc-reel", railmove);

    /* play reels only while the rail is on screen */
    if (!reduce) {
      if (hasIO) {
        new IntersectionObserver(function (es) {
          es.forEach(function (e) {
            reels.forEach(function (a) { var v = a.querySelector("video"); if (e.isIntersecting) quietPlay(v); else v.pause(); });
          });
        }, { threshold: 0.05 }).observe(rail);
      } else {
        reels.forEach(function (a) { quietPlay(a.querySelector("video")); });
      }
    }

    var rpos = 0, rprev = byId("rprev"), rnext = byId("rnext");
    function stepSize() { return reels[0] ? reels[0].getBoundingClientRect().width + parseFloat(getComputedStyle(railmove).columnGap || 0) : 260; }

    if (reduce) {
      /* no transform loop: the rail is a plain horizontal scroller */
      if (rnext) rnext.addEventListener("click", function () { rail.scrollBy({ left: stepSize(), behavior: "auto" }); });
      if (rprev) rprev.addEventListener("click", function () { rail.scrollBy({ left: -stepSize(), behavior: "auto" }); });
    } else {
      var half = function () { return railmove.scrollWidth / 2; };
      /* wrap into (-half, 0] so the doubled list loops without a visible jump */
      var wrap = function (p) { var h = half(); if (!h) return 0; p = p % h; if (p > 0) p -= h; return p; };
      var setRail = function (p, animate) {
        if (!animate) railmove.classList.add("ugc-drag");
        rpos = p;
        railmove.style.transform = "translate3d(" + rpos + "px,0,0)";
        if (!animate) { void railmove.offsetWidth; railmove.classList.remove("ugc-drag"); }
      };
      var go = function (delta) {
        /* jump to the equivalent wrapped spot first, then glide */
        setRail(wrap(rpos), false);
        var target = rpos + delta;
        if (target > 0) { setRail(rpos - half(), false); target -= half(); }
        if (target < -half()) { setRail(rpos + half(), false); target += half(); }
        setRail(target, true);
      };
      if (rnext) rnext.addEventListener("click", function () { go(-stepSize()); });
      if (rprev) rprev.addEventListener("click", function () { go(stepSize()); });

      var startX = 0, startPos = 0, dragging = false, moved = false;
      rail.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        dragging = true; moved = false; startX = e.clientX; startPos = wrap(rpos);
        railmove.classList.add("ugc-drag");
      });
      addEventListener("pointermove", function (e) {
        if (!dragging) return;
        var dx = e.clientX - startX;
        if (!moved && Math.abs(dx) > 6) { moved = true; rail.classList.add("ugc-grabbing"); }
        if (moved) { rpos = wrap(startPos + dx); railmove.style.transform = "translate3d(" + rpos + "px,0,0)"; }
      }, { passive: true });
      var endDrag = function () {
        if (!dragging) return;
        dragging = false;
        rail.classList.remove("ugc-grabbing");
        railmove.classList.remove("ugc-drag");
      };
      addEventListener("pointerup", endDrag);
      addEventListener("pointercancel", endDrag);
      /* a drag is not a click */
      reels.forEach(function (a) { a.addEventListener("click", function (e) { if (moved) { e.preventDefault(); moved = false; } }); });
    }
  }

  /* ---------- 05 client testimonials ---------- */
  var vcmove = byId("vcmove"), vcview = byId("vcview"), vcprev = byId("vcprev"), vcnext = byId("vcnext"),
    vccount = byId("vccount"), segs = $$(".ugc-vc-seg"), vts = $$(".ugc-vt");
  var cidx = 0, total = vts.length;
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function maxIdx() {
    /* stop once the last card is fully in view */
    if (!vcview || !vts.length) return Math.max(0, total - 1);
    var step = cardStep(), visible = Math.max(1, Math.floor((vcview.clientWidth - parseFloat(getComputedStyle(vcview).paddingLeft) * 2 + parseFloat(getComputedStyle(vcmove).columnGap || 0)) / step));
    return Math.max(0, total - visible);
  }
  function cardStep() { return vts[0].getBoundingClientRect().width + parseFloat(getComputedStyle(vcmove).columnGap || 18); }
  function updateVc() {
    if (!vcmove || !vts.length) return;
    var m = maxIdx();
    if (cidx > m) cidx = m;
    vcmove.style.transform = "translate3d(-" + cidx * cardStep() + "px,0,0)";
    if (vccount) vccount.textContent = pad2(cidx + 1) + " / " + pad2(total);
    segs.forEach(function (s, i) { s.classList.toggle("on", i === cidx); });
    if (vcprev) vcprev.disabled = cidx === 0;
    if (vcnext) vcnext.disabled = cidx >= m;
  }
  if (vcprev) vcprev.addEventListener("click", function () { if (cidx > 0) { cidx--; updateVc(); } });
  if (vcnext) vcnext.addEventListener("click", function () { if (cidx < maxIdx()) { cidx++; updateVc(); } });
  addEventListener("resize", function () { updateVc(); });

  var tStartX = 0, tDragging = false, tMoved = false;
  if (vcview) {
    vcview.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      tDragging = true; tMoved = false; tStartX = e.clientX;
    });
    addEventListener("pointermove", function (e) {
      if (tDragging && Math.abs(e.clientX - tStartX) > 6) tMoved = true;
    }, { passive: true });
    var tEnd = function (e) {
      if (!tDragging) return;
      tDragging = false;
      var diff = e.clientX - tStartX;
      if (Math.abs(diff) > 40) {
        if (diff < 0 && cidx < maxIdx()) cidx++;
        else if (diff > 0 && cidx > 0) cidx--;
        updateVc();
      }
    };
    addEventListener("pointerup", tEnd);
    addEventListener("pointercancel", function () { tDragging = false; });
  }

  vts.forEach(function (vt) {
    var vid = vt.querySelector("video"), btnS = vt.querySelector(".ugc-vt-sound"), line = vt.querySelector(".ugc-vt-line i");
    vt.addEventListener("click", function (e) {
      if (tMoved) { tMoved = false; return; }
      if (e.target.closest(".ugc-vt-sound")) return;
      var isPlaying = vt.classList.contains("playing");
      vts.forEach(function (o) {
        o.classList.remove("playing");
        var ov = o.querySelector("video");
        if (ov) { ov.pause(); try { ov.currentTime = 0; } catch (err) {} }
        var os = o.querySelector(".ugc-vt-sound");
        if (os) { os.textContent = "♪"; os.setAttribute("aria-label", "Mute"); }
      });
      if (!isPlaying && vid) {
        vt.classList.add("playing");
        vid.muted = false;
        if (btnS) { btnS.textContent = "✕"; btnS.setAttribute("aria-label", "Mute"); }
        quietPlay(vid);
      }
    });
    if (btnS && vid) {
      btnS.addEventListener("click", function (e) {
        e.stopPropagation();
        vid.muted = !vid.muted;
        btnS.textContent = vid.muted ? "♪" : "✕";
        btnS.setAttribute("aria-label", vid.muted ? "Unmute" : "Mute");
      });
    }
    if (vid && line) {
      vid.addEventListener("timeupdate", function () {
        if (vid.duration) line.style.width = (vid.currentTime / vid.duration) * 100 + "%";
      });
    }
  });
  updateVc();

  /* ---------- 07 FAQ ---------- */
  $$(".ugc-fq").forEach(function (fq, i) {
    var btn = fq.querySelector(".ugc-fq-q"), ans = fq.querySelector(".ugc-fq-a");
    if (!btn || !ans) return;
    ans.id = ans.id || "ugc-fq-a-" + (i + 1);
    btn.setAttribute("aria-controls", ans.id);
    ans.addEventListener("transitionend", function (e) {
      if (e.propertyName === "height" && fq.classList.contains("open")) ans.style.height = "auto";
    });
    btn.addEventListener("click", function () {
      var open = !fq.classList.contains("open");
      if (open) {
        fq.classList.add("open");
        ans.style.height = ans.scrollHeight + "px";
        if (reduce) ans.style.height = "auto";
      } else {
        ans.style.height = ans.scrollHeight + "px";
        void ans.offsetHeight;
        fq.classList.remove("open");
        ans.style.height = "0px";
      }
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  });
})();
