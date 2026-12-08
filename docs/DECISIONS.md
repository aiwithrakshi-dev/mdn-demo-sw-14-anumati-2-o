# Architecture decisions

## AD-01 — REST instead of tRPC

The starter used tRPC; the specification requires a documented REST surface under `/api/v1`. Routers were rewritten with Express + Zod. Benefits: share links and PDF downloads are plain HTTP, integration and curl testing are simple, and the API contract is readable without client types. Trade-off: response types are declared by hand in the client.

## AD-02 — Session cookies, not JWT

Sessions are opaque random tokens stored hashed in `sessions`, sent as an HttpOnly `an_session` cookie (SameSite=None, Secure in production). This supports immediate revocation, "sign out other devices", and avoids token leakage in URLs. Mutating requests also require `X-Requested-With: XMLHttpRequest` as a CSRF mitigation.

## AD-03 — Rules are data with a safe expression language

Every rule stores an applicability condition, measured expression, allowed expression, comparison, tolerance, unit and clause citation. The engine interprets a small JSON AST (`var`, `const`, `arith`, `min`, `max`, `round`, `lookup`) with no `eval` and no function calls. This makes packs versionable, testable and editable in the admin console, and guarantees deterministic results for a revision + pack pair.

## AD-04 — Tolerances produce warnings, not silent passes

A value that meets the limit but sits within the pack tolerance (default 5%) is reported as a warning with a suggested margin. A near miss below the limit still fails. This matches how reviewers talk about "technically compliant but tight" plans.

## AD-05 — Missing inputs are first-class

Rules return `needs_info` with the missing keys instead of guessing. The UI links these to the plan data sheet, so a check never pretends to be complete when the plan is under-measured.

## AD-06 — Revision-scoped checks

Checks reference a revision, a pack version and the plan values captured at run time. This allows revision diffs, sanction comparisons, deviation checks and reproducible reports even after a pack is updated.

## AD-07 — Organisation scoping in every query

Tenant tables carry `org_id`; routers resolve the active organisation from the session and optional `X-Org-Id` header, then filter every query. Cross-tenant access returns 404 rather than leaking existence.

## AD-08 — Sample packs are labelled everywhere

Rule packs carry status `sample`, `draft` or `notified`. Sample packs show a persistent banner on public pages, app screens, reports and PDFs. The pre-check disclaimer is repeated on landing, reports and shared views.

## AD-09 — Deterministic seed

The seed uses a fixed PRNG seed and batched inserts, producing the same three organisations and 61 projects on every run. It is safe to re-run and is also used by "Reset demo data".

## AD-10 — Files through base64 REST uploads

Drawings and documents are uploaded as base64 in JSON (limit 60 MB body) and served back through authenticated file endpoints. This keeps the app portable within the Manus sandbox and avoids external storage keys. Share reports are rendered from data, not from private files.

## AD-11 — 3D where it explains, never where it decorates

React Three Fiber is used on the landing hero, sign-in panel, onboarding finish and the Envelope tab. All scenes are lazy-loaded with static fallbacks for missing WebGL and reduced-motion preferences. Lenis is restricted to the landing page.

## AD-12 — Design tokens over component themes

The "drafting table" palette lives in CSS variables with a Tailwind v4 `@theme inline` mapping, so light and dark themes share one component layer. Status colors have dedicated washes and are never the sole carrier of meaning.

## AD-13 — Lenis is stepped by the GSAP ticker

Lenis ships with `autoRaf: false`, so the landing page adds `lenis.raf()` to `gsap.ticker` and removes it on unmount. Without the ticker the library cancels wheel events but never moves the page, which made the landing page feel frozen. Sections keep `scroll-mt-24` and the Lenis anchor offset is `0`, so anchor jumps and native hash navigation land at the same 96 px below the sticky header.

## AD-14 — Scrollable tables are keyboard-reachable

The table wrapper measures its own overflow with a `ResizeObserver`. When the table is wider than its container it becomes a focusable `region` labelled "Scrollable table", so arrow keys pan it; otherwise it adds no tab stop. Horizontal scroll containers use the `scroll-thin` scrollbar so the extra columns are discoverable.

## AD-15 — The landing walkthrough is a repository asset

The 30-second walkthrough is a recorded MP4 committed under `client/public/media` rather than an external embed, so it ships with every build and survives redeploys. It autoplays muted and inline, pauses off screen, offers a visible pause control, falls back to the poster with reduced motion, and is mirrored by a text step list and a screen-reader transcript.

## AD-16 — Narrated walkthrough video (9 chapters) with watermark

The landing walkthrough is a 1:25 narrated screen recording stored in the repository at
`client/public/media/anumati-walkthrough.mp4` (poster: `anumati-walkthrough-poster.jpg`), so it ships
with the code and is served from the same origin. It is built from nine chapters (introduction,
dashboard, project overview and pre-check, findings, revisions, documents, submission, report and
share link, team/rule packs/activity), each with its own voice-over line and on-screen caption that
matches the spoken text.

- Alignment: every chapter's audio is padded to the exact chapter duration (0.6 s lead-in, 0.9 s
  tail) and the chapter video is cut or held to the same length, so picture and narration cannot
  drift. Captions are timed from the transcribed voice track.
- Watermark: every frame carries `mydesignnexus | www.mydesignnexus.in` (top right) and a chapter
  chip (top left); the closing card credits "Design and developed by mydesignnexus" with the URL.
- Player: browsers block autoplay with sound, so the video autoplays muted when scrolled into view
  and the visitor can unmute narration, pause, or (with reduced motion) see the poster and press
  play. A full transcript is available to screen readers.

## AD-17 — Developer credit

A single `DeveloperCredit` component ("Design and developed by mydesignnexus — mydesignnexus.in")
is rendered in the site footer, the authenticated app footer, the auth layout, the legal pages, the
public rule-pack browser and shared reports, and `index.html` declares `mydesignnexus` as author.

## AD-18 — WhatsApp contact

The studio contact is `+91 8861 241984`, reachable on WhatsApp (`https://wa.me/918861241984`) and by
phone (`tel:+918861241984`). It is defined once in `DeveloperCredit.tsx`, shown in the credit block
on every layout (footer, app shell, auth, legal, rule packs, shared reports), listed in the landing
footer, offered as a floating WhatsApp button on the landing page, and printed on the closing card
of the walkthrough video.
