import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FileStack, Info, Layers, Ruler, Upload } from "lucide-react";
import { api, qk } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingBlock, PageHeader, SampleBanner } from "@/components/product/common";
import DrawingCard from "@/components/drawings/DrawingCard";
import UploadDrawingDialog from "@/components/drawings/UploadDrawingDialog";
import { loadActiveDrawing, saveActiveDrawing } from "@/components/drawings/storage";
import type { DrawingRow, ProjectSummary } from "@/components/drawings/types";

export default function ProjectDrawings() {
  const { projectId = "" } = useParams();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(() => (projectId ? loadActiveDrawing(projectId) : null));

  const project = useQuery({
    queryKey: qk.project(projectId),
    queryFn: () => api<ProjectSummary>(`/projects/${projectId}`),
    enabled: Boolean(projectId),
  });

  const drawings = useQuery({
    queryKey: qk.projectTab(projectId, "drawings"),
    queryFn: () => api<{ items: DrawingRow[] }>(`/projects/${projectId}/drawings`),
    enabled: Boolean(projectId),
  });

  const items = drawings.data?.items ?? [];
  const activeRevision = project.data?.latestRevision;

  const setActive = (drawingId: string) => {
    setActiveId(drawingId);
    saveActiveDrawing(projectId, drawingId);
  };

  return (
    <div>
      <PageHeader
        title="Drawings"
        eyebrow={project.data?.name ?? "Project"}
        description={
          <>
            Upload the site plan, floor plans, elevations and sections for this project. Open a sheet in the viewer to calibrate its scale and trace
            the plot boundary.
          </>
        }
        actions={
          <Button onClick={() => setUploadOpen(true)}>
            <Upload className="size-4" /> Upload drawing
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-ink-2">
        <span className="pill pill-info">{activeRevision ? `Active revision · Rev ${activeRevision.number}` : "No revision yet"}</span>
        <span className="font-mono tabular-nums">
          {items.length} sheet{items.length === 1 ? "" : "s"}
        </span>
        {activeId && <span className="pill pill-neutral">Reference sheet pinned in this browser</span>}
      </div>

      {project.isError && <ErrorState error={project.error} onRetry={() => void project.refetch()} />}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section aria-label="Drawing register" aria-busy={drawings.isLoading}>
          {drawings.isLoading ? (
            <LoadingBlock rows={4} />
          ) : drawings.isError ? (
            <ErrorState error={drawings.error} onRetry={() => void drawings.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<FileStack className="size-8" />}
              title="No drawings on this revision yet"
              description="Upload the site plan and floor plans as PDF or DXF. DXF sheets are parsed for plot and building outlines; PDF sheets are measured in the viewer."
              action={
                <Button onClick={() => setUploadOpen(true)}>
                  <Upload className="size-4" /> Upload the first drawing
                </Button>
              }
            />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((drawing) => (
                <li key={drawing.id}>
                  <DrawingCard
                    projectId={projectId}
                    project={project.data}
                    drawing={drawing}
                    active={activeId === drawing.id}
                    onSetActive={() => setActive(drawing.id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-3">
          <section className="rounded-lg border border-line bg-surface p-4">
            <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Layers className="size-4 text-ink-2" /> What makes a good sheet
            </h2>
            <ul className="space-y-2 text-xs leading-relaxed text-ink-2">
              <li className="flex gap-2">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" />
                A title block with project name, survey number, scale and date.
              </li>
              <li className="flex gap-2">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" />
                A graphic scale bar, so the viewer scale can be calibrated against a known dimension.
              </li>
              <li className="flex gap-2">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" />
                A north arrow and the road edge on the front side, which set the setback directions.
              </li>
              <li className="flex gap-2">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" />
                <span>
                  DXF: closed polylines on <span className="font-mono">PLOT</span> and <span className="font-mono">BUILDING</span> layers (also{" "}
                  <span className="font-mono">FLOOR_1</span>, <span className="font-mono">PARKING</span>).
                </span>
              </li>
            </ul>
          </section>

          <section className="rounded-lg border border-line bg-surface p-4">
            <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Ruler className="size-4 text-ink-2" /> Measuring in the viewer
            </h2>
            <p className="text-xs leading-relaxed text-ink-2">
              Calibrate a sheet by clicking two ends of a known dimension, then trace the plot boundary corner by corner. The traced area is saved to
              the active revision and the plan values are recomputed.
            </p>
          </section>

          <SampleBanner>
            Demo workspace: sample drawings are generated from each project&apos;s measured geometry, so their outlines match the plan values already on
            file.
          </SampleBanner>

          <p className="flex items-start gap-1.5 px-1 text-[11px] leading-snug text-ink-2">
            <Info className="mt-0.5 size-3 shrink-0" />
            &quot;Set active&quot; pins a reference sheet for this browser only. The active revision badge follows the project&apos;s latest revision.
          </p>
        </aside>
      </div>

      <UploadDrawingDialog projectId={projectId} open={uploadOpen} onOpenChange={setUploadOpen} />
    </div>
  );
}
