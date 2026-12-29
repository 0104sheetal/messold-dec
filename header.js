/* =====================================================================
   MESSOLD GLOBAL HEADER — header.js
   The whole header lives in this one file: markup, styles and behaviour.

   ADD TO EVERY PAGE (one line, just after <body>):
     <script src="/components/header.js" data-page="home" defer></script>

   data-page is optional and marks the current page in the menu. Values:
     home, work, website-development, performance-marketing, ugc-management,
     parallels, gocollab, about, careers, contact
   Without it, the current page is found by matching the link paths with the address.

   TO CHANGE A LINK OR LABEL: edit MARKUP below. TO CHANGE THE LOOK: edit STYLES.
   Every page picks the change up; nothing on the pages needs editing.
   Pages must leave ~76px free at the top (68px under 900px wide, 64px under 600px):
   the header is fixed over the page.
   ===================================================================== */
(function () {
  'use strict';
  if (window.MSHeader) return; // included twice: the first copy owns the header

  var SCRIPT = document.currentScript;
  var BASE = (SCRIPT && SCRIPT.src) || window.location.href;
  var api = { ready: false };
  window.MSHeader = api;

  /* ================================================================ MARKUP (links and labels) */
  var MARKUP = `
<header class="ms-header" data-ms-header-root>
  <svg class="ms-header__defs" width="0" height="0" aria-hidden="true" focusable="false">
    <!-- the logo file is white on a black square; this turns its black into transparency so it sits cleanly on any dark surface -->
    <filter id="ms-header-logo-alpha" color-interpolation-filters="sRGB">
      <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.2126 0.7152 0.0722 0 0"/>
    </filter>
  </svg>

  <div class="ms-header__bar">
    <a class="ms-header__logo" href="/" target="_blank" data-ms-key="home" aria-label="Messold Technologies, home">
      <span class="ms-header__logo-crop">
        <img src="https://cdn.shopify.com/s/files/1/0522/6178/1673/files/messold-logo-black.png" alt="Messold Technologies" width="4500" height="1445" decoding="async">
      </span>
    </a>

    <div class="ms-header__actions">
      <!-- contact call-to-action: long label on wide screens, short on phones (hidden on the contact page) -->
      <!--<a class="ms-interaction-btn-split ms-interaction-btn-split--sm ms-header__cta ms-header__cta--long" href="/contact.html" data-ms-header-cta style="--ms-ix-fg: #f3f1ec; --ms-ix-bg: #0d0d0c">Book a Consultation</a>
      <a class="ms-interaction-btn-split ms-interaction-btn-split--sm ms-header__cta ms-header__cta--short" href="/contact.html" data-ms-header-cta style="--ms-ix-fg: #f3f1ec; --ms-ix-bg: #0d0d0c">Contact Us</a>-->
    <button class="ms-header__trigger" type="button" aria-expanded="false" aria-controls="ms-menu" aria-label="Open menu" data-ms-trigger>
      <span class="ms-header__word" aria-hidden="true">
        <span class="ms-header__word-in"><span>Menu</span><span>Close</span></span>
      </span>
      <span class="ms-header__lines" aria-hidden="true"><span class="ms-header__line ms-header__line--a"></span><span class="ms-header__line ms-header__line--b"></span></span>
    </button>
    </div>
  </div>

  <div class="ms-menu" id="ms-menu" role="dialog" aria-modal="true" aria-label="Site menu" hidden data-ms-menu>
    <div class="ms-menu__curtain ms-menu__curtain--a" aria-hidden="true"></div>
    <div class="ms-menu__curtain ms-menu__curtain--b" aria-hidden="true"></div>
    <div class="ms-menu__atmos" aria-hidden="true"></div>

    <div class="ms-menu__layout">
      <nav class="ms-nav" aria-label="Main">
        <ol class="ms-nav__list">
          <li class="ms-nav__item" style="--ms-i:0">
            <span class="ms-nav__num" aria-hidden="true">01</span>
            <a class="ms-nav__link" href="/" data-ms-key="home" target="_blank"><span class="ms-nav__mask"><span class="ms-nav__text">Home</span></span></a>
          </li>
          <li class="ms-nav__item" style="--ms-i:1">
            <span class="ms-nav__num" aria-hidden="true">02</span>
            <a class="ms-nav__link" href="/work.html" data-ms-key="work" target="_blank"><span class="ms-nav__mask"><span class="ms-nav__text">Our Work</span></span></a>
          </li>
          <li class="ms-nav__item ms-nav__item--group" style="--ms-i:2">
            <span class="ms-nav__num" aria-hidden="true">03</span>
            <button class="ms-nav__link ms-nav__toggle" type="button" aria-expanded="false" aria-controls="ms-nav-services" data-ms-group>
              <span class="ms-nav__mask"><span class="ms-nav__text">Services</span></span>
              <span class="ms-nav__sign" aria-hidden="true"></span>
            </button>
            <div class="ms-nav__sub" id="ms-nav-services" data-ms-sub>
              <ul class="ms-nav__sub-list">
                <li class="ms-nav__sub-item" style="--ms-j:0"><a class="ms-nav__sub-link" href="/website-service.html" data-ms-key="website-development" target="_blank">Website Development</a></li>
                <li class="ms-nav__sub-item" style="--ms-j:1"><a class="ms-nav__sub-link" href="/performance-marketing.html" data-ms-key="performance-marketing" target="_blank">Performance Marketing</a></li>
                <li class="ms-nav__sub-item" style="--ms-j:2"><a class="ms-nav__sub-link" href="/ugc-management.html" data-ms-key="ugc-management" target="_blank">UGC Management</a></li>
              </ul>
            </div>
          </li>
          <li class="ms-nav__item ms-nav__item--group" style="--ms-i:3">
            <span class="ms-nav__num" aria-hidden="true">04</span>
            <button class="ms-nav__link ms-nav__toggle" type="button" aria-expanded="false" aria-controls="ms-nav-products" data-ms-group>
              <span class="ms-nav__mask"><span class="ms-nav__text">Products</span></span>
              <span class="ms-nav__sign" aria-hidden="true"></span>
            </button>
            <div class="ms-nav__sub" id="ms-nav-products" data-ms-sub>
              <ul class="ms-nav__sub-list">
                <li class="ms-nav__sub-item" style="--ms-j:0"><a class="ms-nav__sub-link" href="https://parallels.messold.com" data-ms-key="parallels" target="_blank">Parallels</a></li>
                <li class="ms-nav__sub-item" style="--ms-j:1"><a class="ms-nav__sub-link" href="https://www.gocollab.io/" data-ms-key="gocollab" target="_blank">GoCollab</a></li>
              </ul>
            </div>
          </li>
          <li class="ms-nav__item" style="--ms-i:4">
            <span class="ms-nav__num" aria-hidden="true">05</span>
            <a class="ms-nav__link" href="https://messold.notion.site/About-Us-08ba52ddd94544cfb3336057c6c6f471?pvs=4" data-ms-key="about" target="_blank"><span class="ms-nav__mask"><span class="ms-nav__text">About Us</span></span></a>
          </li>
          <li class="ms-nav__item" style="--ms-i:5">
            <span class="ms-nav__num" aria-hidden="true">06</span>
            <a class="ms-nav__link" href="/careers.html" data-ms-key="careers" target="_blank"><span class="ms-nav__mask"><span class="ms-nav__text">Careers</span></span></a>
          </li>
          <li class="ms-nav__item" style="--ms-i:6">
            <span class="ms-nav__num" aria-hidden="true">07</span>
            <a class="ms-nav__link" href="/contact.html" data-ms-key="contact" target="_blank"><span class="ms-nav__mask"><span class="ms-nav__text">Contact Us</span></span></a>
          </li>
        </ol>
      </nav>

      <aside class="ms-menu__side" aria-label="About Messold">
        <p class="ms-menu__id"><span class="ms-menu__dot" aria-hidden="true"></span>Messold Technologies — New Delhi</p>
        <p class="ms-menu__statement"><span>Digital experiences.</span> <span>Built to move brands.</span></p>
        <a class="ms-menu__contact" href="mailto:hello@messold.com">
          <span class="ms-menu__contact-label">Start a project</span>
          <span class="ms-menu__contact-value">hello@messold.com</span>
        </a>
        <div class="ms-menu__ctas ms-interaction-btn-row">
          <a class="ms-interaction-btn-split" href="/contact.html" style="--ms-ix-fg: #f3f1ec; --ms-ix-bg: #0d0d0c">Book a Consultation</a>
          <a class="ms-interaction-btn-split" href="/contact.html" style="--ms-ix-fg: #2a2a27; --ms-ix-bg: #f3f1ec">Get a Quote</a>
        </div>
      </aside>

      <div class="ms-menu__foot">
        <a class="ms-menu__foot-link" href="mailto:hello@messold.com">hello@messold.com</a>
        <a class="ms-menu__foot-link" href="https://in.linkedin.com/company/messold" rel="noopener" target="_blank">LinkedIn<span class="ms-menu__sr"> (opens in a new tab)</span></a>
        <a class="ms-menu__foot-link" href="https://www.instagram.com/messold_official/" rel="noopener" target="_blank">Instagram<span class="ms-menu__sr"> (opens in a new tab)</span></a>
        <p class="ms-menu__copy">© <span data-ms-year>2026</span> Messold Technologies</p>
      </div>
    </div>
  </div>
</header>
`;

  /* ================================================================ STYLES (font files are found relative to this script: ../assets/fonts/) */
  var STYLES = `
@font-face { font-family: "General Sans"; src: url("../assets/fonts/GeneralSans-Variable.woff2") format("woff2-variations"), url("../assets/fonts/GeneralSans-Variable.woff2") format("woff2"); font-weight: 200 700; font-style: normal; font-display: swap; }

/* the header is fixed, so the page never shifts when it arrives; it fades in instead of popping */
[data-ms-header] { display: contents; }
/* Big text weight follows the background: Light (300) on dark, 350 on light.
   General Sans Variable; small text stays 400. */
.ms-menu__statement,
.ms-nav__link { --ms-fw-display: 300; }
@keyframes ms-header-in { from { opacity: 0; } to { opacity: 1; } }
.ms-header { animation: ms-header-in 0.4s ease both; }

.ms-header {
  --font-editorial: "General Sans", "Geist", "Inter", -apple-system, sans-serif;
  --ms-ink: #0c0c0b;
  --ms-char: #1b1a17;
  --ms-fg: #f3f1ec;
  --ms-dim: rgba(243, 241, 236, 0.56);
  --ms-faint: rgba(243, 241, 236, 0.36);
  --ms-line: rgba(243, 241, 236, 0.12);
  --ms-amber: #e29a4f;
  --ms-violet: #8b7cf6;
  --ms-ease: cubic-bezier(0.76, 0, 0.24, 1);
  --ms-out: cubic-bezier(0.16, 1, 0.3, 1);
  --ms-h: 76px;
  --ms-logo-h: 40px;
  --ms-gutter: clamp(20px, 5vw, 64px);
  --ms-sbw: 0px; /* scrollbar width, set by header.js while the page scroll is locked */

  position: fixed; top: 0; left: 0; right: 0; z-index: 900;
  font-family: var(--font-editorial); font-size: 16px; font-weight: 400; line-height: 1.4; letter-spacing: normal;
  text-align: left; color: var(--ms-fg);
  -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; -webkit-tap-highlight-color: transparent;
}
.ms-header, .ms-header *, .ms-header *::before, .ms-header *::after { box-sizing: border-box; }
.ms-header p, .ms-header ol, .ms-header ul { margin: 0; padding: 0; }
.ms-header ol, .ms-header ul { list-style: none; }
.ms-header a { color: inherit; text-decoration: none; }
.ms-header button { margin: 0; padding: 0; border: 0; border-radius: 0; background: none; color: inherit; font: inherit; letter-spacing: inherit; text-transform: none; cursor: pointer; -webkit-appearance: none; appearance: none; }
.ms-header :focus { outline: none; }
.ms-header :focus-visible { outline: 1px solid var(--ms-amber); outline-offset: 4px; }
.ms-header__defs { position: absolute; width: 0; height: 0; overflow: hidden; }
.ms-menu__sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

/* ------------------------------------------------------------------ bar */
.ms-header__bar {
  position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 24px;
  height: var(--ms-h); padding: 0 calc(var(--ms-gutter) + var(--ms-sbw)) 0 var(--ms-gutter);
  transition: transform 0.55s var(--ms-out);
}
.ms-header__bar::before {
  content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  /* the bar's black lives here (not on <header>), so it slides away with the bar when the page scrolls down */
  background: linear-gradient(rgba(12, 12, 11, 0.8), rgba(12, 12, 11, 0.8)), #000; border-bottom: 1px solid var(--ms-line);
  -webkit-backdrop-filter: blur(16px) saturate(1.15); backdrop-filter: blur(16px) saturate(1.15);
  transition: opacity 0.4s ease;
}
/* page scrolled down: the bar slips away; any scroll up, focus or open menu brings it back */
.ms-header.is-hidden:not(.is-open):not(.is-closing) .ms-header__bar:not(:focus-within) { transform: translateY(-101%); }
/* menu open: the overlay is the surface, the bar's own panel steps aside */
.ms-header.is-open .ms-header__bar::before, .ms-header.is-closing .ms-header__bar::before { opacity: 0; transition-duration: 0.2s; }

.ms-header__actions { display: flex; align-items: center; gap: clamp(12px, 2vw, 28px); }
.ms-header .ms-header__cta { flex: none; }
/* page link styles must not recolour the contact buttons */
.ms-header .ms-interaction-btn-split { color: var(--_bg); background-color: var(--_fg); text-decoration: none; }
.ms-header .ms-header__cta--short { display: none; }
@media (max-width: 900px) {
  .ms-header .ms-header__cta--long { display: none; }
  .ms-header .ms-header__cta--short { display: inline-flex; height: 36px; padding: 0 14px; font-size: 11px; }
}
@media (max-width: 480px) {
  .ms-header__bar { gap: 10px; }
  .ms-header__actions { gap: 4px; }
  .ms-header .ms-header__cta--short { height: 34px; padding: 0 11px; font-size: 10.5px; letter-spacing: .1em; }
}
@media (max-width: 374px) { .ms-header .ms-header__cta--short { display: none; } }
/* menu open: the panel has its own contact buttons, so the bar's one steps aside */
.ms-header.is-open .ms-header__cta, .ms-header.is-closing .ms-header__cta { opacity: 0; pointer-events: none; }
.ms-header__cta { transition: opacity .3s ease, scale .15s ease; }
.ms-menu__ctas { margin-top: 28px; transition-delay: 0.9s !important; }
.ms-header__logo { display: inline-flex; align-items: center; min-height: 48px; flex: 0 0 auto; }
.ms-header__logo-crop { position: relative; display: block; height: var(--ms-logo-h); aspect-ratio: 4370 / 1155; overflow: hidden; }
/* the file is 4500x1445 with black margins; these crop to the drawn logo (4370x1155 at 65,94) without changing its proportions */
.ms-header__logo-crop img {
  position: absolute; left: -1.4874%; top: -8.1385%; display: block; width: 102.9748%; max-width: none; height: auto;
  filter: url("#ms-header-logo-alpha");
  transition: opacity 0.3s ease;
}
.ms-header__logo:hover img { opacity: 0.82; }

/* custom trigger: a word that rolls between MENU and CLOSE, and two unequal lines that cross into an X */
.ms-header .ms-header__trigger { position: relative; display: inline-flex; align-items: center; gap: 14px; min-width: 48px; min-height: 48px; margin-right: -10px; padding: 0 10px 0 14px;
  font-size: 12px; font-weight: 400; line-height: 1; letter-spacing: 0.18em; text-transform: uppercase; }
.ms-header__word { display: block; height: 1.2em; overflow: hidden; }
.ms-header__word-in { display: flex; flex-direction: column; transition: transform 0.6s var(--ms-ease); }
.ms-header__word-in > span { display: block; height: 1.2em; line-height: 1.2em; }
.ms-header__lines { position: relative; display: block; width: 30px; height: 14px; }
.ms-header__line { position: absolute; right: 0; height: 1.5px; border-radius: 1px; background: currentColor;
  transition: width 0.45s var(--ms-out), top 0.35s var(--ms-ease) 0.18s, transform 0.35s var(--ms-ease); }
.ms-header__line--a { top: 3px; width: 30px; }
.ms-header__line--b { top: 10px; width: 18px; }
@media (hover: hover) and (pointer: fine) {
  .ms-header__trigger:hover .ms-header__line--a { width: 18px; }
  .ms-header__trigger:hover .ms-header__line--b { width: 30px; }
}
.ms-header.is-open .ms-header__word-in { transform: translateY(-50%); }
.ms-header.is-open .ms-header__line { top: 6.25px; width: 24px; right: 3px; transition: width 0.3s var(--ms-out), top 0.3s var(--ms-ease), transform 0.4s var(--ms-ease) 0.24s; }
.ms-header.is-open .ms-header__line--a { transform: rotate(45deg); }
.ms-header.is-open .ms-header__line--b { transform: rotate(-45deg); }

/* ------------------------------------------------------------------ overlay */
.ms-menu { position: fixed; inset: 0; z-index: 1; overflow: hidden; height: 100vh; height: 100dvh; color: var(--ms-fg); }
.ms-menu[hidden] { display: none; }
.ms-menu__curtain { position: absolute; inset: 0; clip-path: inset(0 0 100% 0); will-change: clip-path; }
.ms-menu__curtain--a { background: var(--ms-char); transition: clip-path 0.7s var(--ms-ease); }
.ms-menu__curtain--b { background: var(--ms-ink); transition: clip-path 0.7s var(--ms-ease) 0.09s; }
.ms-header.is-open .ms-menu__curtain { clip-path: inset(0 0 0 0); }
.ms-menu__layout { clip-path: inset(0 0 100% 0); transition: clip-path 0.7s var(--ms-ease) 0.09s; }
.ms-header.is-open .ms-menu__layout { clip-path: inset(0 0 0 0); }

.ms-menu__layout {
  position: relative; z-index: 1; display: grid; height: 100%; overflow: hidden;
  grid-template-columns: minmax(0, 1.55fr) minmax(280px, 1fr); grid-template-rows: minmax(0, 1fr) auto;
  column-gap: clamp(40px, 6vw, 120px);
  padding: calc(var(--ms-h) + clamp(12px, 3vh, 40px)) calc(var(--ms-gutter) + var(--ms-sbw)) clamp(18px, 3vh, 30px) var(--ms-gutter);
}

/* primary navigation */
.ms-nav { grid-column: 1; grid-row: 1; display: flex; flex-direction: column; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }
.ms-nav::-webkit-scrollbar { display: none; }
.ms-nav__list { margin: auto 0 !important; padding: 6px 0 !important; }
.ms-nav__item { position: relative; display: grid; grid-template-columns: clamp(40px, 4.2vw, 64px) minmax(0, 1fr); align-items: start; }
.ms-nav__item::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 1px; background: var(--ms-line); transform: scaleX(0); transform-origin: 0 50%;
  transition: transform 0.9s var(--ms-out) calc(0.36s + var(--ms-i, 0) * 0.055s); }
.ms-nav__num { grid-column: 1; padding-top: clamp(14px, 2.1vh, 22px); font-size: 11px; line-height: 1; letter-spacing: 0.12em; font-variant-numeric: tabular-nums; color: var(--ms-faint);
  opacity: 0; transition: opacity 0.6s ease calc(0.5s + var(--ms-i, 0) * 0.055s), color 0.3s ease; }
.ms-nav__link { grid-column: 2; display: flex; align-items: center; justify-content: space-between; gap: 20px; width: 100%;
  padding: clamp(5px, 1.05vh, 12px) 0 !important; text-align: left;
  font-size: clamp(28px, min(3.7vw, 5.1vh), 58px) !important; font-weight: var(--ms-fw-display, 350) !important; line-height: 1.08; letter-spacing: -0.035em !important;
  color: var(--ms-fg); transition: color 0.35s ease; }
.ms-nav__mask { display: block; overflow: hidden; padding: 0.02em 0.08em 0.08em 0; margin-bottom: -0.06em; transition: transform 0.55s var(--ms-out); }
.ms-nav__text { display: block; transform: translateY(112%); transition: transform 0.8s var(--ms-out) calc(0.3s + var(--ms-i, 0) * 0.055s); }
.ms-header.is-open .ms-nav__item::after { transform: scaleX(1); }
.ms-header.is-open .ms-nav__num { opacity: 1; }
.ms-header.is-open .ms-nav__text { transform: none; }

/* expand indicator: a plus whose upright stroke turns flat, and the sign turns with it */
.ms-nav__sign { position: relative; flex: 0 0 auto; width: 18px; height: 18px; margin-right: 4px; opacity: 0;
  transition: opacity 0.5s ease calc(0.55s + var(--ms-i, 0) * 0.055s), transform 0.5s var(--ms-ease); }
.ms-nav__sign::before, .ms-nav__sign::after { content: ""; position: absolute; left: 0; top: 50%; width: 100%; height: 1.5px; margin-top: -0.75px; background: currentColor; transition: transform 0.5s var(--ms-ease); }
.ms-nav__sign::after { transform: rotate(90deg); }
.ms-header.is-open .ms-nav__sign { opacity: 0.7; }
.ms-nav__toggle[aria-expanded="true"] .ms-nav__sign { transform: rotate(180deg); }
.ms-nav__toggle[aria-expanded="true"] .ms-nav__sign::after { transform: rotate(0deg); }

/* current page */
.ms-nav__link[aria-current="page"] .ms-nav__text::after, .ms-nav__item.is-current-parent .ms-nav__toggle .ms-nav__text::after {
  content: ""; display: inline-block; width: 0.14em; height: 0.14em; margin-left: 0.28em; border-radius: 50%; background: var(--ms-amber); vertical-align: 0.42em; }
.ms-nav__item.is-current .ms-nav__num { color: var(--ms-amber); }

/* sub-items */
.ms-nav__sub { grid-column: 2; display: grid; grid-template-rows: 0fr; transition: grid-template-rows 0.55s var(--ms-ease); }
.ms-nav__sub.is-expanded { grid-template-rows: 1fr; }
.ms-nav__sub-list { min-height: 0; overflow: hidden; padding-left: clamp(16px, 2vw, 34px) !important; }
.ms-nav__sub-item { opacity: 0; transform: translateY(10px); transition: opacity 0.25s ease, transform 0.3s var(--ms-ease); }
.ms-nav__sub-item:last-child { padding-bottom: clamp(10px, 1.8vh, 20px); }
.ms-nav__sub.is-expanded .ms-nav__sub-item { opacity: 1; transform: none;
  transition: opacity 0.5s ease calc(0.14s + var(--ms-j, 0) * 0.07s), transform 0.6s var(--ms-out) calc(0.14s + var(--ms-j, 0) * 0.07s); }
.ms-nav__sub-link { display: inline-flex; align-items: center; gap: 14px; min-height: 42px; padding: clamp(4px, 0.8vh, 8px) 0;
  font-size: clamp(17px, 1.5vw, 22px); font-weight: 400; line-height: 1.2; letter-spacing: -0.01em; color: var(--ms-dim); transition: color 0.3s ease; }
.ms-nav__sub-link::before { content: ""; flex: 0 0 auto; width: 14px; height: 1px; background: currentColor; opacity: 0.6; transition: width 0.4s var(--ms-out); }
.ms-nav__sub-link[href^="http"]::after { content: "\\2197"; font-size: 0.8em; opacity: 0.55; }
.ms-nav__sub-link[aria-current="page"] { color: var(--ms-fg); }
.ms-nav__sub-link[aria-current="page"]::before { width: 26px; background: var(--ms-amber); opacity: 1; }

@media (hover: hover) and (pointer: fine) {
  .ms-nav__list:has(.ms-nav__link:hover) .ms-nav__link:not(:hover) { color: var(--ms-faint); }
  .ms-nav__link:hover .ms-nav__mask { transform: translateX(14px); }
  .ms-nav__sub-link:hover { color: var(--ms-fg); }
  .ms-nav__sub-link:hover::before { width: 26px; }
}

/* supporting area */
.ms-menu__side { position: relative; grid-column: 2; grid-row: 1; display: flex; flex-direction: column; justify-content: space-between; gap: 32px; min-height: 0;
  padding: clamp(8px, 2vh, 24px) 0 clamp(8px, 2vh, 24px) clamp(28px, 3.4vw, 56px); isolation: isolate; }
.ms-menu__side::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 1px; background: var(--ms-line); transform: scaleY(0); transform-origin: 50% 0;
  transition: transform 1s var(--ms-out) 0.45s; }
.ms-menu__atmos { position: absolute; inset: 0 -12% 0 50%; pointer-events: none; opacity: 0;
  background:
    radial-gradient(42% 36% at 72% 26%, rgba(226, 154, 79, 0.2), transparent 70%),
    radial-gradient(46% 40% at 30% 78%, rgba(139, 124, 246, 0.16), transparent 72%);
  filter: blur(28px); transition: opacity 1.2s ease 0.5s; }
.ms-menu__side > :not(.ms-menu__atmos) { opacity: 0; transform: translateY(16px); transition: opacity 0.7s ease, transform 0.9s var(--ms-out); }
.ms-menu__id { display: flex; align-items: center; gap: 10px; font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--ms-dim); transition-delay: 0.62s !important; }
.ms-menu__dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ms-amber); }
.ms-menu__statement { font-size: clamp(30px, 2.8vw, 46px); font-weight: var(--ms-fw-display, 350); line-height: 1.04; letter-spacing: -0.035em; transition-delay: 0.72s !important; }
.ms-menu__statement span { display: block; }
.ms-menu__statement span + span { color: var(--ms-dim); }
.ms-menu__contact { display: grid; gap: 8px; justify-items: start; transition-delay: 0.82s !important; }
.ms-menu__contact-label { font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--ms-faint); }
.ms-menu__contact-value { position: relative; padding-bottom: 6px; font-size: clamp(18px, 1.5vw, 22px); font-weight: 400; }
.ms-menu__contact-value::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 1px; background: currentColor; opacity: 0.4; transform-origin: 0 50%; transition: transform 0.5s var(--ms-out), opacity 0.3s ease; }
.ms-menu__contact:hover .ms-menu__contact-value::after { opacity: 1; transform: scaleX(1.06); }
.ms-header.is-open .ms-menu__side::before { transform: none; }
.ms-header.is-open .ms-menu__atmos { opacity: 1; }
.ms-header.is-open .ms-menu__atmos { transition-delay: 0.55s; }
.ms-header.is-open .ms-menu__side > :not(.ms-menu__atmos) { opacity: 1; transform: none; }

/* footer row */
.ms-menu__foot { grid-column: 1 / -1; grid-row: 2; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 30px; padding-top: clamp(14px, 2.2vh, 22px); margin-top: clamp(10px, 2vh, 22px);
  border-top: 1px solid var(--ms-line); font-size: 13px; color: var(--ms-dim); opacity: 0; transition: opacity 0.7s ease 0.9s; }
.ms-menu__foot-link { display: inline-flex; align-items: center; min-height: 36px; transition: color 0.3s ease; }
.ms-menu__foot-link:hover { color: var(--ms-fg); }
.ms-menu__copy { margin-left: auto !important; color: var(--ms-faint); }
.ms-header.is-open .ms-menu__foot { opacity: 1; }

/* closing: the same path, reversed and quicker */
.ms-header.is-closing .ms-nav__text { transform: translateY(112%); transition: transform 0.38s var(--ms-ease) calc((6 - var(--ms-i, 0)) * 0.025s); }
.ms-header.is-closing .ms-nav__item::after { transition: transform 0.3s ease; }
.ms-header.is-closing .ms-nav__num, .ms-header.is-closing .ms-nav__sign, .ms-header.is-closing .ms-menu__foot, .ms-header.is-closing .ms-menu__atmos { transition: opacity 0.2s ease; }
.ms-header.is-closing .ms-menu__side > :not(.ms-menu__atmos) { transition: opacity 0.22s ease, transform 0.3s ease; transition-delay: 0s !important; }
.ms-header.is-closing .ms-menu__side::before { transition: transform 0.3s ease; }
.ms-header.is-closing .ms-nav__sub-item { transition: opacity 0.18s ease; }
.ms-header.is-closing .ms-menu__curtain--b, .ms-header.is-closing .ms-menu__layout { transition: clip-path 0.55s var(--ms-ease) 0.24s; }
.ms-header.is-closing .ms-menu__curtain--a { transition: clip-path 0.55s var(--ms-ease) 0.32s; }

/* ------------------------------------------------------------------ tablet */
@media (max-width: 1024px) {
  .ms-menu__layout { grid-template-columns: minmax(0, 1.5fr) minmax(240px, 1fr); column-gap: 40px; }
  .ms-menu__statement { font-size: clamp(26px, 3.2vw, 34px); }
}
@media (max-width: 900px) {
  .ms-header { --ms-h: 68px; --ms-logo-h: 36px; }
  /* one column that scrolls as a whole: nav, then a compact supporting band, then the footer */
  .ms-menu__layout { display: flex; flex-direction: column; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch;
    padding-bottom: calc(clamp(18px, 3vh, 30px) + env(safe-area-inset-bottom, 0px)); }
  .ms-menu__layout > * { flex-shrink: 0; }
  .ms-nav { flex: 1 0 auto; overflow: visible; min-height: auto; }
  .ms-nav__list { margin: 0 !important; }
  .ms-nav__link { font-size: clamp(32px, 6.4vw, 52px) !important; padding: clamp(8px, 1.4vh, 14px) 0 !important; }
  .ms-menu__side { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 18px 32px; margin-top: clamp(28px, 5vh, 48px); padding: 26px 0 0; }
  .ms-menu__side::before { left: 0; right: 0; top: 0; bottom: auto; width: auto; height: 1px; transform: scaleX(0); transform-origin: 0 50%; }
  .ms-menu__atmos { inset: 50% -30% -10% -30%; }
  .ms-menu__id { grid-column: 1 / -1; }
  .ms-menu__statement { font-size: clamp(24px, 4.4vw, 34px); }
  .ms-menu__foot { margin-top: 26px; }
}
/* ------------------------------------------------------------------ mobile */
@media (max-width: 600px) {
  .ms-header { --ms-h: 64px; --ms-logo-h: 32px; }
  .ms-header__trigger { gap: 12px; }
  .ms-menu__layout { padding-top: calc(var(--ms-h) + 8px); }
  .ms-nav__item { grid-template-columns: 34px minmax(0, 1fr); }
  .ms-nav__num { padding-top: 19px; font-size: 10px; }
  .ms-nav__link { font-size: clamp(28px, 8.6vw, 40px) !important; padding: 9px 0 !important; }
  .ms-nav__sign { width: 15px; height: 15px; }
  .ms-nav__sub-list { padding-left: 0 !important; }
  .ms-nav__sub-link { min-height: 44px; font-size: 18px; }
  .ms-menu__side { grid-template-columns: minmax(0, 1fr); margin-top: 32px; gap: 18px; }
  .ms-menu__statement { font-size: clamp(24px, 7.2vw, 30px); }
  .ms-menu__foot { gap: 2px 22px; margin-top: 24px; }
  .ms-menu__copy { flex-basis: 100%; margin-left: 0 !important; padding-top: 6px; }
}
/* short landscape screens: smaller primaries so more of the list fits */
@media (max-height: 520px) and (orientation: landscape) {
  .ms-header { --ms-h: 60px; --ms-logo-h: 30px; }
  .ms-nav__link { font-size: clamp(24px, 7vh, 34px) !important; padding: 6px 0 !important; }
  .ms-nav__num { padding-top: 13px; }
}

/* ------------------------------------------------------------------ reduced motion: no curtains, no travel; a short fade */
@media (prefers-reduced-motion: reduce) {
  .ms-header *, .ms-header *::before, .ms-header *::after { transition-delay: 0s !important; animation: none !important; }
  .ms-menu { opacity: 0; transition: opacity 0.2s ease; }
  .ms-header.is-open .ms-menu { opacity: 1; }
  .ms-menu__curtain, .ms-menu__layout { clip-path: none !important; transition: none !important; }
  .ms-nav__text, .ms-menu__side > :not(.ms-menu__atmos), .ms-nav__sub-item, .ms-nav__item::after, .ms-menu__side::before { transform: none !important; transition-property: opacity, color !important; }
  .ms-nav__num, .ms-nav__sign, .ms-menu__foot, .ms-menu__side > :not(.ms-menu__atmos), .ms-menu__atmos { opacity: 1; }
  .ms-header.is-open .ms-nav__sign { opacity: 0.7; }
  .ms-nav__sub { transition: none; }
  .ms-header__bar, .ms-header__line, .ms-header__word-in, .ms-nav__mask { transition: none !important; }
}

@media print { .ms-header { position: absolute; } .ms-menu, .ms-header__trigger { display: none !important; } }

`;

  /* ---------------------------------------------------------------- mounting */
  function load() {
    if (document.querySelector('[data-ms-header-ready]')) return;
    if (!document.getElementById('ms-header-styles')) {
      var style = document.createElement('style');
      style.id = 'ms-header-styles';
      style.textContent = STYLES.replace(/url\("\.\.\/assets\/fonts\/([^"]+)"\)/g, function (m, f) {
        try { return 'url("' + new URL('../assets/fonts/' + f, BASE).href + '")'; } catch (e) { return m; }
      });
      document.head.appendChild(style);
    }
    var mount = document.querySelector('[data-ms-header]');
    if (!mount) {
      mount = document.createElement('div');
      mount.setAttribute('data-ms-header', '');
      document.body.insertBefore(mount, document.body.firstChild);
    }
    var page = SCRIPT && SCRIPT.getAttribute('data-page');
    if (page && !mount.hasAttribute('data-ms-page')) mount.setAttribute('data-ms-page', page);
    var tpl = document.createElement('template');
    tpl.innerHTML = MARKUP;
    var root = tpl.content.querySelector('[data-ms-header-root]');
    mount.textContent = '';
    mount.appendChild(root);
    init(mount, root);
  }

  /* ---------------------------------------------------------------- behaviour */
  function init(mount, root) {
    mount.setAttribute('data-ms-header-ready', 'true');

    var doc = document.documentElement;
    var trigger = root.querySelector('[data-ms-trigger]');
    var menu = root.querySelector('[data-ms-menu]');
    var groups = Array.prototype.slice.call(root.querySelectorAll('[data-ms-group]'));
    var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    var state = 'closed'; // closed | open | closing
    var closeTimer = 0, focusTimer = 0;
    var saved = null; // page scroll-lock styles to restore
    var listeners = [];

    function on(el, type, fn, opts) { el.addEventListener(type, fn, opts); listeners.push([el, type, fn, opts]); }

    // year in the footer row
    var year = root.querySelector('[data-ms-year]');
    if (year) year.textContent = String(new Date().getFullYear());

    // logo filter needs the inline SVG; if the browser drops it, the plain white-on-black logo still reads on dark
    markCurrent();

    // on the contact page itself the "contact" buttons would point to where the visitor already is
    if (/\/contact(\.html?)?\/?$/i.test(window.location.pathname) || mount.getAttribute('data-ms-page') === 'contact') {
      Array.prototype.forEach.call(root.querySelectorAll('[data-ms-header-cta], .ms-menu__ctas'), function (el) { el.parentNode.removeChild(el); });
    }

    /* current page */
    function norm(p) {
      p = (p || '/').replace(/\/index\.html?$/i, '/').replace(/\.html?$/i, '');
      if (p.length > 1) p = p.replace(/\/+$/, '');
      return p.toLowerCase() || '/';
    }
    function markCurrent() {
      var key = mount.getAttribute('data-ms-page');
      var here = norm(window.location.pathname);
      var links = root.querySelectorAll('a[data-ms-key]');
      for (var i = 0; i < links.length; i++) {
        var a = links[i], match;
        if (key) match = a.getAttribute('data-ms-key') === key;
        else match = a.host === window.location.host && norm(a.pathname) === here;
        if (match && a.closest('.ms-header__bar')) continue; // the logo is never marked
        if (match) {
          a.setAttribute('aria-current', 'page');
          var item = a.closest('.ms-nav__item');
          if (item) {
            item.classList.add('is-current');
            if (item.classList.contains('ms-nav__item--group')) {
              item.classList.add('is-current-parent');
              var g = item.querySelector('[data-ms-group]');
              if (g) setGroup(g, true, true);
            }
          }
        }
      }
    }

    /* sub-menus */
    function setGroup(btn, open, instant) {
      var sub = document.getElementById(btn.getAttribute('aria-controls'));
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (!sub) return;
      sub.classList.toggle('is-expanded', open);
      // collapsed links must not take focus
      var links = sub.querySelectorAll('a');
      for (var i = 0; i < links.length; i++) {
        if (open) links[i].removeAttribute('tabindex'); else links[i].setAttribute('tabindex', '-1');
      }
      if (open) sub.removeAttribute('aria-hidden'); else sub.setAttribute('aria-hidden', 'true');
      if (instant) void sub.offsetHeight;
    }
    groups.forEach(function (btn) {
      if (btn.getAttribute('aria-expanded') !== 'true') setGroup(btn, false, true);
      on(btn, 'click', function () {
        var willOpen = btn.getAttribute('aria-expanded') !== 'true';
        // one group at a time keeps the whole list on screen
        if (willOpen) groups.forEach(function (o) { if (o !== btn && o.getAttribute('aria-expanded') === 'true') setGroup(o, false); });
        setGroup(btn, willOpen);
      });
    });

    /* scroll lock: the page keeps its scroll position; the scrollbar's width is kept so nothing jumps */
    function lockScroll() {
      if (saved) return;
      var sbw = window.innerWidth - doc.clientWidth;
      saved = { overflow: doc.style.overflow, paddingRight: doc.style.paddingRight };
      doc.style.overflow = 'hidden';
      if (sbw > 0) {
        doc.style.paddingRight = sbw + 'px';
        root.style.setProperty('--ms-sbw', sbw + 'px');
      }
    }
    function unlockScroll() {
      if (!saved) return;
      doc.style.overflow = saved.overflow;
      doc.style.paddingRight = saved.paddingRight;
      root.style.removeProperty('--ms-sbw');
      saved = null;
    }

    /* open / close */
    function open() {
      if (state === 'open') return;
      clearTimeout(closeTimer); clearTimeout(focusTimer);
      menu.hidden = false;
      void menu.offsetWidth; // let the closed state paint before animating
      root.classList.remove('is-closing', 'is-hidden');
      root.classList.add('is-open');
      state = 'open';
      trigger.setAttribute('aria-expanded', 'true');
      trigger.setAttribute('aria-label', 'Close menu');
      lockScroll();
      focusTimer = setTimeout(function () {
        var first = menu.querySelector('.ms-nav__link');
        if (first && state === 'open') first.focus({ preventScroll: true });
      }, reduce.matches ? 0 : 380);
      root.dispatchEvent(new CustomEvent('msheader:open', { bubbles: true }));
    }

    function close(opts) {
      if (state !== 'open') return;
      opts = opts || {};
      clearTimeout(focusTimer);
      state = 'closing';
      root.classList.remove('is-open');
      root.classList.add('is-closing');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.setAttribute('aria-label', 'Open menu');
      if (opts.restoreFocus !== false) trigger.focus({ preventScroll: true });
      var done = function () {
        if (state !== 'closing') return;
        root.classList.remove('is-closing');
        menu.hidden = true;
        state = 'closed';
        unlockScroll();
        // groups go back to their resting state, except the one holding the current page
        groups.forEach(function (btn) {
          var item = btn.closest('.ms-nav__item');
          setGroup(btn, !!(item && item.classList.contains('is-current-parent')), true);
        });
        root.dispatchEvent(new CustomEvent('msheader:close', { bubbles: true }));
      };
      if (opts.instant || reduce.matches) { closeTimer = setTimeout(done, opts.instant ? 0 : 200); }
      else closeTimer = setTimeout(done, 900);
    }

    function toggle() { if (state === 'open') close(); else open(); }

    on(trigger, 'click', toggle);

    /* keyboard: Esc closes; Tab stays inside the bar and the open menu */
    on(document, 'keydown', function (e) {
      if (state !== 'open') return;
      if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      var f = focusables();
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      var active = document.activeElement;
      if (f.indexOf(active) === -1) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
      else if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    });
    function focusables() {
      var all = root.querySelectorAll('a[href], button:not([disabled])');
      var out = [];
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        if (el.getAttribute('tabindex') === '-1') continue;
        if (el.closest('[hidden]')) continue;
        out.push(el);
      }
      return out;
    }

    /* a link chosen in the menu: same-page targets close the menu; other pages simply load */
    on(menu, 'click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || state !== 'open') return;
      if (a.target === '_blank' || /^(mailto|tel):/i.test(a.getAttribute('href'))) return;
      var samePage = a.host === window.location.host && norm(a.pathname) === norm(window.location.pathname);
      if (samePage) close({ restoreFocus: !a.hash });
      else close({ instant: true, restoreFocus: false });
    });

    /* back/forward cache: never come back to a page with the menu stuck open */
    on(window, 'pageshow', function (e) { if (e.persisted && state !== 'closed') { state = 'open'; close({ instant: true, restoreFocus: false }); } });

    /* bar: hides while reading down, returns on any scroll up */
    var lastY = window.pageYOffset || 0, ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        if (state !== 'closed') return;
        var y = window.pageYOffset || 0;
        if (y > 160 && y - lastY > 6) root.classList.add('is-hidden');
        else if (lastY - y > 6 || y <= 160) root.classList.remove('is-hidden');
        lastY = y;
      });
    }
    on(window, 'scroll', onScroll, { passive: true });

    /* public handle for pages (e.g. pause a video while the menu is open via the msheader:open event) */
    api.open = open;
    api.close = function () { close(); };
    api.toggle = toggle;
    api.isOpen = function () { return state === 'open'; };
    api.root = root;
    api.destroy = function () {
      clearTimeout(closeTimer); clearTimeout(focusTimer);
      listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
      listeners = [];
      unlockScroll();
      root.classList.remove('is-open', 'is-closing', 'is-hidden');
      menu.hidden = true;
      state = 'closed';
      mount.removeAttribute('data-ms-header-ready');
      api.ready = false;
    };
    api.ready = true;
    root.classList.add('is-ready');
    root.dispatchEvent(new CustomEvent('msheader:ready', { bubbles: true }));
  }


  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load, { once: true });
  else load();
})();

