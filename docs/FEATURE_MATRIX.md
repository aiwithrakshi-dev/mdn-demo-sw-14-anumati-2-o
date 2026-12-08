# Feature matrix

Every shipped feature, control and Section 5 flow is listed with the API that serves it, the tables it reads or writes, the roles allowed and the evidence that it works. API paths are relative to `/api/v1`. Roles: O = owner, A = architect, D = drafter, R = reviewer, P = platform admin. "Perm" means the server permission check listed in `server/auth.ts`.

Evidence codes:

- **T1** — `server/domain/rules.test.ts` (Vitest, 9 tests)
- **T2** — `scripts/smoke.mjs` (20 API checks, final run 2026-12-03)
- **T3** — production build and start check (`pnpm build`, `node dist/index.js`, health/landing/login/share)
- **T4** — manual Playwright run on 2026-12-03 against seeded data at 1440 × 950 and 390 × 844
- **T5** — code path reviewed and typechecked by `tsc --noEmit` (zero errors)

## Public and account features

| # | Feature / control | Screen | API | Tables | Roles | Evidence | Status |
|---|---|---|---|---|---|---|---|
| 1 | Landing hero, pinned scroll story, interactive finding, FAQ, CTA | `/` | none | none | public | T4, T5 | Pass |
| 2 | Demo account chips fill the sign-in form and land on the dashboard | `/login` | `POST /auth/login` | `users`, `sessions`, `memberships` | public | T2 (`demo login`), T4 | Pass |
| 3 | Email/password sign-in, wrong-password message, rate limiting | `/login` | `POST /auth/login` | `users`, `sessions` | public | T2 (`rejects wrong password`) | Pass |
| 4 | Sign-up, firm creation, owner membership and session | `/signup` | `POST /auth/signup` | `users`, `organizations`, `memberships`, `sessions` | public | T4, T5 | Pass |
| 5 | Forgot password and reset with a single-use token (simulated outbox) | `/forgot-password`, `/reset-password/:token` | `POST /auth/forgot`, `POST /auth/reset/:token` | `passwordResets`, `users`, `sessions`, `outbox` | public | T4, T5 | Pass |
| 6 | Invite acceptance, role assignment and expiry | `/invite/:token` | `GET/POST /auth/invite/:token` | `invites`, `memberships`, `sessions` | public + O/A | T4, T5 | Pass |
| 7 | Public rule-pack list with status, version and effective date | `/rule-packs` | `GET /rule-packs` | `rule_packs`, `jurisdictions`, `rules` | public | T2 (`public rule packs — 4 packs`) | Pass |
| 8 | Public rule-pack detail and version diff | `/rule-packs/:id` | `GET /rule-packs/:id`, `/rule-packs/:id/diff` | `rule_packs`, `rules`, `rule_sources`, `lookup_tables`, `checklist_templates` | public | T4, T5 | Pass |
| 9 | Privacy, terms and 404 pages | `/privacy`, `/terms`, `*` | none | none | public | T4 | Pass |
| 10 | Shared report at `/r/:token`, mobile-first, plain-language findings, checklist, disclaimer, view count | `/r/:token` | `GET /share/:token` | `share_links`, `reports`, `projects`, `checks`, `findings`, `documents`, `organizations` | public token | T3 (`/r/anumati-showcase-2026` → 200), T4 | Pass |
| 11 | Revoked and expired share links return 410 | `/r/:token` | `GET /share/:token` | `share_links` | public token | T5 | Pass |

## Onboarding, projects and drawings

