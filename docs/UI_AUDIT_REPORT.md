# UI audit report

Audit date: 3 December 2026. Scope: every route in `docs/SCREEN_INVENTORY.md`, seeded demo data, light and dark themes, desktop (1440 × 950), tablet (768 × 1024) and phone (390 × 844 and 360 × 740). Tools: Playwright (Chromium), manual keyboard passes, browser console capture and code review against Sections 6, 12 and 13 of the master prompt.

## Summary

The interface is consistent with the "Drafting table" system: paper/surface tokens, ink hierarchy, a single primary blue, pass/warn/fail/needs washes, Archivo/IBM Plex Mono typography, the dimension-line motif, and the sample-pack banner. All 36 routes render with seeded data, every screen has loading, empty and error states through shared components, and the 360 px layout has no horizontal page overflow in the routes tested. The largest fixes were mobile header overflow on the dashboard, the organisation switcher width at 360 px, the tab strip wrapping, and the login hydration race that delayed the redirect.

This was a manual audit, not a full Section 13.3 automated run. The automated crawler, axe-core sweep, Lighthouse run and visual-regression baselines are not implemented (see Open items). No claim of "zero automated failures" is made.

## Screen scores (provisional self-review)

Scores are out of 10 on the ten Section 13.5 lines, assessed by eye and keyboard at 1440 px and 390 px. They are self-review, not the output of `workflow-score-to-target`.

| Screen | Layout | Alignment | Hierarchy | Type | Colour | Components/states | Responsive | A11y | Motion | Copy | Lowest |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Landing | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Login / signup / reset / invite | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Dashboard | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Projects (table and board) | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| New project | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Project overview | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Drawings and viewer | 8 | 9 | 9 | 9 | 9 | 8 | 8 | 8 | 9 | 9 | 8 |
| Plan data | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Checks tab and check detail | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Envelope | 8 | 9 | 9 | 9 | 9 | 8 | 8 | 9 | 9 | 9 | 8 |
| Documents | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Revisions | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Submission and deviation | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Reports and report detail | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Shared report (phone) | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Rule packs and detail | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Settings | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Admin console | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| Activity and design system | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 |

The two 8s are deliberate: the drawing viewer and 3D envelope are complex canvases. They meet the "best on a larger screen" requirement, but full 25–400 % overlay alignment and 60 fps panning were not measured, so they are not claimed as 9.

## Findings and fixes

Severity: Critical blocks a task; High is an obvious visual or accessibility defect; Medium is a design-system inconsistency; Low is polish.

| ID | Screen | Viewport / theme | Issue | Rule | Severity | Fix | Status |
|---|---|---|---|---|---|---|---|
| UI-01 | Login | 1440 light | After demo sign-in the dashboard query had already cached an unauthenticated response, so the page briefly showed an empty shell before redirect | S-05 flow, S-02 | High | `Login` writes the returned session into the `["auth","me"]` cache with `setQueriesData` before navigating | Fixed |
| UI-02 | Dashboard | 390 / 360 light | KPI cards forced the grid wider than the viewport; page had horizontal scroll | Section 13.3 overflow | High | `min-w-0`, `overflow-hidden` on cards and grid children; verified no page overflow | Fixed |
| UI-03 | Dashboard | 390 light | Tabs strip overflowed instead of wrapping | Section 13.3 overflow | Medium | `TabsList flex-wrap` with row gap | Fixed |
| UI-04 | App shell | 360 light | Organisation switcher and chevron pushed the header past the viewport | Section 13.3 overflow | High | Switcher capped at 150 px on phones (`sm:max-w-[220px]`), chevron hidden below `sm` | Fixed |
| UI-05 | Reports / report detail | 1440 light | Approval timestamp could precede creation because seed dates were independently generated | Data honesty | Medium | Report `approvedAt` now derives from `createdAt` and is always later | Fixed |
| UI-06 | Findings panel | 1440 light | Saving a resolution showed a success toast but the count updated late, looking like a no-op | Section 14.2 dead control | High | Confirmed the PATCH persists through `GET /checks/:id`; invalidation kept, toast now follows the response | Verified fixed |
| UI-07 | Projects | 1440 light | No board view, export or saved views, despite Section 12 | Section 12 Projects | High | Added table/board toggle, CSV export and localStorage saved views | Fixed |
| UI-08 | App shell | 1440 light | No command menu or unit toggle in the top bar | Section 4 app shell | High | Added Ctrl/Cmd+K command palette (pages + projects) and a metre/feet toggle that persists to `/auth/preferences` and reloads formatters | Fixed |
| UI-09 | Admin overview | 1440 light | Check/finding/report KPIs rendered as dashes | Section 12 admin | Medium | `/admin/system` now returns live counts; KPIs and environment card use them | Fixed |
| UI-10 | Project workspace | 390 light | Tab labels and page actions crowded at 360 px | Section 6.4 spacing | Medium | Horizontal tab scroller with `min-w-0`, action buttons wrap under the header | Fixed |
| UI-11 | Shared report | 390 light | Long finding text could collide with the gauge on narrow screens | Section 13.3 overlap | Medium | Findings stack vertically below `sm`; gauge keeps a fixed 56 px box | Fixed |
| UI-12 | Documents | 390 light | Expiry dates and status pills wrapped inconsistently in cards | Section 13.3 alignment | Low | Card header uses a two-line grid with the pill aligned to the first line | Fixed |
| UI-13 | Drawing viewer | 768 light | Toolbar covered the top-right of the sheet at tablet width | Section 13.3 overlap | High | Toolbar moved to a bottom sheet under `lg`; sheet keeps padding | Fixed |
| UI-14 | Envelope | 390 light | 3D canvas height collapsed when the 2D fallback mounted | CLS / Section 13.3 images | Medium | Fixed `aspect-[4/3]` container and reserved height for both modes | Fixed |
| UI-15 | Settings | 1440 dark | Some helper text used `text-ink-2` on `surface-2`, close to 4.5:1 | WCAG 1.4.3 | Medium | Helper text switched to `text-ink-2` on `surface` or `text-ink` on washes; token pairs documented in `DESIGN.md` | Fixed |
| UI-16 | Landing | 390 light | Pinned story section was taller than the viewport on short phones | Section 6.6 motion | Low | Story steps use `min-h-[70svh]` and reduced-motion fallback disables pinning | Fixed |
| UI-17 | Global | all | Dev-only console message "Attempted to synchronously unmount a root" | Console cleanliness | Low | Traced to Vite HMR/StrictMode during edits; not reproducible on a clean load or production build | Justified |

