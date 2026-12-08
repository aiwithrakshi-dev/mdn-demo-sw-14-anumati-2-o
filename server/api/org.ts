import { Router } from "express";
import crypto from "node:crypto";
import { and, asc, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { dbOrThrow, parse, asyncHandler, ApiError, notFound } from "./helpers";
import { recordAudit, requireAuth, requireOrg, requirePermission, hashToken, randomToken } from "../auth";
import {
  auditLog, authorityQueries, checks, documents, findings, integrations, invites, jurisdictions, memberships,
  notifications, organizations, outbox, projects, reports, submissions, users,
} from "../../drizzle/schema";
import { deleteOrgData, runSeed } from "../seed";
import { getLatestCheck } from "./projects";

export const orgRouter = Router();
const ORG_PREFIXES = ["/dashboard", "/orgs", "/team", "/invites", "/activity", "/notifications", "/integrations", "/settings", "/auth/preferences", "/auth/sessions", "/reports"];
orgRouter.use((req, res, next) => {
  if (!ORG_PREFIXES.some((p) => req.path === p || req.path.startsWith(`${p}/`))) return next();
  return requireAuth(req, res, () => requireOrg(req, res, next));
});

orgRouter.get("/dashboard", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const orgId = req.auth!.org!.id;
  const projectRows = await db.select().from(projects).where(and(eq(projects.orgId, orgId), isNull(projects.deletedAt)));
  const projectIds = projectRows.map((p) => p.id);
  const checkRows = projectIds.length ? await db.select().from(checks).where(inArray(checks.projectId, projectIds)).orderBy(desc(checks.ranAt)) : [];
  const latestByProject = new Map<string, typeof checkRows[number]>();
  for (const c of checkRows) if (!latestByProject.has(c.projectId)) latestByProject.set(c.projectId, c);
  const projectByCheck = new Map(checkRows.map((c) => [c.id, c.projectId]));
  const latestIds = [...latestByProject.values()].map((c) => c.id);
  const findingRows = latestIds.length ? await db.select().from(findings).where(and(inArray(findings.checkId, latestIds), inArray(findings.status, ["fail", "warning", "needs_info"]))) : [];
  const submissionRows = projectIds.length ? await db.select().from(submissions).where(inArray(submissions.projectId, projectIds)) : [];
  const decided = submissionRows.filter((s) => s.outcome !== "pending");
  const firstTimeRight = decided.length ? Math.round((decided.filter((s) => s.outcome === "approved").length / decided.length) * 100) : 0;
  const queryRows = projectIds.length ? await db.select().from(authorityQueries).where(and(inArray(authorityQueries.projectId, projectIds), eq(authorityQueries.status, "open"))).orderBy(asc(authorityQueries.dueOn)) : [];
  const docRows = projectIds.length ? await db.select().from(documents).where(and(inArray(documents.projectId, projectIds), isNull(documents.deletedAt), inArray(documents.status, ["expiring", "expired"]))) : [];
  const reportRows = projectIds.length ? await db.select().from(reports).where(and(inArray(reports.projectId, projectIds), eq(reports.status, "draft"))) : [];
  const byStatus: Record<string, number> = {};
  for (const p of projectRows) byStatus[p.status] = (byStatus[p.status] ?? 0) + 1;
  const projectName = (id: string) => projectRows.find((p) => p.id === id)?.name ?? "Project";
  const openFails = findingRows.filter((f) => f.status === "fail").length;

  const weekMs = 7 * 86400000;
  const trend = Array.from({ length: 8 }).map((_, i) => {
    const end = Date.now() - (7 - i) * weekMs;
    const start = end - weekMs;
    const inWeek = checkRows.filter((c) => c.ranAt.getTime() >= start && c.ranAt.getTime() < end);
    const fails = inWeek.reduce((sum, c) => sum + Number((c.summary as Record<string, number>)?.fail ?? 0), 0);
    return { week: new Date(start).toLocaleDateString("en-IN", { day: "numeric", month: "short" }), checks: inWeek.length, fails };
  });

  res.json({
    kpis: {
      active: projectRows.filter((p) => !["approved", "rejected"].includes(p.status)).length,
      ready: projectRows.filter((p) => p.status === "ready").length,
      openFails,
      firstTimeRight,
      totalProjects: projectRows.length,
      decidedSubmissions: decided.length,
    },
    needsYou: {
      fails: findingRows.filter((f) => f.status === "fail").slice(0, 6).map((f) => ({ id: f.id, checkId: f.checkId, ruleCode: f.ruleCode, category: f.category, explanation: f.explanation, project: projectName(projectByCheck.get(f.checkId) ?? ""), projectId: projectByCheck.get(f.checkId) })),
      queries: queryRows.slice(0, 5).map((q) => ({ id: q.id, text: q.text, dueOn: q.dueOn, project: projectName(q.projectId) })),
      documents: docRows.slice(0, 5).map((d) => ({ id: d.id, title: d.title, status: d.status, expiresOn: d.expiresOn, project: projectName(d.projectId) })),
      reports: reportRows.slice(0, 5).map((r) => ({ id: r.id, project: projectName(r.projectId), createdAt: r.createdAt })),
    },
    byStatus,
    recentChecks: checkRows.slice(0, 6).map((c) => ({ id: c.id, project: projectName(c.projectId), ranAt: c.ranAt, summary: c.summary, durationMs: c.durationMs })),
    trend,
  });
}));

