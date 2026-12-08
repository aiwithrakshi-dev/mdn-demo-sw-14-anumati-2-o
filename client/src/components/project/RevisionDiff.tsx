import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, GitCompareArrows } from "lucide-react";
import { api, qk } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, ErrorState, LoadingBlock, SectionTitle, StatusPill } from "@/components/product/common";
import { formatDateTime } from "@/lib/format";
import { formatPlanValue } from "./helpers";
import type { CheckDetail, CheckRow, DiffItem, Finding, Revision } from "./types";

type Change = DiffItem["change"];

const CHANGE_META: Record<Change, { label: string; tone: string }> = {
  resolved: { label: "Fail → pass", tone: "pill-pass" },
  new: { label: "New rule", tone: "pill-info" },
  changed: { label: "Changed", tone: "pill-warn" },
  unchanged: { label: "Unchanged", tone: "pill-neutral" },
};

function isIssue(status: Finding["status"] | undefined): boolean {
  return status === "fail" || status === "warning" || status === "needs_info";
}

function deriveChange(from: Finding | undefined, to: Finding | undefined): Change {
  if (!from) return "new";
  if (!to) return "changed";
  if (isIssue(from.status) && to.status === "pass") return "resolved";
  if (from.status === to.status) return "unchanged";
  return "changed";
}

function isRegression(from: Finding | undefined, to: Finding | undefined): boolean {
  return Boolean(to && isIssue(to.status) && (!from || (from.status === "pass" && to.status !== "pass")));
}

