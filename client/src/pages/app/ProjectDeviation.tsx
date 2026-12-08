import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Loader2, Plus, Ruler, Scale } from "lucide-react";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, ErrorState, LoadingBlock, SectionTitle } from "@/components/product/common";
import { useProject, useProjectId, useTeamMap } from "@/components/project/useProject";
import { formatPlanValue, inputToStored, planInputSpec, planValueLabel, storedToInput } from "@/components/project/helpers";
import type { DeviationCheck, DeviationPayload, PlanValuesPayload, Revision } from "@/components/project/types";

function unitForKey(key: string): string {
  if (key.endsWith("_mm2")) return "mm2";
  if (key.endsWith("_mm")) return "mm";
  if (key.endsWith("_l")) return "l";
  if (key.endsWith("_pct")) return "pct";
  return "count";
}

export default function ProjectDeviation() {
  const projectId = useProjectId();
  const { project, isLoading, error, refetch } = useProject();
  const { can } = useAuth();
  const team = useTeamMap();
  const [open, setOpen] = useState(false);

  const deviationQuery = useQuery({
    queryKey: qk.projectTab(projectId, "deviation"),
    queryFn: () => api<DeviationPayload>(`/projects/${projectId}/deviation-checks`),
    enabled: Boolean(project),
  });

  if (isLoading && !project) return <LoadingBlock rows={6} />;
  if (error && !project) return <ErrorState error={error} onRetry={refetch} />;
  if (!project) return <LoadingBlock rows={6} />;

  const data = deviationQuery.data;
  const checks = data?.items ?? [];
  const revisions = data?.revisions ?? project.revisions ?? [];
  const canRun = can("checks.run");
  const sanctioned = revisions.filter((r) => r.sanctioned);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Deviation checks</h2>
          <p className="mt-0.5 max-w-2xl text-sm text-ink-2">
            Compare what was built with what was sanctioned. A deviation check measures the as-built values against the sanctioned revision and flags anything outside the pack tolerance.
          </p>
        </div>
        <Button
          onClick={() => setOpen(true)}
          disabled={!canRun || revisions.length === 0}
          title={!canRun ? "You need the checks.run permission to run a deviation check." : revisions.length === 0 ? "Create a revision first." : "Compare as-built values with a sanctioned revision"}
        >
          <Plus className="size-4" /> New deviation check
        </Button>
      </div>

      <section className="rounded-lg border border-line bg-surface p-4 sm:p-5" aria-labelledby="deviation-purpose">
        <div className="flex gap-3">
          <Scale className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <h3 id="deviation-purpose" className="text-sm font-semibold">Catch changes after sanction</h3>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-2">
              Once a revision is sanctioned it becomes read-only. If the site changes — a wider balcony, an extra floor, a smaller setback — record the as-built dimensions here. Anumati shows the percentage change for each measured value and whether it stays inside the rule pack's tolerance.
            </p>
            {sanctioned.length === 0 && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-warn/30 bg-warn-wash px-2.5 py-1.5 text-xs">
                <AlertTriangle className="size-3.5 text-warn" /> No revision is marked sanctioned yet. Mark one on the revisions tab before comparing.
              </p>
            )}
          </div>
        </div>
      </section>

      {deviationQuery.isLoading ? (
        <LoadingBlock rows={4} />
      ) : deviationQuery.error ? (
        <ErrorState error={deviationQuery.error} onRetry={() => void deviationQuery.refetch()} />
      ) : checks.length === 0 ? (
        <EmptyState
          icon={<Scale className="size-6" />}
          title="No deviation checks yet"
          description="Run a deviation check to compare the current plan values with a sanctioned revision."
          action={
            <Button onClick={() => setOpen(true)} disabled={!canRun || revisions.length === 0} title={!canRun ? "You need the checks.run permission." : undefined}>
              New deviation check
            </Button>
          }
        />
      ) : (
        <section className="space-y-3" aria-labelledby="deviation-list">
          <SectionTitle><span id="deviation-list">Recorded checks</span></SectionTitle>
          {checks.map((check) => (
            <DeviationCard
              key={check.id}
              check={check}
              revision={revisions.find((r) => r.id === check.sanctionedRevisionId)}
              actor={check.createdBy ? team.get(check.createdBy)?.name : null}
            />
          ))}
        </section>
      )}

      {open && <NewDeviationDialog projectId={projectId} revisions={revisions} tolerancePct={project.pack.version ? 5 : 5} onClose={() => setOpen(false)} />}
    </div>
  );
}

