export type Revision = {
  id: string;
  orgId: string;
  projectId: string;
  number: number;
  note: string | null;
  sanctioned: boolean;
  createdBy: string | null;
  createdAt: string;
};

export type ChecklistSummary = {
  total: number;
  present: number;
  expiring: number;
  expired: number;
  missing: number;
  complete: boolean;
};

export type ProjectPack = {
  id: string;
  name: string;
  version: number;
  status: string;
};

export type CheckSummary = {
  pass?: number;
  fail?: number;
  warning?: number;
  needs_info?: number;
  not_applicable?: number;
  total?: number;
};

export type LatestCheck = {
  id: string;
  ranAt: string;
  summary: CheckSummary;
  packId: string;
  durationMs: number;
};

export type PlanPoint = { x: number; y: number };

export type ProjectDetail = {
  id: string;
  orgId: string;
  name: string;
  clientName: string;
  clientPhone: string | null;
  surveyNo: string | null;
  address: string | null;
  zone: string;
  roadWidthMm: number;
  plotShape: { width_mm?: number; depth_mm?: number } | null;
  useType: string;
  applicationType: string;
  unitsCount: number;
  jurisdictionId: string | null;
  pinnedPackId: string;
  status: string;
  leadArchitectId: string | null;
  createdAt: string;
  updatedAt: string;
  latestRevision: Revision | null;
  latestCheck: LatestCheck | null;
  checklist: ChecklistSummary | null;
  pack: ProjectPack;
  nextAction: string;
  revisionCount: number;
  revisions: Revision[];
  planThumbnail: { plot: PlanPoint[]; building: PlanPoint[] | null } | null;
};

export type Finding = {
  id: string;
  checkId: string;
  ruleId: string;
  ruleCode: string;
  category: string;
  status: "pass" | "fail" | "warning" | "needs_info" | "not_applicable";
  measured: number | null;
  allowed: number | null;
  unit: string | null;
  difference: number | null;
  location: { layer?: string; edge?: string } | null;
  explanation: string | null;
  fix: string | null;
  resolution: "open" | "fixed" | "accepted_with_note";
  note: string | null;
  title?: string;
  clauseRef?: string;
  clauseText?: string;
  page?: number | null;
};

export type CheckDetail = {
  check: {
    id: string;
    projectId: string;
    revisionId: string;
    packId: string;
    ranAt: string;
    durationMs: number;
    summary: CheckSummary;
  };
  project: ProjectDetail;
  pack: ProjectPack & { tolerancePct?: number; effectiveFrom?: string };
  findings: Finding[];
  comments: unknown[];
};

export type CheckRow = {
  id: string;
  revisionId: string;
  packId: string;
  ranBy: string | null;
  ranAt: string;
  durationMs: number;
  summary: CheckSummary;
};

export type ChecklistEntry = {
  key: string;
  type: string;
  title: string;
  reason: string;
  requiresExpiry: boolean;
  required: boolean;
  status: "present" | "expiring" | "expired" | "missing";
  documentId: string | null;
  expiresOn: string | null;
  daysToExpiry: number | null;
};

export type DocumentRecord = {
  id: string;
  projectId: string;
  type: string;
  title: string;
  filePath: string | null;
  fileName: string | null;
  issuedOn: string | null;
  expiresOn: string | null;
  status: "present" | "expiring" | "expired" | "missing";
  uploadedBy: string | null;
  createdAt: string;
};

export type ChecklistPayload = {
  entries: ChecklistEntry[];
  summary: ChecklistSummary;
  documents: DocumentRecord[];
};

export type PlanValue = {
  id: string;
  revisionId: string;
  key: string;
  value: number;
  unit: string;
  source: "dxf" | "traced" | "entered" | "pdf_text";
  overriddenBy: string | null;
  updatedAt: string;
};

export type PlanValuesPayload = {
  items: PlanValue[];
  geometry: { id: string; layer: string; polygon: PlanPoint[]; source: string }[];
};

export type Submission = {
  id: string;
  projectId: string;
  revisionId: string;
  referenceNo: string;
  submittedAt: string;
  outcome: "pending" | "approved" | "rejected" | "query";
  decidedAt: string | null;
  simulated: boolean;
  createdAt: string;
};

export type AuthorityQuery = {
  id: string;
  projectId: string;
  submissionId: string | null;
  text: string;
  dueOn: string;
  status: "open" | "answered";
  response: string | null;
  createdAt: string;
};

export type SubmissionsPayload = {
  items: Submission[];
  queries: AuthorityQuery[];
};

export type AuditEntry = {
  id: string;
  actorId: string | null;
  action: string;
  entity: string | null;
  entityId: string | null;
  summary: string | null;
  before: unknown;
  after: unknown;
  ip: string | null;
  createdAt: string;
};

export type ActivityPayload = {
  items: AuditEntry[];
  documents: DocumentRecord[];
};

export type DeviationResult = {
  key: string;
  sanctioned: number;
  asBuilt: number;
  deviationPct: number;
  withinTolerance: boolean;
};

export type DeviationCheck = {
  id: string;
  projectId: string;
  sanctionedRevisionId: string;
  asBuilt: Record<string, number>;
  results: DeviationResult[];
  tolerancePct: number;
  createdBy: string | null;
  createdAt: string;
};

export type DeviationPayload = {
  items: DeviationCheck[];
  revisions: Revision[];
};

export type DiffItem = {
  id?: string;
  ruleId: string;
  change: "resolved" | "new" | "unchanged" | "changed";
};
