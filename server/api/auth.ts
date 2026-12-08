import { Router } from "express";
import { and, desc, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { dbOrThrow, parse, asyncHandler, ApiError, rateLimit } from "./helpers";
import {
  clearFailedLogins, createSession, destroySession, findUserByEmail, getMembership, hashPassword, hashToken,
  listUserOrgs, loadAuth, passwordProblem, recordAudit, registerFailedLogin, requireAuth, randomToken,
} from "../auth";
import { memberships, organizations, outbox, passwordResets, rulePacks, sessions, users, invites, notifications } from "../../drizzle/schema";
import { PERMISSION_MATRIX } from "../../shared/constants";

export const authRouter = Router();

const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address.");

function mePayload(auth: NonNullable<Awaited<ReturnType<typeof loadAuth>>>, orgs: { id: string; name: string; role: string }[]) {
  return {
    user: { id: auth.user.id, name: auth.user.name, email: auth.user.email, theme: auth.user.theme, unitPref: auth.user.unitPref, platformRole: auth.user.platformRole },
    org: auth.org ? { id: auth.org.id, name: auth.org.name, slug: auth.org.slug, isDemo: auth.org.isDemo, timezone: auth.org.timezone } : null,
    orgs,
    role: auth.role,
    permissions: auth.role ? PERMISSION_MATRIX[auth.role] : [],
    isPlatformAdmin: auth.isPlatformAdmin,
    demoMode: process.env.DEMO_MODE !== "false",
  };
}

authRouter.get("/me", asyncHandler(async (req, res) => {
  const auth = await loadAuth(req);
  if (!auth) {
    res.json({ user: null, demoMode: process.env.DEMO_MODE !== "false" });
    return;
  }
  res.json(mePayload(auth, await listUserOrgs(auth.user.id)));
}));

authRouter.post("/login", asyncHandler(async (req, res) => {
  const body = parse(z.object({ email: emailSchema, password: z.string().min(1, "Enter your password.") }), req.body);
  rateLimit(`login:${req.ip}:${body.email}`, 30, 10 * 60 * 1000);
  const user = await findUserByEmail(body.email);
  if (!user) throw new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    const mins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
    throw new ApiError(423, "LOCKED", `Too many failed attempts. This account is locked for ${mins} more minute${mins === 1 ? "" : "s"}.`);
  }
  const bcrypt = await import("bcryptjs");
  const valid = await bcrypt.compare(body.password, user.passwordHash);
  if (!valid) {
    await registerFailedLogin(user);
    await recordAudit({ actorId: user.id, action: "auth.login_failed", entity: "user", entityId: user.id, ip: req.ip });
    const left = Math.max(0, 4 - user.failedLogins);
    throw new ApiError(401, "INVALID_CREDENTIALS", left > 0 ? `Email or password is incorrect. ${left} attempt${left === 1 ? "" : "s"} left before the account locks.` : "Email or password is incorrect. The next failed attempt locks the account for 15 minutes.");
  }
  await clearFailedLogins(user.id);
  await createSession(user.id, req, res);
  await recordAudit({ actorId: user.id, action: "auth.login", entity: "user", entityId: user.id, ip: req.ip });
  const auth = await loadAuth(req);
  res.json(auth ? mePayload(auth, await listUserOrgs(user.id)) : { user: null });
}));

