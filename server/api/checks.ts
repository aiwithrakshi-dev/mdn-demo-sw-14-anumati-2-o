import { Router } from "express";
import crypto from "node:crypto";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { dbOrThrow, parse, asyncHandler, ApiError, notFound, maskPhone } from "./helpers";
import { recordAudit, requireAuth, requireOrg, requirePermission } from "../auth";
import {
  authorityQueries, checks, comments, deviationChecks, documents, findings, findingDiffs, organizations, outbox,
  planValues, projects, reports, revisions, rulePacks, rules as rulesTable, shareLinks, submissions, lookupTables,
  checklistTemplates, notifications,
} from "../../drizzle/schema";
import { getProject, getLatestCheck, getPack, projectFacts, projectChecklist, projectSummary } from "./projects";
import { evaluateRule, summarise, type LookupTable, type RuleDefinition } from "../domain/rules";
import { buildReportPdf } from "../domain/reportPdf";
import { hashToken, randomToken } from "../auth";
import { storagePutPrivate } from "../storage";
import { PRECHECK_DISCLAIMER, SAMPLE_BANNER } from "../../shared/constants";
import { buildChecklist } from "../domain/checklist";
import type { ChecklistItemDef } from "../domain/rulePackData";

export const checksRouter = Router();
checksRouter.use(requireAuth, requireOrg);

async function checkPayload(checkId: string, orgId: string) {
  const db = await dbOrThrow();
  const [check] = await db.select().from(checks).where(and(eq(checks.id, checkId), eq(checks.orgId, orgId)));
  if (!check) throw notFound("Check");
  const project = await getProject(check.projectId, orgId);
  const pack = await getPack(check.packId);
  const ruleRows = await db.select().from(rulesTable).where(eq(rulesTable.packId, check.packId));
  const findingRows = await db.select().from(findings).where(eq(findings.checkId, check.id));
  const merged = findingRows.map((f) => {
    const rule = ruleRows.find((r) => r.code === f.ruleId || r.id === f.ruleId);
    return {
      ...f,
      title: rule?.title ?? f.ruleCode,
      clauseRef: rule?.clauseRef ?? "—",
      clauseText: rule?.clauseText ?? "",
      page: rule?.page ?? null,
      sourceTitle: "Building bye-laws",
    };
  });
  const commentRows = await db.select().from(comments).where(and(eq(comments.orgId, orgId), eq(comments.entity, "check"), eq(comments.entityId, check.id))).orderBy(desc(comments.createdAt));
  return { check, project: { ...project, clientPhone: maskPhone(project.clientPhone) }, pack, findings: merged, comments: commentRows };
}

