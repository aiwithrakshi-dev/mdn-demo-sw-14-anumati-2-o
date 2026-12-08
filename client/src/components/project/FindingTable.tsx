import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusPill } from "@/components/product/common";
import { formatPlanValue } from "./helpers";
import type { Finding } from "./types";

type Filter = "all" | Finding["status"];

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "fail", label: "Fails" },
  { value: "warning", label: "Warnings" },
  { value: "needs_info", label: "Needs info" },
  { value: "pass", label: "Pass" },
];

export function FindingTable({
  findings,
  checkId,
  limit,
  showFilters = true,
  hideCategory = false,
  emptyLabel = "No findings match this filter.",
  defaultFilter = "all",
  className,
}: {
  findings: Finding[];
  checkId: string;
  limit?: number;
  showFilters?: boolean;
  hideCategory?: boolean;
  emptyLabel?: string;
  defaultFilter?: Filter;
  className?: string;
}) {
  const [filter, setFilter] = useState<Filter>(defaultFilter);

  const counts = findings.reduce<Record<string, number>>((acc, f) => {
    acc[f.status] = (acc[f.status] ?? 0) + 1;
    return acc;
  }, {});

  const filtered = filter === "all" ? findings : findings.filter((f) => f.status === filter);
  const visible = limit ? filtered.slice(0, limit) : filtered;

  return (
    <div className={cn("space-y-3", className)}>
      {showFilters && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter findings by status">
          {FILTERS.map((f) => {
            const count = f.value === "all" ? findings.length : (counts[f.value] ?? 0);
            return (
              <button
                key={f.value}
                type="button"
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                  filter === f.value ? "border-primary bg-primary-wash text-primary" : "border-line bg-surface text-ink-2 hover:text-ink",
                )}
              >
                {f.label}
                <span className="font-mono tabular-nums text-[11px] opacity-80">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {visible.length === 0 ? (
        <p className="rounded-md border border-dashed border-line px-3 py-6 text-center text-sm text-ink-2">{emptyLabel}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface [contain:layout] scroll-thin">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-ink-2">
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
                <th scope="col" className="px-3 py-2 font-medium">Rule</th>
                {!hideCategory && <th scope="col" className="hidden px-3 py-2 font-medium md:table-cell">Category</th>}
                <th scope="col" className="px-3 py-2 text-right font-medium">Measured</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Allowed</th>
                <th scope="col" className="w-10 px-3 py-2"><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((finding) => (
                <tr
                  key={finding.id}
                  id={`finding-${finding.id}`}
                  className="scroll-mt-36 border-b border-line/70 last:border-0 hover:bg-surface-2/60 target:bg-warn-wash"
                >
                  <td className="px-3 py-2.5 align-top"><StatusPill status={finding.status} /></td>
                  <td className="px-3 py-2.5 align-top">
                    <Link to={`/app/checks/${checkId}#finding-${finding.id}`} className="group block max-w-[280px]">
                      <span className="label-mono text-[11px] text-ink-2">{finding.ruleCode}</span>
                      <span className="block truncate font-medium text-ink group-hover:text-primary group-hover:underline">
                        {finding.title ?? finding.ruleCode}
                      </span>
                    </Link>
                  </td>
                  {!hideCategory && <td className="hidden px-3 py-2.5 align-top text-xs text-ink-2 md:table-cell">{finding.category}</td>}
                  <td className="px-3 py-2.5 text-right align-top font-mono tabular-nums">{formatPlanValue(finding.measured, finding.unit)}</td>
                  <td className="px-3 py-2.5 text-right align-top font-mono tabular-nums text-ink-2">{formatPlanValue(finding.allowed, finding.unit)}</td>
                  <td className="px-3 py-2.5 text-right align-top">
                    <Link
                      to={`/app/checks/${checkId}#finding-${finding.id}`}
                      aria-label={`Open ${finding.title ?? finding.ruleCode} in the check detail`}
                      className="inline-flex text-ink-2 hover:text-primary"
                    >
                      <ArrowUpRight className="size-4" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {limit && filtered.length > limit && (
        <div className="flex justify-end">
          <Link to={`/app/checks/${checkId}`} className="text-xs font-medium text-primary hover:underline">
            View all {filtered.length} findings
          </Link>
        </div>
      )}
    </div>
  );
}
