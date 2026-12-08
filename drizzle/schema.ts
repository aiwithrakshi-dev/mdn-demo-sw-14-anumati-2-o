import {
  boolean,
  double,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

const id = () => varchar("id", { length: 36 }).primaryKey();
const created = () => timestamp("created_at").defaultNow().notNull();
const updated = () => timestamp("updated_at").defaultNow().onUpdateNow().notNull();

/* ---------------------------------------------------------------- identity */

export const users = mysqlTable("users", {
  id: id(),
  email: varchar("email", { length: 320 }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  platformRole: mysqlEnum("platform_role", ["none", "admin"]).default("none").notNull(),
  locale: varchar("locale", { length: 12 }).default("en-IN").notNull(),
  theme: mysqlEnum("theme", ["light", "dark"]).default("light").notNull(),
  unitPref: mysqlEnum("unit_pref", ["metric", "imperial"]).default("metric").notNull(),
  failedLogins: int("failed_logins").default(0).notNull(),
  lockedUntil: timestamp("locked_until"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [uniqueIndex("users_email_uq").on(t.email)]);

export const sessions = mysqlTable("sessions", {
  id: id(),
  userId: varchar("user_id", { length: 36 }).notNull(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  ip: varchar("ip", { length: 64 }),
  userAgent: varchar("user_agent", { length: 400 }),
  createdAt: created(),
}, (t) => [uniqueIndex("sessions_token_uq").on(t.tokenHash), index("sessions_user_idx").on(t.userId)]);

export const organizations = mysqlTable("organizations", {
  id: id(),
  name: varchar("name", { length: 160 }).notNull(),
  slug: varchar("slug", { length: 80 }).notNull(),
  logoUrl: text("logo_url"),
  licenseNos: json("license_nos"),
  defaultJurisdictionId: varchar("default_jurisdiction_id", { length: 36 }),
  timezone: varchar("timezone", { length: 60 }).default("Asia/Kolkata").notNull(),
  isDemo: boolean("is_demo").default(false).notNull(),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [uniqueIndex("orgs_slug_uq").on(t.slug)]);

export const memberships = mysqlTable("memberships", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  userId: varchar("user_id", { length: 36 }).notNull(),
  role: mysqlEnum("role", ["owner", "architect", "drafter", "reviewer"]).notNull(),
  status: mysqlEnum("status", ["active", "suspended"]).default("active").notNull(),
  createdAt: created(),
}, (t) => [uniqueIndex("memberships_uq").on(t.orgId, t.userId), index("memberships_org_idx").on(t.orgId)]);

export const invites = mysqlTable("invites", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  role: mysqlEnum("role", ["owner", "architect", "drafter", "reviewer"]).notNull(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  invitedBy: varchar("invited_by", { length: 36 }),
  createdAt: created(),
}, (t) => [uniqueIndex("invites_token_uq").on(t.tokenHash)]);

export const passwordResets = mysqlTable("password_resets", {
  id: id(),
  userId: varchar("user_id", { length: 36 }).notNull(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: created(),
}, (t) => [uniqueIndex("resets_token_uq").on(t.tokenHash)]);

/* ------------------------------------------------------------------- rules */

export const jurisdictions = mysqlTable("jurisdictions", {
  id: id(),
  name: varchar("name", { length: 160 }).notNull(),
  state: varchar("state", { length: 80 }).notNull(),
  authority: varchar("authority", { length: 160 }).notNull(),
  createdAt: created(),
});

export const rulePacks = mysqlTable("rule_packs", {
  id: id(),
  jurisdictionId: varchar("jurisdiction_id", { length: 36 }).notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  applicationType: varchar("application_type", { length: 60 }).notNull(),
  version: int("version").notNull(),
  status: mysqlEnum("status", ["sample", "draft", "notified"]).default("sample").notNull(),
  effectiveFrom: timestamp("effective_from").notNull(),
  tolerancePct: double("tolerance_pct").default(5).notNull(),
  notes: text("notes"),
  publishedBy: varchar("published_by", { length: 36 }),
  publishedAt: timestamp("published_at"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("packs_jur_idx").on(t.jurisdictionId)]);

export const ruleSources = mysqlTable("rule_sources", {
  id: id(),
  packId: varchar("pack_id", { length: 36 }).notNull(),
  title: varchar("title", { length: 240 }).notNull(),
  documentRef: varchar("document_ref", { length: 160 }).notNull(),
}, (t) => [index("sources_pack_idx").on(t.packId)]);

export const rules = mysqlTable("rules", {
  id: id(),
  packId: varchar("pack_id", { length: 36 }).notNull(),
  code: varchar("code", { length: 24 }).notNull(),
  title: varchar("title", { length: 240 }).notNull(),
  category: varchar("category", { length: 60 }).notNull(),
  clauseRef: varchar("clause_ref", { length: 40 }).notNull(),
  clauseText: text("clause_text").notNull(),
  sourceId: varchar("source_id", { length: 36 }),
  page: int("page"),
  appliesWhen: json("applies_when"),
  expression: json("expression").notNull(),
  messages: json("messages"),
  fixTemplate: text("fix_template"),
  sortOrder: int("sort_order").default(0).notNull(),
}, (t) => [index("rules_pack_idx").on(t.packId)]);

export const lookupTables = mysqlTable("lookup_tables", {
  id: id(),
  packId: varchar("pack_id", { length: 36 }).notNull(),
  key: varchar("key", { length: 60 }).notNull(),
  label: varchar("label", { length: 120 }).notNull(),
  columns: json("columns").notNull(),
  rows: json("rows").notNull(),
}, (t) => [index("lookup_pack_idx").on(t.packId)]);

export const checklistTemplates = mysqlTable("checklist_templates", {
  id: id(),
  packId: varchar("pack_id", { length: 36 }).notNull(),
  items: json("items").notNull(),
});

export const ruleTests = mysqlTable("rule_tests", {
  id: id(),
  ruleId: varchar("rule_id", { length: 36 }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  inputs: json("inputs").notNull(),
  expected: json("expected").notNull(),
}, (t) => [index("tests_rule_idx").on(t.ruleId)]);

/* ---------------------------------------------------------------- projects */

export const projects = mysqlTable("projects", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  clientName: varchar("client_name", { length: 160 }).notNull(),
  clientPhone: varchar("client_phone", { length: 40 }),
  surveyNo: varchar("survey_no", { length: 80 }),
  address: text("address"),
  zone: varchar("zone", { length: 60 }),
  roadWidthMm: int("road_width_mm").default(9000).notNull(),
  plotShape: json("plot_shape"),
  useType: varchar("use_type", { length: 60 }).default("residential").notNull(),
  applicationType: varchar("application_type", { length: 60 }).default("new_building").notNull(),
  unitsCount: int("units_count").default(1).notNull(),
  jurisdictionId: varchar("jurisdiction_id", { length: 36 }).notNull(),
  pinnedPackId: varchar("pinned_pack_id", { length: 36 }).notNull(),
  status: mysqlEnum("status", ["draft", "checking", "needs_fixes", "ready", "submitted", "query", "approved", "rejected"]).default("draft").notNull(),
  leadArchitectId: varchar("lead_architect_id", { length: 36 }),
  deletedAt: timestamp("deleted_at"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("projects_org_idx").on(t.orgId), index("projects_status_idx").on(t.status)]);

export const revisions = mysqlTable("revisions", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  number: int("number").notNull(),
  note: text("note"),
  sanctioned: boolean("sanctioned").default(false).notNull(),
  createdBy: varchar("created_by", { length: 36 }),
  createdAt: created(),
}, (t) => [index("revisions_project_idx").on(t.projectId)]);

export const drawings = mysqlTable("drawings", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  revisionId: varchar("revision_id", { length: 36 }).notNull(),
  kind: mysqlEnum("kind", ["dxf", "pdf"]).notNull(),
  fileName: varchar("file_name", { length: 240 }).notNull(),
  filePath: text("file_path"),
  page: int("page").default(1).notNull(),
  scaleCalibration: json("scale_calibration"),
  layerMap: json("layer_map"),
  thumbnailPath: text("thumbnail_path"),
  status: mysqlEnum("status", ["processing", "ready", "error"]).default("ready").notNull(),
  error: text("error"),
  deletedAt: timestamp("deleted_at"),
  createdAt: created(),
}, (t) => [index("drawings_project_idx").on(t.projectId)]);

export const geometry = mysqlTable("geometry", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  revisionId: varchar("revision_id", { length: 36 }).notNull(),
  drawingId: varchar("drawing_id", { length: 36 }),
  layer: varchar("layer", { length: 40 }).notNull(),
  polygon: json("polygon").notNull(),
  source: mysqlEnum("source", ["dxf", "traced"]).default("dxf").notNull(),
  createdAt: created(),
}, (t) => [index("geometry_rev_idx").on(t.revisionId)]);

export const planValues = mysqlTable("plan_values", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  revisionId: varchar("revision_id", { length: 36 }).notNull(),
  key: varchar("key", { length: 60 }).notNull(),
  value: double("value").notNull(),
  unit: varchar("unit", { length: 20 }).notNull(),
  source: mysqlEnum("source", ["dxf", "traced", "entered", "pdf_text"]).default("entered").notNull(),
  overriddenBy: varchar("overridden_by", { length: 36 }),
  updatedAt: updated(),
}, (t) => [uniqueIndex("plan_values_uq").on(t.revisionId, t.key)]);

/* ------------------------------------------------------------------ checks */

export const checks = mysqlTable("checks", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  revisionId: varchar("revision_id", { length: 36 }).notNull(),
  packId: varchar("pack_id", { length: 36 }).notNull(),
  ranBy: varchar("ran_by", { length: 36 }),
  ranAt: timestamp("ran_at").defaultNow().notNull(),
  durationMs: int("duration_ms").default(0).notNull(),
  summary: json("summary"),
}, (t) => [index("checks_project_idx").on(t.projectId), index("checks_rev_idx").on(t.revisionId)]);

export const findings = mysqlTable("findings", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  checkId: varchar("check_id", { length: 36 }).notNull(),
  ruleId: varchar("rule_id", { length: 36 }).notNull(),
  ruleCode: varchar("rule_code", { length: 24 }).notNull(),
  category: varchar("category", { length: 60 }).notNull(),
  status: mysqlEnum("status", ["pass", "fail", "warning", "needs_info", "not_applicable"]).notNull(),
  measured: double("measured"),
  allowed: double("allowed"),
  unit: varchar("unit", { length: 20 }),
  difference: double("difference"),
  location: json("location"),
  explanation: text("explanation"),
  fix: text("fix"),
  resolution: mysqlEnum("resolution", ["open", "fixed", "accepted_with_note"]).default("open").notNull(),
  note: text("note"),
  resolvedBy: varchar("resolved_by", { length: 36 }),
  createdAt: created(),
}, (t) => [index("findings_check_idx").on(t.checkId)]);

export const findingDiffs = mysqlTable("finding_diffs", {
  id: id(),
  fromCheckId: varchar("from_check_id", { length: 36 }).notNull(),
  toCheckId: varchar("to_check_id", { length: 36 }).notNull(),
  ruleId: varchar("rule_id", { length: 36 }).notNull(),
  change: mysqlEnum("change", ["resolved", "new", "unchanged", "changed"]).notNull(),
});

/* ---------------------------------------------------------- documents etc. */

export const documents = mysqlTable("documents", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  type: varchar("type", { length: 60 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  filePath: text("file_path"),
  fileName: varchar("file_name", { length: 240 }),
  issuedOn: timestamp("issued_on"),
  expiresOn: timestamp("expires_on"),
  status: mysqlEnum("status", ["present", "expiring", "expired", "missing"]).default("present").notNull(),
  uploadedBy: varchar("uploaded_by", { length: 36 }),
  deletedAt: timestamp("deleted_at"),
  createdAt: created(),
}, (t) => [index("documents_project_idx").on(t.projectId)]);

export const reports = mysqlTable("reports", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  checkId: varchar("check_id", { length: 36 }).notNull(),
  status: mysqlEnum("status", ["draft", "approved"]).default("draft").notNull(),
  pdfPath: text("pdf_path"),
  approvedBy: varchar("approved_by", { length: 36 }),
  approvedAt: timestamp("approved_at"),
  createdAt: created(),
}, (t) => [index("reports_project_idx").on(t.projectId)]);

export const shareLinks = mysqlTable("share_links", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  reportId: varchar("report_id", { length: 36 }).notNull(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  views: int("views").default(0).notNull(),
  revokedAt: timestamp("revoked_at"),
  createdBy: varchar("created_by", { length: 36 }),
  createdAt: created(),
}, (t) => [uniqueIndex("share_token_uq").on(t.tokenHash)]);

export const submissions = mysqlTable("submissions", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  revisionId: varchar("revision_id", { length: 36 }).notNull(),
  referenceNo: varchar("reference_no", { length: 60 }).notNull(),
  submittedAt: timestamp("submitted_at").defaultNow().notNull(),
  outcome: mysqlEnum("outcome", ["pending", "approved", "rejected", "query"]).default("pending").notNull(),
  decidedAt: timestamp("decided_at"),
  simulated: boolean("simulated").default(true).notNull(),
  createdAt: created(),
}, (t) => [index("submissions_project_idx").on(t.projectId)]);

export const authorityQueries = mysqlTable("authority_queries", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  submissionId: varchar("submission_id", { length: 36 }),
  text: text("text").notNull(),
  dueOn: timestamp("due_on").notNull(),
  status: mysqlEnum("status", ["open", "answered"]).default("open").notNull(),
  response: text("response"),
  createdAt: created(),
}, (t) => [index("queries_project_idx").on(t.projectId)]);

