import { Router } from "express";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { dbOrThrow, asyncHandler, ApiError, rateLimit, maskPhone } from "./helpers";
import { hashToken } from "../auth";
import {
  checks, checklistTemplates, documents, findings, organizations, planValues, projects, reports, revisions,
  rulePacks, rules as rulesTable, shareLinks,
} from "../../drizzle/schema";
import { buildChecklist } from "../domain/checklist";
import type { ChecklistItemDef } from "../domain/rulePackData";
import { buildReportPdf } from "../domain/reportPdf";
import { PRECHECK_DISCLAIMER, SAMPLE_BANNER } from "../../shared/constants";

export const shareRouter = Router();

async function sharePayload(token: string, countView: boolean) {
  const db = await dbOrThrow();
  const [link] = await db.select().from(shareLinks).where(eq(shareLinks.tokenHash, hashToken(token)));
  if (!link) throw new ApiError(404, "NOT_FOUND", "This report link is not valid. Ask the firm for a new link.");
  if (link.revokedAt) throw new ApiError(410, "REVOKED", "This report link has been revoked by the firm.");
  if (link.expiresAt.getTime() < Date.now()) throw new ApiError(410, "EXPIRED", "This report link has expired. Ask the firm for a new link.");
  if (countView) await db.update(shareLinks).set({ views: link.views + 1 }).where(eq(shareLinks.id, link.id));

  const [report] = await db.select().from(reports).where(eq(reports.id, link.reportId));
  if (!report) throw new ApiError(404, "NOT_FOUND", "This report is no longer available.");
  const [project] = await db.select().from(projects).where(eq(projects.id, report.projectId));
  const [org] = await db.select().from(organizations).where(eq(organizations.id, report.orgId));
  const [check] = await db.select().from(checks).where(eq(checks.id, report.checkId));
  const [pack] = await db.select().from(rulePacks).where(eq(rulePacks.id, check.packId));
  const ruleRows = await db.select().from(rulesTable).where(eq(rulesTable.packId, pack.id));
  const findingRows = await db.select().from(findings).where(eq(findings.checkId, check.id)).orderBy(asc(findings.ruleCode));
  const values = Object.fromEntries((await db.select().from(planValues).where(eq(planValues.revisionId, check.revisionId))).map((v) => [v.key, v.value]));
  const [template] = await db.select().from(checklistTemplates).where(eq(checklistTemplates.packId, pack.id));
  const docRows = await db.select().from(documents).where(and(eq(documents.projectId, project.id), isNull(documents.deletedAt)));
  const facts: Record<string, number | boolean | string> = { ...values, road_width_mm: project.roadWidthMm, units_count: project.unitsCount, use_type: project.useType, application_type: project.applicationType };
  const checklist = buildChecklist((template?.items ?? []) as ChecklistItemDef[], facts, docRows);
  const [rev] = await db.select().from(revisions).where(eq(revisions.id, check.revisionId));

  return {
    reportId: report.id,
    status: report.status,
    firm: { name: org.name, logoUrl: org.logoUrl },
    project: { name: project.name, client: project.clientName, surveyNo: project.surveyNo, address: project.address, phone: maskPhone(project.clientPhone), revision: rev?.number ?? 1 },
    pack: { name: pack.name, version: pack.version, status: pack.status, effectiveFrom: pack.effectiveFrom, tolerancePct: pack.tolerancePct },
    check: { ranAt: check.ranAt, summary: check.summary, durationMs: check.durationMs },
    findings: findingRows.map((f) => {
      const rule = ruleRows.find((r) => r.code === f.ruleId || r.id === f.ruleId);
      return { id: f.id, ruleCode: f.ruleCode, title: rule?.title ?? f.ruleCode, category: f.category, status: f.status, measured: f.measured, allowed: f.allowed, unit: f.unit, difference: f.difference, explanation: f.explanation, fix: f.fix, clauseRef: rule?.clauseRef ?? "—", clauseText: rule?.clauseText ?? "", page: rule?.page ?? null, resolution: f.resolution };
    }),
    values,
    checklist,
    sampleBanner: pack.status === "sample" ? SAMPLE_BANNER : null,
    disclaimer: PRECHECK_DISCLAIMER,
    expiresAt: link.expiresAt,
  };
}

shareRouter.get("/:token", asyncHandler(async (req, res) => {
  rateLimit(`share:${req.ip}`, 120, 60 * 1000);
  res.json(await sharePayload(req.params.token, true));
}));

shareRouter.get("/:token/pdf", asyncHandler(async (req, res) => {
  rateLimit(`share-pdf:${req.ip}`, 20, 60 * 1000);
  const data = await sharePayload(req.params.token, false);
  const total = Number(data.values.total_counted_area_mm2 ?? 0);
  const plot = Number(data.values.plot_area_mm2 ?? 1);
  const pdf = await buildReportPdf({
    firm: data.firm.name, project: data.project.name, client: data.project.client, surveyNo: data.project.surveyNo ?? "—", address: data.project.address ?? "",
    packName: data.pack.name, packVersion: data.pack.version, packStatus: data.pack.status, generatedAt: new Date(),
    summary: data.check.summary as Record<string, number>,
    findings: data.findings.map((f) => ({ ...f, clauseText: f.clauseText })),
    checklist: data.checklist.map((c) => ({ title: c.title, status: c.status, type: c.type, expiresOn: c.expiresOn })),
    far: total / plot, plotAreaM2: plot / 1_000_000, coveragePct: (Number(data.values.ground_footprint_mm2 ?? 0) / plot) * 100,
    setbacks: {
      front: Number(data.values.setback_front_mm ?? 0), rear: Number(data.values.setback_rear_mm ?? 0),
      left: Number(data.values.setback_left_mm ?? 0), right: Number(data.values.setback_right_mm ?? 0),
    },
  });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="anumati-shared-report.pdf"`);
  res.send(pdf);
}));

void desc;
