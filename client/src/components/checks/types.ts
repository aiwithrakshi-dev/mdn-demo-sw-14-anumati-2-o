/** API shapes for the check detail page, mirrored from server/api/checks.ts. */

export type FindingStatus = "pass" | "fail" | "warning" | "needs_info" | "not_applicable";
export type Resolution = "open" | "fixed" | "accepted_with_note";
export type PackStatus = "sample" | "draft" | "notified";
export type RuleUnit = "mm" | "m2" | "ratio" | "count" | "litre" | "pct" | "bool";

export type Finding = {
  id: string;
  checkId: string;
  ruleCode: string;
  category: string;
  status: FindingStatus;
  measured: number | null;
  allowed: number | null;
  unit: RuleUnit | string | null;
  difference: number | null;
  location: { layer?: string; edge?: string } | null;
  explanation: string | null;
  fix: string | null;
  resolution: Resolution;
  note: string | null;
  resolvedBy: string | null;
  title: string;
  clauseRef: string;
  clauseText: string;
  page: number | null;
  sourceTitle: string;
};

export type CheckSummary = {
  total?: number;
  pass?: number;
  fail?: number;
  warning?: number;
  needs_info?: number;
  not_applicable?: number;
};

export type CheckRecord = {
  id: string;
  projectId: string;
  revisionId: string;
  packId: string;
  ranBy: string | null;
  ranAt: string;
  durationMs: number;
  summary: CheckSummary;
};

export type ProjectRef = {
  id: string;
  name: string;
  clientName: string;
  status: string;
  useType: string;
  applicationType: string;
  unitsCount: number;
  roadWidthMm: number;
  plotShape: { width_mm?: number; depth_mm?: number } | null;
  surveyNo?: string | null;
  address?: string | null;
};

export type PackRef = {
  id: string;
  jurisdictionId: string;
  name: string;
  applicationType: string;
  version: number;
  status: PackStatus;
  effectiveFrom: string;
  tolerancePct: number;
  notes: string | null;
  publishedAt?: string | null;
  jurisdiction?: string;
  authority?: string;
};

export type CommentRecord = {
  id: string;
  body: string;
  userId: string;
  createdAt: string;
  author?: string;
};

export type CheckPayload = {
  check: CheckRecord;
  project: ProjectRef;
  pack: PackRef;
  findings: Finding[];
  comments: CommentRecord[];
};

export type RevisionRecord = {
  id: string;
  number: number;
  note: string | null;
  sanctioned: boolean;
  createdAt: string;
};

export type CheckDiffItem = {
  id: string;
  fromCheckId: string;
  toCheckId: string;
  ruleId: string;
  change: "resolved" | "new" | "unchanged" | "changed";
};

export type CheckDiffResponse = {
  items: CheckDiffItem[];
  checks: { id: string; ranAt: string; summary: CheckSummary }[];
};

/* ------------------------------------------------------------ rule packs */

export type Expr =
  | { op: "var"; key: string }
  | { op: "const"; value: number | boolean }
  | { op: "arith"; fn: "add" | "sub" | "mul" | "div"; args: Expr[] }
  | { op: "min" | "max"; args: Expr[] }
  | { op: "round"; value: Expr }
  | { op: "lookup"; table: string; by: string; column: string };

export type RuleCondition = { key: string; op: "eq" | "gt" | "gte" | "lt" | "lte" | "in"; value: number | boolean | string | number[] };

export type RuleExpression = {
  kind: "limit" | "condition";
  measured: Expr;
  allowed: Expr | null;
  cmp?: "gte" | "lte" | "eq";
  unit: RuleUnit;
  tolerancePct?: number;
  location?: { layer: string; edge?: string } | null;
};

export type RuleTest = {
  id: string;
  name: string;
  inputs: Record<string, number | boolean | string>;
  expected: { status: string; measured?: number; allowed?: number };
};

export type RuleRecord = {
  id: string;
  packId: string;
  code: string;
  title: string;
  category: string;
  clauseRef: string;
  clauseText: string;
  sourceId: string | null;
  page: number | null;
  appliesWhen: RuleCondition[] | null;
  expression: RuleExpression;
  messages: { explanation?: string; fix?: string } | null;
  fixTemplate: string | null;
  sortOrder: number;
  tests: RuleTest[];
};

export type RuleSource = { id: string; title: string; documentRef: string };

export type LookupTableRecord = {
  id: string;
  key: string;
  label: string;
  columns: string[];
  rows: Record<string, number | string>[];
};

export type ChecklistItem = {
  type: string;
  title: string;
  reason: string;
  requiredWhen?: RuleCondition[];
  requiresExpiry?: boolean;
};

export type RulePackDetail = {
  pack: PackRef;
  sources: RuleSource[];
  rules: RuleRecord[];
  tables: LookupTableRecord[];
  checklist: ChecklistItem[];
};

export type RulePackListItem = {
  id: string;
  name: string;
  version: number;
  status: PackStatus;
  effectiveFrom: string;
  applicationType: string;
  jurisdiction: string;
  authority: string;
  projectCount: number;
};

export type RulePackDiffResponse = {
  current: { id: string; version: number };
  previous: { id: string; version: number };
  changes: { code: string; title: string; change: "added" | "changed" | "removed"; before: string | null; after: string | null }[];
  affectedProjects: number;
};

export const APPLICATION_TYPE_LABEL: Record<string, string> = {
  new_building: "New building",
  alteration: "Alteration",
  deviation: "Deviation",
};

export function applicationTypeLabel(value: string): string {
  return APPLICATION_TYPE_LABEL[value] ?? value.replace(/_/g, " ");
}
