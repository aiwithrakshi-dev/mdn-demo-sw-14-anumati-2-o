import { Router } from "express";
import crypto from "node:crypto";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { dbOrThrow, parse, asyncHandler, ApiError, notFound } from "./helpers";
import { authMiddleware, recordAudit, requireAuth, requireOrg, requirePlatformAdmin } from "../auth";
import {
  checklistTemplates, jurisdictions, lookupTables, memberships, organizations, projects, rulePacks, rules as rulesTable,
  ruleSources, ruleTests, users, jobRuns, outbox, checks, findings, reports,
} from "../../drizzle/schema";
import { evaluateRule, type LookupTable, type RuleDefinition } from "../domain/rules";

export const rulePacksRouter = Router();

rulePacksRouter.get("/", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const rows = await db
    .select({ pack: rulePacks, jurisdiction: jurisdictions })
    .from(rulePacks)
    .innerJoin(jurisdictions, eq(rulePacks.jurisdictionId, jurisdictions.id))
    .orderBy(desc(rulePacks.effectiveFrom));
  const orgId = req.auth?.org?.id;
  let projectCounts: Record<string, number> = {};
  if (orgId) {
    const counts = await db.select({ packId: projects.pinnedPackId, count: sql<number>`count(*)` }).from(projects).where(eq(projects.orgId, orgId)).groupBy(projects.pinnedPackId);
    projectCounts = Object.fromEntries(counts.map((c) => [c.packId, Number(c.count)]));
  }
  res.json({
    items: rows.map((r) => ({
      id: r.pack.id, name: r.pack.name, version: r.pack.version, status: r.pack.status,
      effectiveFrom: r.pack.effectiveFrom, applicationType: r.pack.applicationType,
      jurisdiction: r.jurisdiction.name, authority: r.jurisdiction.authority,
      projectCount: projectCounts[r.pack.id] ?? 0,
    })),
  });
}));

rulePacksRouter.get("/:id", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const [pack] = await db.select().from(rulePacks).where(eq(rulePacks.id, req.params.id));
  if (!pack) throw notFound("Rule pack");
  const [jurisdiction] = await db.select().from(jurisdictions).where(eq(jurisdictions.id, pack.jurisdictionId));
  const [sources, ruleRows, tables, checklist, tests] = await Promise.all([
    db.select().from(ruleSources).where(eq(ruleSources.packId, pack.id)),
    db.select().from(rulesTable).where(eq(rulesTable.packId, pack.id)).orderBy(asc(rulesTable.sortOrder)),
    db.select().from(lookupTables).where(eq(lookupTables.packId, pack.id)),
    db.select().from(checklistTemplates).where(eq(checklistTemplates.packId, pack.id)),
    db.select().from(ruleTests).innerJoin(rulesTable, eq(ruleTests.ruleId, rulesTable.id)).where(eq(rulesTable.packId, pack.id)),
  ]);
  const testsByRule: Record<string, { id: string; name: string; inputs: unknown; expected: unknown }[]> = {};
  for (const t of tests) {
    testsByRule[t.rule_tests.ruleId] = testsByRule[t.rule_tests.ruleId] ?? [];
    testsByRule[t.rule_tests.ruleId].push({ id: t.rule_tests.id, name: t.rule_tests.name, inputs: t.rule_tests.inputs, expected: t.rule_tests.expected });
  }
  res.json({
    pack: { ...pack, jurisdiction: jurisdiction?.name, authority: jurisdiction?.authority },
    sources,
    rules: ruleRows.map((r) => ({ ...r, tests: testsByRule[r.id] ?? [] })),
    tables,
    checklist: checklist[0]?.items ?? [],
  });
}));

