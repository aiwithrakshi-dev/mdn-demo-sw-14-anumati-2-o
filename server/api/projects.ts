import { Router } from "express";
import crypto from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, like, or, sql } from "drizzle-orm";
import { z } from "zod";
import { dbOrThrow, parse, asyncHandler, ApiError, notFound, forbidden, maskPhone } from "./helpers";
import { recordAudit, requireAuth, requireOrg, requirePermission } from "../auth";
import {
  auditLog, checks, drawings, findings, geometry, lookupTables, organizations, planValues, projects, reports,
  revisions, rulePacks, rules as rulesTable, checklistTemplates, documents, submissions, authorityQueries,
} from "../../drizzle/schema";
import { buildChecklist, checklistSummary } from "../domain/checklist";
import { computePlan, largest, parseDxf, type ComputedPlan } from "../domain/dxf";
import { buildDxf, buildPdf } from "../domain/sampleFiles";
import { polygonArea } from "../domain/geometry";
import { storageGetSignedUrl, storagePutPrivate } from "../storage";
import type { Point } from "../../shared/constants";
import type { ChecklistItemDef } from "../domain/rulePackData";
import type { LookupTable } from "../domain/rules";

export const projectsRouter = Router();
projectsRouter.use(requireAuth, requireOrg);

export async function getProject(id: string, orgId: string) {
  const db = await dbOrThrow();
  const rows = await db.select().from(projects).where(and(eq(projects.id, id), eq(projects.orgId, orgId), isNull(projects.deletedAt))).limit(1);
  if (!rows[0]) throw notFound("Project");
  return rows[0];
}

export async function getLatestCheck(projectId: string) {
  const db = await dbOrThrow();
  const rows = await db.select().from(checks).where(eq(checks.projectId, projectId)).orderBy(desc(checks.ranAt)).limit(1);
  return rows[0] ?? null;
}

export async function getPack(packId: string) {
  const db = await dbOrThrow();
  const [pack] = await db.select().from(rulePacks).where(eq(rulePacks.id, packId)).limit(1);
  if (!pack) throw notFound("Rule pack");
  return pack;
}

export async function planMap(revisionId: string) {
  const db = await dbOrThrow();
  const rows = await db.select().from(planValues).where(eq(planValues.revisionId, revisionId));
  return Object.fromEntries(rows.map((r) => [r.key, r]));
}

export async function projectFacts(project: typeof projects.$inferSelect, revisionId: string): Promise<Record<string, number | boolean | string>> {
  const values = await planMap(revisionId);
  const facts: Record<string, number | boolean | string> = {};
  for (const [k, v] of Object.entries(values)) facts[k] = v.value;
  facts.plot_area_mm2 = values.plot_area_mm2?.value ?? Number((project.plotShape as { width_mm?: number })?.width_mm ?? 0) * Number((project.plotShape as { depth_mm?: number })?.depth_mm ?? 0);
  facts.road_width_mm = project.roadWidthMm;
  facts.units_count = project.unitsCount;
  facts.use_type = project.useType;
  facts.application_type = project.applicationType;
  facts.floors = values.floors?.value ?? 1;
  return facts;
}

export async function projectChecklist(project: typeof projects.$inferSelect, revisionId: string) {
  const db = await dbOrThrow();
  const [template] = await db.select().from(checklistTemplates).where(eq(checklistTemplates.packId, project.pinnedPackId)).limit(1);
  const docRows = await db.select().from(documents).where(and(eq(documents.projectId, project.id), isNull(documents.deletedAt)));
  const facts = await projectFacts(project, revisionId);
  const entries = buildChecklist((template?.items ?? []) as ChecklistItemDef[], facts, docRows);
  return { entries, summary: checklistSummary(entries) };
}