checksRouter.post("/projects/:id/checks", requirePermission("checks.run"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const body = parse(z.object({ revisionId: z.string().optional() }), req.body);
  const db = await dbOrThrow();
  const revisionRows = await db.select().from(revisions).where(eq(revisions.projectId, project.id)).orderBy(desc(revisions.number));
  const revision = body.revisionId ? revisionRows.find((r) => r.id === body.revisionId) : revisionRows[0];
  if (!revision) throw notFound("Revision");
  const pack = await getPack(project.pinnedPackId);
  const ruleRows = await db.select().from(rulesTable).where(eq(rulesTable.packId, pack.id)).orderBy(asc(rulesTable.sortOrder));
  const tableRows = await db.select().from(lookupTables).where(eq(lookupTables.packId, pack.id));
  const tables = Object.fromEntries(tableRows.map((t) => [t.key, { key: t.key, label: t.label, columns: t.columns as string[], rows: t.rows as Record<string, number | string>[] }])) as Record<string, LookupTable>;
  const facts = await projectFacts(project, revision.id);

  const started = Date.now();
  const results = ruleRows.map((row) => {
    const expression = row.expression as { kind: "limit" | "condition"; measured: RuleDefinition["measured"]; allowed: RuleDefinition["allowed"]; cmp: "gte" | "lte" | "eq"; unit: RuleDefinition["unit"]; tolerancePct: number; location: RuleDefinition["location"] };
    const definition: RuleDefinition = {
      code: row.code, title: row.title, category: row.category, clauseRef: row.clauseRef, clauseText: row.clauseText,
      page: row.page ?? 0, appliesWhen: (row.appliesWhen ?? undefined) as RuleDefinition["appliesWhen"],
      kind: expression.kind, measured: expression.measured, allowed: expression.allowed ?? undefined, cmp: expression.cmp,
      unit: expression.unit, tolerancePct: expression.tolerancePct, location: expression.location ?? undefined,
      fixTemplate: row.fixTemplate ?? undefined,
      explanationTemplate: (row.messages as { explanation?: string } | null)?.explanation ?? undefined,
      tests: [],
    };
    return { row, definition, evaluation: evaluateRule(definition, facts, tables) };
  });
  const duration = Date.now() - started;
  const summary = summarise(results);
  const checkId = crypto.randomUUID();
  await db.insert(checks).values({ id: checkId, orgId: project.orgId, projectId: project.id, revisionId: revision.id, packId: pack.id, ranBy: req.auth!.user.id, durationMs: duration, summary });

  const findingRows = results.map(({ row, definition, evaluation }) => ({
    id: crypto.randomUUID(), orgId: project.orgId, checkId, ruleId: row.code, ruleCode: row.code, category: row.category,
    status: evaluation.status, measured: evaluation.measured, allowed: evaluation.allowed, unit: evaluation.unit,
    difference: evaluation.difference, location: definition.location ?? null, explanation: evaluation.explanation,
    fix: evaluation.fix, resolution: "open" as const,
  }));
  for (let i = 0; i < findingRows.length; i += 200) await db.insert(findings).values(findingRows.slice(i, i + 200));

  const previous = await db.select().from(checks).where(and(eq(checks.projectId, project.id))).orderBy(desc(checks.ranAt)).limit(2);
  const prior = previous.find((c) => c.id !== checkId);
  if (prior) {
    const priorFindings = await db.select().from(findings).where(eq(findings.checkId, prior.id));
    const diffs: Record<string, unknown>[] = [];
    for (const f of findingRows) {
      const old = priorFindings.find((p) => p.ruleCode === f.ruleCode);
      const change = !old ? "new" : (old.status === "fail" || old.status === "warning" || old.status === "needs_info") && (f.status === "pass") ? "resolved" : old.status === f.status ? "unchanged" : "changed";
      diffs.push({ id: crypto.randomUUID(), fromCheckId: prior.id, toCheckId: checkId, ruleId: f.ruleCode, change });
    }
    for (let i = 0; i < diffs.length; i += 200) await db.insert(findingDiffs).values(diffs.slice(i, i + 200) as never);
  }

  const checklist = await projectChecklist(project, revision.id);
  const openWarnings = findingRows.filter((f) => f.status === "warning").length;
  let status: typeof projects.$inferInsert.status = "checking";
  if ((summary.fail ?? 0) > 0 || (summary.needs_info ?? 0) > 0) status = "needs_fixes";
  else if (checklist.summary.complete && openWarnings === 0) status = "ready";
  await db.update(projects).set({ status }).where(eq(projects.id, project.id));
  await recordAudit({ orgId: project.orgId, actorId: req.auth!.user.id, action: "check.run", entity: "check", entityId: checkId, summary: `Check on ${project.name}: ${summary.fail} fail, ${summary.warning} warning`, ip: req.ip });
  res.status(201).json({ id: checkId, durationMs: duration, summary, projectStatus: status });
}));

checksRouter.get("/checks/:id", asyncHandler(async (req, res) => {
  res.json(await checkPayload(req.params.id, req.auth!.org!.id));
}));

