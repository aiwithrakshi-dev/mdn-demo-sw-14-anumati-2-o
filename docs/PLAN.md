# Anumati — build plan and status

## Goal

Ship a production-quality, multi-tenant permit pre-check application that lets an architecture practice upload drawings, measure a plan, check it against versioned jurisdiction rule packs, resolve findings, assemble documents, produce reports, share them and track submissions — with honest pre-check framing throughout.

## Milestones

1. **Data model and tenancy.** Users, organisations, memberships, invites, sessions, projects, revisions, drawings, geometry, plan values, checks, findings, finding diffs, documents, reports, share links, submissions, authority queries, deviation checks, rule packs, rules, lookup tables, checklist templates, rule tests, notifications, comments, audit log, outbox, job runs, integrations. All tenant tables carry `org_id`; every query is scoped by the active organisation. **Done.**
2. **REST API.** Express routers under `/api/v1` with Zod validation, role/permission checks, session auth, lockout, audit records and pino logging. **Done.**
3. **Domain engine.** Safe JSON expression language, rule evaluation with tolerance warnings, needs-info handling, computed fixes, DXF layer measurement, geometry helpers, PDF reports, document checklist builder. **Done.**
4. **Demo data.** Deterministic seed with three organisations, four rule packs (including Bengaluru v1/v2 for diffs), 61 projects, 122 checks, 707 seeded findings, 489 documents, reports, submissions and queries. **Done.**
5. **Frontend foundation.** React Router routes, TanStack Query, auth context, theme switching, app shell, product primitives, drafting-table tokens. **Done.**
6. **Screens.** Public site, auth flows, dashboard, project workspace tabs, drawing viewer, check results, reports, rule packs, activity, design system, settings, admin console. **In progress / done at build time.**
7. **Hardening.** TypeScript, domain tests, responsive and accessibility review, API smoke tests, production build, deployment. **In progress.**

## Key flows

- **Sign up → onboarding → first project.** A new user creates a workspace, chooses a jurisdiction, then creates a project with plot and building data. The first check can run immediately against the pinned pack.
- **Upload → measure → check.** Upload DXF/PDF, calibrate scale, trace the plot, review plan values, run a check. Each revision keeps its own geometry, values and findings.
- **Resolve → re-check → report.** Resolve findings with notes, run a new check, compare revisions, generate a PDF report, approve it and create a share link.
- **Submit → query → decision.** Record the submission, log authority queries and due dates, update the outcome, and run a deviation check if the design changes after sanction.

## Non-goals

No payments, no government portal submission, no external API keys, no claim of approval. Email is simulated to an outbox.

## Definition of done

TypeScript clean, domain tests green, all routes reachable, every button functional or explicitly disabled with a reason, seed data visible in every screen, responsive from 360px to 1920px, light and dark themes, WCAG 2.2 AA target, docs and audit reports written, deployed on Manus hosting.