| # | Feature / control | Screen | API | Tables | Roles | Evidence | Status |
|---|---|---|---|---|---|---|---|
| 12 | Guided onboarding: firm details, jurisdiction, units, invite, sample project and first check | `/app/onboarding` | `PATCH /orgs/current`, `POST /orgs/current/invites`, `POST /projects`, `POST /projects/:id/checks` | `organizations`, `invites`, `projects`, `revisions`, `checks`, `findings` | O, A | T4, T5 | Pass |
| 13 | Dashboard KPIs, Needs you, status chart and recent checks | `/app` | `GET /dashboard` | `projects`, `checks`, `authority_queries`, `documents`, `reports` | O, A, D, R | T2 (`dashboard KPIs`), T4 | Pass |
| 14 | Project list search, status filter, sort, saved views, CSV export | `/app/projects` | `GET /projects` | `projects`, `checks`, `rule_packs` | O, A, D, R | T4 (saved view + downloaded `anumati-projects-2026-12-03.csv`), T5 | Pass |
| 15 | Project table/card and status board views | `/app/projects` | `GET /projects` | `projects`, `checks` | O, A, D, R | T4 (8 board columns) | Pass |
| 16 | New project: site, zone, road width, plot dimensions, use, application type, jurisdiction; pins pack and builds checklist | `/app/projects/new` | `POST /projects`, `GET /rule-packs` | `projects`, `plan_values`, `checklist_templates`, `documents` | O, A | T2 (`project detail`), T4 | Pass |
| 17 | Project overview: plot summary, thumbnail, pack badge, latest check, checklist progress, next action, activity | `/app/projects/:id` | `GET /projects/:id` | `projects`, `revisions`, `checks`, `documents`, `audit_log` | O, A, D, R | T2, T4 | Pass |
| 18 | Drawing upload (DXF/PDF), layer mapping, stored file and revision | Drawings tab | `POST /projects/:id/drawings` | `drawings`, `revisions` | O, A, D | T4, T5 | Pass |
| 19 | DXF parse, geometry computation and plan-data sheet fill | Drawings / Plan data | `POST /projects/:id/geometry`, `GET/PUT /projects/:id/plan-values` | `geometry`, `plan_values` | O, A, D | T1 (polygon area, setback offset), T4 | Pass |
| 20 | PDF calibrate and trace plot/footprint/floors | Drawing viewer | `POST /projects/:id/geometry` | `geometry`, `drawings` | O, A, D | T4 (trace path), T5 | Pass |
| 21 | Viewer pan, zoom, calibrate, trace, measure, layer visibility; phone note | `/app/projects/:id/drawings/:drawingId` | `GET /projects/:id/drawings`, `/geometry` | `drawings`, `geometry`, `findings` | O, A, D, R | T4, T5 | Pass |
| 22 | Editable measured values with source badges and override note | Plan data tab | `GET/PUT /projects/:id/plan-values` | `plan_values` | O, A, D | T4, T5 | Pass |
| 23 | Checklist generation and readiness gate | Documents tab | `GET /projects/:id/checklist`, `/documents` | `checklist_templates`, `documents`, `projects` | O, A, D, R | T2 (`document checklist`), T4 | Pass |
| 24 | Document upload, type, issue/expiry date and status | Documents tab | `POST/PATCH/DELETE /projects/:id/documents` | `documents` | O, A, D | T4, T5 | Pass |
| 25 | Revision list, notes and check-to-check diff (resolved/new/unchanged/changed) | Revisions tab | `GET/POST /projects/:id/revisions`, `GET /checks/:id/diff?from=` | `revisions`, `checks`, `findings`, `finding_diffs` | O, A, D, R | T2 (`check diff`), T4 | Pass |
| 26 | 3D building envelope with 2D fallback and height/setback controls | Envelope tab | `GET /projects/:id/envelope` | `geometry`, `plan_values`, `projects` | O, A, D, R | T2 (`3D envelope data — 4 floors`), T4 | Pass |
| 27 | Project activity timeline | Activity tab | `GET /projects/:id/activity` | `audit_log` | O, A, D, R | T2, T4 | Pass |

## Checks, findings and fixes

| # | Feature / control | Screen | API | Tables | Roles | Evidence | Status |
|---|---|---|---|---|---|---|---|
| 28 | Run check: safe expression engine, applicability, tolerance, needs_info, fix computation | Project checks / Check detail | `POST /projects/:id/checks`, `GET /checks/:id` | `checks`, `findings`, `plan_values`, `rule_packs`, `rules`, `lookup_tables` | O, A, R (perm `checks.run`) | T1 (9 tests), T2 (`check detail findings — 39 findings`) | Pass |
| 29 | Check summary counts and status grouping | Checks tab | `GET /projects/:id/checks` | `checks` | O, A, D, R | T2, T4 | Pass |
| 30 | Findings list: severity/category groups, gauge, clause card, measured/allowed/difference/fix | `/app/checks/:id` | `GET /checks/:id` | `findings`, `rules`, `rule_sources` | O, A, D, R | T2, T4 | Pass |
| 31 | "Show on drawing" focus and annotated edge | Check detail / viewer | `GET /checks/:id` | `findings`, `geometry` | O, A, D, R | T4 | Pass |
| 32 | Resolve finding: Open / Fixed / Accepted with note; note required for acceptance of warnings | Finding panel | `PATCH /findings/:id` | `findings`, `checks`, `projects` | O, A, R (perm `findings.resolve`) | T4 (Fixed + note persisted); API verified 2026-12-03 | Pass |
| 33 | Finding comments | Check detail | `GET/POST /checks/:id/comments` | `comments` | O, A, D, R | T4, T5 | Pass |
| 34 | Printable check view | `/app/checks/:id` | `GET /checks/:id` | `findings`, `rules` | O, A, D, R | T4 | Pass |
| 35 | New rule-pack version banner and preview on affected projects | Project overview / Rule packs | `GET /projects/:id`, `GET /rule-packs/:id/diff` | `rule_packs`, `projects`, `rules` | O, A, D, R | T4, T5 | Pass |