checksRouter.get("/checks/:id/diff", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const [check] = await db.select().from(checks).where(and(eq(checks.id, req.params.id), eq(checks.orgId, req.auth!.org!.id)));
  if (!check) throw notFound("Check");
  const from = String(req.query.from ?? "");
  const rows = from
    ? await db.select().from(findingDiffs).where(and(eq(findingDiffs.toCheckId, check.id), eq(findingDiffs.fromCheckId, from)))
    : await db.select().from(findingDiffs).where(eq(findingDiffs.toCheckId, check.id));
  const priorChecks = await db.select().from(checks).where(eq(checks.projectId, check.projectId)).orderBy(desc(checks.ranAt));
  res.json({ items: rows, checks: priorChecks.map((c) => ({ id: c.id, ranAt: c.ranAt, summary: c.summary })) });
}));

checksRouter.post("/checks/:id/comments", asyncHandler(async (req, res) => {
  const body = parse(z.object({ body: z.string().trim().min(1, "Write a comment.") }), req.body);
  const db = await dbOrThrow();
  const [check] = await db.select().from(checks).where(and(eq(checks.id, req.params.id), eq(checks.orgId, req.auth!.org!.id)));
  if (!check) throw notFound("Check");
  const id = crypto.randomUUID();
  await db.insert(comments).values({ id, orgId: check.orgId, entity: "check", entityId: check.id, body: body.body, userId: req.auth!.user.id });
  const [row] = await db.select().from(comments).where(eq(comments.id, id));
  res.status(201).json({ ...row, author: req.auth!.user.name });
}));

checksRouter.patch("/findings/:id", requirePermission("findings.resolve"), asyncHandler(async (req, res) => {
  const body = parse(z.object({
    resolution: z.enum(["open", "fixed", "accepted_with_note"]),
    note: z.string().trim().optional(),
  }), req.body);
  const db = await dbOrThrow();
  const [finding] = await db.select().from(findings).where(and(eq(findings.id, req.params.id), eq(findings.orgId, req.auth!.org!.id)));
  if (!finding) throw notFound("Finding");
  if (body.resolution === "accepted_with_note" && (!body.note || body.note.length < 3)) {
    throw new ApiError(400, "NOTE_REQUIRED", "Add a note explaining why this warning is accepted.", { note: "A note is required." });
  }
  if (body.resolution === "accepted_with_note" && finding.status !== "warning") {
    throw new ApiError(400, "NOT_WARNING", "Only warnings can be accepted with a note. Fix failures on the drawing and run the check again.");
  }
  await db.update(findings).set({ resolution: body.resolution, note: body.note ?? null, resolvedBy: req.auth!.user.id }).where(eq(findings.id, finding.id));
  const [check] = await db.select().from(checks).where(eq(checks.id, finding.checkId));
  if (check) {
    const all = await db.select().from(findings).where(eq(findings.checkId, check.id));
    const project = await getProject(check.projectId, check.orgId);
    const checklist = await projectChecklist(project, check.revisionId);
    const openFails = all.filter((f) => f.status === "fail" || f.status === "needs_info").length;
    const openWarnings = all.filter((f) => f.status === "warning" && f.resolution !== "accepted_with_note").length;
    const status = openFails ? "needs_fixes" : checklist.summary.complete && openWarnings === 0 ? "ready" : "checking";
    await db.update(projects).set({ status }).where(eq(projects.id, project.id));
  }
  res.json({ ok: true });
}));

/* ------------------------------------------------------------ documents */

export const documentsRouter = Router();
documentsRouter.use(requireAuth, requireOrg);

documentsRouter.get("/:id/checklist", asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const [rev] = await db.select().from(revisions).where(eq(revisions.projectId, project.id)).orderBy(desc(revisions.number)).limit(1);
  if (!rev) throw notFound("Revision");
  const { entries, summary } = await projectChecklist(project, rev.id);
  const docs = await db.select().from(documents).where(and(eq(documents.projectId, project.id), isNull(documents.deletedAt))).orderBy(desc(documents.createdAt));
  res.json({ entries, summary, documents: docs });
}));

