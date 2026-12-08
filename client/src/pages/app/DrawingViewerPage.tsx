import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, ExternalLink } from "lucide-react";
import { api, qk } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingBlock, PageHeader } from "@/components/product/common";
import DrawingWorkspace from "@/components/drawings/DrawingWorkspace";
import { drawingFileUrl } from "@/components/drawings/pdf";
import type { DrawingDetail, ProjectSummary } from "@/components/drawings/types";

export default function DrawingViewerPage() {
  const { projectId = "", drawingId = "" } = useParams();

  const project = useQuery({
    queryKey: qk.project(projectId),
    queryFn: () => api<ProjectSummary>(`/projects/${projectId}`),
    enabled: Boolean(projectId),
  });

  const detail = useQuery({
    queryKey: qk.drawing(projectId, drawingId),
    queryFn: () => api<DrawingDetail>(`/projects/${projectId}/drawings/${drawingId}`),
    enabled: Boolean(projectId && drawingId),
  });

  const drawing = detail.data?.drawing;
  const backTo = `/app/projects/${projectId}/drawings`;

  return (
    <div>
      <PageHeader
        back={backTo}
        eyebrow={`Drawing viewer${project.data?.name ? ` · ${project.data.name}` : ""}`}
        title={drawing?.fileName ?? "Drawing"}
        description={
          drawing ? (
            <span className="flex flex-wrap items-center gap-2 text-xs">
              <span className="pill pill-neutral label-mono uppercase">{drawing.kind}</span>
              <span className="text-ink-2">Pan with the hand tool, zoom with the wheel, calibrate the scale, then trace the plot boundary.</span>
            </span>
          ) : (
            "Loading the sheet…"
          )
        }
        actions={
          drawing ? (
            <>
              <Button variant="outline" size="sm" asChild>
                <a href={drawingFileUrl(projectId, drawing.id)} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="size-4" /> Open file
                </a>
              </Button>
              <Button size="sm" asChild>
                <a href={drawingFileUrl(projectId, drawing.id)} download={drawing.fileName} target="_blank" rel="noopener noreferrer">
                  <Download className="size-4" /> Download
                </a>
              </Button>
            </>
          ) : null
        }
      />

      {detail.isLoading ? (
        <LoadingBlock rows={5} />
      ) : detail.isError || !drawing ? (
        <div className="space-y-3">
          <ErrorState error={detail.error ?? new Error("The drawing was not found.")} onRetry={() => void detail.refetch()} />
          <Button variant="outline" size="sm" asChild>
            <Link to={backTo}>Back to drawings</Link>
          </Button>
        </div>
      ) : (
        <DrawingWorkspace key={drawing.id} projectId={projectId} project={project.data} drawing={drawing} />
      )}
    </div>
  );
}
