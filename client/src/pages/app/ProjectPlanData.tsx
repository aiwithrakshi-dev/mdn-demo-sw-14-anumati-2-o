import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Info, Loader2, Lock, Pencil, RotateCcw, Ruler } from "lucide-react";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, ErrorState, LoadingBlock, SectionTitle } from "@/components/product/common";
import { useProject, useProjectId } from "@/components/project/useProject";
import { formatPlanValue, inputToStored, planInputSpec, planValueLabel, SOURCE_LABEL, SOURCE_TONE, storedToInput } from "@/components/project/helpers";
import type { PlanValue, PlanValuesPayload } from "@/components/project/types";

const GROUP_ORDER = ["Plot & road", "Building", "Setbacks", "Services & parking", "Other measurements"] as const;

const PRIORITY = [
  "plot_area_mm2", "plot_width_mm", "plot_depth_mm", "road_width_mm", "ground_footprint_mm2", "total_counted_area_mm2",
  "floors", "building_height_mm", "setback_front_mm", "setback_rear_mm", "setback_left_mm", "setback_right_mm",
  "parking_spaces", "rwh_capacity_l", "stair_width_mm", "units_count",
];

function groupFor(key: string): (typeof GROUP_ORDER)[number] {
  if (/^(plot_|road_|open_space|corner_plot)/.test(key)) return "Plot & road";
  if (key.startsWith("setback") || key === "rear_open_space_mm") return "Setbacks";
  if (key.includes("area") || key === "floors" || key.includes("height") || key === "units_count" || key.includes("floor_")) return "Building";
  if (/(parking|two_wheeler|rwh|sump|stair|fire|lift|ev_|solar|septic|sewage|ramp|slope|balcony|canopy|compound)/.test(key)) return "Services & parking";
  return "Other measurements";
}

