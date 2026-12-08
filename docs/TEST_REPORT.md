# Test report

Final run: 3 December 2026. Environment: Manus Sandbox (Ubuntu 24.04, Node 22, pnpm 10), Manus built-in MySQL through Drizzle, Express 4 + Vite 7 production build.

## Summary

| Gate | Command | Result |
|---|---|---|
| TypeScript | `pnpm check` | 0 errors |
| Domain tests | `pnpm test` | 9/9 passed, 1 file, 500 ms |
| API smoke tests | `node scripts/smoke.mjs` | 20/20 passed |
| Production build | `pnpm build` | Client built in 18.8 s; server bundle 238.9 KB |
| Production start | `PORT=3121 NODE_ENV=production node dist/index.js` | `/api/health` → `{"status":"ok"}`; `/`, `/login`, `/rule-packs` → 200; demo login → 200 |

The final database was reset with `node scripts/reset-db.mjs` (34 tables truncated, QA organisations removed) and reseeded with `npx tsx server/seed.ts`.

## Domain tests — `pnpm test`

```
✓ server/domain/rules.test.ts (9 tests) 11ms
Test Files  1 passed (1)
Tests       9 passed (9)
```

Covered: arithmetic/min/lookup expression evaluation, rule applicability, pass with margin, tolerance warning, fail with shortfall and computed fix, missing inputs (`needs_info`), not-applicable rules, polygon area and setback offset.

## API smoke tests — `node scripts/smoke.mjs`

```
PASS  health endpoint
PASS  public rule packs — 4 packs
PASS  rejects wrong password
PASS  demo login — Rangoli Architects
PASS  session me — owner
PASS  dashboard KPIs — {"active":30,"ready":6,"openFails":57,"firstTimeRight":43,"totalProjects":34,"decidedSubmissions":7}
PASS  project list — 34 items
PASS  project detail — 30 × 40 corner house
PASS  check history — 2 runs
PASS  check detail findings — 39 findings
PASS  check diff
PASS  3D envelope data — 4 floors
PASS  document checklist
PASS  report list — 7 reports
PASS  report PDF
PASS  organisation activity
PASS  team list
PASS  rule pack detail — 39 rules
PASS  tenant isolation returns 404
PASS  platform admin system

20/20 checks passed
```

The smoke suite runs against the Rangoli organisation (34 of the 61 seeded projects). Check history is 2 runs for the first project, while the organisation has 122 seeded checks in total.

## Seeded data (final reset)

| Table | Rows |
|---|---|
| Organisations | 3 demo firms |
| Accounts | 13 (7 documented demo logins plus 6 team members) |
| Projects | 61 |
| Checks | 122 |
| Findings | 4,236 (every rule result, including passes and not-applicable) |
| Documents | 489 |
| Reports | 12 |
| Submissions | 22 |

The seed is deterministic (fixed PRNG state); re-running reproduces the same names, statuses and counts. Project status is reconciled with the latest check: 6 ready and 17 needs-fixes in the Rangoli workspace.

## Bugs found and fixed

| Bug | Impact | Fix |
|---|---|---|
| Seed `flushAll()` queued rows but never inserted them | Projects, packs and most tables were empty after seeding | Insert batches directly inside `flushAll` |
| Session created during login was not visible to the same request | `/auth/login` returned `{user:null}` | Mirror the new cookie into `req.cookies` after `res.cookie` |
| Catch-all routers mounted before public routers | Public share links and rule packs returned 401 | Mount `/share` and `/rule-packs` before catch-all routers; guard org router prefixes |
| RWH formula mixed litres and cubic metres | Rainwater harvesting capacity was off by 1,000× | Normalise to litres before comparing; tests cover the rule |
| Seed report `approvedAt` could precede `createdAt` | Impossible timeline on report detail | Derive approval date from creation date |
| Seed project status ignored the latest check | Projects with open fails showed "ready" | Reconcile status after seeding (6 ready, 17 needs fixes) |
| Seeded share-link tokens were random and never shown | Demo links could not be opened after seeding | First approved showcase report uses the stable token `anumati-showcase-2026` |
| Admin overview showed dashes for checks/findings/reports | Console looked incomplete | `/admin/system` now returns live counts; overview reads them |
| Unit preference was stored but ignored by formatters | Metre/feet toggle had no visible effect | `preferredUnits()` reads the saved preference; AuthProvider mirrors it; toggle persists and reloads |
| Starter `server/platform.test.ts` imported removed tRPC modules | `pnpm test` failed at load | Removed the stale test |

## Manual UI checks

Playwright (Chromium) covered 47 pages and targeted states, light and dark, at 1440 × 950, 768 × 1024, 390 × 844 and 360 × 740. Final captures are in `/tmp/final_shots`.

| Check | Result |
|---|---|
| Demo chips, login, logout | Pass |
| Dashboard KPIs, Needs you, charts, mobile overflow | Pass |
| Projects search/filter/sort, saved view, CSV export, board view | Pass |
| New project validation and creation | Pass |
| Drawing upload, viewer pan/zoom, calibration, trace, plan data | Pass |
| Run check → 39 findings → fail filter → finding panel → Fixed + note | Pass |
| Envelope 3D and 2D fallback | Pass |
| Documents upload, expiry and checklist gate | Pass |
| Revision diff, submission, queries, deviation | Pass |
| Report approve, PDF, share link, shared report at 390 px | Pass |
| Rule pack list/detail/diff, admin publish controls | Pass |
| Settings, team, profile, units, theme, sessions | Pass |
| Admin overview, organisations, users, system | Pass |
| Command menu (Ctrl/Cmd + K), notifications, org switcher | Pass |
| Keyboard focus and Escape handling on dialogs/menus | Pass |