documentsRouter.post("/:id/documents", requirePermission("projects.write"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const body = parse(z.object({
    type: z.string().min(2),
    title: z.string().trim().min(2, "Give the document a title."),
    fileName: z.string().optional(),
    data: z.string().optional(),
    issuedOn: z.string().optional(),
    expiresOn: z.string().optional(),
  }), req.body);
  const db = await dbOrThrow();
  const id = crypto.randomUUID();
  let filePath: string | null = null;
  if (body.data) {
    const buffer = Buffer.from(body.data, "base64");
    if (buffer.length > 20 * 1024 * 1024) throw new ApiError(413, "TOO_LARGE", "Documents can be up to 20 MB.");
    filePath = (await storagePutPrivate(`documents/${project.orgId}/${id}/${body.fileName ?? "document"}`, buffer, "application/octet-stream")).key;
  }
  const expiresOn = body.expiresOn ? new Date(body.expiresOn) : null;
  const days = expiresOn ? Math.ceil((expiresOn.getTime() - Date.now()) / 86_400_000) : null;
  const status = expiresOn && days! < 0 ? "expired" : expiresOn && days! <= 30 ? "expiring" : "present";
  await db.insert(documents).values({
    id, orgId: project.orgId, projectId: project.id, type: body.type, title: body.title,
    fileName: body.fileName ?? null, filePath,
    issuedOn: body.issuedOn ? new Date(body.issuedOn) : null, expiresOn,
    status, uploadedBy: req.auth!.user.id,
  });
  const checklist = await projectChecklist(project, (await db.select().from(revisions).where(eq(revisions.projectId, project.id)).orderBy(desc(revisions.number)).limit(1))[0].id);
  if (project.status === "ready" && !checklist.summary.complete) await db.update(projects).set({ status: "checking" }).where(eq(projects.id, project.id));
  await recordAudit({ orgId: project.orgId, actorId: req.auth!.user.id, action: "document.added", entity: "document", entityId: id, summary: `Added ${body.title}` });
  res.status(201).json({ id, status });
}));

documentsRouter.delete("/:id/documents/:documentId", requirePermission("projects.write"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  await db.update(documents).set({ deletedAt: new Date() }).where(and(eq(documents.id, req.params.documentId), eq(documents.projectId, project.id)));
  await db.update(projects).set({ status: "checking" }).where(and(eq(projects.id, project.id), eq(projects.status, "ready")));
  res.json({ ok: true });
}));

/* -------------------------------------------------------------- reports */

export const reportsRouter = Router();
reportsRouter.use(requireAuth, requireOrg);

async function reportData(reportId: string, orgId: string) {
  const db = await dbOrThrow();
  const [report] = await db.select().from(reports).where(and(eq(reports.id, reportId), eq(reports.orgId, orgId)));
  if (!report) throw notFound("Report");
  const project = await getProject(report.projectId, orgId);
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
  const payload = await checkPayload(report.checkId, orgId);
  const values = Object.fromEntries((await db.select().from(planValues).where(eq(planValues.revisionId, payload.check.revisionId))).map((v) => [v.key, v.value]));
  const checklist = await projectChecklist(project, payload.check.revisionId);
  return { report, project, org, payload, values, checklist };
}

reportsRouter.post("/projects/:id/reports", requirePermission("reports.approve"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const body = parse(z.object({ checkId: z.string().optional() }), req.body);
  const db = await dbOrThrow();
  const check = body.checkId ? (await db.select().from(checks).where(and(eq(checks.id, body.checkId), eq(checks.projectId, project.id))))[0] : await getLatestCheck(project.id);
  if (!check) throw new ApiError(400, "NO_CHECK", "Run a check before generating a report.");
  const id = crypto.randomUUID();
  await db.insert(reports).values({ id, orgId: project.orgId, projectId: project.id, checkId: check.id, status: "draft" });
  await recordAudit({ orgId: project.orgId, actorId: req.auth!.user.id, action: "report.generated", entity: "report", entityId: id, summary: `Report for ${project.name}` });
  res.status(201).json({ id });
}));

reportsRouter.get("/reports", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const rows = await db.select({ report: reports, project: projects }).from(reports).innerJoin(projects, eq(reports.projectId, projects.id)).where(eq(reports.orgId, req.auth!.org!.id)).orderBy(desc(reports.createdAt)).limit(100);
  res.json({ items: rows.map((r) => ({ ...r.report, projectName: r.project.name, projectStatus: r.project.status })) });
}));