export async function projectSummary(project: typeof projects.$inferSelect) {
  const db = await dbOrThrow();
  const revRows = await db.select().from(revisions).where(eq(revisions.projectId, project.id)).orderBy(desc(revisions.number));
  const latestRevision = revRows[0];
  const latestCheck = await getLatestCheck(project.id);
  const checklist = latestRevision ? await projectChecklist(project, latestRevision.id) : null;
  const pack = await getPack(project.pinnedPackId);
  const summary = (latestCheck?.summary ?? {}) as Record<string, number>;
  let nextAction = "Upload drawings";
  if (latestRevision) {
    if (!latestCheck) nextAction = "Run the first check";
    else if ((summary.fail ?? 0) > 0) nextAction = `Fix ${summary.fail} failing finding${summary.fail === 1 ? "" : "s"}`;
    else if ((summary.needs_info ?? 0) > 0) nextAction = `Fill ${summary.needs_info} missing plan value${summary.needs_info === 1 ? "" : "s"}`;
    else if (checklist && !checklist.summary.complete) nextAction = `Add ${checklist.summary.missing + checklist.summary.expired} required document${checklist.summary.missing + checklist.summary.expired === 1 ? "" : "s"}`;
    else nextAction = "Approve the report and share it";
  }
  return {
    ...project,
    clientPhone: maskPhone(project.clientPhone),
    latestRevision: latestRevision ?? null,
    latestCheck: latestCheck ? { id: latestCheck.id, ranAt: latestCheck.ranAt, summary, packId: latestCheck.packId, durationMs: latestCheck.durationMs } : null,
    checklist: checklist?.summary ?? null,
    pack: { id: pack.id, name: pack.name, version: pack.version, status: pack.status },
    nextAction,
    revisionCount: revRows.length,
  };
}

const projectInput = z.object({
  name: z.string().trim().min(2, "Give the project a name."),
  clientName: z.string().trim().min(2, "Enter the client's name."),
  clientPhone: z.string().trim().optional().default(""),
  surveyNo: z.string().trim().optional().default(""),
  address: z.string().trim().optional().default(""),
  zone: z.string().trim().optional().default("Residential"),
  roadWidthMm: z.number().int().min(3000, "Road width must be at least 3 m.").max(60000),
  plotWidthMm: z.number().int().min(3000, "Plot width must be at least 3 m."),
  plotDepthMm: z.number().int().min(3000, "Plot depth must be at least 3 m."),
  useType: z.enum(["residential", "commercial", "mixed", "institutional"]).default("residential"),
  applicationType: z.enum(["new_building", "alteration", "deviation"]).default("new_building"),
  unitsCount: z.number().int().min(1).max(200).default(1),
  jurisdictionId: z.string().optional(),
});

projectsRouter.get("/", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const q = String(req.query.q ?? "").trim();
  const status = String(req.query.status ?? "");
  const limit = Math.min(100, Number(req.query.limit ?? 50));
  const conditions = [eq(projects.orgId, req.auth!.org!.id), isNull(projects.deletedAt)];
  if (status && status !== "all") conditions.push(eq(projects.status, status as "draft"));
  if (q) conditions.push(or(like(projects.name, `%${q}%`), like(projects.clientName, `%${q}%`), like(projects.surveyNo, `%${q}%`))!);
  const rows = await db.select().from(projects).where(and(...conditions)).orderBy(desc(projects.updatedAt)).limit(limit + 1);
  const items = await Promise.all(rows.slice(0, limit).map(projectSummary));
  res.json({ items, nextCursor: rows.length > limit ? String(limit) : null });
}));