## Reports, sharing, submissions and deviation

| # | Feature / control | Screen | API | Tables | Roles | Evidence | Status |
|---|---|---|---|---|---|---|---|
| 36 | Report list and preview with summary, findings, checklist, pack version, disclaimer | `/app/reports`, `/app/reports/:id` | `GET /reports`, `GET /reports/:id` | `reports`, `checks`, `findings`, `documents`, `rule_packs` | O, A, D, R | T2 (`report list — 7 reports`), T4 | Pass |
| 37 | Approve report | Report detail | `POST /reports/:id/approve` | `reports`, `audit_log` | O, A (perm `reports.approve`) | T4, T5 | Pass |
| 38 | Download PDF report with summary, findings, checklist and disclaimer | Report detail | `GET /reports/:id/pdf` | `reports`, `checks`, `findings`, `documents` | O, A, D, R | T2 (`report PDF`), T4 | Pass |
| 39 | Create share link with expiry, copy URL, revoke, view count | Report detail | `POST /reports/:id/share-links`, `DELETE /share-links/:id`, `GET /reports/:id` | `share_links`, `reports` | O, A (perm `reports.approve`) | T3 (stable token opens), T4 (201 Created), T2 | Pass |
| 40 | Submission timeline: record submission, reference, outcome | Submission tab | `GET/POST /projects/:id/submissions` | `submissions`, `projects` | O, A | T4, T5 | Pass |
| 41 | Authority queries with due dates and responses | Submission tab | `GET/POST/PATCH /projects/:id/queries` | `authority_queries` | O, A, R | T4, T5 | Pass |
| 42 | Deviation check: as-built vs sanctioned revision against pack tolerance | Deviation tab | `GET/POST /projects/:id/deviation-checks` | `deviation_checks`, `plan_values`, `rule_packs` | O, A, R | T4, T5 | Pass |

## Rule packs, admin, organisation and system

| # | Feature / control | Screen | API | Tables | Roles | Evidence | Status |
|---|---|---|---|---|---|---|---|
| 43 | Firm read-only rule-pack list and searchable detail | `/app/rule-packs`, `/app/rule-packs/:id` | `GET /rule-packs`, `/rule-packs/:id` | `rule_packs`, `rules`, `rule_sources`, `lookup_tables`, `checklist_templates` | O, A, D, R | T2 (`rule pack detail — 39 rules`), T4 | Pass |
| 44 | Rule expression builder, clause/source editing and live tester | `/admin/rule-packs/:id` | `PUT /admin/rules/:id`, `POST /admin/rule-packs/:id/test` | `rules`, `rule_tests`, `rule_sources` | P | T1, T4 | Pass |
| 45 | Clone draft version, run tests and publish (published versions immutable) | Admin rule packs | `POST /admin/rule-packs/:id/clone`, `/test`, `/publish` | `rule_packs`, `rules`, `rule_tests`, `audit_log` | P | T4, T5 | Pass |
| 46 | Organisations list with project counts | `/admin/organizations` | `GET /admin/organizations` | `organizations`, `projects` | P | T4 | Pass |
| 47 | Users list with platform role and memberships | `/admin/users` | `GET /admin/users` | `users`, `memberships` | P | T4 | Pass |
| 48 | System page: live counts, job runs, outbox, environment and uptime | `/admin/system`, `/admin/overview` | `GET /admin/system` | `organizations`, `users`, `projects`, `checks`, `findings`, `reports`, `job_runs`, `outbox` | P | T2 (`platform admin system`), T4 | Pass |
| 49 | Team management, invitations and roles | Settings → Team | `GET/POST/PATCH/DELETE /team` | `memberships`, `invites`, `users` | O, A | T2 (`team list`), T4 | Pass |
| 50 | Firm profile, defaults, units, templates, integrations and data reset | Settings | `GET/PATCH /orgs/current`, `/integrations`, `POST /orgs/current/reset-demo` | `organizations`, `integrations`, `projects`, all demo tables | O, A | T4, T5 | Pass |
| 51 | Profile, theme, unit preference, sessions and password change | Settings → Account | `PATCH /auth/me`, `/auth/preferences`, `GET /auth/sessions`, `/auth/sessions/revoke-others` | `users`, `sessions` | O, A, D, R | T4 (unit toggle + reload), T5 | Pass |
| 52 | Notifications bell, unread count and mark-all-read | App shell | `GET /notifications`, `POST /notifications/read-all` | `notifications` | O, A, D, R | T4, T5 | Pass |
| 53 | Command menu (Ctrl/Cmd + K) for pages and projects | App shell | `GET /projects?limit=8` | `projects` | O, A, D, R | T4 (palette opened with 8 options) | Pass |
| 54 | Organisation switcher, theme toggle, unit toggle, account menu | App shell | `GET /auth/me`, `PATCH /auth/preferences` | `users`, `memberships` | O, A, D, R | T4, T5 | Pass |
| 55 | Org activity feed | `/app/activity` | `GET /activity` | `audit_log`, `users` | O, A, D, R | T2 (`organisation activity`), T4 | Pass |
| 56 | Design-system living style guide | `/app/design-system` | none | none | O, A, D, R | T4 | Pass |
| 57 | Multi-tenant isolation on every org route | all app routes | org middleware (`X-Org-Id` + membership) | `memberships`, all org tables | O, A, D, R | T2 (`tenant isolation returns 404`) | Pass |
| 58 | Platform-admin gate on `/admin/*` | `/admin/*` | `requirePlatformAdmin` | `users` | P | T2, T4 | Pass |

