import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import { toast } from "sonner";
import {
  Crosshair, Focus, Hand, Keyboard, Loader2, Maximize, Minus, MousePointer2, Plus, Ruler, Trash2, Undo2,
} from "lucide-react";
import type { Point } from "@shared/constants";
import { api, qk } from "@/lib/api";
import { formatArea, formatDate, formatLength } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Kbd } from "@/components/ui/kbd";
import { Spinner } from "@/components/product/common";
import CanvasViewport, { type CanvasViewportHandle } from "./CanvasViewport";
import { PdfPageImage, usePdfPageImage } from "./PdfPageCanvas";
import { distance, polygonArea, polygonBounds, polygonPath, polygonPerimeter } from "./geometry";
import { drawingFileUrl, openPdfDocument } from "./pdf";
import { calibrationFromDrawing, saveCalibration } from "./storage";
import type { Calibration, DrawingDetail, DrawingRow, GeometryRow, PlanValueRow, ProjectSummary } from "./types";
import { layerLabel } from "./types";

type Mode = "pan" | "calibrate" | "trace";

const LAYER_STROKE: Record<string, string> = {
  plot: "var(--ink)",
  building: "var(--primary)",
  floor_1: "var(--primary)",
  floor_2: "var(--primary)",
  floor_3: "var(--primary)",
  floor_4: "var(--primary)",
  parking: "var(--warn)",
  open_space: "var(--pass)",
  section: "var(--ink-2)",
};

const LAYER_FILL: Record<string, string> = {
  building: "var(--primary)",
  floor_1: "var(--primary)",
  floor_2: "var(--primary)",
  floor_3: "var(--primary)",
  floor_4: "var(--primary)",
  parking: "var(--warn)",
  open_space: "var(--pass)",
};

type DxfContent = {
  width: number;
  height: number;
  /** Millimetres per content unit, assuming the DXF geometry is in millimetres. */
  mmPerUnit: number;
  toContent: (p: Point) => Point;
  toModel: (p: Point) => Point;
};