rulePacksRouter.get("/:id/diff", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const from = String(req.query.from ?? "");
  if (!from) throw new ApiError(400, "MISSING", "Choose a version to compare against.");
  const [current] = await db.select().from(rulePacks).where(eq(rulePacks.id, req.params.id));
  const [previous] = await db.select().from(rulePacks).where(eq(rulePacks.id, from));
  if (!current || !previous) throw notFound("Rule pack");
  const [currentRules, previousRules] = await Promise.all([
    db.select().from(rulesTable).where(eq(rulesTable.packId, current.id)),
    db.select().from(rulesTable).where(eq(rulesTable.packId, previous.id)),
  ]);
  const changes = currentRules.map((r) => {
    const old = previousRules.find((p) => p.code === r.code);
    if (!old) return { code: r.code, title: r.title, change: "added" as const, before: null, after: r.clauseRef };
    if (JSON.stringify(old.expression) !== JSON.stringify(r.expression)) return { code: r.code, title: r.title, change: "changed" as const, before: old.clauseRef, after: r.clauseRef };
    return null;
  }).filter(Boolean);
  const affected = await db.select().from(projects).where(eq(projects.pinnedPackId, previous.id));
  res.json({ current: { id: current.id, version: current.version }, previous: { id: previous.id, version: previous.version }, changes, affectedProjects: affected.length });
}));

/* ------------------------------------------------------------------ admin */

export const adminRouter = Router();
adminRouter.use(requireAuth, requirePlatformAdmin);

adminRouter.get("/rule-packs", asyncHandler(async (_req, res) => {
  const db = await dbOrThrow();
  const rows = await db.select({ pack: rulePacks, jurisdiction: jurisdictions }).from(rulePacks).innerJoin(jurisdictions, eq(rulePacks.jurisdictionId, jurisdictions.id)).orderBy(desc(rulePacks.effectiveFrom));
  const counts = await db.select({ packId: rulesTable.packId, count: sql<number>`count(*)` }).from(rulesTable).groupBy(rulesTable.packId);
  const map = Object.fromEntries(counts.map((c) => [c.packId, Number(c.count)]));
  res.json({ items: rows.map((r) => ({ ...r.pack, jurisdiction: r.jurisdiction.name, ruleCount: map[r.pack.id] ?? 0 })) });
}));

adminRouter.post("/rule-packs/:id/clone", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const [pack] = await db.select().from(rulePacks).where(eq(rulePacks.id, req.params.id));
  if (!pack) throw notFound("Rule pack");
  const id = crypto.randomUUID();
  const [max] = await db.select({ version: sql<number>`max(version)` }).from(rulePacks).where(and(eq(rulePacks.jurisdictionId, pack.jurisdictionId), eq(rulePacks.applicationType, pack.applicationType)));
  await db.insert(rulePacks).values({
    id, jurisdictionId: pack.jurisdictionId, name: pack.name, applicationType: pack.applicationType,
    version: Number(max?.version ?? pack.version) + 1, status: "draft", effectiveFrom: new Date(), tolerancePct: pack.tolerancePct,
    notes: `Draft based on version ${pack.version}.`,
  });
  const sources = await db.select().from(ruleSources).where(eq(ruleSources.packId, pack.id));
  const sourceMap: Record<string, string> = {};
  for (const s of sources) {
    const sid = crypto.randomUUID();
    sourceMap[s.id] = sid;
    await db.insert(ruleSources).values({ id: sid, packId: id, title: s.title, documentRef: s.documentRef });
  }
  const ruleRows = await db.select().from(rulesTable).where(eq(rulesTable.packId, pack.id));
  const ruleMap: Record<string, string> = {};
  for (const r of ruleRows) {
    const rid = crypto.randomUUID();
    ruleMap[r.id] = rid;
    await db.insert(rulesTable).values({ ...r, id: rid, packId: id, sourceId: r.sourceId ? sourceMap[r.sourceId] ?? null : null });
  }
  const tests = await db.select().from(ruleTests);
  for (const t of tests.filter((x) => ruleMap[x.ruleId])) {
    await db.insert(ruleTests).values({ id: crypto.randomUUID(), ruleId: ruleMap[t.ruleId], name: t.name, inputs: t.inputs, expected: t.expected });
  }
  const tables = await db.select().from(lookupTables).where(eq(lookupTables.packId, pack.id));
  for (const t of tables) await db.insert(lookupTables).values({ ...t, id: crypto.randomUUID(), packId: id });
  const [template] = await db.select().from(checklistTemplates).where(eq(checklistTemplates.packId, pack.id));
  if (template) await db.insert(checklistTemplates).values({ id: crypto.randomUUID(), packId: id, items: template.items });
  await recordAudit({ actorId: req.auth!.user.id, action: "rulepack.cloned", entity: "rule_pack", entityId: id, summary: `Draft version ${Number(max?.version ?? pack.version) + 1} created` });
  res.status(201).json({ id });
}));

