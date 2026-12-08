import type { NextFunction, Request, RequestHandler, Response } from "express";
import { z } from "zod";
import { getDb } from "../db";

export class ApiError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;
  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export const notFound = (what = "Item") => new ApiError(404, "NOT_FOUND", `${what} not found.`);
export const forbidden = (message = "You do not have permission to do this.") => new ApiError(403, "FORBIDDEN", message);

export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) fields[issue.path.join(".") || "_"] = issue.message;
    throw new ApiError(400, "VALIDATION", result.error.issues[0]?.message ?? "Check the form and try again.", fields);
  }
  return result.data;
}

export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ApiError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message, fields: error.fields } });
    return;
  }
  const e = error as { status?: number; type?: string; message?: string };
  if (e?.type === "entity.too.large") {
    res.status(413).json({ error: { code: "TOO_LARGE", message: "That file is too large. Drawings can be up to 30 MB and PDFs up to 50 MB." } });
    return;
  }
  console.error(`[api] ${req.method} ${req.originalUrl} failed`, error);
  res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong on our side. Try again; the request ID is in the server log." } });
}

const buckets = new Map<string, { count: number; resetAt: number }>();
export function rateLimit(key: string, limit: number, windowMs: number): void {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  b.count++;
  if (b.count > limit) throw new ApiError(429, "RATE_LIMIT", "Too many attempts. Wait a few minutes and try again.");
}

export function requireJson(req: Request, _res: Response, next: NextFunction) {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && req.get("x-requested-with") !== "XMLHttpRequest") {
    next(new ApiError(403, "CSRF", "This request is missing the app's request header. Reload the page and try again."));
    return;
  }
  next();
}

export async function dbOrThrow() {
  const db = await getDb();
  if (!db) throw new ApiError(503, "NO_DATABASE", "The database is not available right now. Try again in a moment.");
  return db;
}

export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = phone.replace(/\s+/g, "");
  return `${digits.slice(0, 7)} ${"•".repeat(4)} ${digits.slice(-2)}`;
}

export function paginate<T>(rows: T[], limit: number) {
  return { items: rows.slice(0, limit), nextCursor: rows.length > limit ? String(limit) : null };
}
