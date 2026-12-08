import { useQuery } from "@tanstack/react-query";
import { FileText, Loader2 } from "lucide-react";
import type { Point } from "@shared/constants";
import { api, qk } from "@/lib/api";
import { cn } from "@/lib/utils";
import { polygonBounds, polygonPath } from "./geometry";
import { fetchDrawingBytes, loadPdfjs } from "./pdf";
import type { DrawingDetail, DrawingRow, GeometryRow } from "./types";

const LAYER_STROKE: Record<string, string> = {
  plot: "#1a1a17",
  building: "#2442a8",
  floor_1: "#3b5fc4",
  floor_2: "#5a79d1",
  floor_3: "#7b94dd",
  floor_4: "#9bb0e7",
  parking: "#9a6200",
  open_space: "#2f7a3e",
};

export type PdfThumbnail = { image: string; pages: number };

export function usePdfThumbnail(projectId: string, drawingId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["drawing-thumb", "pdf", projectId, drawingId],
    queryFn: async (): Promise<PdfThumbnail> => {
      const [pdfjs, bytes] = await Promise.all([loadPdfjs(), fetchDrawingBytes(projectId, drawingId)]);
      const task = pdfjs.getDocument({ data: bytes });
      try {
        const doc = await task.promise;
        const page = await doc.getPage(1);
        const base = page.getViewport({ scale: 1 });
        const scale = Math.max(0.1, Math.min(560 / base.width, 360 / base.height));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas 2D is not available.");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, viewport }).promise;
        return { image: canvas.toDataURL("image/jpeg", 0.85), pages: doc.numPages };
      } finally {
        void task.destroy();
      }
    },
    enabled,
    staleTime: Infinity,
    retry: 0,
  });
}

export function useDxfPreview(projectId: string, drawingId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...qk.drawing(projectId, drawingId), "thumb"],
    queryFn: () => api<DrawingDetail>(`/projects/${projectId}/drawings/${drawingId}`),
    enabled,
    staleTime: 5 * 60_000,
    retry: 0,
  });
}

function DxfPreview({ geometry }: { geometry: GeometryRow[] }) {
  const points = geometry.flatMap((g) => g.polygon);
  if (points.length < 3) return null;
  const b = polygonBounds(points);
  const pad = Math.max(b.width, b.height) * 0.06 + 1;
  const flip = (p: Point): Point => ({ x: p.x, y: b.maxY - p.y });
  return (
    <svg
      viewBox={`${b.minX - pad} ${-pad} ${b.width + pad * 2} ${b.height + pad * 2}`}
      className="h-full w-full bg-white"
      role="img"
      aria-label="Parsed DXF outlines"
    >
      {geometry.map((row) => (
        <path
          key={row.id}
          d={polygonPath(row.polygon.map(flip))}
          fill={row.layer === "plot" ? "none" : (LAYER_STROKE[row.layer] ?? "#5c5a53")}
          fillOpacity={row.layer === "plot" ? 0 : 0.1}
          stroke={LAYER_STROKE[row.layer] ?? "#5c5a53"}
          strokeWidth={Math.max(1, Math.max(b.width, b.height) / 240)}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

function FileTypeFallback({ kind }: { kind: DrawingRow["kind"] }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-surface-2 text-ink-2">
      <FileText className="size-7" aria-hidden="true" />
      <span className="label-mono text-[11px] uppercase tracking-wider">{kind === "pdf" ? "PDF sheet" : "DXF drawing"}</span>
      <span className="text-[10px]">Preview unavailable</span>
    </div>
  );
}

export default function DrawingThumbnail({ projectId, drawing }: { projectId: string; drawing: DrawingRow }) {
  const isPdf = drawing.kind === "pdf";
  const pdf = usePdfThumbnail(projectId, drawing.id, isPdf);
  const dxf = useDxfPreview(projectId, drawing.id, !isPdf);
  const loading = isPdf ? pdf.isLoading : dxf.isLoading;
  const hasPreview = isPdf ? Boolean(pdf.data) : (dxf.data?.geometry.length ?? 0) >= 3;
  const settled = isPdf ? !pdf.isLoading : !dxf.isLoading;

  return (
    <div className={cn("relative aspect-[4/3] w-full overflow-hidden border-b border-line bg-white")}>
      {loading ? (
        <div className="flex h-full w-full items-center justify-center bg-surface-2 text-ink-2">
          <Loader2 className="size-5 animate-spin" aria-label="Rendering preview" />
        </div>
      ) : isPdf && pdf.data ? (
        <img src={pdf.data.image} alt={`Preview of ${drawing.fileName}`} className="h-full w-full object-contain" loading="lazy" />
      ) : !isPdf && hasPreview && dxf.data ? (
        <DxfPreview geometry={dxf.data.geometry} />
      ) : settled ? (
        <FileTypeFallback kind={drawing.kind} />
      ) : null}
    </div>
  );
}