adminRouter.put("/rules/:id", asyncHandler(async (req, res) => {
  const body = parse(z.object({
    title: z.string().min(3).optional(),
    clauseRef: z.string().min(1).optional(),
    clauseText: z.string().min(10).optional(),
    fixTemplate: z.string().optional(),
    expression: z.object({
      kind: z.enum(["limit", "condition"]),
      measured: z.unknown(),
      allowed: z.unknown().nullable(),
      cmp: z.enum(["gte", "lte", "eq"]),
      unit: z.enum(["mm", "m2", "ratio", "count", "litre", "pct", "bool"]),
      tolerancePct: z.number().min(0).max(25),
    }).optional(),
  }), req.body);
  const db = await dbOrThrow();
  const [rule] = await db.select().from(rulesTable).where(eq(rulesTable.id, req.params.id));
  if (!rule) throw notFound("Rule");
  const [pack] = await db.select().from(rulePacks).where(eq(rulePacks.id, rule.packId));
  if (!pack) throw notFound("Rule pack");
  if (pack.publishedAt) throw new ApiError(409, "IMMUTABLE", "Published rule packs are immutable. Create a new draft version to make changes.");
  await db.update(rulesTable).set({
    ...(body.title ? { title: body.title } : {}),
    ...(body.clauseRef ? { clauseRef: body.clauseRef } : {}),
    ...(body.clauseText ? { clauseText: body.clauseText } : {}),
    ...(body.fixTemplate !== undefined ? { fixTemplate: body.fixTemplate } : {}),
    ...(body.expression ? { expression: { ...(rule.expression as object), ...body.expression } } : {}),
  }).where(eq(rulesTable.id, rule.id));
  await recordAudit({ actorId: req.auth!.user.id, action: "rule.updated", entity: "rule", entityId: rule.id, summary: `Edited ${rule.code}` });
  res.json({ ok: true });
}));

adminRouter.post("/rule-packs/:id/test", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const [pack] = await db.select().from(rulePacks).where(eq(rulePacks.id, req.params.id));
  if (!pack) throw notFound("Rule pack");
  const [ruleRows, tableRows, tests] = await Promise.all([
    db.select().from(rulesTable).where(eq(rulesTable.packId, pack.id)),
    db.select().from(lookupTables).where(eq(lookupTables.packId, pack.id)),
    db.select().from(ruleTests).innerJoin(rulesTable, eq(ruleTests.ruleId, rulesTable.id)).where(eq(rulesTable.packId, pack.id)),
  ]);
  const tables = Object.fromEntries(tableRows.map((t) => [t.key, { key: t.key, label: t.label, columns: t.columns as string[], rows: t.rows as Record<string, number | string>[] }])) as Record<string, LookupTable>;
  const results = tests.map((t) => {
    const row = t.rules;
    const expression = row.expression as { kind: "limit" | "condition"; measured: RuleDefinition["measured"]; allowed: RuleDefinition["allowed"] | null; cmp: "gte" | "lte" | "eq"; unit: RuleDefinition["unit"]; tolerancePct: number; location: RuleDefinition["location"] };
    const definition: RuleDefinition = {
      code: row.code, title: row.title, category: row.category, clauseRef: row.clauseRef, clauseText: row.clauseText, page: row.page ?? 0,
      appliesWhen: (row.appliesWhen ?? undefined) as RuleDefinition["appliesWhen"], kind: expression.kind, measured: expression.measured,
      allowed: expression.allowed ?? undefined, cmp: expression.cmp, unit: expression.unit, tolerancePct: expression.tolerancePct,
      location: expression.location ?? undefined, fixTemplate: row.fixTemplate ?? undefined, tests: [],
    };
    const actual = evaluateRule(definition, t.rule_tests.inputs as Record<string, number | boolean | string>, tables);
    const expected = t.rule_tests.expected as { status: string };
    return { id: t.rule_tests.id, ruleCode: row.code, name: t.rule_tests.name, expected: expected.status, actual: actual.status, pass: expected.status === actual.status };
  });
  res.json({ results, passed: results.filter((r) => r.pass).length, failed: results.filter((r) => !r.pass).length });
}));