function DeviationCard({ check, revision, actor }: { check: DeviationCheck; revision?: Revision; actor: string | null | undefined }) {
  const [showAll, setShowAll] = useState(false);
  const outOfTolerance = check.results.filter((r) => !r.withinTolerance);
  const rows = showAll ? check.results : outOfTolerance;
  const ok = outOfTolerance.length === 0;

  return (
    <article className={cn("rounded-lg border bg-surface p-4", ok ? "border-pass/30" : "border-warn/40")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-medium">R{revision?.number ?? "—"} sanctioned</span>
            <span className={cn("pill", ok ? "pill-pass" : "pill-warn")}>
              {ok ? "Within tolerance" : `${outOfTolerance.length} deviation${outOfTolerance.length === 1 ? "" : "s"}`}
            </span>
            <span className="pill pill-neutral text-[10px]">Tolerance ±{check.tolerancePct}%</span>
          </div>
          <div className="mt-0.5 text-[11px] text-ink-2">
            {formatDateTime(check.createdAt)} · {check.results.length} values compared · by {actor ?? "Team member"}
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)} aria-pressed={showAll}>
          {showAll ? "Only deviations" : "Show all values"}
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-pass">
          <CheckCircle2 className="size-4" /> Every compared value is within the pack tolerance.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-md border border-line [contain:layout] scroll-thin">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-ink-2">
                <th scope="col" className="px-3 py-2 font-medium">Measurement</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Sanctioned</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">As built</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Deviation</th>
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((result) => {
                const unit = unitForKey(result.key);
                return (
                  <tr key={result.key} className={cn("border-b border-line/70 last:border-0", !result.withinTolerance && "bg-warn-wash/50")}>
                    <td className="px-3 py-2">
                      <div className="font-medium">{planValueLabel(result.key)}</div>
                      <div className="label-mono text-[10px] text-ink-2">{result.key}</div>
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{formatPlanValue(result.sanctioned, unit)}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{formatPlanValue(result.asBuilt, unit)}</td>
                    <td className={cn("px-3 py-2 text-right font-mono tabular-nums", result.withinTolerance ? "text-ink-2" : "font-medium text-warn")}>
                      {result.deviationPct > 0 ? "+" : ""}{result.deviationPct}%
                    </td>
                    <td className="px-3 py-2">
                      <span className={cn("pill", result.withinTolerance ? "pill-pass" : "pill-warn")}>
                        {result.withinTolerance ? "Within tolerance" : "Outside tolerance"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}

function NewDeviationDialog({
  projectId,
  revisions,
  onClose,
}: {
  projectId: string;
  revisions: Revision[];
  tolerancePct: number;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const latest = revisions[0];
  const [sanctionedId, setSanctionedId] = useState(() => revisions.find((r) => r.sanctioned)?.id ?? revisions[revisions.length - 1]?.id ?? "");
  const [currentId, setCurrentId] = useState(latest?.id ?? "");
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const planQuery = useQuery({
    queryKey: ["project", projectId, "plan-values", currentId],
    queryFn: () => api<PlanValuesPayload>(`/projects/${projectId}/revisions/${currentId}/plan-values`),
    enabled: Boolean(currentId),
  });

  const items = useMemo(() => planQuery.data?.items ?? [], [planQuery.data]);

  useEffect(() => {
    if (!items.length) return;
    const next: Record<string, string> = {};
    for (const item of items) next[item.key] = storedToInput(item.value, item.unit);
    setInputs(next);
  }, [items]);

  const sanctionedRev = revisions.find((r) => r.id === sanctionedId);

  const mutation = useMutation({
    mutationFn: () => {
      const asBuilt: Record<string, number> = {};
      for (const item of items) {
        const stored = inputToStored(inputs[item.key] ?? "", item.unit);
        if (stored !== null) asBuilt[item.key] = stored;
      }
      return api<{ id: string; results: { withinTolerance: boolean }[] }>(`/projects/${projectId}/deviation-checks`, {
        method: "POST",
        body: { sanctionedRevisionId: sanctionedId, asBuilt },
      });
    },
    onSuccess: (result) => {
      const outside = result.results.filter((r) => !r.withinTolerance).length;
      toast.success("Deviation check recorded", { description: `${result.results.length} values compared · ${outside} outside tolerance` });
      void queryClient.invalidateQueries({ queryKey: qk.projectTab(projectId, "deviation") });
      void queryClient.invalidateQueries({ queryKey: qk.project(projectId) });
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  const submit = () => {
    if (!sanctionedId) {
      setError("Choose the sanctioned revision.");
      return;
    }
    if (items.length === 0) {
      setError("The current revision has no measured values to compare.");
      return;
    }
    setError(null);
    mutation.mutate();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New deviation check</DialogTitle>
          <DialogDescription>
            The as-built values start from the current revision. Adjust the ones that changed on site.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="dev-sanctioned">Sanctioned revision</Label>
              <Select value={sanctionedId} onValueChange={setSanctionedId}>
                <SelectTrigger id="dev-sanctioned" className="w-full"><SelectValue placeholder="Choose revision" /></SelectTrigger>
                <SelectContent>
                  {revisions.map((rev) => (
                    <SelectItem key={rev.id} value={rev.id}>R{rev.number}{rev.sanctioned ? " · sanctioned" : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dev-current">As-built copied from</Label>
              <Select value={currentId} onValueChange={setCurrentId}>
                <SelectTrigger id="dev-current" className="w-full"><SelectValue placeholder="Choose revision" /></SelectTrigger>
                <SelectContent>
                  {revisions.map((rev) => (
                    <SelectItem key={rev.id} value={rev.id}>R{rev.number}{rev.sanctioned ? " · sanctioned" : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {sanctionedRev && !sanctionedRev.sanctioned && (
            <p className="flex items-start gap-2 rounded-md border border-warn/30 bg-warn-wash px-3 py-2 text-xs">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warn" />
              R{sanctionedRev.number} is not marked sanctioned. Mark it on the revisions tab if it is the approved version.
            </p>
          )}

          <div className="rounded-md border border-line">
            <div className="border-b border-line bg-surface-2/60 px-3 py-2 text-xs font-medium">As-built measurements</div>
            {planQuery.isLoading ? (
              <div className="p-3"><LoadingBlock rows={3} /></div>
            ) : planQuery.error ? (
              <div className="p-3"><ErrorState error={planQuery.error} onRetry={() => void planQuery.refetch()} /></div>
            ) : items.length === 0 ? (
              <p className="px-3 py-4 text-xs text-ink-2">This revision has no measured values. Enter plan values first.</p>
            ) : (
              <div className="grid max-h-72 gap-x-4 gap-y-2 overflow-y-auto p-3 scroll-thin sm:grid-cols-2">
                {items.map((item) => {
                  const spec = planInputSpec(item.unit);
                  return (
                    <div key={item.key} className="flex items-center justify-between gap-2">
                      <Label htmlFor={`dev-${item.key}`} className="min-w-0 flex-1 truncate text-xs font-normal" title={planValueLabel(item.key)}>
                        {planValueLabel(item.key)}
                      </Label>
                      <div className="flex w-28 shrink-0 items-center gap-1">
                        <Input
                          id={`dev-${item.key}`}
                          type="number"
                          step={spec.step}
                          value={inputs[item.key] ?? ""}
                          onChange={(e) => setInputs((prev) => ({ ...prev, [item.key]: e.target.value }))}
                          className="h-8 text-right font-mono text-xs"
                          title={`${spec.label} · current ${formatPlanValue(item.value, item.unit)}`}
                        />
                        <span className="w-8 text-[10px] text-ink-2">{spec.label.match(/\((.*)\)/)?.[1] ?? ""}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <p className="text-[11px] text-ink-2">
            Each value is compared with the sanctioned revision. The percentage change is flagged when it exceeds the rule pack tolerance.
          </p>
          {error && <p className="rounded-md bg-fail-wash px-3 py-2 text-xs text-fail" role="alert">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={mutation.isPending || items.length === 0}>
            {mutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Ruler className="size-4" />} Run comparison
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