orgRouter.get("/orgs/current", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const org = req.auth!.org!;
  const [jurisdictionRows, memberCount] = await Promise.all([
    db.select().from(jurisdictions).orderBy(asc(jurisdictions.name)),
    db.select({ count: sql<number>`count(*)` }).from(memberships).where(eq(memberships.orgId, org.id)),
  ]);
  res.json({ org, role: req.auth!.role, jurisdictions: jurisdictionRows, memberCount: Number(memberCount[0]?.count ?? 0) });
}));

orgRouter.patch("/orgs/current", requirePermission("settings.manage"), asyncHandler(async (req, res) => {
  const body = parse(z.object({
    name: z.string().trim().min(2).optional(),
    timezone: z.string().optional(),
    defaultJurisdictionId: z.string().optional(),
    licenceNos: z.object({ architect: z.string().optional(), builder: z.string().optional() }).optional(),
  }), req.body);
  const db = await dbOrThrow();
  await db.update(organizations).set(body).where(eq(organizations.id, req.auth!.org!.id));
  await recordAudit({ orgId: req.auth!.org!.id, actorId: req.auth!.user.id, action: "org.updated", entity: "organization", entityId: req.auth!.org!.id, summary: "Firm settings updated" });
  res.json({ ok: true });
}));

orgRouter.post("/orgs/current/reset-demo", requirePermission("data.reset"), asyncHandler(async (req, res) => {
  if (!req.auth!.org!.isDemo) throw new ApiError(403, "NOT_DEMO", "Only demo workspaces can be reset.");
  await runSeed();
  await recordAudit({ orgId: req.auth!.org!.id, actorId: req.auth!.user.id, action: "org.demo_reset", entity: "organization", entityId: req.auth!.org!.id, summary: "Demo data reset" });
  res.json({ ok: true });
}));

orgRouter.delete("/orgs/current", requirePermission("workspace.delete"), asyncHandler(async (req, res) => {
  const body = parse(z.object({ confirmName: z.string() }), req.body);
  if (body.confirmName.trim() !== req.auth!.org!.name) throw new ApiError(400, "CONFIRM_MISMATCH", "Type the firm name exactly to delete the workspace.");
  const orgId = req.auth!.org!.id;
  await deleteOrgData(orgId);
  res.json({ ok: true });
}));