adminRouter.post("/rule-packs/:id/publish", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const [pack] = await db.select().from(rulePacks).where(eq(rulePacks.id, req.params.id));
  if (!pack) throw notFound("Rule pack");
  if (pack.publishedAt) throw new ApiError(409, "IMMUTABLE", "This version is already published.");
  const tests = await db.select().from(ruleTests).innerJoin(rulesTable, eq(ruleTests.ruleId, rulesTable.id)).where(eq(rulesTable.packId, pack.id));
  if (!tests.length) throw new ApiError(409, "NO_TESTS", "Add passing tests before publishing.");
  await db.update(rulePacks).set({ status: "notified", publishedAt: new Date(), publishedBy: req.auth!.user.id, effectiveFrom: new Date() }).where(eq(rulePacks.id, pack.id));
  await recordAudit({ actorId: req.auth!.user.id, action: "rulepack.published", entity: "rule_pack", entityId: pack.id, summary: `Published ${pack.name} version ${pack.version}` });
  res.json({ ok: true, version: pack.version });
}));

adminRouter.get("/organizations", asyncHandler(async (_req, res) => {
  const db = await dbOrThrow();
  const rows = await db.select().from(organizations);
  const counts = await db.select({ orgId: projects.orgId, count: sql<number>`count(*)` }).from(projects).groupBy(projects.orgId);
  const map = Object.fromEntries(counts.map((c) => [c.orgId, Number(c.count)]));
  res.json({ items: rows.map((o) => ({ id: o.id, name: o.name, slug: o.slug, isDemo: o.isDemo, createdAt: o.createdAt, projectCount: map[o.id] ?? 0 })) });
}));

adminRouter.get("/users", asyncHandler(async (_req, res) => {
  const db = await dbOrThrow();
  const rows = await db.select().from(users).orderBy(asc(users.name));
  const members = await db.select().from(memberships);
  res.json({ items: rows.map((u) => ({ id: u.id, name: u.name, email: u.email, platformRole: u.platformRole, createdAt: u.createdAt, memberships: members.filter((m) => m.userId === u.id).length })) });
}));

adminRouter.get("/system", asyncHandler(async (_req, res) => {
  const db = await dbOrThrow();
  const [jobs, messages, orgCount, userCount, projectCount, checkCount, findingCount, reportCount] = await Promise.all([
    db.select().from(jobRuns).orderBy(desc(jobRuns.startedAt)).limit(20),
    db.select().from(outbox).orderBy(desc(outbox.createdAt)).limit(20),
    db.$count(organizations),
    db.$count(users),
    db.$count(projects),
    db.$count(checks),
    db.$count(findings),
    db.$count(reports),
  ]);
  res.json({
    jobs, outbox: messages, database: "Manus managed MySQL", storage: "Manus object storage", uptime: process.uptime(),
    counts: { organizations: orgCount, users: userCount, projects: projectCount, checks: checkCount, findings: findingCount, reports: reportCount },
  });
}));

void authMiddleware;
void requireOrg;