function buildDxfContent(rows: GeometryRow[]): DxfContent | null {
  const points = rows.flatMap((r) => r.polygon);
  if (points.length < 3) return null;
  const b = polygonBounds(points);
  const maxDim = Math.max(b.width, b.height, 1);
  const pad = maxDim * 0.04;
  const minX = b.minX - pad;
  const maxY = b.maxY + pad;
  // Map the longest side to roughly 1600 content units so the drawing fits a
  // normal viewport at a comfortable zoom whatever units the DXF uses.
  const scale = 1600 / maxDim;
  const width = (b.width + pad * 2) * scale;
  const height = (b.height + pad * 2) * scale;
  return {
    width,
    height,
    mmPerUnit: 1 / scale,
    toContent: (p) => ({ x: (p.x - minX) * scale, y: (maxY - p.y) * scale }),
    toModel: (p) => ({ x: minX + p.x / scale, y: maxY - p.y / scale }),
  };
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line/60 py-1.5 last:border-0">
      <dt className="text-xs text-ink-2">{label}</dt>
      <dd className="font-mono text-sm tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function Card({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-surface p-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="label-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-2">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function DrawingWorkspace({
  projectId,
  project,
  drawing,
}: {
  projectId: string;
  project?: ProjectSummary;
  drawing: DrawingRow;
}) {
  const queryClient = useQueryClient();
  const viewportRef = useRef<CanvasViewportHandle>(null);

  const [mode, setMode] = useState<Mode>("pan");
  const [zoom, setZoom] = useState(1);
  const [calibration, setCalibration] = useState<Calibration | null>(() =>
    calibrationFromDrawing(projectId, drawing.id, drawing.scaleCalibration),
  );
  const [calPoints, setCalPoints] = useState<Point[]>([]);
  const [calDialogOpen, setCalDialogOpen] = useState(false);
  const [realLength, setRealLength] = useState("");
  const [calError, setCalError] = useState<string | null>(null);
  const [trace, setTrace] = useState<Point[]>([]);
  const [traceClosed, setTraceClosed] = useState(false);
  const [page, setPage] = useState(Math.max(1, drawing.page || 1));
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfLoading, setPdfLoading] = useState(drawing.kind === "pdf");
  const [fileError, setFileError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const detail = useQuery({
    queryKey: qk.drawing(projectId, drawing.id),
    queryFn: () => api<DrawingDetail>(`/projects/${projectId}/drawings/${drawing.id}`),
    enabled: drawing.kind === "dxf",
  });

  const planValues = useQuery({
    queryKey: ["project", projectId, "plan-values", drawing.revisionId],
    queryFn: () => api<{ items: PlanValueRow[] }>(`/projects/${projectId}/revisions/${drawing.revisionId}/plan-values`),
  });

  const geometry = detail.data?.geometry ?? [];
  const dxfContent = useMemo(() => (drawing.kind === "dxf" ? buildDxfContent(geometry) : null), [drawing.kind, geometry]);
  const pdfPage = usePdfPageImage(pdfDoc, page);
  const content = drawing.kind === "pdf" ? pdfPage.size : dxfContent ? { width: dxfContent.width, height: dxfContent.height } : null;

  // Load the PDF document (bytes are fetched as a blob so the signed-URL redirect works).
  useEffect(() => {
    if (drawing.kind !== "pdf") return;
    let cancelled = false;
    let task: PDFDocumentLoadingTask | null = null;
    setPdfLoading(true);
    setFileError(null);
    setPdfDoc(null);
    openPdfDocument(projectId, drawing.id)
      .then(async (loadingTask) => {
        task = loadingTask;
        const doc = await loadingTask.promise;
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }
        setPdfDoc(doc);
        setPage((p) => Math.min(Math.max(1, p), doc.numPages));
      })
      .catch((error: unknown) => {
        if (!cancelled) setFileError(error instanceof Error ? error.message : "The PDF could not be opened.");
      })
      .finally(() => {
        if (!cancelled) setPdfLoading(false);
      });
    return () => {
      cancelled = true;
      if (task) void task.destroy();
    };
  }, [drawing.kind, drawing.id, projectId, reloadKey]);

  const mmPerUnit = calibration?.mmPerUnit ?? dxfContent?.mmPerUnit ?? null;
  const traceAreaMm2 = mmPerUnit && trace.length >= 3 ? polygonArea(trace) * mmPerUnit * mmPerUnit : null;
  const tracePerimeterMm = mmPerUnit && trace.length >= 2 ? polygonPerimeter(trace) * mmPerUnit : null;

  const saveTransform = useMemo(() => {
    if (dxfContent) return { toModel: dxfContent.toModel, scale: 1 };
    return { toModel: (p: Point) => p, scale: mmPerUnit ?? 1 };
  }, [dxfContent, mmPerUnit]);

  const revisionNumber = project?.revisions?.find((r) => r.id === drawing.revisionId)?.number
    ?? (project?.latestRevision?.id === drawing.revisionId ? project?.latestRevision?.number : undefined);

  const planMap = useMemo(() => {
    const map: Record<string, PlanValueRow> = {};
    for (const row of planValues.data?.items ?? []) map[row.key] = row;
    return map;
  }, [planValues.data]);

  const savePlot = useMutation({
    mutationFn: async () => {
      if (!mmPerUnit) throw new Error("Calibrate the drawing scale before saving a traced boundary.");
      if (trace.length < 3) throw new Error("Place at least three corners before saving.");
      const polygon = trace.map(saveTransform.toModel).map((p) => ({ x: p.x, y: p.y }));
      return api(`/projects/${projectId}/revisions/${drawing.revisionId}/geometry`, {
        method: "PUT",
        body: { layer: "plot", polygon, scale: saveTransform.scale },
      });
    },
    onSuccess: () => {
      toast.success("Plot boundary saved", {
        description: "Plan values were recomputed from the traced plot and the existing building outline.",
      });
      void queryClient.invalidateQueries({ queryKey: qk.drawing(projectId, drawing.id) });
      void queryClient.invalidateQueries({ queryKey: qk.project(projectId) });
      void queryClient.invalidateQueries({ queryKey: ["project", projectId, "plan-values", drawing.revisionId] });
      setTraceClosed(true);
      setMode("pan");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "The boundary could not be saved.");
    },
  });

  const handlePointer = (point: Point) => {
    if (mode === "calibrate") {
      if (calPoints.length === 0) {
        setCalPoints([point]);
      } else {
        const first = calPoints[0];
        setCalPoints([first, point]);
        setCalError(null);
        setRealLength("");
        setCalDialogOpen(true);
      }
      return;
    }
    if (mode === "trace") {
      if (traceClosed) return;
      if (trace.length >= 3 && distance(point, trace[0]) * zoom < 12) {
        setTraceClosed(true);
        setMode("pan");
        return;
      }
      setTrace((points) => [...points, point]);
    }
  };

  const applyCalibration = () => {
    const mm = Number(realLength);
    if (calPoints.length !== 2) return;
    const measured = distance(calPoints[0], calPoints[1]);
    if (!(mm > 0)) {
      setCalError("Enter a length greater than zero.");
      return;
    }
    if (measured < 1) {
      setCalError("The two points are too close together. Pick a longer known dimension.");
      return;
    }
    const next: Calibration = {
      points: [calPoints[0], calPoints[1]],
      realMm: mm,
      mmPerUnit: mm / measured,
      savedAt: new Date().toISOString(),
    };
    setCalibration(next);
    saveCalibration(projectId, drawing.id, next);
    setCalDialogOpen(false);
    setCalPoints([]);
    setMode("pan");
    toast.success("Scale calibrated", { description: `1 drawing unit = ${next.mmPerUnit.toFixed(2)} mm.` });
  };

  const clearCalibration = () => {
    setCalibration(null);
    saveCalibration(projectId, drawing.id, null);
    setCalPoints([]);
    toast("Calibration removed", { description: "Measurements will be shown in drawing units until you calibrate again." });
  };

  const clearTrace = () => {
    setTrace([]);
    setTraceClosed(false);
    setMode("pan");
  };

  // Keyboard shortcuts, ignored while typing in a field.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) return;
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        viewportRef.current?.zoomIn();
      } else if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        viewportRef.current?.zoomOut();
      } else if (event.key === "0") {
        event.preventDefault();
        viewportRef.current?.fit();
      } else if (event.key === "Escape") {
        if (calPoints.length) {
          setCalPoints([]);
          setCalDialogOpen(false);
          setMode("pan");
        } else if (mode === "trace") {
          setTrace([]);
          setTraceClosed(false);
          setMode("pan");
        } else {
          setMode("pan");
        }
      } else if (event.key === "Enter" && mode === "trace" && trace.length >= 3) {
        setTraceClosed(true);
        setMode("pan");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, calPoints.length, trace.length]);

  const markerRadius = 5 / Math.max(zoom, 0.001);

  const overlay = (
    <g>
      {dxfContent &&
        geometry.map((row) => (
          <path
            key={row.id}
            d={polygonPath(row.polygon.map(dxfContent.toContent))}
            fill={LAYER_FILL[row.layer] ?? "none"}
            fillOpacity={row.layer === "plot" ? 0 : 0.07}
            stroke={LAYER_STROKE[row.layer] ?? "var(--ink-2)"}
            strokeWidth={row.source === "traced" ? 2 : 1.3}
            strokeDasharray={row.source === "traced" ? "6 4" : undefined}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      {calibration && (
        <g>
          <line
            x1={calibration.points[0].x}
            y1={calibration.points[0].y}
            x2={calibration.points[1].x}
            y2={calibration.points[1].y}
            stroke="var(--warn)"
            strokeWidth={1.5}
            strokeDasharray="6 4"
            vectorEffect="non-scaling-stroke"
          />
          <circle cx={calibration.points[0].x} cy={calibration.points[0].y} r={markerRadius} fill="var(--warn)" />
          <circle cx={calibration.points[1].x} cy={calibration.points[1].y} r={markerRadius} fill="var(--warn)" />
        </g>
      )}
      {calPoints.map((p, i) => (
        <circle key={`cal-${i}`} cx={p.x} cy={p.y} r={markerRadius * 1.2} fill="var(--surface)" stroke="var(--warn)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      ))}
      {calPoints.length === 2 && (
        <line
          x1={calPoints[0].x}
          y1={calPoints[0].y}
          x2={calPoints[1].x}
          y2={calPoints[1].y}
          stroke="var(--warn)"
          strokeWidth={1.5}
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {trace.length > 0 && (
        <g>
          <path
            d={polygonPath(trace, trace.length >= 3)}
            fill={trace.length >= 3 ? "var(--primary-wash)" : "none"}
            fillOpacity={0.55}
            stroke="var(--primary)"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
          {trace.map((p, i) => (
            <circle
              key={`trace-${i}`}
              cx={p.x}
              cy={p.y}
              r={i === 0 ? markerRadius * 1.5 : markerRadius}
              fill={i === 0 ? "var(--primary)" : "var(--surface)"}
              stroke="var(--primary)"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
      )}
    </g>
  );

  const canvasCursor = mode === "pan" ? "grab" : "crosshair";

  const canvasEmpty = pdfLoading || (drawing.kind === "dxf" && detail.isLoading) ? (
    <Spinner label="Opening the drawing…" />
  ) : fileError || pdfPage.error ? (
    <div className="max-w-md text-center">
      <p className="text-sm font-medium text-ink">The drawing could not be opened</p>
      <p className="mt-1 text-xs text-ink-2">{fileError ?? pdfPage.error}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <Button size="sm" variant="outline" onClick={() => setReloadKey((k) => k + 1)}>
          Try again
        </Button>
        <Button size="sm" variant="outline" asChild>
          <a href={drawingFileUrl(projectId, drawing.id)} target="_blank" rel="noopener noreferrer">
            Open file
          </a>
        </Button>
      </div>
    </div>
  ) : detail.isError ? (
    <div className="max-w-md text-center text-sm text-ink-2">
      <p className="font-medium text-ink">The parsed geometry could not be loaded</p>
      <p className="mt-1 text-xs">{detail.error instanceof Error ? detail.error.message : "Try again in a moment."}</p>
      <Button size="sm" variant="outline" className="mt-3" onClick={() => void detail.refetch()}>
        Try again
      </Button>
    </div>
  ) : (
    <div className="max-w-md text-center text-sm text-ink-2">
      <p className="font-medium text-ink">No outlines to display</p>
      <p className="mt-1 text-xs">
        This DXF has no closed shapes on a recognised layer. Name the plot layer PLOT or BOUNDARY and the footprint layer BUILDING or GF, then upload
        it again.
      </p>
    </div>
  );

  const zoomPct = Math.round(zoom * 100);

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface" aria-label="Drawing viewer">
        <div className="flex items-center gap-1 overflow-x-auto border-b border-line px-2 py-1.5 scroll-thin">
          <div className="flex shrink-0 items-center rounded-md border border-line p-0.5" role="group" aria-label="Pointer mode">
            <Button size="sm" variant={mode === "pan" ? "default" : "ghost"} className="h-7 px-2" aria-pressed={mode === "pan"} onClick={() => setMode("pan")}>
              <Hand className="size-3.5" /> Pan
            </Button>
            <Button
              size="sm"
              variant={mode === "calibrate" ? "default" : "ghost"}
              className="h-7 px-2"
              aria-pressed={mode === "calibrate"}
              onClick={() => {
                setMode("calibrate");
                setCalPoints([]);
              }}
            >
              <Ruler className="size-3.5" /> Scale
            </Button>
            <Button
              size="sm"
              variant={mode === "trace" ? "default" : "ghost"}
              className="h-7 px-2"
              aria-pressed={mode === "trace"}
              onClick={() => {
                setMode("trace");
                setTraceClosed(false);
              }}
            >
              <Crosshair className="size-3.5" /> Trace plot
            </Button>
          </div>

          <div className="mx-1 h-6 w-px shrink-0 bg-line" />

          <div className="flex shrink-0 items-center gap-0.5">
            <Button size="icon-sm" variant="ghost" aria-label="Zoom out" title="Zoom out (-)" onClick={() => viewportRef.current?.zoomOut()}>
              <Minus className="size-4" />
            </Button>
            <span className="w-12 text-center font-mono text-xs tabular-nums text-ink-2" aria-live="polite">
              {zoomPct}%
            </span>
            <Button size="icon-sm" variant="ghost" aria-label="Zoom in" title="Zoom in (+)" onClick={() => viewportRef.current?.zoomIn()}>
              <Plus className="size-4" />
            </Button>
            <Button size="sm" variant="ghost" className="h-7 px-2" title="Fit drawing to view (0)" onClick={() => viewportRef.current?.fit()}>
              <Focus className="size-3.5" /> Fit
            </Button>
            <Button size="sm" variant="ghost" className="h-7 px-2" title="Actual size" onClick={() => viewportRef.current?.reset100()}>
              <Maximize className="size-3.5" /> 100%
            </Button>
          </div>

          {drawing.kind === "pdf" && pdfDoc && pdfDoc.numPages > 1 && (
            <>
              <div className="mx-1 h-6 w-px shrink-0 bg-line" />
              <div className="flex shrink-0 items-center gap-1">
                <Button size="icon-sm" variant="ghost" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  <Undo2 className="size-4" />
                </Button>
                <span className="font-mono text-xs text-ink-2">
                  {page} / {pdfDoc.numPages}
                </span>
                <Button size="icon-sm" variant="ghost" aria-label="Next page" disabled={page >= pdfDoc.numPages} onClick={() => setPage((p) => Math.min(pdfDoc.numPages, p + 1))}>
                  <Undo2 className="size-4 rotate-180" />
                </Button>
              </div>
            </>
          )}

          <div className="ml-auto flex shrink-0 items-center gap-1 pl-2">
            <Button size="icon-sm" variant="ghost" aria-label="Keyboard shortcuts" title="Keyboard shortcuts" onClick={() => setShortcutsOpen(true)}>
              <Keyboard className="size-4" />
            </Button>
          </div>
        </div>

        {drawing.status === "error" && (
          <div role="alert" className="border-b border-fail/30 bg-fail-wash px-3 py-2 text-xs text-fail">
            This drawing failed to process: {drawing.error ?? "the server could not read the file."}
          </div>
        )}

        <div className="relative h-[52vh] min-h-[340px] lg:h-[calc(100dvh-21rem)] lg:min-h-[460px]">
          <CanvasViewport
            ref={viewportRef}
            content={content}
            panEnabled={mode === "pan"}
            cursor={canvasCursor}
            onContentPointer={handlePointer}
            onZoomChange={setZoom}
            emptyState={canvasEmpty}
            label={`${drawing.fileName} drawing canvas`}
            overlay={overlay}
          >
            {drawing.kind === "pdf" && pdfPage.image && pdfPage.size ? (
              <PdfPageImage src={pdfPage.image} width={pdfPage.size.width} height={pdfPage.size.height} />
            ) : null}
            {drawing.kind === "dxf" && dxfContent ? (
              <svg
                width={dxfContent.width}
                height={dxfContent.height}
                viewBox={`0 0 ${dxfContent.width} ${dxfContent.height}`}
                className="absolute inset-0 h-full w-full bg-white"
                aria-hidden="true"
              >
                <rect width={dxfContent.width} height={dxfContent.height} fill="#ffffff" />
                {geometry.map((row) => (
                  <path
                    key={row.id}
                    d={polygonPath(row.polygon.map(dxfContent.toContent))}
                    fill={LAYER_FILL[row.layer] ?? "none"}
                    fillOpacity={row.layer === "plot" ? 0 : 0.07}
                    stroke={LAYER_STROKE[row.layer] ?? "#5c5a53"}
                    strokeWidth={1.3}
                    strokeDasharray={row.source === "traced" ? "6 4" : undefined}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>
            ) : null}
          </CanvasViewport>

          {mode === "trace" && (
            <div className="pointer-events-none absolute left-3 top-3 rounded-md border border-primary/30 bg-surface/95 px-2.5 py-1.5 text-xs text-ink shadow-1">
              Click each plot corner. {trace.length} point{trace.length === 1 ? "" : "s"}
              {trace.length >= 3 ? " · click the first point or press Enter to close" : ""}
            </div>
          )}
          {mode === "calibrate" && (
            <div className="pointer-events-none absolute left-3 top-3 rounded-md border border-warn/30 bg-surface/95 px-2.5 py-1.5 text-xs text-ink shadow-1">
              {calPoints.length === 0 ? "Click the first end of a known dimension." : "Click the second end."}
            </div>
          )}

          {drawing.kind === "dxf" && geometry.length > 0 && (
            <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-2 rounded-md border border-line bg-surface/95 px-2.5 py-1.5 shadow-1">
              {[...new Set(geometry.map((g) => g.layer))].slice(0, 5).map((layer) => (
                <span key={layer} className="flex items-center gap-1 text-[10px] text-ink-2">
                  <span className="size-2 rounded-full" style={{ background: LAYER_STROKE[layer] ?? "var(--ink-2)" }} />
                  {layerLabel(layer)}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      <aside className="flex flex-col gap-3 lg:max-h-[calc(100dvh-13rem)] lg:overflow-y-auto lg:pr-1 scroll-thin" aria-label="Drawing inspector">
        <Card
          title="Sheet"
          action={
            <span className={cn("pill", drawing.status === "ready" ? "pill-pass" : drawing.status === "error" ? "pill-fail" : "pill-warn")}>
              {drawing.status}
            </span>
          }
        >
          <dl>
            <MetricRow label="File" value={drawing.fileName.length > 26 ? `${drawing.fileName.slice(0, 24)}…` : drawing.fileName} />
            <MetricRow label="Format" value={drawing.kind.toUpperCase()} />
            <MetricRow label="Revision" value={revisionNumber ? `Rev ${revisionNumber}` : "—"} />
            {drawing.kind === "pdf" ? (
              <MetricRow label="Pages" value={pdfDoc ? String(pdfDoc.numPages) : "—"} />
            ) : (
              <MetricRow label="Outlines" value={detail.isLoading ? "…" : String(geometry.length)} />
            )}
            <MetricRow label="Uploaded" value={formatDate(drawing.createdAt)} />
            <MetricRow label="Project" value={project?.name ?? "—"} />
          </dl>
          <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-snug text-ink-2">
            <MousePointer2 className="mt-0.5 size-3 shrink-0" />
            {drawing.kind === "pdf"
              ? "Overlays on PDF sheets use screen coordinates. Calibrate the scale before tracing."
              : "DXF outlines come from the server's parsed geometry and share the drawing's coordinates."}
          </p>
        </Card>

        <Card
          title="Scale calibration"
          action={
            calibration ? (
              <span className="pill pill-pass">Calibrated</span>
            ) : drawing.kind === "dxf" ? (
              <span className="pill pill-info">From DXF units</span>
            ) : (
              <span className="pill pill-warn">Not calibrated</span>
            )
          }
        >
          {mmPerUnit ? (
            <dl>
              <MetricRow label="Drawing unit" value={`${mmPerUnit.toFixed(2)} mm`} />
              <MetricRow label="Known length" value={calibration ? formatLength(calibration.realMm) : "DXF millimetres"} />
            </dl>
          ) : (
            <p className="text-xs leading-relaxed text-ink-2">
              Pick a dimension you know (a setback line, a door width, the scale bar) and enter its real length. Every measurement on this sheet is
              converted with this factor.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={mode === "calibrate" ? "default" : "outline"}
              onClick={() => {
                setMode("calibrate");
                setCalPoints([]);
              }}
            >
              <Ruler className="size-3.5" /> {calibration ? "Recalibrate" : "Calibrate"}
            </Button>
            {calibration && (
              <Button size="sm" variant="ghost" onClick={clearCalibration}>
                Clear
              </Button>
            )}
          </div>
        </Card>

        <Card
          title="Trace plot boundary"
          action={
            <span className={cn("pill", trace.length >= 3 ? "pill-info" : "pill-neutral")}>
              {trace.length} point{trace.length === 1 ? "" : "s"}
            </span>
          }
        >
          <dl>
            <MetricRow label="Area" value={traceAreaMm2 !== null ? formatArea(traceAreaMm2) : mmPerUnit ? "Add 3 corners" : "Calibrate first"} />
            <MetricRow label="Perimeter" value={tracePerimeterMm !== null ? formatLength(tracePerimeterMm) : "—"} />
            <MetricRow label="Status" value={traceClosed ? "Closed" : trace.length ? "Open" : "Not started"} />
          </dl>
          {!mmPerUnit && (
            <p className="mt-2 rounded-md bg-warn-wash px-2 py-1.5 text-[11px] text-warn">
              Calibrate the scale to get real areas, then trace the boundary.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={mode === "trace" ? "default" : "outline"}
              onClick={() => {
                setMode("trace");
                setTraceClosed(false);
              }}
            >
              <Crosshair className="size-3.5" /> {trace.length ? "Continue" : "Start tracing"}
            </Button>
            <Button size="sm" variant="outline" disabled={trace.length === 0} onClick={() => setTrace((points) => points.slice(0, -1))}>
              <Undo2 className="size-3.5" /> Undo
            </Button>
            <Button size="sm" variant="ghost" disabled={trace.length === 0} onClick={clearTrace}>
              <Trash2 className="size-3.5" /> Clear
            </Button>
          </div>
          {trace.length >= 3 && !traceClosed && (
            <Button
              size="sm"
              variant="secondary"
              className="mt-2 w-full"
              onClick={() => {
                setTraceClosed(true);
                setMode("pan");
              }}
            >
              Close polygon
            </Button>
          )}
          <Button
            size="sm"
            className="mt-2 w-full"
            disabled={trace.length < 3 || !mmPerUnit || savePlot.isPending}
            onClick={() => savePlot.mutate()}
          >
            {savePlot.isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Save boundary to revision
          </Button>
          <p className="mt-2 text-[11px] leading-snug text-ink-2">
            Saving replaces the plot layer for this revision and recomputes plan values when a building outline exists.
          </p>
        </Card>

        <Card title="Measured values" action={planValues.isFetching ? <Loader2 className="size-3.5 animate-spin text-ink-2" /> : null}>
          {planValues.isError ? (
            <p className="text-xs text-ink-2">Measured values are unavailable for this revision.</p>
          ) : (
            <dl>
              <MetricRow label="Plot area" value={planMap.plot_area_mm2 ? formatArea(planMap.plot_area_mm2.value) : "—"} />
              <MetricRow label="Plot width" value={planMap.plot_width_mm ? formatLength(planMap.plot_width_mm.value) : "—"} />
              <MetricRow label="Plot depth" value={planMap.plot_depth_mm ? formatLength(planMap.plot_depth_mm.value) : "—"} />
              <MetricRow label="Footprint" value={planMap.ground_footprint_mm2 ? formatArea(planMap.ground_footprint_mm2.value) : "—"} />
            </dl>
          )}
        </Card>

        <Card title="How to measure">
          <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-ink-2">
            <li>Pick Scale, click both ends of a dimension you know, and enter its length in millimetres.</li>
            <li>Pick Trace plot and click each boundary corner; the area updates as you go.</li>
            <li>Close the polygon, check the area, then save it to the revision.</li>
            <li>Press Esc to cancel a tool. Keyboard shortcuts are listed in the toolbar.</li>
          </ol>
        </Card>
      </aside>

      <Dialog open={calDialogOpen} onOpenChange={(open) => {
        setCalDialogOpen(open);
        if (!open) setCalPoints([]);
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Set the drawing scale</DialogTitle>
            <DialogDescription>Enter the real length of the line you just measured. Measurements use this factor.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="real-length">Real length (mm)</Label>
            <Input
              id="real-length"
              type="number"
              inputMode="decimal"
              min={1}
              autoFocus
              value={realLength}
              onChange={(event) => {
                setRealLength(event.target.value);
                setCalError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  applyCalibration();
                }
              }}
              placeholder="e.g. 9000"
            />
            <p className="text-xs text-ink-2">
              9,000 mm is a 9 m dimension. {calPoints.length === 2 && realLength ? `Scale factor ${(Number(realLength) / distance(calPoints[0], calPoints[1])).toFixed(2)} mm per unit.` : ""}
            </p>
            {calError && (
              <p role="alert" className="text-xs text-fail">
                {calError}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setCalDialogOpen(false);
              setCalPoints([]);
            }}>
              Cancel
            </Button>
            <Button onClick={applyCalibration} disabled={!realLength || Number(realLength) <= 0}>
              Apply scale
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Keyboard shortcuts</DialogTitle>
            <DialogDescription>Shortcuts work when focus is on the drawing workspace, not inside a text field.</DialogDescription>
          </DialogHeader>
          <dl className="space-y-2 text-sm">
            {[
              { keys: ["+", "-"], label: "Zoom in and out" },
              { keys: ["0"], label: "Fit drawing to view" },
              { keys: ["Esc"], label: "Cancel trace or calibration" },
              { keys: ["Enter"], label: "Close the traced polygon" },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-3">
                <dt className="text-ink-2">{item.label}</dt>
                <dd className="flex gap-1">
                  {item.keys.map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
          <DialogFooter>
            <Button onClick={() => setShortcutsOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <span className="sr-only" aria-live="polite">
        {trace.length} trace points, area {traceAreaMm2 !== null ? formatArea(traceAreaMm2) : "not available"}
      </span>
    </div>
  );
}