authRouter.post("/signup", asyncHandler(async (req, res) => {
  const body = parse(z.object({
    name: z.string().trim().min(2, "Enter your name."),
    email: emailSchema,
    password: z.string(),
    firmName: z.string().trim().min(2, "Enter your firm's name."),
  }), req.body);
  const problem = passwordProblem(body.password);
  if (problem) throw new ApiError(400, "WEAK_PASSWORD", problem, { password: problem });
  const existing = await findUserByEmail(body.email);
  if (existing) throw new ApiError(409, "EMAIL_TAKEN", "An account with this email already exists. Sign in instead.");
  const db = await dbOrThrow();
  const [pack] = await db.select().from(rulePacks).where(eq(rulePacks.name, "Bengaluru, Greater Bengaluru area: residential new building")).orderBy(desc(rulePacks.version)).limit(1);
  const userId = crypto.randomUUID();
  const orgId = crypto.randomUUID();
  await db.insert(users).values({ id: userId, email: body.email, name: body.name, passwordHash: await hashPassword(body.password) });
  await db.insert(organizations).values({
    id: orgId, name: body.firmName, slug: `${body.firmName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}-${userId.slice(0, 4)}`,
    defaultJurisdictionId: pack?.jurisdictionId ?? null, isDemo: false,
  });
  await db.insert(memberships).values({ id: crypto.randomUUID(), orgId, userId, role: "owner" });
  await db.insert(notifications).values({ id: crypto.randomUUID(), orgId, userId, title: "Welcome to Anumati", body: "Start with the guided first check on a sample project.", href: "/app/onboarding" });
  await createSession(userId, req, res);
  await recordAudit({ orgId, actorId: userId, action: "org.created", entity: "organization", entityId: orgId, summary: `${body.firmName} created`, ip: req.ip });
  const auth = await loadAuth(req);
  res.status(201).json(auth ? mePayload(auth, await listUserOrgs(userId)) : { user: null });
}));

authRouter.post("/logout", requireAuth, asyncHandler(async (req, res) => {
  await destroySession(req, res);
  res.json({ ok: true });
}));

authRouter.post("/forgot", asyncHandler(async (req, res) => {
  const body = parse(z.object({ email: emailSchema }), req.body);
  rateLimit(`forgot:${req.ip}`, 6, 15 * 60 * 1000);
  const db = await dbOrThrow();
  const user = await findUserByEmail(body.email);
  let resetUrl: string | null = null;
  if (user) {
    const token = randomToken();
    await db.insert(passwordResets).values({ id: crypto.randomUUID(), userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 30 * 60 * 1000) });
    resetUrl = `/reset-password/${token}`;
    await db.insert(outbox).values({ id: crypto.randomUUID(), channel: "email", recipient: user.email, subject: "Reset your Anumati password", body: `Open ${process.env.APP_URL ?? ""}${resetUrl} within 30 minutes.`, simulated: true });
  }
  res.json({ ok: true, message: "If that email is registered, a reset link is on its way. It expires in 30 minutes.", demoResetUrl: process.env.DEMO_MODE === "false" ? undefined : resetUrl });
}));

authRouter.get("/reset/:token", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const rows = await db.select().from(passwordResets).where(eq(passwordResets.tokenHash, hashToken(req.params.token))).limit(1);
  const row = rows[0];
  const valid = row && !row.usedAt && row.expiresAt.getTime() > Date.now();
  if (!valid) throw new ApiError(410, "TOKEN_INVALID", "This reset link has expired or was already used. Request a new one.");
  const user = (await db.select().from(users).where(eq(users.id, row.userId)).limit(1))[0];
  res.json({ email: user?.email ?? "", name: user?.name ?? "" });
}));

authRouter.post("/reset/:token", asyncHandler(async (req, res) => {
  const body = parse(z.object({ password: z.string() }), req.body);
  const problem = passwordProblem(body.password);
  if (problem) throw new ApiError(400, "WEAK_PASSWORD", problem, { password: problem });
  const db = await dbOrThrow();
  const rows = await db.select().from(passwordResets).where(eq(passwordResets.tokenHash, hashToken(req.params.token))).limit(1);
  const row = rows[0];
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) throw new ApiError(410, "TOKEN_INVALID", "This reset link has expired or was already used. Request a new one.");
  await db.update(users).set({ passwordHash: await hashPassword(body.password), failedLogins: 0, lockedUntil: null }).where(eq(users.id, row.userId));
  await db.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.id, row.id));
  await db.delete(sessions).where(eq(sessions.userId, row.userId));
  await recordAudit({ actorId: row.userId, action: "auth.password_reset", entity: "user", entityId: row.userId, ip: req.ip });
  res.json({ ok: true });
}));