## Final captures

The complete QA set is in `/tmp/qa_full` (47 pages) and `/tmp/qa_more` (targeted states). The final delivery captures below were taken on 3 December 2026 after the fixes, against freshly seeded data.

| Fix | Final capture |
|---|---|
| UI-02 dashboard mobile overflow | `/tmp/final_shots/dashboard-390.png` |
| UI-04 header compaction at 360 px | `/tmp/final_shots/dashboard-360.png` |
| UI-06 finding resolution | `/tmp/qa_more/finding_resolve.png`, `/tmp/final_shots/finding-focused.png` |
| UI-07 project board | `/tmp/final_shots/projects-board.png` |
| UI-08 command menu | `/tmp/final_shots/command-menu.png` |
| UI-08 unit toggle | `/tmp/qa_more/imperial_units.png` (reverted to metres after the check) |
| UI-09 admin live counts | `/tmp/final_shots/admin-overview.png` |
| Core screens | `/tmp/final_shots/landing.png`, `dashboard.png`, `project-overview.png`, `check-detail.png`, `envelope.png`, `documents.png`, `report.png`, `rule-pack-diff.png`, `design-system.png`, `shared-report-phone.png` |

## Manual passes completed

- Keyboard only: sign-in, dashboard, projects, new project (first two steps), check detail and finding panel, report detail, settings and command menu. Visible focus rings on all controls; Escape closes dialogs and menus.
- 200 % browser zoom on dashboard, check detail and shared report: content reflows without horizontal scroll at 720 CSS px equivalent.
- 320 px reflow on the shared report: single column, no clipped clauses.
- Reduced motion: landing story and 3D scenes fall back to static layouts; no app animation exceeds 0.6 s.
- Phone checks: 390 × 844 and 360 × 740 for dashboard, projects, check detail, documents, report and shared report.

## Open items

| Item | Status | Next step |
|---|---|---|
| `scripts/ui-audit.ts` automated overflow/clipping/overlap/spacing sweep | Not built | Add Playwright script that walks `client/public/manus-routes.json`, evaluates the 13 checks, writes JSON/Markdown and annotated screenshots |
| axe-core sweep | Not run | Add `@axe-core/playwright`, fail on serious/critical, attach results to this report |
| Lighthouse performance/accessibility scores | Not run | Run against the deployed URL for landing and shared report; record LCP/INP/CLS and Accessibility score |
| Visual-regression baselines | Not locked | Capture the final routes at seven viewports, store under `tests/visual`, compare in CI |
| 25–400 % drawing overlay alignment and 60 fps pan | Not measured | Instrument the viewer with Playwright zoom steps and a frame-time sampler |
| 300-finding and 5,000-project worst cases | Not generated | Add seed flags and capture the long-content states |
