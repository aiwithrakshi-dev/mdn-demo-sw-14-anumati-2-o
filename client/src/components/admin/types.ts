export type PackStatus = "sample" | "draft" | "notified";

export type AdminPack = {
  id: string;
  jurisdictionId: string;
  name: string;
  applicationType: string;
  version: number;
  status: PackStatus;
  effectiveFrom: string;
  tolerancePct: number;
  notes: string | null;
  publishedBy: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  jurisdiction: string;
  ruleCount: number;
};

export type RuleExpression = {
  kind?: "limit" | "condition";
  measured?: unknown;
  allowed?: unknown;
  cmp?: "gte" | "lte" | "eq";
  unit?: "mm" | "m2" | "ratio" | "count" | "litre" | "pct" | "bool";
  tolerancePct?: number;
  location?: unknown;
  [key: string]: unknown;
};

export type RuleTest = { id: string; name: string; inputs: unknown; expected: unknown };

export type AdminRule = {
  id: string;
  packId: string;
  code: string;
  title: string;
  category: string;
  clauseRef: string;
  clauseText: string;
  page: number | null;
  appliesWhen: unknown;
  expression: RuleExpression;
  messages: unknown;
  fixTemplate: string | null;
  sortOrder: number;
  tests: RuleTest[];
};

export type PackDetail = {
  pack: AdminPack & { authority?: string };
  sources: { id: string; title: string; documentRef: string }[];
  rules: AdminRule[];
  tables: { id: string; key: string; label: string; columns: unknown; rows: unknown }[];
  checklist: unknown[];
};

export type TestResult = {
  id: string;
  ruleCode: string;
  name: string;
  expected: string;
  actual: string;
  pass: boolean;
};

export type TestResponse = { results: TestResult[]; passed: number; failed: number };

export type DiffResponse = {
  current: { id: string; version: number };
  previous: { id: string; version: number };
  changes: { code: string; title: string; change: "added" | "changed"; before: string | null; after: string | null }[];
  affectedProjects: number;
};

export type JobRun = {
  id: string;
  name: string;
  status: "running" | "success" | "failed";
  startedAt: string;
  finishedAt: string | null;
  detail: string | null;
};

export type OutboxRow = {
  id: string;
  orgId: string | null;
  channel: "email" | "whatsapp" | "portal";
  recipient: string;
  subject: string | null;
  body: string | null;
  simulated: boolean;
  createdAt: string;
};

export type SystemResponse = {
  jobs: JobRun[];
  outbox: OutboxRow[];
  database: string;
  storage: string;
  uptime: number;
  counts: {
    organizations: number;
    users: number;
    projects: number;
    checks: number;
    findings: number;
    reports: number;
  };
};

export type AdminOrg = {
  id: string;
  name: string;
  slug: string;
  isDemo: boolean;
  createdAt: string;
  projectCount: number;
};

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  platformRole: "none" | "admin";
  createdAt: string;
  memberships: number;
};

export const PACK_STATUS_TONE: Record<PackStatus, string> = {
  sample: "pill-neutral",
  draft: "pill-warn",
  notified: "pill-pass",
};

export const JOB_STATUS_TONE: Record<JobRun["status"], string> = {
  success: "pill-pass",
  failed: "pill-fail",
  running: "pill-info",
};

export function formatDuration(start: string, end: string | null): string {
  if (!end) return "running";
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (Number.isNaN(ms) || ms < 0) return "—";
  if (ms < 1000) return `${Math.max(1, Math.round(ms))} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  return `${Math.round(ms / 60_000)} min`;
}

export function formatUptime(seconds: number): string {
  if (!Number.isFinite(seconds)) return "—";
  if (seconds < 60) return `${Math.round(seconds)} s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  if (seconds < 86_400) return `${(seconds / 3600).toFixed(1)} h`;
  return `${(seconds / 86_400).toFixed(1)} d`;
}

export function describeExpression(expression: RuleExpression): string {
  const cmp = expression.cmp === "gte" ? "≥" : expression.cmp === "lte" ? "≤" : "=";
  const unit = expression.unit ?? "";
  const measured = expression.measured && typeof expression.measured === "object" && "key" in expression.measured
    ? String((expression.measured as { key?: string }).key ?? "measured")
    : "measured";
  const allowed = expression.allowed && typeof expression.allowed === "object" && "table" in expression.allowed
    ? `lookup ${String((expression.allowed as { table?: string }).table ?? "")}`
    : expression.allowed !== null && expression.allowed !== undefined
      ? JSON.stringify(expression.allowed)
      : "—";
  return `${measured} ${cmp} ${allowed}${unit ? ` (${unit})` : ""} ±${expression.tolerancePct ?? 0}%`;
}