/* ------------------------------------------------------------------ team */

orgRouter.get("/team", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const rows = await db.select({ membership: memberships, user: users }).from(memberships).innerJoin(users, eq(memberships.userId, users.id)).where(eq(memberships.orgId, req.auth!.org!.id));
  const inviteRows = await db.select().from(invites).where(and(eq(invites.orgId, req.auth!.org!.id), isNull(invites.usedAt))).orderBy(desc(invites.createdAt));
  res.json({
    items: rows.map((r) => ({ id: r.membership.id, userId: r.user.id, name: r.user.name, email: r.user.email, role: r.membership.role, status: r.membership.status, createdAt: r.membership.createdAt })),
    invites: inviteRows.map((i) => ({ id: i.id, email: i.email, role: i.role, expiresAt: i.expiresAt, createdAt: i.createdAt })),
    canManage: ["team.manage"].every((p) => req.auth!.role === "owner"),
  });
}));

orgRouter.post("/team/invites", requirePermission("team.manage"), asyncHandler(async (req, res) => {
  const body = parse(z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email."), role: z.enum(["architect", "drafter", "reviewer"]) }), req.body);
  const db = await dbOrThrow();
  const token = randomToken();
  const id = crypto.randomUUID();
  await db.insert(invites).values({ id, orgId: req.auth!.org!.id, email: body.email, role: body.role, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 7 * 86400000), invitedBy: req.auth!.user.id });
  await db.insert(outbox).values({ id: crypto.randomUUID(), orgId: req.auth!.org!.id, channel: "email", recipient: body.email, subject: `You are invited to ${req.auth!.org!.name} on Anumati`, body: `Demo mode: this link would be emailed. ${process.env.APP_URL ?? ""}/invite/${token}`, simulated: true });
  await recordAudit({ orgId: req.auth!.org!.id, actorId: req.auth!.user.id, action: "team.invited", entity: "invite", entityId: id, summary: `Invited ${body.email} as ${body.role}` });
  res.status(201).json({ id, inviteUrl: `/invite/${token}`, demo: process.env.DEMO_MODE !== "false" });
}));

orgRouter.patch("/team/:id", requirePermission("team.manage"), asyncHandler(async (req, res) => {
  const body = parse(z.object({ role: z.enum(["owner", "architect", "drafter", "reviewer"]) }), req.body);
  const db = await dbOrThrow();
  const [row] = await db.select().from(memberships).where(and(eq(memberships.id, req.params.id), eq(memberships.orgId, req.auth!.org!.id)));
  if (!row) throw notFound("Team member");
  await db.update(memberships).set({ role: body.role }).where(eq(memberships.id, row.id));
  res.json({ ok: true });
}));

orgRouter.delete("/team/:id", requirePermission("team.manage"), asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const [row] = await db.select().from(memberships).where(and(eq(memberships.id, req.params.id), eq(memberships.orgId, req.auth!.org!.id)));
  if (!row) throw notFound("Team member");
  if (row.userId === req.auth!.user.id) throw new ApiError(400, "SELF", "You cannot remove yourself. Ask another owner.");
  await db.delete(memberships).where(eq(memberships.id, row.id));
  res.json({ ok: true });
}));

orgRouter.delete("/team/invites/:id", requirePermission("team.manage"), asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  await db.delete(invites).where(and(eq(invites.id, req.params.id), eq(invites.orgId, req.auth!.org!.id)));
  res.json({ ok: true });
}));

/* ------------------------------------------------------------- activity */

