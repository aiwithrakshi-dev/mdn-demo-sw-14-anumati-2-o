import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Box, CheckCircle2, Info, Loader2, MousePointer2, RotateCcw, TriangleAlert, XCircle } from "lucide-react";
import { api, qk } from "@/lib/api";
import { formatArea, formatLength, formatPercent, formatRatio } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { EmptyState, ErrorState, LoadingBlock, PageHeader, SampleBanner } from "@/components/product/common";
import type { EnvelopeData, ProjectSummary } from "@/components/drawings/types";
import { complianceHints, computeEnvelopeMetrics } from "@/components/envelope/metrics";
import { supportsWebGL } from "@/components/envelope/webgl";

const EnvelopeScene = lazy(() => import("@/components/envelope/EnvelopeScene"));

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "fail" }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-3">
      <div className="text-[11px] font-medium uppercase tracking-wider text-ink-2">{label}</div>
      <div className={`mt-1 font-mono text-xl font-medium tabular-nums ${tone === "fail" ? "text-fail" : "text-ink"}`}>{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-ink-2">{hint}</div>}
    </div>
  );
}

function ToggleRow({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
      <Label htmlFor={id} className="text-xs text-ink-2">
        {label}
      </Label>
    </div>
  );
}

function LegendItem({ swatch, label }: { swatch: React.ReactNode; label: string }) {
  return (
    <li className="flex items-center gap-2 text-[11px] text-ink-2">
      <span className="flex w-5 shrink-0 justify-center">{swatch}</span>
      {label}
    </li>
  );
}

