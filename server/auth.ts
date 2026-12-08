import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { and, eq, gt, isNull, lt, or } from "drizzle-orm";
import { getDb } from "./db";
import { auditLog, memberships, organizations, sessions, users, type Organization, type User } from "../drizzle/schema";
import { can, SESSION_COOKIE, type Role } from "../shared/constants";

export type AuthContext = {
  user: User;
  org: Organization | null;
  role: Role | null;
  isPlatformAdmin: boolean;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
      requestId?: string;
    }
  }
}

const SESSION_DAYS = 14;
const LOCK_MINUTES = 15;
const MAX_FAILED = 5;

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    path: "/",
    sameSite: "none" as const,
    secure: true,
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  };
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export function passwordProblem(password: string): string | null {
  if (password.length < 8) return "Use at least 8 characters.";
  if (!/[a-zA-Z]/.test(password)) return "Include at least one letter.";
  if (!/[0-9]/.test(password)) return "Include at least one number.";
  const common = ["password", "password1", "12345678", "qwerty123", "demo1234", "letmein1", "anumati1"];
  if (common.includes(password.toLowerCase())) return "That password is too common. Choose another.";
  return null;
}

export async function createSession(userId: string, req: Request, res: Response): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({
    id: crypto.randomUUID(),
    userId,
    tokenHash: hashToken(token),
    expiresAt,
    ip: (req.ip ?? "").slice(0, 64),
    userAgent: (req.get("user-agent") ?? "").slice(0, 400),
  });
  res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
  req.cookies = req.cookies ?? {};
  req.cookies[SESSION_COOKIE] = token;
}

export async function destroySession(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.[SESSION_COOKIE];
  const db = await getDb();
  if (token && db) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  res.clearCookie(SESSION_COOKIE, { path: "/", sameSite: "none", secure: true });
}

export async function recordAudit(opts: {
  orgId?: string | null;
  actorId?: string | null;
  action: string;
  entity?: string;
  entityId?: string;
  summary?: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
}): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.insert(auditLog).values({
    id: crypto.randomUUID(),
    orgId: opts.orgId ?? null,
    actorId: opts.actorId ?? null,
    action: opts.action,
    entity: opts.entity,
    entityId: opts.entityId,
    summary: opts.summary,
    before: opts.before ?? null,
    after: opts.after ?? null,
    ip: opts.ip?.slice(0, 64),
  });
}

export async function loadAuth(req: Request): Promise<AuthContext | null> {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return null;
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  if (!rows.length) return null;
  const { users: user, sessions: session } = rows[0];

  // Sliding renewal: extend once a day at most.
  const remaining = session.expiresAt.getTime() - Date.now();
  if (remaining < (SESSION_DAYS - 1) * 24 * 60 * 60 * 1000) {
    await db.update(sessions).set({ expiresAt: new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000) }).where(eq(sessions.id, session.id));
  }

  const isPlatformAdmin = user.platformRole === "admin";
  let org: Organization | null = null;
  let role: Role | null = null;

  const requested = (req.get("x-org-id") ?? "").trim();
  const rows2 = await db
    .select({ membership: memberships, org: organizations })
    .from(memberships)
    .innerJoin(organizations, eq(memberships.orgId, organizations.id))
    .where(and(eq(memberships.userId, user.id), eq(memberships.status, "active")));
  const chosen = (requested && rows2.find((r) => r.org.id === requested)) || rows2[0];
  if (chosen) {
    org = chosen.org;
    role = chosen.membership.role;
  }
  return { user, org, role, isPlatformAdmin };
}

export async function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  try {
    req.auth = (await loadAuth(req)) ?? undefined;
  } catch (error) {
    console.error("[auth] failed to load session", error);
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) {
    res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to continue." } });
    return;
  }
  next();
}

export function requireOrg(req: Request, res: Response, next: NextFunction) {
  if (!req.auth?.org) {
    res.status(403).json({ error: { code: "NO_ORGANISATION", message: "Your account is not part of a firm. Join a firm or ask for an invitation." } });
    return;
  }
  next();
}

export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth?.org || !can(req.auth.role, permission)) {
      res.status(403).json({ error: { code: "FORBIDDEN", message: `Your role (${req.auth?.role ?? "none"}) cannot ${permission.replace(".", " ")}.` } });
      return;
    }
    next();
  };
}

export function requirePlatformAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.auth?.isPlatformAdmin) {
    res.status(403).json({ error: { code: "FORBIDDEN", message: "Only platform administrators can use the admin console." } });
    return;
  }
  next();
}

export async function registerFailedLogin(user: User): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const failed = user.failedLogins + 1;
  await db
    .update(users)
    .set({ failedLogins: failed, lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : null })
    .where(eq(users.id, user.id));
}

export async function clearFailedLogins(userId: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ failedLogins: 0, lockedUntil: null }).where(eq(users.id, userId));
}

export async function cleanupSessions(): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
}

export async function getMembership(userId: string, orgId: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.userId, userId), eq(memberships.orgId, orgId), eq(memberships.status, "active")))
    .limit(1);
  return rows[0] ?? null;
}

export async function listUserOrgs(userId: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ id: organizations.id, name: organizations.name, role: memberships.role })
    .from(memberships)
    .innerJoin(organizations, eq(memberships.orgId, organizations.id))
    .where(and(eq(memberships.userId, userId), eq(memberships.status, "active")));
}

export async function findUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
  return rows[0] ?? null;
}

export async function findValidToken(kind: "invite" | "reset", token: string) {
  const db = await getDb();
  if (!db) return null;
  if (kind === "invite") {
    const { invites } = await import("../drizzle/schema");
    const rows = await db.select().from(invites).where(and(eq(invites.tokenHash, hashToken(token)), isNull(invites.usedAt), gt(invites.expiresAt, new Date()))).limit(1);
    return rows[0] ?? null;
  }
  const { passwordResets } = await import("../drizzle/schema");
  const rows = await db.select().from(passwordResets).where(and(eq(passwordResets.tokenHash, hashToken(token)), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, new Date()))).limit(1);
  return rows[0] ?? null;
}

export { or };
