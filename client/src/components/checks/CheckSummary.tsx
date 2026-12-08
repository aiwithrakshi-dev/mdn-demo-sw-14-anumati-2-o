import { cn } from "@/lib/utils";
import { FINDING_LABEL, FINDING_TONE, type FindingStatus } from "./format";
import type { CheckSummary as CheckSummaryType } from "./types";

export function complianceScore(summary: CheckSummaryType): number | null {
  const pass = summary.pass ?? 0;
  const fail = summary.fail ?? 0;
  const warning = summary.warning ?? 0;
  const needs = summary.needs_info ?? 0;
  const scored = pass + fail + warning + needs;
  if (!scored) return null;
  return Math.round((pass / scored) * 100);
}

function scoreColor(score: number | null): string {
  if (score === null) return "var(--ink-2)";
  if (score >= 90) return "var(--pass)";
  if (score >= 70) return "var(--warn)";
  return "var(--fail)";
}

export function ScoreDonut({ summary, size = 132 }: { summary: CheckSummaryType; size?: number }) {
  const score = complianceScore(summary);
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = score === null ? 0 : (score / 100) * circumference;
  const color = scoreColor(score);
  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={score === null ? "Compliance score unavailable" : `Compliance score ${score} percent`}>
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${filled} ${circumference - filled}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-2xl font-medium tabular-nums text-ink">{score === null ? "—" : `${score}%`}</span>
          <span className="text-[10px] uppercase tracking-wider text-ink-2">Compliance</span>
        </div>
      </div>
      <div className="min-w-0 text-xs leading-relaxed text-ink-2">
        <p className="font-medium text-ink">Pass rate</p>
        <p className="mt-1">
          {summary.pass ?? 0} of {(summary.pass ?? 0) + (summary.fail ?? 0) + (summary.warning ?? 0) + (summary.needs_info ?? 0)} scored findings pass.
        </p>
        <p className="mt-1">{(summary.not_applicable ?? 0)} not applicable are excluded from the score.</p>
      </div>
    </div>
  );
}

export function SummaryTile({
  status,
  count,
  total,
  active,
  onClick,
}: {
  status: FindingStatus | "total";
  count: number;
  total: number;
  active?: boolean;
  onClick?: () => void;
}) {
  const share = total ? Math.round((count / total) * 100) : 0;
  const tone = status === "total" ? "text-ink" : FINDING_TONE[status];
  const bar = status === "total" ? "bg-ink" : status === "fail" ? "bg-fail" : status === "warning" ? "bg-warn" : status === "needs_info" ? "bg-needs" : status === "pass" ? "bg-pass" : "bg-ink-2";
  const label = status === "total" ? "Total rules" : FINDING_LABEL[status];
  const content = (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wider text-ink-2">{label}</span>
        <span className="font-mono text-[10px] tabular-nums text-ink-2">{status === "total" ? "100%" : `${share}%`}</span>
      </div>
      <div className={cn("mt-1.5 font-mono text-2xl font-medium tabular-nums", tone)}>{count}</div>
      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <div className={cn("h-full rounded-full", bar)} style={{ width: `${status === "total" ? 100 : share}%` }} />
      </div>
    </>
  );
  if (!onClick) {
    return <div className="rounded-lg border border-line bg-surface p-3.5">{content}</div>;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-lg border bg-surface p-3.5 text-left transition-colors hover:border-primary/40 hover:bg-primary-wash/40",
        active ? "border-primary ring-1 ring-primary/30" : "border-line",
      )}
    >
      {content}
    </button>
  );
}

export function CheckSummaryStrip({ summary, onFilter }: { summary: CheckSummaryType; onFilter?: (status: FindingStatus | "all") => void }) {
  const total = summary.total ?? 0;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <SummaryTile status="total" count={total} total={total} onClick={onFilter ? () => onFilter("all") : undefined} />
      {(["pass", "fail", "warning", "needs_info", "not_applicable"] as FindingStatus[]).map((status) => (
        <SummaryTile
          key={status}
          status={status}
          count={summary[status] ?? 0}
          total={total}
          onClick={onFilter ? () => onFilter(status) : undefined}
        />
      ))}
    </div>
  );
}
