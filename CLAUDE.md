# munerate-web

**munerate** — Finance for intelligence. AI's Financial Core.

Read `docs/BRIEF.md` before doing anything. It is the kick-off brief and the
statement of taste for this project. `docs/ANIMATION.md` explains how the
background field works and how to tune it.

## What this is right now

The institutional website for Munerate: a financial rail, not a bank or
insurer. The homepage serves private credit investors first. Sections:
Compute, Inference Pools (PodTorrent), Physical AI, Data, Privacy and
security, How the money flows, Research (Compute Credit Watch), Company,
audience access forms, legal drafts, and a private admin area.

The engraved field (`src/lib/guilloche/`) is still the brand's signature and
sits behind every page hero. `docs/BRIEF.md` remains the statement of taste
for the field; its "one viewport, no nav, no CTA" scope was superseded on
2026-12-02 by the institutional brief (`docs/SITE.md`).

## Hard rules for content (from the founder, 2026-12-02)

1. **Every claim must be true today.** No invented customers, volumes, logos,
   partners, testimonials or team size. Anything not live is labelled with
   `<Status>` (in pilot, in development, roadmap, demo…). A missing fact is a
   `<Todo id>` from `src/content/todos.ts`, never a plausible number. A new
   claim goes into `src/content/facts.ts` with its source first.
2. **No promised or implied investment returns** anywhere.
3. **No personal email address or phone number** in the site, source or
   metadata. All contact goes through forms handled server-side; inboxes come
   from environment variables.
4. **No internal product codenames**, including the subbrand prefixes. Plain
   section names only.
5. **No named prospects or counterparties.** Deals are described anonymously.
6. **No crypto token, ever.** Munerate is not presented as a crypto project.

## Commands

```
npm install
npm run dev          # Next dev server → http://localhost:3000
npm run build        # production build (must pass before any PR)
npm run lint
npm run typecheck
npm test             # unit tests: scores, simulator maths, research validators
npm run proto        # bundle the field engine + serve prototype/ on :4173
npm run shot         # headless screenshot of the prototype (needs playwright)
```

`prototype/index.html` is a zero-framework playground for the animation.
Iterate there (`?curves=96&crawl=0.1` overrides any numeric config key,
`?motion=0` freezes it), then the Next page picks up the same module with no
changes. Do not let the prototype and the Next page drift apart.

## Layout

```
src/app/(site)/         the institutional pages; layout.tsx = header + footer shell
src/app/(sub)/tele/     the gated telemetry demo host (unlinked from the site)
src/app/admin/          private review queue, submissions, subscribers (noindex)
src/app/api/            agent stream, network feed proxy, cron, unsubscribe
src/components/site/    shell and shared pieces: SiteHeader, SiteFooter, PageHero, Status, Todo, CtaBand
src/components/live/    homepage live network view + visitor agent
src/components/{score,simulator,moneyflow,research,forms}/
src/content/            site.ts (nav, audiences), facts.ts (sourced claims), todos.ts (missing facts)
src/lib/guilloche/      the field engine — framework-agnostic, zero deps
src/lib/store/          the one persistence layer (Postgres in prod, .data/ file in dev)
src/lib/security.ts     signing, form guard (honeypot, timing, rate limit, Turnstile), IP hashing
src/lib/mail.ts         Resend via fetch; no address in code
src/lib/{flow,agent,research,score,simulator,admin,subscribers}/
src/styles/tokens.css   design tokens — colour, type, spacing. Single source of truth.
src/styles/site.css     shell + shared primitives (.wrap, .section, .h1…, .btn, .card, .status, .todo, .form, .plate)
prototype/              standalone playground for the field
docs/                   BRIEF (field taste), SITE (site brief + operations), ANIMATION, SUBDOMAINS
```

## Conventions

- **Zero dependencies unless earned.** The engine is raw WebGL2 on purpose.
  Do not add Three.js, GSAP, Framer Motion, Tailwind or a CSS-in-JS library
  without a stated reason in the PR. The bar is "cannot be done cleanly
  without it".
- **Three.js is earned, for the machines only.** `src/lib/machines` renders
  the 3D engraved machines (hidden-line, hatched) and is lazy-loaded per
  stage. Everything else stays dependency-free; the field is still raw WebGL2.
