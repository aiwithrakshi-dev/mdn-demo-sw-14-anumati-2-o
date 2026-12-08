import { formatNumber, formatValue, type Units } from "@/lib/format";
import type { FindingStatus } from "./types";

export type { FindingStatus } from "./types";

export const FINDING_ORDER: FindingStatus[] = ["fail", "needs_info", "warning", "pass", "not_applicable"];

export const FINDING_LABEL: Record<FindingStatus, string> = {
  fail: "Fail",
  needs_info: "Needs info",
  warning: "Warning",
  pass: "Pass",
  not_applicable: "Not applicable",
};

export const FINDING_TONE: Record<FindingStatus, string> = {
  fail: "text-fail",
  needs_info: "text-needs",
  warning: "text-warn",
  pass: "text-pass",
  not_applicable: "text-ink-2",
};

export const FINDING_DOT: Record<FindingStatus, string> = {
  fail: "bg-fail",
  needs_info: "bg-needs",
  warning: "bg-warn",
  pass: "bg-pass",
  not_applicable: "bg-ink-2",
};

export const RESOLUTION_LABEL: Record<string, string> = {
  open: "Open",
  fixed: "Fixed",
  accepted_with_note: "Accepted with note",
};

export function severityRank(status: FindingStatus): number {
  const index = FINDING_ORDER.indexOf(status);
  return index === -1 ? 99 : index;
}

export function unitLabel(unit: string | null | undefined): string {
  switch (unit) {
    case "mm":
      return "length";
    case "m2":
      return "area";
    case "ratio":
      return "ratio";
    case "pct":
      return "%";
    case "litre":
      return "litres";
    case "count":
      return "count";
    case "bool":
      return "yes / no";
    default:
      return "";
  }
}

/** Formats a measured/allowed number using the finding's unit. */
export function formatMeasure(value: number | null | undefined, unit: string | null | undefined, units: Units = "metric"): string {
  if (value === null || value === undefined) return "—";
  return formatValue(value, unit ?? undefined, units);
}

/** Signed difference, e.g. +0.50 m or −1 (U+2212 minus). */
export function formatDelta(difference: number | null | undefined, unit: string | null | undefined, units: Units = "metric"): string {
  if (difference === null || difference === undefined) return "—";
  if (unit === "bool") return Math.abs(difference) < 0.5 ? "Match" : "Mismatch";
  if (difference === 0) return formatMeasure(0, unit, units);
  const body = formatMeasure(Math.abs(difference), unit, units);
  return `${difference > 0 ? "+" : "−"}${body}`;
}

export function formatTolerance(pct: number | null | undefined): string {
  if (pct === null || pct === undefined) return "—";
  return `±${formatNumber(pct)}%`;
}

export function humanizeKey(key: string): string {
  return key
    .replace(/_mm2$/, " area")
    .replace(/_mm$/, " length")
    .replace(/_l$/, " volume")
    .replace(/_/g, " ");
}

/** Describes a rule expression in plain language for the pack detail page. */
export function describeExpr(expr: unknown, depth = 0): string {
  if (!expr || typeof expr !== "object") return "—";
  const node = expr as Record<string, unknown>;
  const op = node.op;
  if (op === "const") return String(node.value);
  if (op === "var") return humanizeKey(String(node.key));
  if (op === "arith") {
    const symbol = node.fn === "add" ? " + " : node.fn === "sub" ? " − " : node.fn === "mul" ? " × " : " ÷ ";
    const args = (node.args as unknown[] | undefined) ?? [];
    return args.map((a) => describeExpr(a, depth + 1)).join(symbol);
  }
  if (op === "min" || op === "max" || op === "round") {
    const args = op === "round" ? [node.value] : ((node.args as unknown[] | undefined) ?? []);
    return `${op}(${args.map((a) => describeExpr(a, depth + 1)).join(", ")})`;
  }
  if (op === "lookup") {
    return `table lookup: ${humanizeKey(String(node.column))} where ${humanizeKey(String(node.by))} matches table "${humanizeKey(String(node.table))}"`;
  }
  return "—";
}

export function compareSymbol(cmp: string | undefined): string {
  if (cmp === "lte") return "≤";
  if (cmp === "eq") return "=";
  return "≥";
}
