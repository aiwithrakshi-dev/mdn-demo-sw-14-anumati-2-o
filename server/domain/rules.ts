/**
 * A small, safe JSON expression language. No eval, no function calls.
 * Rules are data: conditions, a measured expression, an allowed expression and
 * a comparison. The same revision and pack always produce the same findings.
 */

export type Expr =
  | { op: "var"; key: string }
  | { op: "const"; value: number | boolean }
  | { op: "arith"; fn: "add" | "sub" | "mul" | "div"; args: Expr[] }
  | { op: "min" | "max"; args: Expr[] }
  | { op: "round"; value: Expr }
  | { op: "lookup"; table: string; by: string; column: string };

export type Condition = { key: string; op: "eq" | "gt" | "gte" | "lt" | "lte" | "in"; value: number | boolean | string | number[] };

export type RuleDefinition = {
  code: string;
  title: string;
  category: string;
  clauseRef: string;
  clauseText: string;
  page: number;
  appliesWhen?: Condition[];
  kind: "limit" | "condition";
  measured: Expr;
  allowed?: Expr;
  cmp?: "gte" | "lte" | "eq";
  unit: "mm" | "m2" | "ratio" | "count" | "litre" | "pct" | "bool";
  tolerancePct?: number;
  location?: { layer: string; edge?: "front" | "rear" | "left" | "right" };
  fixTemplate?: string;
  explanationTemplate?: string;
  tests: { name: string; inputs: Inputs; expected: { status: string; measured?: number; allowed?: number } }[];
};

export type LookupTable = { key: string; label: string; columns: string[]; rows: Record<string, number | string>[] };

export type Evaluation = {
  status: "pass" | "fail" | "warning" | "needs_info" | "not_applicable";
  measured: number | null;
  allowed: number | null;
  difference: number | null;
  unit: string;
  missing: string[];
  explanation: string;
  fix: string | null;
};

const MISSING = Symbol("missing");
type Value = number | boolean | string | typeof MISSING;
type Inputs = Record<string, number | boolean | string>;

function isMissing(v: Value): v is typeof MISSING {
  return v === MISSING;
}

export function evaluateExpr(expr: Expr, inputs: Inputs, tables: Record<string, LookupTable>, used: Set<string>): Value {
  switch (expr.op) {
    case "const":
      return expr.value;
    case "var": {
      used.add(expr.key);
      const v = inputs[expr.key];
      return v === undefined || v === null || (typeof v === "number" && Number.isNaN(v)) ? MISSING : v;
    }
    case "arith": {
      const vals = expr.args.map((a) => evaluateExpr(a, inputs, tables, used));
      if (vals.some(isMissing)) return MISSING;
      const nums = vals.map(Number);
      switch (expr.fn) {
        case "add":
          return nums.reduce((a, b) => a + b, 0);
        case "sub":
          return nums.reduce((a, b) => a - b);
        case "mul":
          return nums.reduce((a, b) => a * b, 1);
        case "div":
          return nums[1] === 0 ? MISSING : nums[0] / nums[1];
      }
      return MISSING;
    }
    case "min":
      return Math.min(...(expr.args.map((a) => evaluateExpr(a, inputs, tables, used)).filter((v): v is number => typeof v === "number")));
    case "max":
      return Math.max(...(expr.args.map((a) => evaluateExpr(a, inputs, tables, used)).filter((v): v is number => typeof v === "number")));
    case "round": {
      const v = evaluateExpr(expr.value, inputs, tables, used);
      return isMissing(v) ? MISSING : Math.round(Number(v));
    }
    case "lookup": {
      used.add(expr.by);
      const by = inputs[expr.by];
      const table = tables[expr.table];
      if (by === undefined || !table) return MISSING;
      const byNum = Number(by);
      for (const row of table.rows) {
        const max = row[`${expr.by}_max`];
        const min = row[`${expr.by}_min`];
        const exact = row[expr.by];
        if (typeof max === "number" && byNum <= max) return Number(row[expr.column]);
        if (typeof min === "number" && byNum >= min) return Number(row[expr.column]);
        if (exact !== undefined && typeof max !== "number" && typeof min !== "number" && exact === by) return Number(row[expr.column]);
      }
      const last = table.rows[table.rows.length - 1];
      return last ? Number(last[expr.column]) : MISSING;
    }
  }
}

export function formatValue(value: number | null, unit: string): string {
  if (value === null) return "—";
  switch (unit) {
    case "mm":
      return `${(value / 1000).toFixed(2)} m`;
    case "m2":
      return `${(value / 1_000_000).toFixed(1)} m²`;
    case "ratio":
      return value.toFixed(2);
    case "litre":
      return `${Math.round(value).toLocaleString("en-IN")} L`;
    case "pct":
      return `${value.toFixed(1)} %`;
    case "bool":
      return value ? "Yes" : "No";
    case "count":
    default:
      return Number.isInteger(value) ? String(value) : value.toFixed(1);
  }
}

function compare(measured: number, allowed: number, cmp: "gte" | "lte" | "eq"): boolean {
  if (cmp === "gte") return measured >= allowed;
  if (cmp === "lte") return measured <= allowed;
  return Math.abs(measured - allowed) < 0.5;
}

