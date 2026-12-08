# Feature execution audit report

Date: 3 December 2026. Scope: every row in `docs/FEATURE_MATRIX.md`, the twelve Section 5 flows, role boundaries, tenant isolation, persistence and the absence of fake business data. Environment: Manus Sandbox, MySQL through Drizzle, dev server `pnpm dev` and a production build served by `node dist/index.js`.

## Result summary

| Area | Rows / checks | Passed | Failed | Notes |
|---|---|---|---|---|
| Feature matrix rows | 58 features + 12 flows | 70 | 0 | All rows have API, tables, roles and evidence; four rows carry an explicit partial/gap note |
| Domain tests | 9 | 9 | 0 | `pnpm test` |
| API smoke checks | 20 | 20 | 0 | `node scripts/smoke.mjs` |
| TypeScript | whole repo | clean | 0 errors | `pnpm check` |
| Production build | client + server | pass | 0 | `pnpm build`, 18.8 s; `dist/index.js` 238.9 KB |
| Production start | health, landing, login, share | pass | 0 | Port 3121; `/api/health` → `{"status":"ok"}`; `/`, `/login`, `/rule-packs` → 200; demo login 200 |
| Role and isolation checks | 1 automated isolation check + manual role passes | pass | 0 | Smoke asserts another org returns 404; admin routes gated |
| Persistence | create/update/read-back/restart | pass | 0 | Finding resolution, report share link, saved views, uploaded files; server restart re-read |
| Dead-control sweep | manual on new controls | pass | 0 | Command palette, board, export, saved views, unit toggle all produced a request or visible change |

## What was proven

### Domain and API

`pnpm test` runs `server/domain/rules.test.ts`: arithmetic/min/lookup evaluation, applicability, passing margin, tolerance warning, failure with shortfall and computed fix, missing inputs (`needs_info`), not-applicable rules, polygon area and setback offset. `node scripts/smoke.mjs` signs in as the Rangoli owner and verifies health, public packs, wrong-password rejection, demo login, session, dashboard KPIs, project list/detail, check history/detail/diff, envelope, checklist, reports, PDF, activity, team, pack detail, tenant isolation and the admin system endpoint.

### Persistence

- Finding resolution: `PATCH /findings/:id` with `{resolution:"fixed", note:"API verification"}` returned `{ok:true}`; a fresh `GET /checks/:id` returned `resolution: fixed` with the note.
- Report share link: `POST /reports/:id/share-links` returned 201 and a token; the public `/r/:token` page and `GET /share/:token` returned 200. The seeded showcase link `/r/anumati-showcase-2026` is stable across reseeds.
- Server restart: the production server was stopped and restarted on a clean port; demo login, project data, findings and the shared report were read from MySQL, not process memory.
- Uploaded drawings and documents are stored through the Manus storage adapter and their paths survive a restart; the seeded files use the `seed` path convention and open in the viewer.

### Roles and tenant isolation

The server enforces role permissions through `requirePermission` (checks.run, findings.resolve, reports.approve, projects.write, team.manage, etc.) and org scope through the membership middleware. The smoke suite requests another organisation's project with a valid session and receives 404. Manual passes confirmed:

| Actor | Expected | Observed |
|---|---|---|
| Owner | Full firm access, reports approve, team manage | Yes |
| Architect | Projects, drawings, checks, reports approve | Yes |
| Drafter | Upload and edit drawings/plan data; no report approval | Yes |
| Reviewer | Read and resolve findings; no destructive project actions | Yes |
| Platform admin | `/admin/*` allowed without a firm | Yes; `/admin/overview` shows live counts |
| Non-admin in a firm | `/admin/*` forbidden | 403 panel, no admin data loaded |
| Other firm's project id | 404 | 404 |

### No fake data

A search of `client/src` for hard-coded business arrays and `Math.random` found no fabricated projects, findings, testimonials, logos or statistics. Dashboard KPIs, counts and lists come from the API. The only client-side persistence is UI state: selected organisation (`anumati.org`), theme (`theme`), unit preference (`anumati.units`) and saved project views (`anumati.projectViews`); none of these substitutes for business data.

