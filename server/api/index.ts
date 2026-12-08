import { Router } from "express";
import { authRouter } from "./auth";
import { projectsRouter } from "./projects";
import { checksRouter, documentsRouter, reportsRouter, submissionsRouter } from "./checks";
import { adminRouter, rulePacksRouter } from "./rules";
import { orgRouter } from "./org";
import { shareRouter } from "./public";
import { authMiddleware } from "../auth";

export function apiRouter() {
  const api = Router();
  api.use(authMiddleware);
  api.use("/auth", authRouter);
  // Public routers first: catch-all routers below must not intercept them.
  api.use("/share", shareRouter);
  api.use("/rule-packs", rulePacksRouter);
  api.use("/projects", projectsRouter);
  api.use("/projects", documentsRouter);
  api.use("/projects", reportsRouter);
  api.use("/projects", submissionsRouter);
  api.use("/admin", adminRouter);
  api.use("/", checksRouter);
  api.use("/", reportsRouter);
  api.use("/", submissionsRouter);
  api.use("/", orgRouter);
  return api;
}
