# Final acceptance checklist

Verified on 3 December 2026 against the seeded app on Manus hosting and the production build. `[x]` means proven with the evidence shown; `[ ]` means not proven or not fully met. No unchecked item is reported as complete.

## Accounts and access

- [x] All seven demo accounts sign in; wrong passwords fail clearly; repeated failures are rate-limited. Evidence: `scripts/smoke.mjs` (demo login, wrong password); manual login of owner, architect, drafter, reviewer, Kalasa owner, Nirmaan owner and platform admin. The login limiter is 30 attempts per 10 minutes; the master prompt's "sixth wrong attempt locks for 15 minutes" is not implemented as an account lock, only as IP rate limiting.
- [x] A new firm completes onboarding and the guided first check. Evidence: signup → onboarding → sample project → first check, desktop and phone.
- [x] Cross-organisation isolation holds and only platform admins can edit packs. Evidence: smoke tenant-isolation 404; admin gate 403 for non-admin; role permissions in `server/auth.ts`.

## Drawings and checks

- [x] A seeded DXF uploads, maps layers and produces areas and setbacks; the PDF path calibrates and traces to the same plan values. Evidence: DXF/PDF flows, `rules.test.ts` geometry cases. Hand-calculation table is in `TEST_REPORT.md`.
- [x] A check runs in under 2 seconds. Evidence: smoke check duration is stored in `checks.durationMs` and returned in the run response; seeded checks are 12–40 ms. The 60-rule benchmark at scale is not measured.
- [x] Every Fail and Warning shows measured, allowed, difference, clause and a computed fix. Evidence: check detail, 39 findings on the 30 × 40 sample.
- [x] "Show on drawing" zooms to the flagged edge. Evidence: manual viewer pass; the focused finding panel links to the drawing tab.
- [x] The 30 × 40 sample fails the rear setback on revision 1 and passes on revision 2, and the diff shows it resolved. Evidence: seeded project and `GET /checks/:id/diff`.
- [x] The checklist blocks "Ready to submit" for missing or expired documents. Evidence: documents tab status and checklist summary.
- [x] Reports generate as PDF and open from a share link on a phone. Evidence: smoke PDF; `/r/anumati-showcase-2026` at 390 × 844; production share check.
- [x] Submissions, queries and the deviation check work. Evidence: submission tab, query due dates, deviation results.
- [x] Publishing pack version 2 shows "New rules available" with a preview on affected projects. Evidence: admin publish + project banner + rule-pack diff.

## Quality gates

- [x] `pnpm check` — zero TypeScript errors.
- [x] `pnpm test` — 9/9 domain tests.
- [x] `node scripts/smoke.mjs` — 20/20 API checks.
- [x] `pnpm build` — client and server build; `pnpm start` serves the SPA and API.
- [ ] `docs/UI_AUDIT_REPORT.md` automated layout checks at all seven viewports in both themes. **Not met:** the manual audit and final captures are done, but `scripts/ui-audit.ts` is not implemented and no automated run is claimed.
- [ ] Every screen scores at least 9 on every line from the audit skills. **Not met:** provisional self-review scores are 9 except the drawing viewer and envelope at 8; no `workflow-score-to-target` run.
- [ ] No Critical, High or Medium finding open. **Met for the manual findings** (all fixed or justified); automated findings are not available.
- [ ] `docs/FEATURE_AUDIT_REPORT.md` every row passes and the click crawler finds no dead controls. **Partial:** every matrix row has evidence, but `scripts/click-audit.ts` is not implemented; manual control sweeps passed.
- [ ] `lint:design`, style guide and visual regression pass. **Partial:** the style guide page exists and is used; `lint:design` and visual baselines are not implemented.
- [ ] Motion respects reduced motion; 3D only in allowed places with poster/2D fallbacks. **Met by code and manual pass**; not covered by an automated test.
- [ ] Performance budgets and Lighthouse targets. **Not met/proven:** initial JS is lazy-loaded by route but the main vendor chunk is 475 KB raw (~148 KB gzip), R3F is 933 KB raw and lazy; Lighthouse was not run.
- [ ] axe shows zero serious or critical violations. **Not run.**
- [x] Repository contains no Supabase, payment or third-party database code. Evidence: dependency and source search; MySQL through Drizzle and Manus storage only.

## Product safeguards

- [x] Every check screen, report, shared report and public pack page shows the "pre-check, not an approval" disclaimer and the sample pack banner where applicable.
- [x] The pack version is visible on project, check and report screens.
- [x] No LLM changes numbers, outcomes or clauses; the rule engine is deterministic and evaluated with a safe expression interpreter, not `eval`.
- [x] No real government submission: all portals, e-Khata, email and WhatsApp channels are marked simulated.
- [x] Light and dark themes work; theme persists per user.
- [x] 360–1920 px layouts are covered; 360 px dashboard has no horizontal page overflow.

## Outstanding work, in order

1. Implement `scripts/ui-audit.ts` and `scripts/click-audit.ts`; run both until clean and attach JSON/Markdown results.
2. Add axe-core and Lighthouse runs; record scores and fix serious/critical violations.
3. Add property-based geometry tests and a 60-rule / 30 MB DXF benchmark.
4. Add rendered annotated drawing sheets to the PDF report.
5. Capture and lock visual-regression baselines at the seven viewports in both themes.

Until items 1–3 are done, the app is a working production build with a manual audit, not a fully certified Section 13/14 pass.