authRouter.get("/invite/:token", asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const rows = await db.select({ invite: invites, org: organizations }).from(invites).innerJoin(organizations, eq(invites.orgId, organizations.id)).where(eq(invites.tokenHash, hashToken(req.params.token))).limit(1);
  const row = rows[0];
  if (!row || row.invite.usedAt || row.invite.expiresAt.getTime() < Date.now()) throw new ApiError(410, "TOKEN_INVALID", "This invitation has expired or was already used. Ask your firm owner for a new one.");
  const existing = await findUserByEmail(row.invite.email);
  res.json({ email: row.invite.email, role: row.invite.role, orgName: row.org.name, hasAccount: Boolean(existing) });
}));

authRouter.post("/invite/:token", asyncHandler(async (req, res) => {
  const body = parse(z.object({ name: z.string().trim().optional(), password: z.string().optional() }), req.body);
  const db = await dbOrThrow();
  const rows = await db.select({ invite: invites, org: organizations }).from(invites).innerJoin(organizations, eq(invites.orgId, organizations.id)).where(eq(invites.tokenHash, hashToken(req.params.token))).limit(1);
  const row = rows[0];
  if (!row || row.invite.usedAt || row.invite.expiresAt.getTime() < Date.now()) throw new ApiError(410, "TOKEN_INVALID", "This invitation has expired or was already used.");
  let user = await findUserByEmail(row.invite.email);
  if (user) {
    if (!body.password) throw new ApiError(400, "PASSWORD_REQUIRED", "Enter your existing password to join this firm.", { password: "Enter your password." });
    const bcrypt = await import("bcryptjs");
    if (!(await bcrypt.compare(body.password, user.passwordHash))) throw new ApiError(401, "INVALID_CREDENTIALS", "That password does not match this account.");
  } else {
    if (!body.name || body.name.trim().length < 2) throw new ApiError(400, "VALIDATION", "Enter your name.", { name: "Enter your name." });
    if (!body.password) throw new ApiError(400, "VALIDATION", "Choose a password.", { password: "Choose a password." });
    const problem = passwordProblem(body.password);
    if (problem) throw new ApiError(400, "WEAK_PASSWORD", problem, { password: problem });
    const id = crypto.randomUUID();
    await db.insert(users).values({ id, email: row.invite.email, name: body.name.trim(), passwordHash: await hashPassword(body.password) });
    user = (await db.select().from(users).where(eq(users.id, id)).limit(1))[0];
  }
  const membership = await getMembership(user.id, row.invite.orgId);
  if (!membership) await db.insert(memberships).values({ id: crypto.randomUUID(), orgId: row.invite.orgId, userId: user.id, role: row.invite.role });
  await db.update(invites).set({ usedAt: new Date() }).where(eq(invites.id, row.invite.id));
  await createSession(user.id, req, res);
  await recordAudit({ orgId: row.invite.orgId, actorId: user.id, action: "team.joined", entity: "membership", entityId: user.id, summary: `${user.name} joined as ${row.invite.role}` });
  res.json({ ok: true });
}));

authRouter.patch("/preferences", requireAuth, asyncHandler(async (req, res) => {
  const body = parse(z.object({ theme: z.enum(["light", "dark"]).optional(), unitPref: z.enum(["metric", "imperial"]).optional() }), req.body);
  const db = await dbOrThrow();
  await db.update(users).set({ ...body }).where(eq(users.id, req.auth!.user.id));
  res.json({ ok: true, ...body });
}));

authRouter.get("/sessions", requireAuth, asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const rows = await db.select().from(sessions).where(eq(sessions.userId, req.auth!.user.id)).orderBy(desc(sessions.createdAt)).limit(20);
  res.json({ items: rows.map((s) => ({ id: s.id, createdAt: s.createdAt, ip: s.ip, userAgent: s.userAgent, current: s.tokenHash === hashToken(req.cookies?.an_session ?? "") })) });
}));

authRouter.post("/sessions/revoke-others", requireAuth, asyncHandler(async (req, res) => {
  const db = await dbOrThrow();
  const current = hashToken(req.cookies?.an_session ?? "");
  await db.delete(sessions).where(and(eq(sessions.userId, req.auth!.user.id), ne(sessions.tokenHash, current)));
  res.json({ ok: true });
}));