export default function ProjectPlanData() {
  const projectId = useProjectId();
  const { project, isLoading, error, refetch } = useProject();
  const { can } = useAuth();
  const [revisionId, setRevisionId] = useState("");
  const [editing, setEditing] = useState<PlanValue | null>(null);

  useEffect(() => {
    if (!revisionId && project?.latestRevision) setRevisionId(project.latestRevision.id);
  }, [project, revisionId]);

  const planQuery = useQuery({
    queryKey: ["project", projectId, "plan-values", revisionId],
    queryFn: () => api<PlanValuesPayload>(`/projects/${projectId}/revisions/${revisionId}/plan-values`),
    enabled: Boolean(projectId && revisionId),
  });

  if (isLoading && !project) return <LoadingBlock rows={6} />;
  if (error && !project) return <ErrorState error={error} onRetry={refetch} />;
  if (!project) return <LoadingBlock rows={6} />;

  const revisions = project.revisions ?? [];
  const revision = revisions.find((r) => r.id === revisionId) ?? project.latestRevision;
  const items = planQuery.data?.items ?? [];
  const geometry = planQuery.data?.geometry ?? [];
  const canEdit = can("checks.run") && !revision?.sanctioned;

  const sorted = [...items].sort((a, b) => {
    const pa = PRIORITY.indexOf(a.key);
    const pb = PRIORITY.indexOf(b.key);
    if (pa !== -1 || pb !== -1) return (pa === -1 ? 999 : pa) - (pb === -1 ? 999 : pb);
    return a.key.localeCompare(b.key);
  });

  const groups = GROUP_ORDER.map((group) => ({ group, rows: sorted.filter((row) => groupFor(row.key) === group) })).filter((g) => g.rows.length > 0);
  const measured = items.filter((v) => v.source === "dxf" || v.source === "traced").length;
  const entered = items.filter((v) => v.source === "entered").length;
  const fromPdf = items.filter((v) => v.source === "pdf_text").length;
  const layers = Array.from(new Set(geometry.map((g) => g.layer)));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Plan data</h2>
          <p className="mt-0.5 max-w-2xl text-sm text-ink-2">
            The measured values the rule check reads. Values come from the DXF, traced shapes or manual entry; override one when the drawing does not reflect the site.
          </p>
        </div>
        <div className="flex items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor="plan-revision" className="text-xs text-ink-2">Revision</Label>
            <Select value={revisionId} onValueChange={setRevisionId}>
              <SelectTrigger id="plan-revision" className="w-44">
                <SelectValue placeholder="Choose revision" />
              </SelectTrigger>
              <SelectContent>
                {revisions.map((rev) => (
                  <SelectItem key={rev.id} value={rev.id}>
                    R{rev.number}{rev.sanctioned ? " · sanctioned" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {revision?.sanctioned && (
        <div className="flex items-start gap-2 rounded-md border border-warn/30 bg-warn-wash px-3 py-2 text-xs">
          <Lock className="mt-0.5 size-3.5 shrink-0 text-warn" />
          <span>Revision R{revision.number} is sanctioned and read-only. Create a new revision or a deviation check to record changes.</span>
        </div>
      )}
      {!can("checks.run") && (
        <div className="flex items-start gap-2 rounded-md border border-line bg-surface-2 px-3 py-2 text-xs text-ink-2">
          <Lock className="mt-0.5 size-3.5 shrink-0" />
          <span>You have read-only access. Editing measured values needs the checks.run permission.</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_20rem]">
        <section className="min-w-0 rounded-lg border border-line bg-surface" aria-labelledby="plan-table-heading">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <SectionTitle><span id="plan-table-heading">Measured values</span></SectionTitle>
            <div className="flex flex-wrap gap-1.5 text-[11px] text-ink-2">
              <span className="pill pill-neutral font-mono">{items.length} values</span>
              <span className="pill pill-info font-mono">{measured} measured</span>
              <span className="pill pill-warn font-mono">{entered} entered</span>
              {fromPdf > 0 && <span className="pill pill-neutral font-mono">{fromPdf} PDF text</span>}
            </div>
          </div>

          {planQuery.isLoading ? (
            <div className="p-4"><LoadingBlock rows={6} /></div>
          ) : planQuery.error ? (
            <div className="p-4"><ErrorState error={planQuery.error} onRetry={() => void planQuery.refetch()} /></div>
          ) : items.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={<Ruler className="size-6" />}
                title="No measured values yet"
                description="Upload a DXF on the drawings tab, trace the plot, or enter the key dimensions to start."
                action={<Button asChild variant="outline" size="sm"><Link to={`/app/projects/${projectId}/drawings`}>Open drawings</Link></Button>}
              />
            </div>
          ) : (
            <div className="overflow-x-auto [contain:layout] scroll-thin">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-ink-2">
                    <th scope="col" className="px-4 py-2 font-medium">Value</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Reading</th>
                    <th scope="col" className="px-4 py-2 font-medium">Source</th>
                    <th scope="col" className="hidden px-4 py-2 font-medium lg:table-cell">Updated</th>
                    <th scope="col" className="w-32 px-4 py-2 text-right font-medium"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map(({ group, rows }) => (
                    <GroupRows key={group} group={group} rows={rows} canEdit={canEdit} onEdit={setEditing} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <section className="rounded-lg border border-line bg-surface p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-2">Drawing geometry</h3>
            {layers.length === 0 ? (
              <p className="text-xs leading-relaxed text-ink-2">No traced geometry for this revision. Values may be entered manually or read from a PDF.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {layers.map((layer) => (
                  <span key={layer} className="pill pill-neutral font-mono text-[11px]">{layer}</span>
                ))}
              </div>
            )}
            <p className="mt-2 text-[11px] text-ink-2">{geometry.length} shapes stored for this revision.</p>
          </section>

          <section className="rounded-lg border border-line bg-surface p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-2">
              <Info className="size-3.5" /> How these values are used
            </h3>
            <p className="text-xs leading-relaxed text-ink-2">
              Every rule compares one of these values with a limit from the pinned rule pack. The most important:
            </p>
            <ul className="mt-2 space-y-1 text-xs text-ink">
              {[
                "Plot area, width and depth — FAR, coverage and setback tables",
                "Footprint and counted floor area — ground coverage and FAR",
                "Floors and building height — height limit by road width",
                "Front, rear, left and right setbacks — setback rules",
                "Parking spaces and stair width — parking and egress rules",
                "RWH capacity and road width — rainwater harvesting and access rules",
              ].map((line) => (
                <li key={line} className="flex gap-2"><span className="mt-1.5 size-1 shrink-0 rounded-full bg-primary" aria-hidden="true" />{line}</li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] leading-relaxed text-ink-2">
              Overridden values are marked <span className="pill pill-warn ml-0.5 text-[10px]">Entered</span> and are used the next time a check runs. Measurements from the drawing are marked <span className="pill pill-info ml-0.5 text-[10px]">DXF</span> or <span className="pill pill-pass ml-0.5 text-[10px]">Traced</span>.
            </p>
          </section>
        </aside>
      </div>

      {editing && revision && (
        <OverrideDialog
          projectId={projectId}
          revisionId={revision.id}
          value={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function GroupRows({ group, rows, canEdit, onEdit }: { group: string; rows: PlanValue[]; canEdit: boolean; onEdit: (v: PlanValue) => void }) {
  return (
    <>
      <tr className="border-b border-line bg-surface-2/60">
        <th scope="colgroup" colSpan={5} className="px-4 py-1.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-2">
          {group}
        </th>
      </tr>
      {rows.map((row) => (
        <tr key={row.id} className="border-b border-line/70 last:border-0">
          <td className="px-4 py-2.5">
            <div className="font-medium text-ink">{planValueLabel(row.key)}</div>
            <div className="label-mono text-[10px] text-ink-2">{row.key}</div>
          </td>
          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
            {formatPlanValue(row.value, row.unit)}
            <div className="text-[10px] text-ink-2">{row.unit}</div>
          </td>
          <td className="px-4 py-2.5">
            <span className={cn("pill", SOURCE_TONE[row.source] ?? "pill-neutral")}>{SOURCE_LABEL[row.source] ?? row.source}</span>
          </td>
          <td className="hidden px-4 py-2.5 text-xs text-ink-2 lg:table-cell">
            {row.updatedAt ? new Date(row.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"}
          </td>
          <td className="px-4 py-2.5 text-right">
            <div className="flex justify-end gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEdit(row)}
                disabled={!canEdit}
                title={!canEdit ? "This revision is read-only. Create a new revision to change values." : `Override ${planValueLabel(row.key)}`}
              >
                <Pencil className="size-3.5" /> Edit
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                disabled
                title="Reset is not available: re-upload the DXF to recompute measured values."
                aria-label={`Reset ${planValueLabel(row.key)} to measured`}
                className="text-ink-2"
              >
                <RotateCcw className="size-3.5" />
              </Button>
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}

function OverrideDialog({ projectId, revisionId, value, onClose }: { projectId: string; revisionId: string; value: PlanValue; onClose: () => void }) {
  const queryClient = useQueryClient();
  const spec = planInputSpec(value.unit);
  const [input, setInput] = useState(() => storedToInput(value.value, value.unit));
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (body: { key: string; value: number; unit: string }) =>
      api(`/projects/${projectId}/revisions/${revisionId}/plan-values`, { method: "PUT", body }),
    onSuccess: () => {
      toast.success(`${planValueLabel(value.key)} updated`);
      void queryClient.invalidateQueries({ queryKey: ["project", projectId, "plan-values", revisionId] });
      void queryClient.invalidateQueries({ queryKey: qk.project(projectId) });
      onClose();
    },
    onError: (err: Error) => toast.error("Could not save the override", { description: err.message }),
  });

  const submit = () => {
    const stored = inputToStored(input, value.unit);
    if (stored === null) {
      setError("Enter a number.");
      return;
    }
    if (stored < 0) {
      setError("The value cannot be negative.");
      return;
    }
    setError(null);
    mutation.mutate({ key: value.key, value: stored, unit: value.unit });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Override {planValueLabel(value.key)}</DialogTitle>
          <DialogDescription>
            Current reading: <span className="font-mono">{formatPlanValue(value.value, value.unit)}</span> from{" "}
            {SOURCE_LABEL[value.source] ?? value.source}. The override is used the next time a check runs.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="override-value">{spec.label}</Label>
            <Input
              id="override-value"
              type="number"
              step={spec.step}
              min={0}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-invalid={Boolean(error)}
            />
            {error ? (
              <p className="text-xs text-fail">{error}</p>
            ) : (
              <p className="text-[11px] text-ink-2">Stored as {inputToStored(input, value.unit) ?? "—"} {value.unit}.</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="override-note">Reason for the override</Label>
            <Textarea
              id="override-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Measured on site; DXF layer was drawn to the old survey sketch."
            />
            <p className="text-[11px] text-ink-2">The reason is not stored with the value by this API version; the change itself is logged in activity.</p>
          </div>
          <p className="rounded-md bg-surface-2 px-3 py-2 text-[11px] text-ink-2">
            Overriding a value does not change the drawing. Re-upload the DXF if the drawing itself is wrong.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="size-4 animate-spin" />} Save override
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