export const deviationChecks = mysqlTable("deviation_checks", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  projectId: varchar("project_id", { length: 36 }).notNull(),
  sanctionedRevisionId: varchar("sanctioned_revision_id", { length: 36 }).notNull(),
  asBuilt: json("as_built").notNull(),
  results: json("results").notNull(),
  tolerancePct: double("tolerance_pct").notNull(),
  createdBy: varchar("created_by", { length: 36 }),
  createdAt: created(),
}, (t) => [index("deviation_project_idx").on(t.projectId)]);

/* ------------------------------------------------------------------ system */

export const notifications = mysqlTable("notifications", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  userId: varchar("user_id", { length: 36 }),
  title: varchar("title", { length: 200 }).notNull(),
  body: text("body"),
  href: varchar("href", { length: 300 }),
  readAt: timestamp("read_at"),
  createdAt: created(),
}, (t) => [index("notifications_org_idx").on(t.orgId)]);

export const comments = mysqlTable("comments", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  entity: varchar("entity", { length: 40 }).notNull(),
  entityId: varchar("entity_id", { length: 36 }).notNull(),
  body: text("body").notNull(),
  userId: varchar("user_id", { length: 36 }).notNull(),
  createdAt: created(),
}, (t) => [index("comments_entity_idx").on(t.entity, t.entityId)]);

