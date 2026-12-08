import { describe, expect, it } from "vitest";
import { evaluateExpr, evaluateRule, ruleApplies, type LookupTable, type RuleDefinition } from "./rules";
import { rect, insetSide, polygonArea } from "./geometry";

const tables: Record<string, LookupTable> = {
  setbacks_by_plot_area: {
    key: "setbacks_by_plot_area",
    label: "Setbacks by plot area",
    columns: ["plot_area_mm2_max", "rear_mm"],
    rows: [
      { plot_area_mm2_max: 1_500_000_000, rear_mm: 1200 },
      { plot_area_mm2_max: 4_000_000_000, rear_mm: 1500 },
    ],
  },
};

const baseRule: RuleDefinition = {
  code: "TST-01",
  title: "Rear setback",
  category: "setback",
  clauseRef: "BDA ZR 2023, Table 3",
  clauseText: "Every building shall leave a rear setback of not less than the value in the setback table.",
  page: 12,
  kind: "limit",
  measured: { op: "var", key: "setback_rear_mm" },
  allowed: { op: "lookup", table: "setbacks_by_plot_area", by: "plot_area_mm2", column: "rear_mm" },
  cmp: "gte",
  unit: "mm",
  tolerancePct: 5,
  tests: [],
};

const inputs = { setback_rear_mm: 1165, plot_area_mm2: 1_200_000_000 };

describe("evaluateExpr", () => {
  it("evaluates arithmetic, min/max and lookup", () => {
    const used = new Set<string>();
    expect(evaluateExpr({ op: "arith", fn: "mul", args: [{ op: "var", key: "a" }, { op: "const", value: 2 }] }, { a: 3 }, tables, used)).toBe(6);
    expect(evaluateExpr({ op: "min", args: [{ op: "const", value: 4 }, { op: "const", value: 2 }] }, {}, tables, used)).toBe(2);
    expect(
      evaluateExpr({ op: "lookup", table: "setbacks_by_plot_area", by: "plot_area_mm2", column: "rear_mm" }, inputs, tables, used),
    ).toBe(1200);
    expect([...used]).toContain("plot_area_mm2");
  });
});

describe("ruleApplies", () => {
  it("honours appliesWhen conditions", () => {
    const rule = { ...baseRule, appliesWhen: [{ key: "floors", op: "gte" as const, value: 4 }] };
    expect(ruleApplies(rule, { ...inputs, floors: 2 })).toBe(false);
    expect(ruleApplies(rule, { ...inputs, floors: 5 })).toBe(true);
  });
});

describe("evaluateRule", () => {
  it("passes with a comfortable margin", () => {
    const result = evaluateRule(baseRule, { ...inputs, setback_rear_mm: 1400 }, tables);
    expect(result.status).toBe("pass");
    expect(result.allowed).toBe(1200);
  });
  it("warns when a passing value is within tolerance of the limit", () => {
    const result = evaluateRule(baseRule, { ...inputs, setback_rear_mm: 1230 }, tables);
    expect(result.status).toBe("warning");
    expect(result.difference).toBe(30);
  });
  it("fails with the measured shortfall and a computed fix", () => {
    const result = evaluateRule(baseRule, inputs, tables);
    expect(result.status).toBe("fail");
    expect(result.measured).toBe(1165);
    expect(result.difference).toBe(-35);
    expect(result.fix).toBeTruthy();
  });
  it("returns needs info when a required input is missing", () => {
    const result = evaluateRule(baseRule, { plot_area_mm2: 1_200_000_000 }, tables);
    expect(result.status).toBe("needs_info");
    expect(result.missing).toContain("setback_rear_mm");
  });
  it("returns not applicable when the rule does not apply", () => {
    const rule = { ...baseRule, appliesWhen: [{ key: "floors", op: "gte" as const, value: 4 }] };
    const result = evaluateRule(rule, { ...inputs, floors: 1 }, tables);
    expect(result.status).toBe("not_applicable");
  });
});

describe("geometry", () => {
  it("computes rectangle area", () => {
    expect(polygonArea(rect(30000, 40000))).toBe(1_200_000_000);
  });
  it("offsets a polygon edge by the requested setback", () => {
    const plot = rect(30000, 40000);
    const inner = insetSide(plot, "rear", 1500);
    expect(inner).toHaveLength(4);
    const before = Math.min(...plot.map((p) => p.y));
    const after = Math.min(...inner.map((p) => p.y));
    expect(after).toBe(before - 1500);
  });
});