function renderTemplate(template: string, measured: number | null, allowed: number | null, unit: string): string {
  const diff = measured !== null && allowed !== null ? Math.abs(measured - allowed) : null;
  const tokens: Record<string, string> = {
    measured: formatValue(measured, unit),
    allowed: formatValue(allowed, unit),
    diff: formatValue(diff, unit),
    measured_m: measured !== null ? (measured / 1000).toFixed(2) : "—",
    allowed_m: allowed !== null ? (allowed / 1000).toFixed(2) : "—",
    diff_m: diff !== null ? (diff / 1000).toFixed(2) : "—",
    measured_m2: measured !== null ? (measured / 1_000_000).toFixed(1) : "—",
    allowed_m2: allowed !== null ? (allowed / 1_000_000).toFixed(1) : "—",
    diff_m2: diff !== null ? (diff / 1_000_000).toFixed(1) : "—",
    allowed_l: allowed !== null ? Math.round(allowed).toLocaleString("en-IN") : "—",
    diff_l: diff !== null ? Math.round(diff).toLocaleString("en-IN") : "—",
    missing: "",
  };
  if (unit === "m2" && measured !== null && allowed !== null && allowed > 0) {
    tokens.measured_ratio = (measured / allowed).toFixed(2);
  }
  return template.replace(/\{\{(\w+)\}\}/g, (_, k: string) => tokens[k] ?? "—");
}

export function ruleApplies(rule: Pick<RuleDefinition, "appliesWhen">, inputs: Inputs): boolean {
  if (!rule.appliesWhen?.length) return true;
  return rule.appliesWhen.every((c) => {
    const v = inputs[c.key];
    if (v === undefined) return false;
    switch (c.op) {
      case "eq": return v === c.value;
      case "gt": return Number(v) > Number(c.value);
      case "gte": return Number(v) >= Number(c.value);
      case "lt": return Number(v) < Number(c.value);
      case "lte": return Number(v) <= Number(c.value);
      case "in": return Array.isArray(c.value) && c.value.includes(Number(v));
    }
  });
}

export function evaluateRule(rule: RuleDefinition, inputs: Inputs, tables: Record<string, LookupTable>): Evaluation {
  const base = { measured: null, allowed: null, difference: null, unit: rule.unit, missing: [] as string[], explanation: "", fix: null };
  if (!ruleApplies(rule, inputs)) {
    return { ...base, status: "not_applicable", explanation: `${rule.title}: not applicable to this project's use, size or road width.` };
  }
  const used = new Set<string>();
  const measuredRaw = evaluateExpr(rule.measured, inputs, tables, used);
  const allowedRaw = rule.allowed ? evaluateExpr(rule.allowed, inputs, tables, used) : (true as Value);
  const missing = [...used].filter((k) => {
    const v = inputs[k];
    return v === undefined || v === null || Number.isNaN(v);
  });
  if (isMissing(measuredRaw) || isMissing(allowedRaw) || missing.length) {
    const human = missing.map((m) => m.replace(/_mm2$/, " area").replace(/_mm$/, "").replace(/_/g, " "));
    return {
      ...base,
      status: "needs_info",
      missing,
      explanation: `${rule.title}: needs ${human.join(", ") || "a missing input"} before this rule can be evaluated.`,
      fix: `Enter ${human.join(", ") || "the missing value"} on the plan data sheet.`,
    };
  }
  const measured = typeof measuredRaw === "boolean" ? (measuredRaw ? 1 : 0) : typeof measuredRaw === "string" ? (measuredRaw ? 1 : 0) : Math.round(measuredRaw * 100) / 100;
  const allowed = typeof allowedRaw === "boolean" ? (allowedRaw ? 1 : 0) : typeof allowedRaw === "string" ? (allowedRaw ? 1 : 0) : Math.round(allowedRaw * 100) / 100;
  const difference = Math.round((measured - allowed) * 100) / 100;

  let status: Evaluation["status"];
  if (rule.kind === "condition") {
    status = measured > 0 ? "pass" : "warning";
  } else {
    const cmp = rule.cmp ?? "gte";
    const ok = compare(measured, allowed, cmp);
    const tolerance = rule.tolerancePct ?? 5;
    const near = allowed !== 0 ? Math.abs(difference) / Math.abs(allowed) <= tolerance / 100 : false;
    status = ok ? (near ? "warning" : "pass") : "fail";
  }

  const measuredText = formatValue(measured, rule.unit);
  const allowedText = formatValue(allowed, rule.unit);
  const verb = status === "fail" ? "does not meet" : status === "warning" ? "is close to" : "meets";
  const explanation =
    rule.explanationTemplate
      ? renderTemplate(rule.explanationTemplate, measured, allowed, rule.unit)
      : `${rule.title} is ${measuredText}; clause ${rule.clauseRef} requires ${allowedText}. The plan ${verb} this requirement.`;

  let fix: string | null = null;
  if (status === "fail") {
    fix = rule.fixTemplate
      ? renderTemplate(rule.fixTemplate, measured, allowed, rule.unit)
      : `Adjust the plan so that ${rule.title.toLowerCase()} is at least ${allowedText}.`;
  } else if (status === "warning") {
    fix = rule.kind === "condition"
      ? rule.fixTemplate
        ? renderTemplate(rule.fixTemplate, measured, allowed, rule.unit)
        : `Attach the document that satisfies clause ${rule.clauseRef}, then accept the warning with a note.`
      : `The plan is within ${rule.tolerancePct ?? 5} % of the limit. Consider a margin, or accept the warning with a note.`;
  }

  return { status, measured, allowed, difference, unit: rule.unit, missing: [], explanation, fix };
}

export function runRules(
  rules: RuleDefinition[],
  inputs: Inputs,
  tables: Record<string, LookupTable> = {},
): { code: string; evaluation: Evaluation; rule: RuleDefinition }[] {
  return rules.map((rule) => ({ code: rule.code, rule, evaluation: evaluateRule(rule, inputs, tables) }));
}

export function summarise(results: { evaluation: Evaluation }[]): Record<string, number> {
  const counts: Record<string, number> = { pass: 0, fail: 0, warning: 0, needs_info: 0, not_applicable: 0, total: results.length };
  for (const r of results) counts[r.evaluation.status]++;
  return counts;
}
