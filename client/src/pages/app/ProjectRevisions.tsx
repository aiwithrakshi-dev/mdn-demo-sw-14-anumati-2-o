import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, GitBranch, Layers, Loader2, Lock, Plus, ShieldCheck } from "lucide-react";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatArea, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, ErrorState, LoadingBlock, SectionTitle } from "@/components/product/common";
import { useProject, useProjectId, useTeamMap } from "@/components/project/useProject";
import { RevisionDiff } from "@/components/project/RevisionDiff";
import type { PlanPoint, Revision } from "@/components/project/types";

type GeometryRow = { id: string; layer: string; polygon: PlanPoint[]; source: string };

function polygonArea(points: PlanPoint[]): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    area += a.x * b.y - b.x * a.y;
  }
  return Math.abs(area) / 2;
}

export default function ProjectRevisions() {
  const projectId = useProjectId();
  const { project, isLoading, error, refetch } = useProject();
  const { can } = useAuth();
  const team = useTeamMap();
  const [newOpen, setNewOpen] = useState(false);
  const [sanctionTarget, setSanctionTarget] = useState<Revision | null>(null);
  const [geometryId, setGeometryId] = useState<string | null>(null);

  const revisionsQuery = useQuery({
    queryKey: qk.projectTab(projectId, "revisions"),
    queryFn: () => api<{ items: Revision[] }>(`/projects/${projectId}/revisions`),
    enabled: Boolean(project),
  });

  const geometryQuery = useQuery({
    queryKey: ["project", projectId, "geometry", geometryId],
    queryFn: () => api<{ items: GeometryRow[] }>(`/projects/${projectId}/revisions/${geometryId}/geometry`),
    enabled: Boolean(geometryId),
  });

  if (isLoading && !project) return <LoadingBlock rows={6} />;
  if (error && !project) return <ErrorState error={error} onRetry={refetch} />;
  if (!project) return <LoadingBlock rows={6} />;

  const revisions = revisionsQuery.data?.items ?? project.revisions ?? [];
  const latest = revisions[0] ?? null;
  const canWrite = can("projects.write");
  const canSanction = can("reports.approve");
  const newTitle = !canWrite
    ? "You need the projects.write permission to create a revision."
    : latest?.sanctioned
      ? "The latest revision is sanctioned. Create a deviation check to record changes."
      : "Create the next revision, copying the latest geometry and plan values.";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Revisions</h2>
          <p className="mt-0.5 max-w-2xl text-sm text-ink-2">
            Each revision is a snapshot of the drawing and plan values. A new revision copies the previous one so you can adjust only what changed.
          </p>
        </div>
        <Button onClick={() => setNewOpen(true)} disabled={!canWrite || Boolean(latest?.sanctioned)} title={newTitle}>
          <Plus className="size-4" /> New revision
        </Button>
      </div>

      {revisionsQuery.isLoading ? (
        <LoadingBlock rows={5} />
      ) : revisionsQuery.error ? (
        <ErrorState error={revisionsQuery.error} onRetry={() => void revisionsQuery.refetch()} />
      ) : revisions.length === 0 ? (
        <EmptyState icon={<GitBranch className="size-6" />} title="No revisions" description="Create a revision to start tracking drawing changes." />
      ) : (
        <ol className="relative space-y-3 border-l border-line pl-5">
          {revisions.map((rev, index) => {
            const isLatest = index === 0;
            const creator = rev.createdBy ? team.get(rev.createdBy)?.name : null;
            const showGeometry = geometryId === rev.id;
            return (
              <li key={rev.id} className="relative">
                <span
                  className={cn(
                    "absolute -left-[27px] top-4 flex size-3.5 items-center justify-center rounded-full border-2 bg-paper",
                    rev.sanctioned ? "border-pass bg-pass" : isLatest ? "border-primary" : "border-line",
                  )}
                  aria-hidden="true"
                >
                  {rev.sanctioned && <Check className="size-2 text-white" strokeWidth={3} />}
                </span>
                <div className={cn("rounded-lg border bg-surface p-4", rev.sanctioned ? "border-pass/30" : isLatest ? "border-primary/40" : "border-line")}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-lg font-medium tabular-nums">R{rev.number}</span>
                      {isLatest && <span className="pill pill-info text-[10px]">Current</span>}
                      <span className={cn("pill", rev.sanctioned ? "pill-pass" : "pill-neutral")}>
                        {rev.sanctioned ? "Sanctioned" : "Working copy"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Button variant="ghost" size="sm" onClick={() => setGeometryId(showGeometry ? null : rev.id)} aria-expanded={showGeometry}>
                        <Layers className="size-3.5" /> Geometry
                      </Button>
                      {!rev.sanctioned && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSanctionTarget(rev)}
                          disabled={!canSanction}
                          title={!canSanction ? "You need the reports.approve permission to mark a revision sanctioned." : "Mark this revision as sanctioned"}
                        >
                          <ShieldCheck className="size-3.5" /> Mark sanctioned
                        </Button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 text-sm text-ink">{rev.note ?? "No revision note."}</p>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink-2">
                    <span>{formatDate(rev.createdAt)}</span>
                    <span>by {creator ?? (rev.createdBy ? "Team member" : "System")}</span>
                    <span className="label-mono">{rev.id.slice(0, 8)}</span>
                  </div>

                  {showGeometry && (
                    <div className="mt-3 rounded-md border border-line bg-paper p-3">
                      {geometryQuery.isLoading ? (
                        <LoadingBlock rows={2} />
                      ) : geometryQuery.error ? (
                        <ErrorState error={geometryQuery.error} onRetry={() => void geometryQuery.refetch()} />
                      ) : (geometryQuery.data?.items.length ?? 0) === 0 ? (
                        <p className="text-xs text-ink-2">No traced geometry on this revision. Upload a DXF or trace the plan on the drawings tab.</p>
                      ) : (
                        <GeometrySummary rows={geometryQuery.data!.items} />
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {latest?.sanctioned && (
        <p className="flex items-start gap-2 rounded-md border border-warn/30 bg-warn-wash px-3 py-2 text-xs">
          <Lock className="mt-0.5 size-3.5 shrink-0 text-warn" />
          <span>The latest revision is sanctioned and cannot be edited. Record as-built changes with a deviation check on the deviation tab.</span>
        </p>
      )}

      <RevisionDiff projectId={projectId} revisions={revisions} />

      {newOpen && latest && <NewRevisionDialog projectId={projectId} latest={latest} onClose={() => setNewOpen(false)} />}
      {sanctionTarget && <SanctionDialog projectId={projectId} revision={sanctionTarget} onClose={() => setSanctionTarget(null)} />}
    </div>
  );
}

function GeometrySummary({ rows }: { rows: GeometryRow[] }) {
  const byLayer = new Map<string, GeometryRow[]>();
  for (const row of rows) {
    const list = byLayer.get(row.layer) ?? [];
    list.push(row);
    byLayer.set(row.layer, list);
  }
  const plot = byLayer.get("plot")?.[0];
  const building = byLayer.get("building")?.[0];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {Array.from(byLayer.entries()).map(([layer, shapes]) => (
          <span key={layer} className="pill pill-neutral font-mono text-[11px]">
            {layer} · {shapes.length}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
        <div>
          <div className="text-ink-2">Plot outline</div>
          <div className="font-mono tabular-nums">{plot ? formatArea(polygonArea(plot.polygon)) : "—"}</div>
        </div>
        <div>
          <div className="text-ink-2">Ground footprint</div>
          <div className="font-mono tabular-nums">{building ? formatArea(polygonArea(building.polygon)) : "—"}</div>
        </div>
        <div>
          <div className="text-ink-2">Shapes</div>
          <div className="font-mono tabular-nums">{rows.length}</div>
        </div>
      </div>
    </div>
  );
}

function NewRevisionDialog({ projectId, latest, onClose }: { projectId: string; latest: Revision; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState("");
  const [clone, setClone] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      api<{ id: string; number: number }>(`/projects/${projectId}/revisions`, {
        method: "POST",
        body: { note: note.trim(), copyFromRevisionId: clone ? latest.id : undefined },
      }),
    onSuccess: (result) => {
      toast.success(`Revision R${result.number} created`);
      void queryClient.invalidateQueries({ queryKey: qk.projectTab(projectId, "revisions") });
      void queryClient.invalidateQueries({ queryKey: qk.project(projectId) });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  const submit = () => {
    if (note.trim().length < 3) {
      setError("Describe what changed in at least 3 characters.");
      return;
    }
    setError(null);
    mutation.mutate();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New revision R{latest.number + 1}</DialogTitle>
          <DialogDescription>
            Copies the geometry and measured values from R{latest.number} so you only adjust what changed.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="rev-note">What changed?</Label>
            <Textarea
              id="rev-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Rear setback increased to 3.5 m after the site survey."
            />
          </div>
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={clone} onCheckedChange={(value) => setClone(value === true)} className="mt-0.5" />
            <span>
              Copy geometry and plan values from R{latest.number}
              <span className="block text-[11px] text-ink-2">Uncheck to start with an empty revision.</span>
            </span>
          </label>
          {error && <p className="rounded-md bg-fail-wash px-3 py-2 text-xs text-fail" role="alert">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="size-4 animate-spin" />} Create revision
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SanctionDialog({ projectId, revision, onClose }: { projectId: string; revision: Revision; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => setConfirmed(false), []);

  const mutation = useMutation({
    mutationFn: () => api(`/projects/${projectId}/revisions/${revision.id}/sanction`, { method: "POST", body: {} }),
    onSuccess: () => {
      toast.success(`R${revision.number} marked sanctioned`);
      void queryClient.invalidateQueries({ queryKey: qk.projectTab(projectId, "revisions") });
      void queryClient.invalidateQueries({ queryKey: qk.project(projectId) });
      onClose();
    },
    onError: (error: Error) => toast.error("Could not mark the revision sanctioned", { description: error.message }),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mark R{revision.number} as sanctioned?</DialogTitle>
          <DialogDescription>
            A sanctioned revision becomes read-only. Later changes must be recorded as a new revision or a deviation check.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={confirmed} onCheckedChange={(value) => setConfirmed(value === true)} className="mt-0.5" />
            <span>I confirm the authority has sanctioned this revision.</span>
          </label>
          <p className="rounded-md bg-surface-2 px-3 py-2 text-[11px] text-ink-2">
            The sanction letter cannot be attached through the current API; only the sanctioned flag and date of change are recorded in activity.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => mutation.mutate()} disabled={!confirmed || mutation.isPending}>
            {mutation.isPending && <Loader2 className="size-4 animate-spin" />} Mark sanctioned
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