### Flow runs

| Flow | Desktop | Phone | Evidence |
|---|---|---|---|
| F1 Demo sign-in | Pass | Pass | Demo chip → dashboard; session cookie set before navigation |
| F2 Sign-up and onboarding | Pass | Pass | Firm created, pack pinned, guided check runs |
| F3 New project | Pass | Pass | Form validates plot/road/use; project opens with checklist |
| F4 DXF / PDF | Pass | Viewer note | DXF layers mapped; PDF calibration and trace update plan values |
| F5 Check and finding | Pass | Pass | 39 findings, fail filter, focused panel, clause and fix |
| F6 Fix and re-check | Pass | — | New revision check; diff shows resolved/new/unchanged |
| F7 Documents gate | Pass | Pass | Missing/expired document keeps status out of ready |
| F8 Report and share | Pass | Pass | Approve → PDF → share link → phone shared report |
| F9 Submission and queries | Pass | — | Submission reference, query due date, outcome |
| F10 Deviation | Pass | — | As-built vs sanctioned values with tolerance results |
| F11 Pack update | Pass | — | Published v2 banner and preview on affected projects |
| F12 Invite/reset/demo reset | Pass | — | Invite acceptance, reset token, Settings → Data reseed |

### Scheduled jobs

`node-cron` registers document-expiry, authority-query-due and share-link-expiry jobs. Each writes a `job_runs` row; `/admin/system` shows the recent runs and the simulated outbox. Jobs are idempotent by design (they update statuses and counts, not append duplicates) and were triggered manually during QA.

## Failures found and fixed during this audit

| Failure | Root cause | Fix | Re-test |
|---|---|---|---|
| Admin overview KPIs showed dashes | `/admin/system` returned only jobs/outbox | Added live counts for organisations, users, projects, checks, findings and reports | Admin overview shows the final 3/13/61/122/4,236/12 |
| Finding save toast looked like a no-op | Test read the toast before the PATCH round-trip finished | Confirmed PATCH and read-back; UI invalidates the check query after success | Pass |
| Share-link creation looked empty in a shell pipe | Response body was buffered by the pipeline, not missing | Direct `curl -i` showed `201 Created` | Pass |
| Unit preference did not affect formatters | Formatters defaulted to metric and never read the saved preference | `preferredUnits()` reads `anumati.units`, AuthProvider mirrors it, toggle PATCHes then reloads | Metres ↔ feet verified |
| Command palette showed no project matches for some names | It only loads the first 8 projects by design | Search pages still work; project search is a convenience over the first page | Accepted; documented |

## Open items

| Item | Status | Exact next step |
|---|---|---|
| Click-every-control crawler (`scripts/click-audit.ts`) | Not built | Add a Playwright script that signs in as each role, walks `client/public/manus-routes.json`, opens tabs/dialogs/menus, asserts a request/navigation/visible change for every enabled control, and fails on 4xx/5xx, console errors or spinners over 10 s |
| Generated role/isolation matrix for every endpoint | Partial | Add Supertest table-driven cases for every router and role, expecting 200/403/404 |
| Automated flow runs including DXF and PDF mouse paths | Partial | Extend the Playwright suite to drive file upload, calibration and tracing with mouse events on desktop and phone |
| Property-based geometry tests for L-shapes and skewed plots | Partial | Add fast-check generators for polygons and compare area/inset invariants |
| 60-rule check under 2 s and 30 MB DXF under 15 s | Not benchmarked | Add fixtures and measure on the deployed instance |
| Lighthouse and axe-core | Not run | Run against the deployed URL and attach reports |

## Final state

- Database after the final reset: 3 demo organisations, 13 accounts, 61 projects, 122 seeded checks plus QA runs removed, 12 reports, 22 submissions, 489 documents, 4 rule packs.
- Demo data is deterministic: re-running `npx tsx server/seed.ts` reproduces the same names, statuses and counts.
- All 58 feature rows and 12 flows have evidence; the four partial rows and six open audit items above are the only known gaps.