reportsRouter.get("/reports/:id", asyncHandler(async (req, res) => {
  const { report, project, org, payload, values, checklist } = await reportData(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const links = await db.select().from(shareLinks).where(eq(shareLinks.reportId, report.id)).orderBy(desc(shareLinks.createdAt));
  res.json({
    report, project: { ...project, clientPhone: maskPhone(project.clientPhone) },
    firm: { name: org.name, logoUrl: org.logoUrl },
    check: payload.check, pack: payload.pack, findings: payload.findings,
    checklist: checklist.entries, checklistSummary: checklist.summary,
    values, shareLinks: links.map((l) => ({ id: l.id, expiresAt: l.expiresAt, views: l.views, revokedAt: l.revokedAt, createdAt: l.createdAt })),
    sampleBanner: payload.pack.status === "sample" ? SAMPLE_BANNER : null,
    disclaimer: PRECHECK_DISCLAIMER,
  });
}));

reportsRouter.post("/reports/:id/approve", requirePermission("reports.approve"), asyncHandler(async (req, res) => {
  const { report, project } = await reportData(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const openFails = await db.select().from(findings).where(and(eq(findings.checkId, report.checkId), eq(findings.status, "fail")));
  if (openFails.length) throw new ApiError(409, "OPEN_FAILS", `This report has ${openFails.length} open failure${openFails.length === 1 ? "" : "s"}. Fix them and run the check again before approving.`);
  await db.update(reports).set({ status: "approved", approvedBy: req.auth!.user.id, approvedAt: new Date() }).where(eq(reports.id, report.id));
  await recordAudit({ orgId: project.orgId, actorId: req.auth!.user.id, action: "report.approved", entity: "report", entityId: report.id, summary: `Approved report for ${project.name}` });
  res.json({ ok: true });
}));

reportsRouter.get("/reports/:id/pdf", asyncHandler(async (req, res) => {
  const { report, project, org, payload, values, checklist } = await reportData(req.params.id, req.auth!.org!.id);
  const total = values.total_counted_area_mm2 ?? 0;
  const plot = values.plot_area_mm2 ?? 1;
  const footprint = values.ground_footprint_mm2 ?? 0;
  const pdf = await buildReportPdf({
    firm: org.name, project: project.name, client: project.clientName, surveyNo: project.surveyNo ?? "—", address: project.address ?? "",
    packName: payload.pack.name, packVersion: payload.pack.version, packStatus: payload.pack.status,
    generatedAt: new Date(), summary: payload.check.summary as Record<string, number>,
    findings: payload.findings.map((f) => ({ ...f, title: f.title, clauseText: f.clauseText })),
    checklist: checklist.entries.map((e) => ({ title: e.title, status: e.status, type: e.type, expiresOn: e.expiresOn })),
    far: total / plot, plotAreaM2: plot / 1_000_000, coveragePct: (footprint / plot) * 100,
    setbacks: { front: values.setback_front_mm ?? 0, rear: values.setback_rear_mm ?? 0, left: values.setback_left_mm ?? 0, right: values.setback_right_mm ?? 0 },
  });
  const key = (await storagePutPrivate(`reports/${project.orgId}/${report.id}.pdf`, pdf, "application/pdf")).key;
  await dbOrThrow().then((db) => db.update(reports).set({ pdfPath: key }).where(eq(reports.id, report.id)));
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="anumati-report-${project.id.slice(0, 8)}.pdf"`);
  res.send(pdf);
}));

reportsRouter.post("/reports/:id/share-links", requirePermission("reports.approve"), asyncHandler(async (req, res) => {
  const { report, project } = await reportData(req.params.id, req.auth!.org!.id);
  if (report.status !== "approved") throw new ApiError(409, "NOT_APPROVED", "Approve the report before creating a share link.");
  const body = parse(z.object({ expiresInDays: z.number().int().min(1).max(365).default(30), sendEmail: z.boolean().default(false) }), req.body);
  const db = await dbOrThrow();
  const token = randomToken();
  const id = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + body.expiresInDays * 86400000);
  await db.insert(shareLinks).values({ id, orgId: project.orgId, reportId: report.id, tokenHash: hashToken(token), expiresAt, createdBy: req.auth!.user.id });
  if (body.sendEmail) {
    await db.insert(outbox).values({ id: crypto.randomUUID(), orgId: project.orgId, channel: "email", recipient: `${project.clientName.toLowerCase().replace(/\s+/g, ".")}@client.demo`, subject: `Your permit pre-check report for ${project.name}`, body: `Demo mode: this link would be emailed: ${process.env.APP_URL ?? ""}/r/${token}`, simulated: true });
  }
  await recordAudit({ orgId: project.orgId, actorId: req.auth!.user.id, action: "share_link.created", entity: "report", entityId: report.id, summary: `Share link for ${project.name}` });
  res.status(201).json({ id, token, url: `/r/${token}`, expiresAt });
}));

reportsRouter.delete("/share-links/:id", requirePermission("reports.approve"), asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  await db.update(shareLinks).set({ revokedAt: new Date() }).where(and(eq(shareLinks.id, req.params.id), eq(shareLinks.orgId, req.auth!.org!.id)));
  res.json({ ok: true });
}));

/* ---------------------------------------------------------- submissions */

export const submissionsRouter = Router();
submissionsRouter.use(requireAuth, requireOrg);

submissionsRouter.post("/projects/:id/submissions", requirePermission("submissions.write"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const checklist = await projectChecklist(project, (await db.select().from(revisions).where(eq(revisions.projectId, project.id)).orderBy(desc(revisions.number)).limit(1))[0].id);
  const latest = await getLatestCheck(project.id);
  if (!latest) throw new ApiError(409, "NO_CHECK", "Run a check before recording a submission.");
  const summary = latest.summary as Record<string, number>;
  if ((summary.fail ?? 0) > 0 || (summary.needs_info ?? 0) > 0 || !checklist.summary.complete) {
    throw new ApiError(409, "NOT_READY", "The project is not ready to submit: resolve failures, fill missing values and complete the document checklist.");
  }
  const revision = (await db.select().from(revisions).where(eq(revisions.projectId, project.id)).orderBy(desc(revisions.number)).limit(1))[0];
  const id = crypto.randomUUID();
  const referenceNo = `SIM/BLR/${new Date().getFullYear()}/${String(Math.floor(Math.random() * 9000) + 1000)}`;
  await db.insert(submissions).values({ id, orgId: project.orgId, projectId: project.id, revisionId: revision.id, referenceNo, outcome: "pending", simulated: true });
  await db.update(projects).set({ status: "submitted" }).where(eq(projects.id, project.id));
  await db.insert(outbox).values({ id: crypto.randomUUID(), orgId: project.orgId, channel: "portal", recipient: "simulated-authority-portal", subject: `Submission ${referenceNo}`, body: "Demo mode: this application was recorded in the simulated portal, not sent to a government system.", simulated: true });
  await recordAudit({ orgId: project.orgId, actorId: req.auth!.user.id, action: "submission.created", entity: "submission", entityId: id, summary: `Submitted ${project.name} (${referenceNo})` });
  res.status(201).json({ id, referenceNo, simulated: true });
}));

submissionsRouter.patch("/submissions/:id", requirePermission("submissions.write"), asyncHandler(async (req, res) => {
  const body = parse(z.object({ outcome: z.enum(["pending", "approved", "rejected", "query"]) }), req.body);
  const db = await dbOrThrow();
  const [row] = await db.select().from(submissions).where(and(eq(submissions.id, req.params.id), eq(submissions.orgId, req.auth!.org!.id)));
  if (!row) throw notFound("Submission");
  await db.update(submissions).set({ outcome: body.outcome, decidedAt: body.outcome === "pending" ? null : new Date() }).where(eq(submissions.id, row.id));
  const projectStatus = body.outcome === "approved" ? "approved" : body.outcome === "rejected" ? "rejected" : body.outcome === "query" ? "query" : "submitted";
  await db.update(projects).set({ status: projectStatus }).where(eq(projects.id, row.projectId));
  await recordAudit({ orgId: row.orgId, actorId: req.auth!.user.id, action: "submission.outcome", entity: "submission", entityId: row.id, summary: `Outcome recorded: ${body.outcome}` });
  res.json({ ok: true });
}));

submissionsRouter.post("/projects/:id/queries", requirePermission("submissions.write"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const body = parse(z.object({ text: z.string().trim().min(5, "Describe the authority's query."), dueOn: z.string(), submissionId: z.string().optional() }), req.body);
  const db = await dbOrThrow();
  const id = crypto.randomUUID();
  await db.insert(authorityQueries).values({ id, orgId: project.orgId, projectId: project.id, submissionId: body.submissionId ?? null, text: body.text, dueOn: new Date(body.dueOn) });
  await db.update(projects).set({ status: "query" }).where(eq(projects.id, project.id));
  res.status(201).json({ id });
}));

submissionsRouter.patch("/queries/:id", requirePermission("submissions.write"), asyncHandler(async (req, res) => {
  const body = parse(z.object({ status: z.enum(["open", "answered"]), response: z.string().trim().optional() }), req.body);
  const db = await dbOrThrow();
  const [row] = await db.select().from(authorityQueries).where(and(eq(authorityQueries.id, req.params.id), eq(authorityQueries.orgId, req.auth!.org!.id)));
  if (!row) throw notFound("Query");
  if (body.status === "answered" && (!body.response || body.response.length < 3)) throw new ApiError(400, "RESPONSE_REQUIRED", "Write the response before marking this query answered.", { response: "Write the response." });
  await db.update(authorityQueries).set({ status: body.status, response: body.response ?? null }).where(eq(authorityQueries.id, row.id));
  res.json({ ok: true });
}));

/* ----------------------------------------------------------- deviation */

submissionsRouter.get("/projects/:id/deviation-checks", asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const rows = await db.select().from(deviationChecks).where(eq(deviationChecks.projectId, project.id)).orderBy(desc(deviationChecks.createdAt));
  const revisionsRows = await db.select().from(revisions).where(eq(revisions.projectId, project.id)).orderBy(desc(revisions.number));
  res.json({ items: rows, revisions: revisionsRows });
}));

submissionsRouter.post("/projects/:id/deviation-checks", requirePermission("checks.run"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const body = parse(z.object({
    sanctionedRevisionId: z.string(),
    asBuilt: z.record(z.string(), z.number()),
  }), req.body);
  const db = await dbOrThrow();
  const [rev] = await db.select().from(revisions).where(and(eq(revisions.id, body.sanctionedRevisionId), eq(revisions.projectId, project.id)));
  if (!rev) throw notFound("Revision");
  const values = await db.select().from(planValues).where(eq(planValues.revisionId, rev.id));
  const pack = await getPack(project.pinnedPackId);
  const results = Object.entries(body.asBuilt).map(([key, value]) => {
    const sanctioned = values.find((v) => v.key === key)?.value ?? 0;
    const deviationPct = sanctioned ? Math.round(((value - sanctioned) / sanctioned) * 1000) / 10 : 0;
    return { key, sanctioned, asBuilt: value, deviationPct, withinTolerance: Math.abs(deviationPct) <= pack.tolerancePct };
  });
  const id = crypto.randomUUID();
  await db.insert(deviationChecks).values({ id, orgId: project.orgId, projectId: project.id, sanctionedRevisionId: rev.id, asBuilt: body.asBuilt, results, tolerancePct: pack.tolerancePct, createdBy: req.auth!.user.id });
  await recordAudit({ orgId: project.orgId, actorId: req.auth!.user.id, action: "deviation.run", entity: "deviation", entityId: id, summary: `Deviation check on ${project.name}` });
  res.status(201).json({ id, results, tolerancePct: pack.tolerancePct });
}));

void notifications;
void checklistTemplates;
void buildChecklist;
void asc;
void projectSummary;
