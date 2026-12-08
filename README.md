# Anumati 2.O

**MDN-DEMO-SW-14** · demo project by [MyDesignNexus](https://github.com/aiwithrakshi-dev)

| | |
|---|---|
| Demo number | MDN-DEMO-SW-14 |
| Live demo | https://anumati-kpxxxcn8.manus.space/ |
| Prompt | https://drive.google.com/file/d/1MM1Ig4KCWbw9ssgM9g3e8Sb5LBzkntEg/view?usp=sharing |
| Source archive | https://drive.google.com/file/d/1pIoCxiEncdwFU1OvpTwWtonMC7b2Nnsq/view?usp=sharing |
| Platform | manus.im |
| Developer | Rakshith |
| Licence | [MIT](LICENSE) |

---

# Anumati (ಅನುಮತಿ)

**Get it right before you submit.**

Anumati is a multi-tenant permit and plan-check copilot for architects, drafters and builders working with Karnataka building bylaws. Upload a DXF or PDF drawing, calibrate the scale, measure the plan, and check it against versioned jurisdiction rule packs (setbacks, FAR, ground coverage, height, parking, rainwater harvesting, NOCs). Every failure is listed with the clause, the measured value, the allowed value and a computed fix. Then assemble the document checklist, export a shareable pre-check report, and track the submission and authority queries.

> Anumati is a pre-check, not an approval. Results depend on the rule pack version shown and are not a substitute for the authority's decision, which is final. Nothing is submitted to a government portal by this app.

## Stack

- **Frontend:** React 19, Vite 7, TypeScript, Tailwind CSS v4, shadcn/ui primitives, React Router 7, TanStack Query and Table, React Hook Form + Zod, Recharts, lucide-react, Sonner.
- **Motion and 3D:** GSAP (`@gsap/react`), Lenis (landing page only), React Three Fiber + drei for the landing scene, sign-in panel, onboarding finish and the Envelope tab.
- **Backend:** Express 4 REST API under `/api/v1`, Zod validation, pino request logging, node-cron background jobs, DXF parsing (`dxf-parser`), PDF generation (`pdfkit`), bcrypt password hashing.
- **Data:** Manus built-in MySQL through Drizzle ORM. No Supabase, Firebase or external services.
- **Files:** drawings and documents are stored through the app's storage layer (base64 through the REST API in this build).

## Run locally

```bash
pnpm install
pnpm db:push        # generate and apply Drizzle migrations
npx tsx server/seed.ts    # deterministic demo data (optional; boot seeds an empty DB)
pnpm dev            # Express + Vite on http://localhost:3000
```

Production build:

```bash
pnpm build
pnpm start
```

Quality gates:

```bash
pnpm check          # TypeScript
pnpm test           # Vitest domain tests
node scripts/smoke.mjs   # 20-check API smoke suite (dev server running)
node scripts/reset-db.mjs  # truncate app tables (destructive; then reseed)
```

## Demo accounts

All demo accounts use the password **`Demo@12345`**.

| Email | Role | Organisation |
| --- | --- | --- |
| owner@rangoli.demo | Owner | Rangoli Architects, Bengaluru (34 projects) |
| architect@rangoli.demo | Architect | Rangoli Architects |
| drafter@rangoli.demo | Drafter | Rangoli Architects |
| reviewer@rangoli.demo | Reviewer | Rangoli Architects |
| owner@kalasa.demo | Owner | Kalasa Consultants, Mysuru (18 projects) |
| owner@nirmaan.demo | Owner | Nirmaan Builders, Hassan (9 projects) |
| admin@anumati.demo | Platform admin | Admin console access |

Demo invites use tokens of the form `demo-invite-rangoli`, `demo-invite-kalasa`, `demo-invite-nirmaan`.

Seeded shared report: **`/r/anumati-showcase-2026`** (stable across reseeds; opens without a login).

## Landing walkthrough

The landing page carries a 1:25 narrated, captioned screen recording of the demo workspace directly after the hero, in nine chapters: introduction, dashboard, project overview and pre-check, findings, revisions, documents, submission, report and share link, and team/rule packs/activity. Every chapter's voice-over is aligned to its visuals and the spoken line is also burned in as a caption. The file lives in the repository at `client/public/media/anumati-walkthrough.mp4` with a matching poster, `anumati-walkthrough-poster.jpg`. It autoplays muted and inline where the browser allows it (sound is one click away), pauses when scrolled out of view, and falls back to the poster with a play button for visitors who prefer reduced motion. Every frame carries the `mydesignnexus | www.mydesignnexus.in` watermark and the video closes on the credit "Design and developed by mydesignnexus". The same nine chapters are listed in text beneath the player and in a screen-reader transcript.

## Rule packs

| Jurisdiction | Pack | Status | Notes |
| --- | --- | --- | --- |
| Bengaluru (BBMP/BDA) | Bengaluru Residential v2 | Notified (sample data) | Current pack; v1 retained for diffs |
| Bengaluru (BBMP/BDA) | Bengaluru Residential v1 | Notified (sample data) | Superseded, used for revision comparisons |
| Mysuru (MUDA) | Mysuru Residential v1 | Sample | Reduced rule set |
| Hassan (HUDDA) | Hassan Residential v1 | Sample | Reduced rule set |

Rules are data, not code: each rule has an applicability condition, a measured expression, an allowed expression, a comparison, a tolerance and a source citation. The expression language is a safe JSON AST — no `eval`.

To author a pack: sign in as `admin@anumati.demo`, open **Admin → Rule packs**, clone a published pack (this creates a draft with the same rules, tests and checklist), edit clause text or the expression, run **Test**, then **Publish**. Published versions are immutable; firms see the new version and affected projects show "New rules available" with a diff preview.

## Integrations in a real deployment

The app deliberately ships with simulated channels. A production deployment would replace the `integrations` adapters: authority portals would receive the generated report and reference number through each authority's API, e-Khata lookups would call the state property registry, and email/WhatsApp would use a transactional provider. The UI already models connection status, outbox records and query due dates, so the change is server-side only.

## Repository map

```
client/src/pages          route-level screens (public, app, admin)
client/src/components     app shell, product primitives, feature components, shadcn/ui
client/src/lib            REST client, auth context, formatting helpers
server/api                REST routers (auth, projects, checks, rules, org, public)
server/domain             geometry, rule engine, rule pack data, DXF/PDF, reports
server/seed.ts            deterministic demo seed
drizzle/schema.ts         full multi-tenant data model
shared/constants.ts       roles, permissions, labels, disclaimers
docs/                     plan, decisions, design system, audits, acceptance
```

Start with `docs/PLAN.md`, `docs/DESIGN.md`, `docs/DECISIONS.md`, `docs/SCREEN_INVENTORY.md`, `docs/FEATURE_MATRIX.md`, `docs/FEATURE_AUDIT_REPORT.md`, `docs/UI_AUDIT_REPORT.md`, `docs/TEST_REPORT.md` and `docs/ACCEPTANCE.md`.

## API

All endpoints live under `/api/v1` and return JSON. Authentication uses an HttpOnly session cookie (`an_session`). Mutating requests require the `X-Requested-With: XMLHttpRequest` header. Organisation-scoped requests accept `X-Org-Id` when a user belongs to several organisations.

Key groups: `/auth/*`, `/dashboard`, `/projects/*`, `/checks/*`, `/findings/*`, `/reports/*`, `/rule-packs/*`, `/admin/*`, `/orgs/current`, `/team`, `/activity`, `/notifications`, `/integrations`, and the public `/share/:token` report view.

Key definitions: a **check** is one run of a pinned pack version against one revision; a **finding** is one rule result inside that check; **measured** is the plan value, **allowed** is the pack limit, **difference** is measured minus allowed; a **warning** is within tolerance, a **needs info** result has a missing input, and a **fix** is the computed change that would pass the rule. An **approval** is only the authority's decision — Anumati produces a pre-check report, never an approval.

## Background jobs

- `document-expiry` (hourly) — marks documents expiring within 30 days or expired.
- `authority-query-due` (hourly) — raises notifications for queries due within 7 days.
- `share-link-expiry` (daily) — reports expired share links.

## Limitations

- Rule packs are illustrative sample data. Verify every value against the current notified bylaws before relying on it.
- DXF measurement uses layer conventions; complex CAD files may need manual tracing.
- Email delivery is simulated into an outbox table; there is no payment flow and no government portal integration.
- The app is a pre-check tool and does not grant approvals.
- The automated Section 13/14 UI and click audits, axe-core, Lighthouse and visual-regression baselines are not implemented; see `docs/UI_AUDIT_REPORT.md` and `docs/ACCEPTANCE.md` for the honest status and next steps.