orgRouter.get("/activity", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const orgId = req.auth!.org!.id;
  const [auditRows, checkRows, projectRows] = await Promise.all([
    db.select().from(auditLog).where(eq(auditLog.orgId, orgId)).orderBy(desc(auditLog.createdAt)).limit(80),
    db.select().from(checks).where(eq(checks.orgId, orgId)).orderBy(desc(checks.ranAt)).limit(40),
    db.select().from(projects).where(eq(projects.orgId, orgId)),
  ]);
  const userRows = await db.select({ id: users.id, name: users.name }).from(users);
  const nameOf = (id: string | null) => userRows.find((u) => u.id === id)?.name ?? "Anumati";
  const projectName = (id: string | null) => projectRows.find((p) => p.id === id)?.name ?? "";
  const items = [
    ...auditRows.map((a) => ({ id: a.id, kind: "audit", action: a.action, summary: a.summary, actor: nameOf(a.actorId), createdAt: a.createdAt, href: a.entityId && a.entity === "project" ? `/app/projects/${a.entityId}` : null })),
    ...checkRows.map((c) => ({ id: c.id, kind: "check", action: "check.run", summary: `Check ran on ${projectName(c.projectId)} in ${c.durationMs} ms`, actor: nameOf(c.ranBy), createdAt: c.ranAt, href: `/app/checks/${c.id}` })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 80);
  res.json({ items });
}));

/* -------------------------------------------------------- notifications */

orgRouter.get("/notifications", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const rows = await db.select().from(notifications).where(eq(notifications.orgId, req.auth!.org!.id)).orderBy(desc(notifications.createdAt)).limit(30);
  res.json({ items: rows, unread: rows.filter((n) => !n.readAt).length });
}));

orgRouter.patch("/notifications/:id", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.id, req.params.id), eq(notifications.orgId, req.auth!.org!.id)));
  res.json({ ok: true });
}));

orgRouter.post("/notifications/read-all", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.orgId, req.auth!.org!.id), isNull(notifications.readAt)));
  res.json({ ok: true });
}));

/* --------------------------------------------------------- integrations */

orgRouter.get("/integrations", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const rows = await db.select().from(integrations).where(eq(integrations.orgId, req.auth!.org!.id));
  const messages = await db.select().from(outbox).where(eq(outbox.orgId, req.auth!.org!.id)).orderBy(desc(outbox.createdAt)).limit(20);
  res.json({ items: rows, outbox: messages });
}));

orgRouter.post("/integrations/ekhata-lookup", requirePermission("projects.write"), asyncHandler(async (req, res) => {
  const body = parse(z.object({ khataNumber: z.string().trim().min(4, "Enter a khata number.") }), req.body);
  const db = await dbOrThrow();
  const owners = ["Ananya Rao", "Ravi Shetty", "Meera Iyer", "Kiran Hegde"];
  const result = {
    khataNumber: body.khataNumber,
    owner: owners[Number(body.khataNumber.replace(/\D/g, "").slice(-1) || "0") % owners.length],
    property: `PID ${body.khataNumber.replace(/\D/g, "").padStart(10, "0").slice(0, 10)}`,
    areaSqm: 100 + (Number(body.khataNumber.replace(/\D/g, "")) % 400),
    zone: "Residential",
    taxStatus: "Paid",
    simulated: true,
  };
  await db.insert(outbox).values({ id: crypto.randomUUID(), orgId: req.auth!.org!.id, channel: "portal", recipient: "simulated-ekhata-service", subject: `Khata lookup ${body.khataNumber}`, body: "Demo mode: sample property details returned by the simulated e-Khata lookup.", simulated: true });
  res.json(result);
}));

/* ------------------------------------------------------------ profile */

orgRouter.get("/settings/profile", asyncHandler(async (req, res) => {
  res.json({ user: req.auth!.user, org: req.auth!.org });
}));

orgRouter.patch("/settings/profile", asyncHandler(async (req, res) => {
  const body = parse(z.object({ name: z.string().trim().min(2).optional(), locale: z.string().optional() }), req.body);
  const db = await dbOrThrow();
  if (body.name) await db.update(users).set({ name: body.name }).where(eq(users.id, req.auth!.user.id));
  res.json({ ok: true });
}));

void gte;
void lte;
void getLatestCheck;