projectsRouter.post("/", requirePermission("projects.write"), asyncHandler(async (req, res) => {
  const body = parse(projectInput, req.body);
  const db = await dbOrThrow();
  const org = req.auth!.org!;
  let packId: string | undefined;
  if (body.jurisdictionId) {
    const [pack] = await db.select().from(rulePacks).where(eq(rulePacks.jurisdictionId, body.jurisdictionId)).orderBy(desc(rulePacks.effectiveFrom)).limit(1);
    packId = pack?.id;
  }
  if (!packId && org.defaultJurisdictionId) {
    const [pack] = await db.select().from(rulePacks).where(eq(rulePacks.jurisdictionId, org.defaultJurisdictionId)).orderBy(desc(rulePacks.effectiveFrom)).limit(1);
    packId = pack?.id;
  }
  if (!packId) {
    const [pack] = await db.select().from(rulePacks).orderBy(desc(rulePacks.effectiveFrom)).limit(1);
    packId = pack?.id;
  }
  if (!packId) throw new ApiError(400, "NO_PACK", "No rule pack is available for this jurisdiction yet.");
  const pack = await getPack(packId);
  const projectId = crypto.randomUUID();
  const revisionId = crypto.randomUUID();
  await db.insert(projects).values({
    id: projectId, orgId: org.id, name: body.name, clientName: body.clientName,
    clientPhone: body.clientPhone || null, surveyNo: body.surveyNo || null, address: body.address || null,
    zone: body.zone, roadWidthMm: body.roadWidthMm,
    plotShape: { width_mm: body.plotWidthMm, depth_mm: body.plotDepthMm },
    useType: body.useType, applicationType: body.applicationType, unitsCount: body.unitsCount,
    jurisdictionId: pack.jurisdictionId, pinnedPackId: packId, status: "draft", leadArchitectId: req.auth!.user.id,
  });
  await db.insert(revisions).values({ id: revisionId, orgId: org.id, projectId, number: 1, note: "First issue.", createdBy: req.auth!.user.id });
  const facts: Record<string, number> = {
    plot_area_mm2: body.plotWidthMm * body.plotDepthMm, plot_width_mm: body.plotWidthMm, plot_depth_mm: body.plotDepthMm,
    units_count: body.unitsCount, floors: 1, road_width_mm: body.roadWidthMm,
  };
  for (const [key, value] of Object.entries(facts)) {
    await db.insert(planValues).values({ id: crypto.randomUUID(), orgId: org.id, revisionId, key, value, unit: key.endsWith("_mm2") ? "mm2" : key.endsWith("_mm") ? "mm" : "count", source: "entered" });
  }
  await recordAudit({ orgId: org.id, actorId: req.auth!.user.id, action: "project.created", entity: "project", entityId: projectId, summary: `Created ${body.name}`, ip: req.ip });
  const [created] = await db.select().from(projects).where(eq(projects.id, projectId));
  res.status(201).json(await projectSummary(created));
}));

projectsRouter.get("/:id", asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const [summary, revRows] = await Promise.all([
    projectSummary(project),
    db.select().from(revisions).where(eq(revisions.projectId, project.id)).orderBy(desc(revisions.number)),
  ]);
  const geo = summary.latestRevision ? await db.select().from(geometry).where(eq(geometry.revisionId, summary.latestRevision.id)) : [];
  const plot = geo.find((g) => g.layer === "plot");
  res.json({ ...summary, revisions: revRows, planThumbnail: plot ? { plot: plot.polygon, building: geo.find((g) => g.layer === "building")?.polygon ?? null } : null });
}));

projectsRouter.patch("/:id", requirePermission("projects.write"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const body = parse(projectInput.partial(), req.body);
  const db = await dbOrThrow();
  await db.update(projects).set({
    ...(body.name ? { name: body.name } : {}),
    ...(body.clientName ? { clientName: body.clientName } : {}),
    ...(body.clientPhone !== undefined ? { clientPhone: body.clientPhone || null } : {}),
    ...(body.surveyNo !== undefined ? { surveyNo: body.surveyNo || null } : {}),
    ...(body.address !== undefined ? { address: body.address || null } : {}),
    ...(body.roadWidthMm ? { roadWidthMm: body.roadWidthMm } : {}),
    ...(body.useType ? { useType: body.useType } : {}),
    ...(body.unitsCount ? { unitsCount: body.unitsCount } : {}),
  }).where(eq(projects.id, project.id));
  if (body.plotWidthMm && body.plotDepthMm) {
    await db.update(projects).set({ plotShape: { width_mm: body.plotWidthMm, depth_mm: body.plotDepthMm } }).where(eq(projects.id, project.id));
  }
  await recordAudit({ orgId: project.orgId, actorId: req.auth!.user.id, action: "project.updated", entity: "project", entityId: project.id, summary: `Updated ${project.name}`, ip: req.ip });
  res.json(await projectSummary((await db.select().from(projects).where(eq(projects.id, project.id)))[0]));
}));