export function RevisionDiff({
  projectId,
  revisions,
  className,
}: {
  projectId: string;
  revisions: Revision[];
  className?: string;
}) {
  const checksQuery = useQuery({
    queryKey: qk.projectTab(projectId, "checks"),
    queryFn: () => api<{ items: CheckRow[] }>(`/projects/${projectId}/checks`),
  });
  const checks = checksQuery.data?.items ?? [];

  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [onlyChanges, setOnlyChanges] = useState(true);

  useEffect(() => {
    if (checks.length === 0) return;
    setToId((current) => (current && checks.some((c) => c.id === current) ? current : checks[0].id));
    setFromId((current) => (current && checks.some((c) => c.id === current) ? current : (checks[1]?.id ?? checks[0].id)));
  }, [checks]);

  const fromQuery = useQuery({
    queryKey: qk.check(fromId || "none"),
    queryFn: () => api<CheckDetail>(`/checks/${fromId}`),
    enabled: Boolean(fromId),
  });
  const toQuery = useQuery({
    queryKey: qk.check(toId || "none"),
    queryFn: () => api<CheckDetail>(`/checks/${toId}`),
    enabled: Boolean(toId),
  });
  const diffQuery = useQuery({
    queryKey: ["project", projectId, "diff", fromId, toId],
    queryFn: () => api<{ items: DiffItem[]; checks: { id: string; ranAt: string }[] }>(`/checks/${toId}/diff?from=${fromId}`),
    enabled: Boolean(fromId && toId),
  });

  const revisionLabel = (revisionId: string) => {
    const rev = revisions.find((r) => r.id === revisionId);
    return rev ? `R${rev.number}` : "—";
  };

  const rows = useMemo(() => {
    const fromFindings = fromQuery.data?.findings ?? [];
    const toFindings = toQuery.data?.findings ?? [];
    const stored = new Map((diffQuery.data?.items ?? []).map((d) => [d.ruleId, d.change]));
    const codes = new Set([...toFindings.map((f) => f.ruleCode), ...fromFindings.map((f) => f.ruleCode)]);
    return Array.from(codes)
      .map((code) => {
        const from = fromFindings.find((f) => f.ruleCode === code);
        const to = toFindings.find((f) => f.ruleCode === code);
        const change = stored.get(code) ?? deriveChange(from, to);
        return { code, from, to, change };
      })
      .sort((a, b) => {
        const rank: Record<Change, number> = { resolved: 0, changed: 1, new: 2, unchanged: 3 };
        return rank[a.change] - rank[b.change] || a.code.localeCompare(b.code);
      });
  }, [fromQuery.data, toQuery.data, diffQuery.data]);

  const stats = useMemo(() => {
    const resolved = rows.filter((r) => r.change === "resolved").length;
    const regressions = rows.filter((r) => isRegression(r.from, r.to)).length;
    const newIssues = rows.filter((r) => r.change === "new" && isIssue(r.to?.status)).length;
    const stillFailing = rows.filter((r) => isIssue(r.to?.status) && isIssue(r.from?.status) && r.change !== "resolved").length;
    return { resolved, regressions, newIssues, stillFailing };
  }, [rows]);

  const visible = onlyChanges ? rows.filter((r) => r.change !== "unchanged") : rows;
  const loading = checksQuery.isLoading || fromQuery.isLoading || toQuery.isLoading;
  const error = checksQuery.error ?? fromQuery.error ?? toQuery.error;

  return (
    <section className={cn("rounded-lg border border-line bg-surface p-4 sm:p-5", className)} aria-labelledby="revision-diff-heading">
      <SectionTitle
        action={
          <Button
            size="sm"
            variant={onlyChanges ? "outline" : "secondary"}
            aria-pressed={onlyChanges}
            onClick={() => setOnlyChanges((v) => !v)}
            title="Show or hide rules whose result did not change"
          >
            <GitCompareArrows className="size-3.5" /> {onlyChanges ? "Changes only" : "All rules"}
          </Button>
        }
      >
        <span id="revision-diff-heading">Compare revisions</span>
      </SectionTitle>
      <p className="mb-4 max-w-2xl text-sm text-ink-2">
        Pick two check runs to see which rule results moved between revisions. A fail turning into a pass is shown first; a pass turning into a fail is highlighted as a regression.
      </p>

      {checksQuery.isLoading ? (
        <LoadingBlock rows={3} />
      ) : error ? (
        <ErrorState error={error} onRetry={() => void checksQuery.refetch()} />
      ) : checks.length < 2 ? (
        <EmptyState
          icon={<GitCompareArrows className="size-6" />}
          title="Run a check on two revisions"
          description="A comparison needs at least two check runs. Create a revision, adjust the plan, then run the check again."
          action={
            <Button asChild size="sm" variant="outline">
              <Link to={`/app/projects/${projectId}/checks`}>Go to checks</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="diff-from" className="text-xs font-medium text-ink-2">From</label>
              <Select value={fromId} onValueChange={setFromId}>
                <SelectTrigger id="diff-from" className="w-full">
                  <SelectValue placeholder="Choose a check" />
                </SelectTrigger>
                <SelectContent>
                  {checks.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {revisionLabel(c.revisionId)} · {formatDateTime(c.ranAt)} · {c.summary.fail ?? 0} fail
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="diff-to" className="text-xs font-medium text-ink-2">To</label>
              <Select value={toId} onValueChange={setToId}>
                <SelectTrigger id="diff-to" className="w-full">
                  <SelectValue placeholder="Choose a check" />
                </SelectTrigger>
                <SelectContent>
                  {checks.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {revisionLabel(c.revisionId)} · {formatDateTime(c.ranAt)} · {c.summary.fail ?? 0} fail
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {fromId === toId && (
            <p className="rounded-md border border-warn/30 bg-warn-wash px-3 py-2 text-xs text-ink">
              Both sides are the same check run. Choose two different runs to see changes.
            </p>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <DiffStat label="Resolved" value={stats.resolved} tone="text-pass" />
            <DiffStat label="Regressions" value={stats.regressions} tone="text-fail" />
            <DiffStat label="New issues" value={stats.newIssues} tone="text-warn" />
            <DiffStat label="Still failing" value={stats.stillFailing} tone="text-ink" />
          </div>

          {diffQuery.isLoading ? (
            <LoadingBlock rows={3} />
          ) : visible.length === 0 ? (
            <p className="rounded-md border border-dashed border-line px-3 py-6 text-center text-sm text-ink-2">
              No changed rule results between these two checks.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-line [contain:layout] scroll-thin">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-ink-2">
                    <th scope="col" className="px-3 py-2 font-medium">Rule</th>
                    <th scope="col" className="px-3 py-2 font-medium">From</th>
                    <th scope="col" className="px-3 py-2 font-medium">To</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Measured (to)</th>
                    <th scope="col" className="px-3 py-2 font-medium">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => {
                    const meta = CHANGE_META[row.change];
                    const regression = isRegression(row.from, row.to);
                    return (
                      <tr key={row.code} className={cn("border-b border-line/70 last:border-0", regression && "bg-fail-wash/50")}>
                        <td className="px-3 py-2.5">
                          <Link to={`/app/checks/${toId}#finding-${row.to?.id ?? row.from?.id ?? ""}`} className="block max-w-[260px] hover:text-primary hover:underline">
                            <span className="label-mono text-[11px] text-ink-2">{row.code}</span>
                            <span className="block truncate font-medium">{row.to?.title ?? row.from?.title ?? row.code}</span>
                          </Link>
                        </td>
                        <td className="px-3 py-2.5">{row.from ? <StatusPill status={row.from.status} /> : <span className="text-xs text-ink-2">Not run</span>}</td>
                        <td className="px-3 py-2.5">{row.to ? <StatusPill status={row.to.status} /> : <span className="text-xs text-ink-2">Removed</span>}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatPlanValue(row.to?.measured, row.to?.unit)}</td>
                        <td className="px-3 py-2.5">
                          <span className={cn("pill", regression ? "pill-fail" : meta.tone)}>{regression ? "Regression" : meta.label}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <p className="text-[11px] text-ink-2">
            {(diffQuery.data?.items.length ?? 0) > 0
              ? "Changes as recorded by the server when the newer check ran."
              : "The server stored no diff for this pair; differences above are computed from the two check results."}
          </p>
        </div>
      )}
    </section>
  );
}

function DiffStat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-md border border-line bg-paper px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-ink-2">{label}</div>
      <div className={cn("font-mono text-xl tabular-nums", tone)}>{value}</div>
    </div>
  );
}

export function RevisionArrow() {
  return <ArrowRight className="size-4 text-ink-2" aria-hidden="true" />;
}