export default function ProjectEnvelope() {
  const { projectId = "" } = useParams();
  const [showSetbacks, setShowSetbacks] = useState(true);
  const [showFloors, setShowFloors] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [explode, setExplode] = useState(0);
  const [exaggerate, setExaggerate] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [webgl] = useState(() => supportsWebGL());

  const project = useQuery({
    queryKey: qk.project(projectId),
    queryFn: () => api<ProjectSummary>(`/projects/${projectId}`),
    enabled: Boolean(projectId),
  });

  const envelope = useQuery({
    queryKey: qk.projectTab(projectId, "envelope"),
    queryFn: () => api<EnvelopeData>(`/projects/${projectId}/envelope`),
    enabled: Boolean(projectId),
  });

  const data = envelope.data;
  const metrics = useMemo(() => (data ? computeEnvelopeMetrics(data, project.data?.roadWidthMm ?? 0) : null), [data, project.data?.roadWidthMm]);
  const hints = useMemo(() => (data && metrics ? complianceHints(data, metrics) : []), [data, metrics]);
  const hasGeometry = Boolean(data && ((data.plot?.length ?? 0) >= 3 || (data.building?.length ?? 0) >= 3 || data.floors.length > 0));
  const notFound = (envelope.error as { status?: number } | null)?.status === 404;
  const heightOver = Boolean(data && data.heightAllowed > 0 && data.height > data.heightAllowed + 10);

  return (
    <div>
      <PageHeader
        title="Envelope"
        eyebrow={project.data?.name ?? "Project"}
        description="A three-dimensional reading of the measured plot, the setbacks and the floor-wise massing. Orbit the model to check how the building sits inside its buildable envelope."
        actions={
          data ? (
            <Button size="sm" variant="outline" onClick={() => setResetSignal((value) => value + 1)} disabled={!webgl}>
              <RotateCcw className="size-4" /> Reset camera
            </Button>
          ) : null
        }
      />

      {envelope.isLoading ? (
        <LoadingBlock rows={6} />
      ) : envelope.isError ? (
        notFound ? (
          <EmptyState
            icon={<Box className="size-8" />}
            title="No measured geometry yet"
            description="The envelope is built from the plot and building outlines on the latest revision. Upload a DXF drawing or trace the plot boundary in the viewer first."
            action={
              <Button asChild>
                <Link to={`/app/projects/${projectId}/drawings`}>Go to drawings</Link>
              </Button>
            }
          />
        ) : (
          <ErrorState error={envelope.error} onRetry={() => void envelope.refetch()} />
        )
      ) : !hasGeometry || !data || !metrics ? (
        <EmptyState
          icon={<Box className="size-8" />}
          title="No plot outline to model"
          description="The latest revision has no plot or building geometry. Upload a DXF with closed PLOT and BUILDING layers, or trace the plot boundary in the drawing viewer."
          action={
            <Button asChild>
              <Link to={`/app/projects/${projectId}/drawings`}>Go to drawings</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-7">
            <Stat label="Plot area" value={formatArea(metrics.plotAreaMm2)} />
            <Stat label="Footprint" value={formatArea(metrics.footprintMm2)} />
            <Stat label="Coverage" value={metrics.coveragePct !== null ? formatPercent(metrics.coveragePct) : "—"} />
            <Stat label="FAR" value={formatRatio(metrics.far)} hint={metrics.far !== null ? "Floor area / plot area" : undefined} />
            <Stat label="Floors" value={String(metrics.floors)} hint="Above ground" />
            <Stat
              label="Height"
              value={formatLength(metrics.heightMm)}
              hint={metrics.heightAllowedMm ? `Limit ${formatLength(metrics.heightAllowedMm)}` : undefined}
              tone={heightOver ? "fail" : undefined}
            />
            <Stat label="Road width" value={formatLength(metrics.roadWidthMm)} hint="Front side" />
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <section className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface" aria-label="Envelope model">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-3 py-2">
                <ToggleRow id="env-setbacks" label="Setback lines" checked={showSetbacks} onCheckedChange={setShowSetbacks} />
                <ToggleRow id="env-floors" label="Floors" checked={showFloors} onCheckedChange={setShowFloors} />
                <ToggleRow id="env-labels" label="Labels" checked={showLabels} onCheckedChange={setShowLabels} />
                <ToggleRow id="env-exaggerate" label="Height ×1.6" checked={exaggerate} onCheckedChange={setExaggerate} />
                <div className="flex min-w-[160px] flex-1 items-center gap-2">
                  <Label htmlFor="env-explode" className="whitespace-nowrap text-xs text-ink-2">
                    Explode
                  </Label>
                  <Slider
                    id="env-explode"
                    value={[explode]}
                    min={0}
                    max={4}
                    step={0.25}
                    onValueChange={(value) => setExplode(value[0] ?? 0)}
                    aria-label="Vertical gap between floors in metres"
                    className="flex-1"
                  />
                  <span className="w-12 text-right font-mono text-xs tabular-nums text-ink-2">{explode.toFixed(2)} m</span>
                </div>
              </div>

              <div className="relative h-[52vh] min-h-[380px] bg-paper lg:h-[620px]">
                {webgl ? (
                  <Suspense
                    fallback={
                      <div className="flex h-full items-center justify-center">
                        <Loader2 className="size-5 animate-spin text-ink-2" aria-label="Loading the 3D scene" />
                      </div>
                    }
                  >
                    <EnvelopeScene
                      data={data}
                      roadWidthMm={metrics.roadWidthMm || 9000}
                      showSetbacks={showSetbacks}
                      showFloors={showFloors}
                      showLabels={showLabels}
                      explode={explode}
                      exaggerate={exaggerate}
                      resetSignal={resetSignal}
                    />
                  </Suspense>
                ) : (
                  <div role="status" className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
                    <TriangleAlert className="size-6 text-warn" aria-hidden="true" />
                    <p className="text-sm font-medium text-ink">The 3D view needs WebGL</p>
                    <p className="max-w-sm text-xs leading-relaxed text-ink-2">
                      This browser could not start WebGL, so the model cannot be drawn. The figures above still come from the measured geometry — enable
                      hardware acceleration or try another browser to orbit the envelope.
                    </p>
                  </div>
                )}
                {webgl && (
                  <p className="pointer-events-none absolute bottom-2 right-3 flex items-center gap-1.5 rounded bg-surface/90 px-2 py-1 text-[10px] text-ink-2">
                    <MousePointer2 className="size-3" /> Drag to orbit · scroll to zoom · right-drag to pan
                  </p>
                )}
              </div>
            </section>

            <aside className="space-y-3">
              <section className="rounded-lg border border-line bg-surface p-4">
                <h2 className="mb-2 text-sm font-semibold text-ink">Compliance hints</h2>
                <ul className="space-y-2.5">
                  {hints.map((hint) => (
                    <li key={hint.key} className="flex gap-2">
                      {hint.status === "pass" ? (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-pass" aria-label="Within limit" />
                      ) : hint.status === "fail" ? (
                        <XCircle className="mt-0.5 size-4 shrink-0 text-fail" aria-label="Over the limit" />
                      ) : (
                        <Info className="mt-0.5 size-4 shrink-0 text-ink-2" aria-label="Information" />
                      )}
                      <div>
                        <div className="text-xs font-medium text-ink">{hint.label}</div>
                        <p className="text-[11px] leading-snug text-ink-2">{hint.detail}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-lg border border-line bg-surface p-4">
                <h2 className="mb-2 text-sm font-semibold text-ink">Legend</h2>
                <ul className="space-y-1.5">
                  <LegendItem swatch={<span className="h-px w-5 bg-ink" />} label="Plot boundary" />
                  <LegendItem swatch={<span className="h-0 w-5 border-t border-dashed border-primary" />} label="Buildable envelope after setbacks" />
                  <LegendItem swatch={<span className="h-2.5 w-4 rounded-sm bg-primary/35 ring-1 ring-primary" />} label="Floor massing (one prism per floor)" />
                  <LegendItem swatch={<span className="h-0 w-5 border-t border-dashed border-warn" />} label="Setback dimension" />
                  <LegendItem swatch={<span className="h-2 w-5 rounded-sm bg-[#cfcabd]" />} label="Road (front side)" />
                  <LegendItem swatch={<span className="h-2.5 w-4 rounded-sm bg-primary/20 ring-1 ring-fail" />} label="Floor with a failing finding" />
                </ul>
              </section>

              <SampleBanner>Illustrative envelope from measured values — verify against drawings.</SampleBanner>

              <section className="rounded-lg border border-line bg-surface p-4 text-[11px] leading-relaxed text-ink-2">
                <h2 className="mb-1.5 text-sm font-semibold text-ink">How this is built</h2>
                <p>
                  The plot and building outlines come from the latest revision&apos;s geometry; setbacks and the height limit come from the pinned rule
                  pack for a {formatLength(metrics.roadWidthMm)} road. Floors are stacked from the ground-floor footprint and each upper floor polygon.
                </p>
                <p className="mt-2">
                  North points to the top of the plan. The road strip is drawn on the front (lowest y) edge, which is also the direction setbacks are
                  measured from.
                </p>
              </section>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}