projectsRouter.delete("/:id", requirePermission("projects.write"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  await db.update(projects).set({ deletedAt: new Date() }).where(eq(projects.id, project.id));
  await recordAudit({ orgId: project.orgId, actorId: req.auth!.user.id, action: "project.deleted", entity: "project", entityId: project.id, summary: `Deleted ${project.name}`, ip: req.ip });
  res.json({ ok: true });
}));

/* ------------------------------------------------------------- revisions */

projectsRouter.get("/:id/revisions", asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const rows = await db.select().from(revisions).where(eq(revisions.projectId, project.id)).orderBy(desc(revisions.number));
  res.json({ items: rows });
}));

projectsRouter.post("/:id/revisions", requirePermission("projects.write"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const body = parse(z.object({ note: z.string().trim().min(3, "Describe what changed."), copyFromRevisionId: z.string().optional() }), req.body);
  const db = await dbOrThrow();
  const existing = await db.select().from(revisions).where(eq(revisions.projectId, project.id)).orderBy(desc(revisions.number));
  const last = existing[0];
  if (last?.sanctioned) throw new ApiError(409, "SANCTIONED", "A sanctioned revision cannot be edited. Create a deviation check instead.");
  const id = crypto.randomUUID();
  const number = (last?.number ?? 0) + 1;
  await db.insert(revisions).values({ id, orgId: project.orgId, projectId: project.id, number, note: body.note, createdBy: req.auth!.user.id });
  if (last) {
    const geo = await db.select().from(geometry).where(eq(geometry.revisionId, last.id));
    for (const g of geo) await db.insert(geometry).values({ id: crypto.randomUUID(), orgId: project.orgId, revisionId: id, layer: g.layer, polygon: g.polygon, source: g.source });
    const values = await db.select().from(planValues).where(eq(planValues.revisionId, last.id));
    for (const v of values) await db.insert(planValues).values({ id: crypto.randomUUID(), orgId: project.orgId, revisionId: id, key: v.key, value: v.value, unit: v.unit, source: v.source });
  }
  await recordAudit({ orgId: project.orgId, actorId: req.auth!.user.id, action: "revision.created", entity: "revision", entityId: id, summary: `Revision ${number} of ${project.name}` });
  res.status(201).json({ id, number });
}));

projectsRouter.post("/:id/revisions/:revisionId/sanction", requirePermission("reports.approve"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const [rev] = await db.select().from(revisions).where(and(eq(revisions.id, req.params.revisionId), eq(revisions.projectId, project.id)));
  if (!rev) throw notFound("Revision");
  await db.update(revisions).set({ sanctioned: true }).where(eq(revisions.id, rev.id));
  await recordAudit({ orgId: project.orgId, actorId: req.auth!.user.id, action: "revision.sanctioned", entity: "revision", entityId: rev.id, summary: `Revision ${rev.number} marked sanctioned` });
  res.json({ ok: true });
}));

/* -------------------------------------------------------------- drawings */

projectsRouter.get("/:id/drawings", asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const rows = await db.select().from(drawings).where(and(eq(drawings.projectId, project.id), isNull(drawings.deletedAt))).orderBy(desc(drawings.createdAt));
  res.json({ items: rows });
}));