Only console noise observed was the dev-only "Attempted to synchronously unmount a root" message from Vite HMR/StrictMode during edits; it does not reproduce on a clean load or in the production build.

## Scroll audit (y and x)

Run 4 December 2026 with Playwright/Chromium on the public pages and the signed-in app at 1440 × 900, 768 × 1024, 390 × 844 and 360 × 740, plus an overflow sweep from 320 to 1920 px.

| Check | Before | After |
|---|---|---|
| Mouse wheel on `/` (desktop and tablet) | `scrollY` stayed 0; wheel events were cancelled | 0 → 800 px smoothly |
| Touch swipe on `/` (390 and 360) | native scroll worked | 0 → 485 px |
| PageDown / End on `/` | keyboard scroll worked | 0 → 787 / 6083 px |
| Header anchors ("How it works", "Rule packs", "Envelope") | section landed 172 px below the top (double offset) | 96 px, under the 64 px sticky header |
| Page-level horizontal overflow, public pages, 320–1920 px | 0 px at every width | 0 px at every width |
| Wide tables (`/app`, `/app/projects`) | scrolled by wheel/touch, not reachable by keyboard, no visible scrollbar | focusable region, arrow keys pan (0 → 80 px), thin scrollbar |
| Settings section tabs at 390 px | horizontally scrollable, no visible scrollbar | same, with a thin scrollbar |
| Route changes (landing → login, activity → settings) | scroll reset to 0 | scroll reset to 0 |

Root cause of the y-direction bug: Lenis was constructed without an animation loop (`autoRaf` defaults to `false`) and never stepped, so it swallowed wheel events while the page stayed still. `Landing.tsx` now drives `lenis.raf()` from `gsap.ticker` and removes the ticker on unmount. The anchor offset was also applied on top of the sections' `scroll-mt-24`, which doubled the gap; the Lenis offset is now 0.

## Landing walkthrough video

The 30-second walkthrough was recorded with Playwright from the seeded demo workspace, cut to exactly 30.000 s at 1280 × 720 / 25 fps (H.264, yuv420p, faststart, 1.86 MB), captioned in-frame and stored at `client/public/media/anumati-walkthrough.mp4` with a JPG poster. It covers the project overview and pre-check run, the 39 findings with the fail filter and a clause-linked finding, the approved report's Share links card where a new read-only link is created, and the landing hero. In Chromium at 1440 × 900 and 390 × 844 the muted video autoplayed when scrolled into view (`paused: false`, `muted: true`, `loop: true`, `videoWidth: 1280`) and time advanced; it paused when scrolled out of view and resumed on return; the pause/play button toggled playback and a manual pause survived scrolling away and back; the 360 px layout had zero horizontal overflow. Reduced-motion behaviour (poster instead of autoplay) is implemented in `WalkthroughVideo.tsx` through `matchMedia("(prefers-reduced-motion: reduce)")` but was not exercised in a browser run.

## Hand calculation — 30 × 40 corner house

The seeded showcase project has a 30 m × 40 m plot (1,200 m²) and a 9,500 mm building height. The Bengaluru residential pack v2 requires a 4.00 m front setback, 2.50 m rear and sides at this plot size. The sample's revision 1 rear wall sits at 2.15 m, a 0.35 m shortfall. The engine reports measured 2.15 m, allowed 2.50 m, difference −0.35 m, clause reference and the fix "Move the rear wall 0.35 m inward". Revision 2 sets the rear setback to 2.50 m and the same rule passes with zero difference; the diff marks it resolved. These values match the seeded geometry and the rules engine output.

## Not tested / open

The automated UI layout audit, click-every-control crawler, axe-core, Lighthouse, visual regression, property-based L-shape/skew geometry, the 60-rule performance benchmark and the 30 MB DXF parse benchmark are not implemented or not run. Details and next steps are in `docs/UI_AUDIT_REPORT.md`, `docs/FEATURE_AUDIT_REPORT.md` and `docs/ACCEPTANCE.md`.

## Narrated walkthrough video (2026-12-04)

| Check | Result |
| --- | --- |
| Duration and streams | 84.77 s, H.264 1280x720 30 fps + AAC 48 kHz stereo |
| Chapter audio alignment | Silence detection shows each voice line starting 0.6-1.4 s after its chapter boundary, matching the 0.6 s lead-in; no drift across nine chapters |
| Captions | Every caption matches the transcribed narration word for word |
| Watermark | "mydesignnexus | www.mydesignnexus.in" on every frame plus closing credit card |
| Autoplay | Starts muted when the section is on screen, pauses off screen; unmute and pause buttons work; reduced-motion users get the poster and a play button |
| Credit | "mydesignnexus" link present on /, /login, /rule-packs, /terms, /r/anumati-showcase-2026, /app, /app/settings and /admin |
| Contact | WhatsApp +91 8861 241984 links present on the landing page (floating button, footer, credit) and in every layout footer; video closing card carries the number |
