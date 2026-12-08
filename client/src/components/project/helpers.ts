import { formatArea, formatLength, formatLitres, formatNumber, formatPercent, formatRatio, type Units } from "@/lib/format";
import { PLAN_VALUE_LABEL } from "@shared/constants";

export function formatPlanValue(value: number | null | undefined, unit: string | null | undefined, units: Units = "metric"): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  switch (unit) {
    case "mm":
      return formatLength(value, units);
    case "mm2":
      return formatArea(value, units);
    case "l":
      return formatLitres(value);
    case "pct":
      return formatPercent(value);
    case "ratio":
      return formatRatio(value);
    case "bool":
      return value ? "Yes" : "No";
    default:
      return formatNumber(value);
  }
}

/** How a stored value is shown/edited in a form: divide the stored value by `factor`. */
export function planInputSpec(unit: string | null | undefined): { label: string; factor: number; step: string } {
  switch (unit) {
    case "mm":
      return { label: "Value (m)", factor: 1000, step: "0.01" };
    case "mm2":
      return { label: "Value (m²)", factor: 1_000_000, step: "0.1" };
    case "l":
      return { label: "Value (litres)", factor: 1, step: "1" };
    case "pct":
      return { label: "Value (%)", factor: 1, step: "0.1" };
    case "ratio":
      return { label: "Value (ratio)", factor: 1, step: "0.01" };
    case "bool":
      return { label: "Value (1 = yes, 0 = no)", factor: 1, step: "1" };
    default:
      return { label: "Value (count)", factor: 1, step: "1" };
  }
}

export function storedToInput(value: number, unit: string | null | undefined): string {
  const spec = planInputSpec(unit);
  const converted = value / spec.factor;
  return Number.isFinite(converted) ? String(Number(converted.toFixed(4))) : "";
}

export function inputToStored(input: string, unit: string | null | undefined): number | null {
  const parsed = Number(input);
  if (input.trim() === "" || Number.isNaN(parsed)) return null;
  return Math.round(parsed * planInputSpec(unit).factor);
}

export function planValueLabel(key: string): string {
  return PLAN_VALUE_LABEL[key] ?? key.replace(/_mm2$/, "").replace(/_mm$/, "").replace(/_l$/, "").replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export const SOURCE_LABEL: Record<string, string> = {
  dxf: "DXF",
  traced: "Traced",
  entered: "Entered",
  pdf_text: "PDF text",
};

export const SOURCE_TONE: Record<string, string> = {
  dxf: "pill-info",
  traced: "pill-pass",
  entered: "pill-warn",
  pdf_text: "pill-neutral",
};

export const ACTION_LABEL: Record<string, string> = {
  "project.created": "Project created",
  "project.updated": "Project updated",
  "project.deleted": "Project deleted",
  "project.pack_moved": "Rule pack moved",
  "check.run": "Check run",
  "check.completed": "Check completed",
  "revision.created": "Revision created",
  "revision.sanctioned": "Revision sanctioned",
  "drawing.uploaded": "Drawing uploaded",
  "document.added": "Document added",
  "plan_value.overridden": "Plan value overridden",
  "submission.created": "Submission recorded",
  "submission.outcome": "Submission outcome",
  "report.generated": "Report generated",
  "report.approved": "Report approved",
  "share_link.created": "Share link created",
  "deviation.run": "Deviation check",
  "finding.resolved": "Finding resolved",
};

export function actionLabel(action: string): string {
  return ACTION_LABEL[action] ?? action.replace(/[._]/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export type ActivityGroup = "all" | "project" | "check" | "revision" | "document" | "plan" | "submission" | "deviation" | "report";

export function activityGroup(action: string): Exclude<ActivityGroup, "all"> {
  if (action.startsWith("project.")) return "project";
  if (action.startsWith("check.") || action.startsWith("finding.")) return "check";
  if (action.startsWith("revision.") || action.startsWith("drawing.")) return "revision";
  if (action.startsWith("document.")) return "document";
  if (action.startsWith("plan_value.")) return "plan";
  if (action.startsWith("submission.")) return "submission";
  if (action.startsWith("deviation.")) return "deviation";
  return "report";
}

export function checkStatusTone(summary: { fail?: number; warning?: number; needs_info?: number }): { label: string; tone: string } {
  if ((summary.fail ?? 0) > 0) return { label: "Needs fixes", tone: "pill-fail" };
  if ((summary.needs_info ?? 0) > 0) return { label: "Needs info", tone: "pill-needs" };
  if ((summary.warning ?? 0) > 0) return { label: "Warnings", tone: "pill-warn" };
  return { label: "Passed", tone: "pill-pass" };
}

export function daysBetween(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return Math.floor((Date.now() - date.getTime()) / 86_400_000);
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("The file could not be read."));
    reader.readAsDataURL(file);
  });
}

export const ALLOWED_DOC_TYPES = ["application/pdf", "image/jpeg", "image/png"];
export const MAX_DOC_BYTES = 10 * 1024 * 1024;

export function validateDocumentFile(file: File): string | null {
  const okType = ALLOWED_DOC_TYPES.includes(file.type) || /\.(pdf|jpe?g|png)$/i.test(file.name);
  if (!okType) return "Use a PDF, JPG or PNG file.";
  if (file.size > MAX_DOC_BYTES) return "Files must be 10 MB or smaller.";
  if (file.size === 0) return "That file is empty.";
  return null;
}

export function humanFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