projectsRouter.post("/:id/drawings", requirePermission("projects.write"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const body = parse(z.object({
    revisionId: z.string().optional(),
    kind: z.enum(["dxf", "pdf"]),
    fileName: z.string().min(1),
    data: z.string().min(10, "The file is empty."),
  }), req.body);
  const db = await dbOrThrow();
  const revisionId = body.revisionId ?? (await db.select().from(revisions).where(eq(revisions.projectId, project.id)).orderBy(desc(revisions.number)).limit(1))[0]?.id;
  if (!revisionId) throw new ApiError(400, "NO_REVISION", "Create a revision before uploading a drawing.");
  const buffer = Buffer.from(body.data, "base64");
  const max = body.kind === "dxf" ? 30 * 1024 * 1024 : 50 * 1024 * 1024;
  if (buffer.length > max) throw new ApiError(413, "TOO_LARGE", body.kind === "dxf" ? "DXF files can be up to 30 MB." : "PDF files can be up to 50 MB.");
  const id = crypto.randomUUID();
  const key = `drawings/${project.orgId}/${id}.${body.kind}`;
  const stored = await storagePutPrivate(key, buffer, body.kind === "dxf" ? "application/dxf" : "application/pdf");
  let status: "processing" | "ready" | "error" = "ready";
  let error: string | null = null;
  let layerMap: Record<string, string> | null = null;
  if (body.kind === "dxf") {
    try {
      const parsed = parseDxf(buffer.toString("utf8"));
      layerMap = Object.fromEntries(Object.keys(parsed.layers).map((l) => [l.toUpperCase(), l]));
      await db.delete(geometry).where(eq(geometry.revisionId, revisionId));
      for (const [layer, polys] of Object.entries(parsed.layers)) {
        for (const poly of polys) {
          await db.insert(geometry).values({ id: crypto.randomUUID(), orgId: project.orgId, revisionId, layer, polygon: poly, source: "dxf" });
        }
      }
      await recomputePlan(project.orgId, revisionId, project);
    } catch (e) {
      status = "error";
      error = e instanceof Error ? e.message : "The DXF could not be read.";
    }
  }
  await db.insert(drawings).values({ id, orgId: project.orgId, projectId: project.id, revisionId, kind: body.kind, fileName: body.fileName, filePath: stored.key, layerMap, status, error });
  await db.update(projects).set({ status: project.status === "draft" ? "checking" : project.status }).where(eq(projects.id, project.id));
  await recordAudit({ orgId: project.orgId, actorId: req.auth!.user.id, action: "drawing.uploaded", entity: "drawing", entityId: id, summary: `Uploaded ${body.fileName}` });
  res.status(201).json({ id, status, error });
}));

projectsRouter.delete("/:id/drawings/:drawingId", requirePermission("projects.write"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  await db.update(drawings).set({ deletedAt: new Date() }).where(and(eq(drawings.id, req.params.drawingId), eq(drawings.projectId, project.id)));
  res.json({ ok: true });
}));

projectsRouter.get("/:id/drawings/:drawingId", asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const [drawing] = await db.select().from(drawings).where(and(eq(drawings.id, req.params.drawingId), eq(drawings.projectId, project.id)));
  if (!drawing) throw notFound("Drawing");
  const geo = await db.select().from(geometry).where(eq(geometry.revisionId, drawing.revisionId));
  const check = (await db.select().from(checks).where(eq(checks.revisionId, drawing.revisionId)).orderBy(desc(checks.ranAt)).limit(1))[0];
  const checkFindings = check ? await db.select().from(findings).where(eq(findings.checkId, check.id)) : [];
  res.json({ drawing, geometry: geo, findings: checkFindings.filter((f) => f.status === "fail" || f.status === "warning" || f.status === "needs_info"), check: check ?? null });
}));

