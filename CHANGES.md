# Buttons: one button style everywhere (split text reveal), links unchanged

Every button on the site now looks like the standard split button ("EXPLORE OUR WORK"):
square, filled, uppercase, 48px high, letters roll on hover, cursor grows to the 36px dot.
No outlined buttons. Text links are exactly as you sent them.
White buttons sit on dark sections, black buttons on light sections.

## Buttons changed to the standard style
- Careers: Reset Filters, Try again, Submit Your Resume, See open positions, Submit application,
  drawer "Apply for This Role" and "Share This Opening" (grey fill; on phones both are full width).
- Contact: Continue (both steps), Submit Project Brief (the "sending" dots still show while it sends).
- Work: Load More Projects, Start a Project, "Visit Website" in the project preview.
- Website Service: Start a Project (closing).
- Performance Marketing: Discuss your growth goals (closing).
- UGC: See Our Work (twice), Get a Quote.
- Esme: Explore Next Case Study.
The arrow and plus icons inside those buttons were removed so every button matches.
Each button keeps its old class, so page scripts and placement (spacing, full width on phones) still work.

## How it works
- Markup: class="ms-interaction-btn-split" + data-ms-btn + colours in style
  (--ms-ix-fg = fill, --ms-ix-bg = text), e.g.
    <a class="ms-interaction-btn-split" data-ms-btn style="--ms-ix-fg: #ffffff; --ms-ix-bg: #111111" href="contact.html">Get a Quote</a>
- cursor-btn.css, "one button style everywhere" block: makes data-ms-btn buttons look identical whatever the
  page stylesheet says. cursor-btn.js rolls their letters without changing their text (scripts that read or
  change the label, e.g. "Sending…", keep working). Buttons added later by scripts are handled automatically.

## Contact buttons (go to the contact page), all filled
- Header "Book a Consultation" (phones: "Contact Us", hidden below 375px wide); menu panel "Book a
  Consultation" + "Get a Quote"; footer strip "Have a project in mind?" with both (hidden on the contact page
  and on pages that already end with their own contact section); "Get a Quote" on Performance Marketing
  (under the case study) and Website Service (above "View all projects").

## Fixes kept (not styling)
- performance-marketing.html: header data-page was "home"; case link pointed to udd.html (now udd-case.html).
- tmp-case.html: next-case link pointed to leaf.html (now leaf-case.html).
- rb-organics.html: live-site slugs replaced with phuljhadi-case.html, tmp-case.html, work.html.
- mini-club-case.html: loaded leaf-case.js by mistake and had no footer; now loads footer.js.
- ugc-management.html: no longer loads style-new.css, header.css or a second footer.js; its few base rules
  are at the top of ugc-management.css. style-new.css is unused and not in the zip.

## Not changed, on purpose
- Text links (Meet the Team, View all projects, next-case links, "Read the case study", etc.).
- Controls: menu toggle, carousel arrows, play/sound, filter chips, tabs, close buttons, the footer's
  small "Copy" email button (it keeps its look; its letters roll).
- Mock shop interfaces inside case studies (size pickers, "Add to bag", PowerSutra fit guide).

---

# General Sans Variable: weight follows size and background

Font
- assets/fonts/GeneralSans-Variable.woff2: one file, any weight from 200 to 700.
  Unmodified, from fontshare.com (Indian Type Foundry).
  Licence: ITF Free Font License, see assets/fonts/GeneralSans-LICENSE-FFL.txt.
  Free for your own websites, including commercial use. Do not modify it, and do not
  pass it to outside agencies or clients; they should download their own copy.
- GeneralSans-Light.woff2 and GeneralSans-Regular.woff2 are no longer used.
  They can stay in the folder or be deleted.

Weights
- Big text (about 30px and up) on a light background: 350
- Big text on a dark background or over photos/video: 300 (as on the homepage)
- Everything smaller (body, labels, buttons, small titles): 400
- Phones: big text that shrinks below about 24px becomes 400

How it works
- Big-text rules use  font-weight: var(--ms-fw-display, 350).
- Each page CSS ends with a short block listing the headings that sit on dark
  backgrounds; those set --ms-fw-display: 300. header.css / header.js do the same
  for the menu.
- To change the light-background weight everywhere, change the 350 fallback, for example
  to 340 or 360. Search for "--ms-fw-display, 350".

Files
- All CSS files: one @font-face for the variable font (replacing Light + Regular), weights as above.
- header.js: same font-face and menu weights in the CSS it injects.
- HTML: the Fontshare link removed (14 pages); the font preload now points at
  GeneralSans-Variable.woff2 (10 pages). Nothing else changed.

Not covered: harness/case-study.css (not received), mock screens inside pages,
code-style labels, the engraved name on the TMP mock-up.
