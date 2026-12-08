import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FINDING_DOT, FINDING_LABEL, FINDING_ORDER } from "./format";
import type { Finding, FindingStatus } from "./types";

type Row = {
  category: string;
  pass: number;
  fail: number;
  warning: number;
  needs_info: number;
  not_applicable: number;
  total: number;
};

const COLORS: Record<FindingStatus, string> = {
  pass: "var(--pass)",
  fail: "var(--fail)",
  warning: "var(--warn)",
  needs_info: "var(--needs)",
  not_applicable: "var(--line)",
};

export function categoryRows(findings: Finding[]): Row[] {
  const map = new Map<string, Row>();
  for (const finding of findings) {
    const row =
      map.get(finding.category) ??
      { category: finding.category, pass: 0, fail: 0, warning: 0, needs_info: 0, not_applicable: 0, total: 0 };
    row[finding.status] += 1;
    row.total += 1;
    map.set(finding.category, row);
  }
  return [...map.values()].sort((a, b) => b.fail - a.fail || a.category.localeCompare(b.category));
}

export function CategoryBreakdown({ findings }: { findings: Finding[] }) {
  const rows = useMemo(() => categoryRows(findings), [findings]);
  const height = Math.max(180, rows.length * 34 + 40);

  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-ink-2" aria-label="Chart legend">
        {FINDING_ORDER.map((status) => (
          <li key={status} className="flex items-center gap-1.5">
            <span className={`size-2 rounded-sm ${FINDING_DOT[status]}`} aria-hidden="true" />
            {FINDING_LABEL[status]}
          </li>
        ))}
      </ul>
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 4 }} barCategoryGap={10}>
            <CartesianGrid horizontal={false} stroke="var(--line)" strokeDasharray="2 4" />
            <XAxis
              type="number"
              allowDecimals={false}
              tick={{ fontSize: 11, fill: "var(--ink-2)", fontFamily: "var(--font-mono)" }}
              axisLine={{ stroke: "var(--line)" }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="category"
              width={104}
              tick={{ fontSize: 11, fill: "var(--ink-2)" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "var(--surface-2)", opacity: 0.6 }}
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--line)",
                borderRadius: 8,
                fontSize: 12,
                color: "var(--ink)",
                boxShadow: "var(--shadow-1)",
              }}
              labelStyle={{ color: "var(--ink)", fontWeight: 600 }}
              itemStyle={{ padding: 0 }}
            />
            {FINDING_ORDER.map((status) => (
              <Bar
                key={status}
                dataKey={status}
                name={FINDING_LABEL[status]}
                stackId="findings"
                fill={COLORS[status]}
                radius={status === "not_applicable" ? [0, 3, 3, 0] : [0, 0, 0, 0]}
                maxBarSize={18}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