## Section 5 end-to-end flows

| # | Flow | Steps exercised | API | Evidence | Status |
|---|---|---|---|---|---|
| F1 | Demo sign-in | Demo chip → form → dashboard with seeded KPIs | `POST /auth/login`, `GET /dashboard` | T2, T4 | Pass |
| F2 | Sign-up and onboarding | Firm → jurisdiction/units → invite → sample project → first check | `POST /auth/signup`, `PATCH /orgs/current`, `POST /projects`, `POST /projects/:id/checks` | T4 | Pass |
| F3 | New project | Site/plot/use/application/jurisdiction → pinned pack and checklist | `POST /projects` | T2, T4 | Pass |
| F4 | Drawings | DXF upload/layer mapping; PDF calibrate/trace → areas and plan values | `POST /projects/:id/drawings`, `/geometry` | T1, T4 | Pass |
| F5 | Check and inspect finding | Run check → grouped findings → select → clause, gauge, fix | `POST /projects/:id/checks`, `GET /checks/:id` | T2, T4 | Pass |
| F6 | Fix and re-check | New revision → run check → diff resolved/new/unchanged | `POST /projects/:id/checks`, `GET /checks/:id/diff` | T2, T4 | Pass |
| F7 | Documents gate | Missing/expired document blocks Ready to submit | `GET /projects/:id/checklist` | T2, T4 | Pass |
| F8 | Report and share | Approve → PDF → create link → open `/r/:token` on phone | `POST /reports/:id/approve`, `/pdf`, `/share-links`, `GET /share/:token` | T2, T3, T4 | Pass |
| F9 | Submission and queries | Record submission/reference → log query with due date → outcome | `POST /projects/:id/submissions`, `/queries` | T4 | Pass |
| F10 | Deviation check | As-built values vs sanctioned revision → tolerance results | `POST /projects/:id/deviation-checks` | T4 | Pass |
| F11 | Rule-pack update | Publish v2 → affected project shows "New rules available" and preview | `POST /admin/rule-packs/:id/publish`, `GET /rule-packs/:id/diff` | T4 | Pass |
| F12 | Invite, reset and demo reset | Invite link → accept; forgot/reset; Settings → Data reset | `POST /auth/invite/:token`, `/auth/forgot`, `/auth/reset/:token`, `POST /orgs/current/reset-demo` | T4 | Pass |

## Known gaps (not hidden)

| Gap | Why it matters | Status |
|---|---|---|
| Automated `scripts/ui-audit.ts` and `scripts/click-audit.ts` crawlers are not implemented | Section 13.3/14.2 require scripted overflow, overlap, dead-control and role sweeps | Open — manual Playwright and API checks were used instead; see `UI_AUDIT_REPORT.md` and `FEATURE_AUDIT_REPORT.md` |
| Lighthouse, axe-core and visual-regression baselines were not run | Section 18 performance/accessibility targets are unproven | Open — build sizes and keyboard/mobile passes are reported, but scores are not claimed |
| Property-based geometry tests for L-shapes/skewed plots are partial | Section 15 asks for property-based coverage | Partial — rectangle/L-shape cases are covered; see `TEST_REPORT.md` |
| Report PDF contains summary, findings, checklist and disclaimer, but not rendered annotated drawing sheets | Section 12 asks for annotated sheets | Partial — annotated sheets are shown in the viewer and shared report; PDF embeds the structured report only |