export async function drawingFile(req: Parameters<Parameters<typeof projectsRouter.get>[1]>[0], res: Parameters<Parameters<typeof projectsRouter.get>[1]>[1]) {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const [drawing] = await db.select().from(drawings).where(and(eq(drawings.id, req.params.drawingId), eq(drawings.projectId, project.id)));
  if (!drawing) throw notFound("Drawing");
  if (drawing.filePath === "seed") {
    const geo = await db.select().from(geometry).where(eq(geometry.revisionId, drawing.revisionId));
    const layers: Record<string, Point[][]> = {};
    for (const g of geo) {
      if (g.layer === "section") continue;
      layers[g.layer] = layers[g.layer] ?? [];
      layers[g.layer].push(g.polygon as Point[]);
    }
    if (drawing.kind === "dxf") {
      res.setHeader("Content-Type", "application/dxf");
      res.setHeader("Content-Disposition", `inline; filename="${drawing.fileName}"`);
      res.send(buildDxf(layers));
    } else {
      const plot = largest(layers.plot) ?? [];
      const building = largest(layers.building) ?? [];
      const pdf = await buildPdf({ title: `${project.name} — revision sheet`, firm: req.auth!.org!.name, surveyNo: project.surveyNo ?? "—", plot, building });
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename="${drawing.fileName}"`);
      res.send(pdf);
    }
    return;
  }
  if (!drawing.filePath) throw notFound("File");
  const url = await storageGetSignedUrl(drawing.filePath, 300);
  res.redirect(302, url);
}

projectsRouter.get("/:id/drawings/:drawingId/file", asyncHandler(drawingFile));

/* -------------------------------------------------------------- geometry */

projectsRouter.get("/:id/revisions/:revisionId/geometry", asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const rows = await db.select().from(geometry).where(eq(geometry.revisionId, req.params.revisionId));
  res.json({ items: rows });
}));

projectsRouter.put("/:id/revisions/:revisionId/geometry", requirePermission("checks.run"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const body = parse(z.object({
    layer: z.enum(["plot", "building", "floor_1", "floor_2", "floor_3", "floor_4", "parking", "open_space", "section"]),
    polygon: z.array(z.object({ x: z.number(), y: z.number() })).min(3, "A shape needs at least three points."),
    scale: z.number().positive().optional(),
  }), req.body);
  const db = await dbOrThrow();
  const [rev] = await db.select().from(revisions).where(and(eq(revisions.id, req.params.revisionId), eq(revisions.projectId, project.id)));
  if (!rev) throw notFound("Revision");
  if (rev.sanctioned) throw new ApiError(409, "SANCTIONED", "This revision is sanctioned and cannot be edited.");
  const scale = body.scale ?? 1;
  const polygon = body.polygon.map((p) => ({ x: Math.round(p.x * scale), y: Math.round(p.y * scale) }));
  await db.delete(geometry).where(and(eq(geometry.revisionId, rev.id), eq(geometry.layer, body.layer)));
  await db.insert(geometry).values({ id: crypto.randomUUID(), orgId: project.orgId, revisionId: rev.id, layer: body.layer, polygon, source: "traced" });
  await recomputePlan(project.orgId, rev.id, project);
  res.json({ ok: true });
}));

async function recomputePlan(orgId: string, revisionId: string, project: typeof projects.$inferSelect) {
  const db = await dbOrThrow();
  const geo = await db.select().from(geometry).where(eq(geometry.revisionId, revisionId));
  const layers: Record<string, Point[][]> = {};
  for (const g of geo) {
    layers[g.layer] = layers[g.layer] ?? [];
    layers[g.layer].push(g.polygon as Point[]);
  }
  if (!layers.plot || !layers.building) return;
  const existing = await planMap(revisionId);
  const computed: ComputedPlan = computePlan(layers, existing.building_height_mm?.value);
  const extras: Record<string, { value: number; unit: string }> = {
    parking_spaces: { value: existing.parking_spaces?.value ?? project.unitsCount + 1, unit: "count" },
    parking_aisle_mm: { value: existing.parking_aisle_mm?.value ?? 3500, unit: "mm" },
    two_wheeler_spaces: { value: existing.two_wheeler_spaces?.value ?? project.unitsCount, unit: "count" },
    rwh_capacity_l: { value: existing.rwh_capacity_l?.value ?? 15000, unit: "l" },
    stair_width_mm: { value: existing.stair_width_mm?.value ?? 1200, unit: "mm" },
    water_sump_l: { value: existing.water_sump_l?.value ?? 1500 * project.unitsCount, unit: "l" },
    open_space_mm2: { value: Math.max(0, computed.plot_area_mm2 - computed.ground_footprint_mm2), unit: "mm2" },
    rear_open_space_mm: { value: computed.setback_rear_mm, unit: "mm" },
    fire_noc_attached: { value: existing.fire_noc_attached?.value ?? 0, unit: "count" },
    solar_heating: { value: existing.solar_heating?.value ?? 0, unit: "count" },
    trees_planted: { value: existing.trees_planted?.value ?? 1, unit: "count" },
    road_width_mm: { value: project.roadWidthMm, unit: "mm" },
    units_count: { value: project.unitsCount, unit: "count" },
  };
  const values: Record<string, { value: number; unit: string }> = {
    ...Object.fromEntries(Object.entries(computed).filter(([k]) => k !== "floor_areas").map(([k, v]) => [k, { value: Number(v), unit: k.endsWith("_mm2") ? "mm2" : k.endsWith("_mm") ? "mm" : "count" }])),
    ...extras,
  };
  for (const [key, v] of Object.entries(values)) {
    await db.insert(planValues).values({ id: crypto.randomUUID(), orgId, revisionId, key, value: v.value, unit: v.unit, source: "dxf" }).onDuplicateKeyUpdate({ set: { value: v.value, unit: v.unit, source: "dxf" } });
  }
}

/* ------------------------------------------------------------ plan values */

projectsRouter.get("/:id/revisions/:revisionId/plan-values", asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const rows = await db.select().from(planValues).where(eq(planValues.revisionId, req.params.revisionId));
  const geo = await db.select().from(geometry).where(eq(geometry.revisionId, req.params.revisionId));
  res.json({ items: rows, geometry: geo });
}));

projectsRouter.put("/:id/revisions/:revisionId/plan-values", requirePermission("checks.run"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const body = parse(z.object({ key: z.string().min(1), value: z.number(), unit: z.string().default("count") }), req.body);
  const db = await dbOrThrow();
  const [rev] = await db.select().from(revisions).where(and(eq(revisions.id, req.params.revisionId), eq(revisions.projectId, project.id)));
  if (!rev) throw notFound("Revision");
  if (rev.sanctioned) throw new ApiError(409, "SANCTIONED", "This revision is sanctioned and cannot be edited.");
  await db.insert(planValues).values({ id: crypto.randomUUID(), orgId: project.orgId, revisionId: rev.id, key: body.key, value: body.value, unit: body.unit, source: "entered", overriddenBy: req.auth!.user.id })
    .onDuplicateKeyUpdate({ set: { value: body.value, unit: body.unit, source: "entered", overriddenBy: req.auth!.user.id } });
  await recordAudit({ orgId: project.orgId, actorId: req.auth!.user.id, action: "plan_value.overridden", entity: "plan_value", entityId: rev.id, summary: `${body.key} set to ${body.value} ${body.unit}` });
  res.json({ ok: true });
}));

/* --------------------------------------------------------------- envelope */

projectsRouter.get("/:id/envelope", asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const [rev] = await db.select().from(revisions).where(eq(revisions.projectId, project.id)).orderBy(desc(revisions.number)).limit(1);
  if (!rev) throw notFound("Revision");
  const geo = await db.select().from(geometry).where(eq(geometry.revisionId, rev.id));
  const values = await planMap(rev.id);
  const tables = await db.select().from(lookupTables).where(eq(lookupTables.packId, project.pinnedPackId));
  const area = values.plot_area_mm2?.value ?? 0;
  const road = project.roadWidthMm;
  const pick = (key: string, by: string, col: string) => {
    const t = tables.find((x) => x.key === key);
    if (!t) return 0;
    const rows = t.rows as Record<string, number>[];
    for (const row of rows) if (road <= Number(row[`${by}_max`] ?? Infinity) && area <= Number(row[`plot_area_mm2_max`] ?? Infinity)) return Number(row[col]);
    return Number(rows[rows.length - 1]?.[col] ?? 0);
  };
  const setbacks = {
    front: pick("setbacks_by_plot_area", "plot_area_mm2", "front_mm"),
    rear: pick("setbacks_by_plot_area", "plot_area_mm2", "rear_mm"),
    left: pick("setbacks_by_plot_area", "plot_area_mm2", "left_mm"),
    right: pick("setbacks_by_plot_area", "plot_area_mm2", "right_mm"),
  };
  const heightAllowed = pick("height_by_road_width", "road_width_mm", "height_mm");
  const check = await getLatestCheck(project.id);
  const checkFindings = check ? await db.select().from(findings).where(eq(findings.checkId, check.id)) : [];
  const floorRows = geo.filter((g) => g.layer === "building" || g.layer.startsWith("floor_")).sort((a, b) => a.layer.localeCompare(b.layer));
  res.json({
    plot: geo.find((g) => g.layer === "plot")?.polygon ?? null,
    building: geo.find((g) => g.layer === "building")?.polygon ?? null,
    floors: floorRows.map((g) => ({
      layer: g.layer, polygon: g.polygon,
      height: values.building_height_mm?.value ?? 0,
      violations: checkFindings.filter((f) => (f.status === "fail") && (f.location as { layer?: string } | null)?.layer === (g.layer === "building" ? "building" : g.layer)).map((f) => f.ruleCode),
    })),
    setbacks, heightAllowed,
    height: values.building_height_mm?.value ?? 0,
    plotArea: area,
    pack: await getPack(project.pinnedPackId),
  });
}));

/* --------------------------------------------------------------- activity */

projectsRouter.get("/:id/activity", asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const rows = await db.select().from(auditLog).where(and(eq(auditLog.orgId, project.orgId), eq(auditLog.entityId, project.id))).orderBy(desc(auditLog.createdAt)).limit(40);
  const docRows = await db.select().from(documents).where(eq(documents.projectId, project.id)).orderBy(desc(documents.createdAt)).limit(10);
  res.json({ items: rows, documents: docRows });
}));

projectsRouter.get("/:id/next-pack", asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const current = await getPack(project.pinnedPackId);
  const [next] = await db.select().from(rulePacks).where(and(eq(rulePacks.jurisdictionId, project.jurisdictionId), sql`${rulePacks.version} > ${current.version}`)).orderBy(asc(rulePacks.version)).limit(1);
  if (!next) {
    res.json({ available: false });
    return;
  }
  const nextRules = await db.select().from(rulesTable).where(eq(rulesTable.packId, next.id));
  const currentRules = await db.select().from(rulesTable).where(eq(rulesTable.packId, current.id));
  const changed = nextRules.filter((r) => {
    const old = currentRules.find((c) => c.code === r.code);
    return !old || JSON.stringify(old.expression) !== JSON.stringify(r.expression) || old.clauseRef !== r.clauseRef;
  });
  res.json({ available: true, pack: { id: next.id, version: next.version, name: next.name, effectiveFrom: next.effectiveFrom, status: next.status }, changedRules: changed.map((r) => ({ code: r.code, title: r.title, clauseRef: r.clauseRef })) });
}));

projectsRouter.post("/:id/next-pack", requirePermission("projects.write"), asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const body = parse(z.object({ packId: z.string() }), req.body);
  const db = await dbOrThrow();
  const pack = await getPack(body.packId);
  if (pack.jurisdictionId !== project.jurisdictionId) throw new ApiError(400, "WRONG_PACK", "That pack is for a different jurisdiction.");
  await db.update(projects).set({ pinnedPackId: pack.id, status: "checking" }).where(eq(projects.id, project.id));
  await recordAudit({ orgId: project.orgId, actorId: req.auth!.user.id, action: "project.pack_moved", entity: "project", entityId: project.id, summary: `Moved to pack version ${pack.version}` });
  res.json({ ok: true });
}));

projectsRouter.get("/:id/submissions", asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const rows = await db.select().from(submissions).where(eq(submissions.projectId, project.id)).orderBy(desc(submissions.submittedAt));
  const queries = await db.select().from(authorityQueries).where(eq(authorityQueries.projectId, project.id)).orderBy(asc(authorityQueries.dueOn));
  res.json({ items: rows, queries });
}));

projectsRouter.get("/:id/reports", asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const rows = await db.select().from(reports).where(eq(reports.projectId, project.id)).orderBy(desc(reports.createdAt));
  res.json({ items: rows });
}));

projectsRouter.get("/:id/checks", asyncHandler(async (req, res) => {
  const project = await getProject(req.params.id, req.auth!.org!.id);
  const db = await dbOrThrow();
  const rows = await db.select().from(checks).where(eq(checks.projectId, project.id)).orderBy(desc(checks.ranAt));
  res.json({ items: rows });
}));

void organizations;
void inArray;
void forbidden;
void polygonArea;