export const auditLog = mysqlTable("audit_log", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }),
  actorId: varchar("actor_id", { length: 36 }),
  action: varchar("action", { length: 80 }).notNull(),
  entity: varchar("entity", { length: 40 }),
  entityId: varchar("entity_id", { length: 80 }),
  summary: text("summary"),
  before: json("before"),
  after: json("after"),
  ip: varchar("ip", { length: 64 }),
  createdAt: created(),
}, (t) => [index("audit_org_idx").on(t.orgId)]);

export const outbox = mysqlTable("outbox", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }),
  channel: mysqlEnum("channel", ["email", "whatsapp", "portal"]).notNull(),
  recipient: varchar("recipient", { length: 320 }).notNull(),
  subject: varchar("subject", { length: 240 }),
  body: text("body"),
  simulated: boolean("simulated").default(true).notNull(),
  createdAt: created(),
});

export const jobRuns = mysqlTable("job_runs", {
  id: id(),
  name: varchar("name", { length: 80 }).notNull(),
  status: mysqlEnum("status", ["running", "success", "failed"]).default("running").notNull(),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  finishedAt: timestamp("finished_at"),
  detail: text("detail"),
});

export const integrations = mysqlTable("integrations", {
  id: id(),
  orgId: varchar("org_id", { length: 36 }).notNull(),
  kind: mysqlEnum("kind", ["authority_portal", "ekhata", "email", "whatsapp"]).notNull(),
  status: mysqlEnum("status", ["connected", "disconnected"]).default("connected").notNull(),
  simulated: boolean("simulated").default(true).notNull(),
  settings: json("settings"),
});

export type User = typeof users.$inferSelect;
export type Organization = typeof organizations.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type Revision = typeof revisions.$inferSelect;
export type Drawing = typeof drawings.$inferSelect;
export type Check = typeof checks.$inferSelect;
export type Finding = typeof findings.$inferSelect;
export type Rule = typeof rules.$inferSelect;
export type RulePack = typeof rulePacks.$inferSelect;
export type PlanValue = typeof planValues.$inferSelect;
export type DocumentRow = typeof documents.$inferSelect;
export type Report = typeof reports.$inferSelect;
export type ShareLink = typeof shareLinks.$inferSelect;
export type Submission = typeof submissions.$inferSelect;
export type AuthorityQuery = typeof authorityQueries.$inferSelect;
export type DeviationCheck = typeof deviationChecks.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type Comment = typeof comments.$inferSelect;
export type AuditEntry = typeof auditLog.$inferSelect;
export type JobRun = typeof jobRuns.$inferSelect;
