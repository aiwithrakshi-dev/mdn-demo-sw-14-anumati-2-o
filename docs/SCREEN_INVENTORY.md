# Screen inventory

Every route, tab, dialog, sheet, drawer, menu, toast and public page with its states and the roles that see it. IDs are used in the UI and feature audit reports. Roles: O = owner, A = architect, D = drafter, R = reviewer, P = platform admin; "public" needs no session.

## Pages and tabs

| ID | Route | Screen | Roles | States covered |
|---|---|---|---|---|
| S-01 | `/` | Landing: hero, problem, pinned story, finding card, pack currency, audiences, promise, FAQ, CTA | public | loaded, reduced-motion fallback, mobile |
| S-02 | `/login` | Sign in with seven demo chips, error and rate-limit states | public | loading, error (wrong password/rate limit), populated, dark |
| S-03 | `/signup` | Create account and firm | public | loading, validation errors, success |
| S-04 | `/forgot`, `/forgot-password` | Request a reset link (simulated outbox) | public | loading, success, error |
| S-05 | `/reset/:token`, `/reset-password/:token` | Set a new password | public | loading, invalid/expired token, success |
| S-06 | `/invite/:token` | Preview and accept an invite | public | loading, invalid/expired, accepted, already member |
| S-07 | `/r/:token` | Shared report: firm, status, plain-language findings, checklist, disclaimer | public token | loading, invalid (404), revoked/expired (410), populated, phone, long content |
| S-08 | `/rule-packs` | Public rule-pack list | public | loading, empty, error, populated |
| S-09 | `/rule-packs/:packId` | Public pack detail and diff | public | loading, not found, populated, long rules |
| S-10 | `/privacy`, `/terms` | Legal pages | public | static, print |
| S-11 | `/app` | Dashboard: KPIs, Needs you, status chart, recent checks | O, A, D, R | loading skeleton, empty firm, error, populated, 360 px |
| S-12 | `/app/onboarding` | Four-step onboarding with 3D finish | O, A | loading, validation, invite sent, finish |
| S-13 | `/app/projects` | Project register: table, cards, status board, saved views, CSV export | O, A, D, R | loading, empty, filtered empty, error, long names, board, phone |
| S-14 | `/app/projects/new` | Three-step project/plot form with pack pinning | O, A | validation, saving, error, success |
| S-15 | `/app/projects/:id` | Project overview: score, pack, latest check, checklist, next action | O, A, D, R | loading, not found, populated, long content |
| S-16 | `…/drawings` | Drawing register and upload (DXF/PDF) | O, A, D | loading, empty, upload progress, parse error, populated |
| S-17 | `…/drawings/:drawingId` | Drawing viewer: pan, zoom, calibrate, trace, measure, layers, findings | O, A, D, R | loading, parse error, calibrated, traced, phone note |
| S-18 | `…/plan-data` | Measured values, source badges, overrides | O, A, D | loading, empty, overridden, error |
| S-19 | `…/checks` | Check history and run-check action | O, A, D, R | loading, empty, running, error, populated |
| S-20 | `…/envelope` | 3D envelope and 2D fallback | O, A, D, R | loading, no geometry, 3D, 2D, phone |
| S-21 | `…/documents` | Checklist, upload, expiry, statuses | O, A, D | loading, empty, missing/expired, upload, error |
| S-22 | `…/revisions` | Revision list and check-to-check diff | O, A, D, R | loading, empty, diff, error |
| S-23 | `…/submission` | Submission timeline, reference, outcome | O, A | loading, empty, submitted, decided |
| S-24 | `…/deviation` | As-built entry and tolerance results | O, A, R | loading, empty, pass/fail results |
| S-25 | `…/activity` | Project audit trail | O, A, D, R | loading, empty, long content |
| S-26 | `/app/checks/:checkId` | Check detail: summary, findings, clauses, fixes, comments, print | O, A, D, R | loading, not found, pass/fail/needs filters, resolved, long findings |
| S-27 | `/app/reports` | Report register | O, A, D, R | loading, empty, error, populated |
| S-28 | `/app/reports/:reportId` | Report preview, approve, PDF, share links, revoke | O, A, D, R | loading, draft, approved, PDF error, link created, revoked |
| S-29 | `/app/rule-packs` | Firm rule-pack list | O, A, D, R | loading, empty, error |
| S-30 | `/app/rule-packs/:packId` | Firm pack detail, sources, tables, checklist, diff | O, A, D, R | loading, not found, long rules |
| S-31 | `/app/activity` | Organisation activity feed | O, A, D, R | loading, empty, long content |
| S-32 | `/app/design-system` | Living style guide | O, A, D, R | static demos, light/dark |
| S-33 | `/app/settings` | Profile, firm, defaults, units, templates, integrations, team, data, account | O, A, D, R (sections gated) | loading, saved toast, permission-limited, reset confirm |
| S-34 | `/admin` | Admin overview with live counts and jobs | P | loading, forbidden (403), populated |
| S-35 | `/admin/rule-packs` | Pack list, clone, test, publish, rule editor | P | loading, forbidden, draft, tests pass/fail, published/immutable |
| S-36 | `/admin/organizations` | Tenant register | P | loading, forbidden, empty, populated |
| S-37 | `/admin/users` | Platform users | P | loading, forbidden, empty, populated |
| S-38 | `/admin/system` | Jobs, outbox, environment | P | loading, forbidden, no runs, populated |
| S-39 | `*` | Not found | public | static |

## Dialogs, sheets, menus and overlays

| ID | Component | Where | Roles | States |
|---|---|---|---|---|
| S-40 | Command menu (Ctrl/Cmd + K) | App shell | O, A, D, R | closed, open, search results, no matches, keyboard navigation |
| S-41 | Finding panel | S-26 | O, A, D, R | open, resolution select, note required, saving, saved, permission-limited |
| S-42 | Share-link dialog | S-28 | O, A | form, expiry validation, created link, copy, revoke |
| S-43 | Delete confirmation | S-13, S-21 | O, A | closed, confirm, deleting, error |
| S-44 | Mobile navigation sheet | App shell | O, A, D, R | closed, open, focus trap |
| S-45 | Notifications popover | App shell | O, A, D, R | unread, empty, mark-all-read |
| S-46 | Account menu | App shell | O, A, D, R | open, sign out |
| S-47 | Org switcher | App shell | multi-org users | open, switching, single-org |
| S-48 | Demo reset confirmation | S-33 → Data | O | closed, confirm, resetting, toast |
| S-49 | Toasts | global | all | success, info, error; one position (bottom right) |
| S-50 | Upload progress / parse error | S-16, S-17 | O, A, D | uploading, parsing, failed, retry |

All data screens use shared loading skeletons, empty states with one next action, and error states with retry. Tables collapse to cards below `md`; the drawing viewer shows a "Best on a larger screen" note on phones but still allows viewing and checking.
