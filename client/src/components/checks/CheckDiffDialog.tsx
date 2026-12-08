import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { GitCompare } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorState, Spinner } from "@/components/product/common";
import type { CheckDiffResponse, CheckRecord, CheckSummary } from "./types";

const CHANGE_TONE: Record<string, string> = {
  resolved: "pill-pass",
  new: "pill-info",
  changed: "pill-warn",
  unchanged: "pill-neutral",
};

const CHANGE_LABEL: Record<string, string> = {
  resolved: "Resolved",
  new: "New",
  changed: "Changed",
  unchanged: "Unchanged",
};

function summaryLine(summary: CheckSummary | undefined): string {
  if (!summary) return "—";
  return `${summary.pass ?? 0} pass · ${summary.fail ?? 0} fail · ${summary.warning ?? 0} warn · ${summary.needs_info ?? 0} needs info`;
}

export function CheckDiffDialog({ checkId, projectId, currentRanAt }: { checkId: string; projectId: string; currentRanAt: string }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState("");

  const checks = useQuery({
    queryKey: ["project-checks", projectId],
    queryFn: () => api<{ items: CheckRecord[] }>(`/projects/${projectId}/checks`),
    enabled: open,
  });

  const others = (checks.data?.items ?? []).filter((check) => check.id !== checkId);

  useEffect(() => {
    if (open && !from && others.length) setFrom(others[0].id);
  }, [open, from, others]);

  const diff = useQuery({
    queryKey: ["check-diff", checkId, from],
    queryFn: () => api<CheckDiffResponse>(`/checks/${checkId}/diff?from=${encodeURIComponent(from)}`),
    enabled: open && Boolean(from),
  });

  const previous = others.find((check) => check.id === from);
  const current = checks.data?.items.find((check) => check.id === checkId);
  const items = diff.data?.items ?? [];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={checks.isFetched && others.length === 0}
          title={checks.isFetched && others.length === 0 ? "This is the first check on the project — nothing to compare" : "Compare with an earlier check"}
        >
          <GitCompare className="size-4" aria-hidden="true" /> Compare checks
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Changes since an earlier check</DialogTitle>
          <DialogDescription>Rule-level differences for this check. Current check ran {formatDateTime(currentRanAt)}.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="diff-from" className="text-xs font-medium text-ink">
              Compare against
            </label>
            <Select value={from} onValueChange={setFrom}>
              <SelectTrigger id="diff-from" className="w-full" aria-label="Earlier check">
                <SelectValue placeholder="Choose an earlier check" />
              </SelectTrigger>
              <SelectContent>
                {others.map((check) => (
                  <SelectItem key={check.id} value={check.id}>
                    {formatDateTime(check.ranAt)} · {summaryLine(check.summary)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-md border border-line bg-surface-2/40 p-3">
              <div className="text-[10px] uppercase tracking-wider text-ink-2">Earlier check</div>
              <div className="mt-1 font-mono text-[11px] text-ink">{summaryLine(previous?.summary)}</div>
            </div>
            <div className="rounded-md border border-line bg-surface p-3">
              <div className="text-[10px] uppercase tracking-wider text-ink-2">This check</div>
              <div className="mt-1 font-mono text-[11px] text-ink">{summaryLine(current?.summary)}</div>
            </div>
          </div>

          {!from ? (
            <p className="text-sm text-ink-2">Choose an earlier check to compare.</p>
          ) : diff.isLoading ? (
            <Spinner label="Loading changes" />
          ) : diff.error ? (
            <ErrorState error={diff.error} onRetry={() => void diff.refetch()} />
          ) : items.length === 0 ? (
            <div className="rounded-md border border-dashed border-line p-4 text-sm text-ink-2">
              No rule-level differences were recorded between these checks. Differences are stored when a new check is run after an earlier one.
            </div>
          ) : (
            <div className="overflow-hidden rounded-md border border-line">
              <table className="w-full text-sm">
                <caption className="sr-only">Rule-level changes between checks</caption>
                <thead className="bg-surface-2 text-left text-[11px] uppercase tracking-wider text-ink-2">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">Rule</th>
                    <th scope="col" className="px-3 py-2 font-medium">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="border-t border-line">
                      <td className="px-3 py-2 font-mono text-xs text-ink">{item.ruleId}</td>
                      <td className="px-3 py-2">
                        <span className={cn("pill", CHANGE_TONE[item.change] ?? "pill-neutral")}>{CHANGE_LABEL[item.change] ?? item.change}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {previous && (
            <Button variant="ghost" size="sm" asChild>
              <Link to={`/app/checks/${previous.id}`}>Open the earlier check</Link>
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
