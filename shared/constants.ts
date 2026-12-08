export const APP_NAME = "Anumati";
export const APP_TAGLINE = "Get it right before you submit.";

export const DEMO_PASSWORD = "Demo@12345";
export const SESSION_COOKIE = "an_session";
export const SAMPLE_BANNER =
  "Illustrative values for the demo. Verify against the current notified bylaws before relying on them.";
export const PRECHECK_DISCLAIMER =
  "Anumati is a pre-check, not an approval. Results are checked against the rule pack version shown and are not a substitute for the authority's decision, which is final. Nothing is submitted to a government portal by this app.";

export type Role = "owner" | "architect" | "drafter" | "reviewer";
export type ProjectStatus =
  | "draft"
  | "checking"
  | "needs_fixes"
  | "ready"
  | "submitted"
  | "query"
  | "approved"
  | "rejected";
export type FindingStatus = "pass" | "fail" | "warning" | "needs_info" | "not_applicable";
export type PackStatus = "sample" | "draft" | "notified";

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  draft: "Draft",
  checking: "Checking",
  needs_fixes: "Needs fixes",
  ready: "Ready to submit",
  submitted: "Submitted",
  query: "Authority query",
  approved: "Approved",
  rejected: "Rejected",
};

export const FINDING_STATUS_LABEL: Record<FindingStatus, string> = {
  pass: "Pass",
  fail: "Fail",
  warning: "Warning",
  needs_info: "Needs info",
  not_applicable: "Not applicable",
};

export const PACK_STATUS_LABEL: Record<PackStatus, string> = {
  sample: "Sample",
  draft: "Draft",
  notified: "Notified",
};

export const DOCUMENT_TYPES = [
  { value: "title_deed", label: "Title deed" },
  { value: "ekhata", label: "e-Khata" },
  { value: "tax_receipt", label: "Property tax receipt" },
  { value: "survey_sketch", label: "Survey sketch" },
  { value: "encumbrance", label: "Encumbrance certificate" },
  { value: "road_width", label: "Road width proof" },
  { value: "architect_licence", label: "Architect licence" },
  { value: "structural", label: "Structural certificate" },
  { value: "noc_fire", label: "Fire NOC" },
  { value: "noc_bwssb", label: "BWSSB NOC" },
] as const;

export type DocumentType = (typeof DOCUMENT_TYPES)[number]["value"];

export function documentTypeLabel(type: string): string {
  return DOCUMENT_TYPES.find((d) => d.value === type)?.label ?? type;
}

export type Point = { x: number; y: number };

export type PlanValueSource = "dxf" | "traced" | "entered" | "pdf_text";

export const PLAN_VALUE_LABEL: Record<string, string> = {
  plot_area_mm2: "Plot area",
  plot_width_mm: "Plot width",
  plot_depth_mm: "Plot depth",
  ground_footprint_mm2: "Ground-floor footprint",
  total_counted_area_mm2: "Total counted floor area",
  floors: "Floors above ground",
  setback_front_mm: "Front setback",
  setback_rear_mm: "Rear setback",
  setback_left_mm: "Left setback",
  setback_right_mm: "Right setback",
  building_height_mm: "Building height",
  parking_spaces: "Parking spaces",
  rwh_capacity_l: "Rainwater harvesting capacity",
  stair_width_mm: "Stair width",
  open_space_mm2: "Open space",
  units_count: "Dwelling units",
  road_width_mm: "Road width",
  fire_noc_attached: "Fire NOC attached",
  solar_heating: "Solar water heating",
  basement_area_mm2: "Basement area",
};

export const PERMISSION_MATRIX: Record<Role, string[]> = {
  owner: [
    "projects.write", "checks.run", "findings.resolve", "reports.approve", "submissions.write",
    "team.manage", "settings.manage", "data.reset", "workspace.delete",
  ],
  architect: [
    "projects.write", "checks.run", "findings.resolve", "reports.approve", "submissions.write",
  ],
  drafter: ["projects.write", "checks.run"],
  reviewer: ["findings.resolve", "reports.approve"],
};

export function can(role: Role | undefined | null, permission: string): boolean {
  if (!role) return false;
  return PERMISSION_MATRIX[role].includes(permission);
}