- **Every image moves and belongs to the field.** There are no static
  illustrations and no boxes around art. Visuals are `<MachineStage scene>`
  (machines, the colossus, the city, the press…) shaded with the field's own
  wave lines so they read as formed from the guilloché, and one
  `<GuillocheField />` per page runs behind every section: sections declare
  `data-field-pose`, text blocks declare `data-field-quiet` so the band thins
  behind them. Never put a solid ground behind a whole section. The founder
  deck is an influence (the colossus, the machines), never a source of
  lifted images; the comic-book slab style was tried and rejected as too
  loud for the brand (2026-12-03).
- **Dark is the default theme** (the engraver's plate); light is remembered
  if the visitor chooses it.
- **Tokens, not literals.** Colours and type sizes come from
  `src/styles/tokens.css`. The engine mirrors the palette in
  `src/lib/guilloche/config.ts`; if you change one, change the other.
- **Wordmark is type.** `munerate` in Space Grotesk 700, no trailing full
  stop (decision 2026-09-02). Never an image. The `prefix` prop exists but
  prefix lockups are not shown publicly (hard rule 4).
- **The mark is geometry.** The node mark (four nodes and a heavier
  centre fused into an M) lives as one path in `src/components/Mark.tsx`,
  drawn as exact metaball tangency and fitted to a centred 100×100 box —
  never a raster, never a filter. `public/favicon.svg` carries the same
  outline as a static file; change one, change the other. It sits beside
  the wordmark in the site header as the home link; `<HomeMark />` is the
  centred variant used on the demo-gate host.
- **Plain CSS.** Shared primitives live in `src/styles/site.css` (BEM-ish
  classes); anything specific to one page or component is a co-located CSS
  module. No utility framework.
- **Server components by default.** Client components are interaction
  islands only (the field, nav toggle, theme toggle, forms, the live view,
  the score, the simulator). Pages stay server components.
- **Motion is respectful.** `prefers-reduced-motion` freezes the field to
  one still frame, and every instrument (live view, score, simulator, money
  flow) must stay fully usable without animation: no auto-play, and no
  information carried by motion alone.
- **The plate.** Instruments sit in a `.plate` panel: dark in both themes.
  `--gold` is money in motion inside a plate and is used nowhere else.
- **Two themes, one palette.** Light is the printed note, dark
  (`data-theme="dark"`) is the engraver's plate. Derived tokens flip in
  `src/styles/tokens.css`; the field mirrors them via
  `lightColors`/`darkColors` in `src/lib/guilloche/config.ts` — change one,
  change the other. Theme is chosen by the footer toggle, persisted in
  localStorage, defaulted from `prefers-color-scheme`.
- **Performance budget:** the landing must hit 60 fps on an M1 MacBook Air
  at 2× DPR and stay above 30 fps on a mid-range Android phone. Adaptive
  density lives in `mobileConfig`. Cap DPR at 2.
- **Accessibility:** the canvas is `aria-hidden`. All content is real text.
  Contrast of text on cream must stay AA.
- **No analytics, no visitor cookies, no consent banners.** The only cookie
  is the admin session. No IP address is stored (see `src/lib/security.ts`).
- **Nothing publishes or sends without approval.** The research pipeline
  only writes drafts to the review queue; publishing a page and sending an
  issue are explicit admin actions.
- Commit messages: imperative, one line, no prefix tags.

## When working on the animation

1. Say what you are trying to change *visually* before touching numbers.
2. Change one parameter family at a time (harmonics, liquid, depth, colour).
3. Screenshot before/after with `npm run shot` and look at both.
4. The test is always the question in `docs/BRIEF.md` §3: is it more
   beautiful, and does it still read as engraved money?

## The telemetry demo gate

The `tele.` host (rewritten by `src/middleware.ts` to `src/app/(sub)/tele/`)
gates a telemetry demo by IP whitelist (`TELE_WHITELIST`). It is not linked
from the site and carries no prefix lockup. See `docs/SUBDOMAINS.md`.

## Environment

All variables are documented in `.env.example`. In production `SITE_SECRET`
and `DATABASE_URL` are required and forms fail closed without them.

## Out of scope for now

A CMS, a blog, visitor accounts, and further subdomain surfaces. Do not
start them unprompted.
