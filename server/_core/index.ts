import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import crypto from "node:crypto";
import cron from "node-cron";
import { createServer } from "http";
import { pinoHttp } from "pino-http";
import { publicPlatformScript } from "./publicConfig";
import { registerStorageProxy } from "./storageProxy";
import { apiRouter } from "../api";
import { errorHandler, requireJson } from "../api/helpers";
import { serveStatic, setupVite } from "./vite";
import { getDb } from "../db";
import { cleanupSessions } from "../auth";
import { runSeed } from "../seed";
import { organizations, jobRuns, documents, authorityQueries, shareLinks } from "../../drizzle/schema";
import { and, eq, lt, sql } from "drizzle-orm";

async function seedIfEmpty() {
  const db = await getDb();
  if (!db) return;
  try {
    const rows = await db.select({ count: sql<number>`count(*)` }).from(organizations);
    if (Number(rows[0]?.count ?? 0) === 0) {
      console.log("[boot] empty database, seeding demo data");
      await runSeed();
    }
  } catch (error) {
    console.warn("[boot] seed check skipped:", (error as Error).message);
  }
}

function startJobs() {
  const run = async (name: string, fn: () => Promise<string>) => {
    const db = await getDb();
    if (!db) return;
    const id = crypto.randomUUID();
    await db.insert(jobRuns).values({ id, name });
    try {
      const detail = await fn();
      await db.update(jobRuns).set({ status: "success", finishedAt: new Date(), detail }).where(eq(jobRuns.id, id));
    } catch (error) {
      await db.update(jobRuns).set({ status: "failed", finishedAt: new Date(), detail: (error as Error).message }).where(eq(jobRuns.id, id));
    }
  };

  cron.schedule("0 * * * *", () => run("document-expiry", async () => {
    const db = await getDb();
    if (!db) return "no database";
    const soon = new Date(Date.now() + 30 * 86400000);
    await db.update(documents).set({ status: "expiring" }).where(and(eq(documents.status, "present"), lt(documents.expiresOn, soon)));
    await db.update(documents).set({ status: "expired" }).where(and(eq(documents.status, "expiring"), lt(documents.expiresOn, new Date())));
    const counts = await db.select({ status: documents.status, count: sql<number>`count(*)` }).from(documents).groupBy(documents.status);
    return counts.map((c) => `${c.count} ${c.status}`).join(", ");
  }));

  cron.schedule("15 * * * *", () => run("authority-query-due", async () => {
    const db = await getDb();
    if (!db) return "no database";
    const rows = await db.select().from(authorityQueries).where(eq(authorityQueries.status, "open"));
    return `${rows.filter((q) => q.dueOn.getTime() < Date.now() + 7 * 86400000).length} queries due within 7 days`;
  }));

  cron.schedule("30 2 * * *", () => run("share-link-expiry", async () => {
    const db = await getDb();
    if (!db) return "no database";
    await db.update(shareLinks).set({ revokedAt: new Date() }).where(and(lt(shareLinks.expiresAt, new Date()), sql`${shareLinks.revokedAt} IS NULL`));
    await cleanupSessions();
    return "expired links revoked and old sessions cleared";
  }));
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }));
  app.use(cookieParser());
  app.use(
    pinoHttp({
      quietReqLogger: true,
      autoLogging: { ignore: (req) => req.url === "/api/health" },
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info"),
      serializers: {
        req: (req) => ({ id: req.id, method: req.method, url: req.url }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    }),
  );
  app.use(express.json({ limit: "60mb" }));
  app.use(express.urlencoded({ limit: "60mb", extended: true }));
  app.use((req, res, next) => {
    const id = req.get("x-request-id") ?? crypto.randomUUID();
    req.requestId = id;
    res.setHeader("X-Request-Id", id);
    next();
  });
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  registerStorageProxy(app);
  app.use("/api/v1", requireJson, apiRouter());
  app.use("/api", (_req, res) => res.status(404).json({ error: { code: "NOT_FOUND", message: "Unknown API route." } }));

  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }
  app.use(errorHandler);

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", (error) => {
    console.error("Server failed:", error.message);
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
  await seedIfEmpty();
  startJobs();
  setInterval(() => cleanupSessions().catch(() => undefined), 6 * 60 * 60 * 1000);
}

startServer().catch((error) => {
  console.error(error);
  process.exit(1);
});
