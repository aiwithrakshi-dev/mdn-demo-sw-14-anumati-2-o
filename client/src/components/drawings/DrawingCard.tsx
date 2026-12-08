import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Download, Eye, Pin, Trash2 } from "lucide-react";
import { api, qk } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import DrawingThumbnail, { useDxfPreview, usePdfThumbnail } from "./DrawingThumbnail";
import { drawingFileUrl, fileSizeOf } from "./pdf";
import type { DrawingRow, ProjectSummary } from "./types";

function formatBytes(bytes: number | null | undefined): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DrawingCard({
  projectId,
  project,
  drawing,
  active,
  onSetActive,
}: {
  projectId: string;
  project?: ProjectSummary;
  drawing: DrawingRow;
  active: boolean;
  onSetActive: () => void;
}) {
  const queryClient = useQueryClient();
  const isPdf = drawing.kind === "pdf";

  const pdfInfo = usePdfThumbnail(projectId, drawing.id, false);
  const dxfInfo = useDxfPreview(projectId, drawing.id, false);
  const size = useQuery({
    queryKey: ["drawing-size", drawing.id],
    queryFn: () => fileSizeOf(projectId, drawing.id),
    // The API cannot report a size for DXF without generating the file; skip it.
    enabled: isPdf,
    staleTime: Infinity,
    retry: 0,
  });

  const pagesLabel = isPdf
    ? pdfInfo.data
      ? `${pdfInfo.data.pages} page${pdfInfo.data.pages === 1 ? "" : "s"}`
      : "—"
    : dxfInfo.data
      ? `${dxfInfo.data.geometry.length} outline${dxfInfo.data.geometry.length === 1 ? "" : "s"}`
      : "—";

  const revisionNumber = project?.revisions?.find((r) => r.id === drawing.revisionId)?.number
    ?? (project?.latestRevision?.id === drawing.revisionId ? project?.latestRevision?.number : undefined);
  const isActiveRevision = Boolean(project?.latestRevision && project.latestRevision.id === drawing.revisionId);

  const remove = useMutation({
    mutationFn: () => api(`/projects/${projectId}/drawings/${drawing.id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Drawing deleted", { description: drawing.fileName });
      void queryClient.invalidateQueries({ queryKey: qk.projectTab(projectId, "drawings") });
      void queryClient.invalidateQueries({ queryKey: qk.project(projectId) });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "The drawing could not be deleted."),
  });

  const viewerHref = `/app/projects/${projectId}/drawings/${drawing.id}`;

  return (
    <article
      className={cn(
        "flex flex-col overflow-hidden rounded-lg border border-line bg-surface transition-shadow hover:shadow-1",
        active && "border-primary/50 ring-1 ring-primary/30",
      )}
    >
      <Link to={viewerHref} className="block rounded-t-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60" aria-label={`Open ${drawing.fileName} in the drawing viewer`}>
        <DrawingThumbnail projectId={projectId} drawing={drawing} />
      </Link>

      <div className="flex flex-1 flex-col gap-2.5 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="pill pill-neutral label-mono text-[10px] uppercase">{isPdf ? "PDF sheet" : "DXF drawing"}</span>
          {isActiveRevision ? (
            <span className="pill pill-info">Active revision{revisionNumber ? ` · Rev ${revisionNumber}` : ""}</span>
          ) : revisionNumber ? (
            <span className="pill pill-neutral">Rev {revisionNumber}</span>
          ) : null}
          {active && <span className="pill pill-pass">Active sheet</span>}
          {drawing.status === "error" && <span className="pill pill-fail">Parse failed</span>}
          {drawing.status === "processing" && <span className="pill pill-warn">Processing</span>}
        </div>

        <h3 className="truncate text-sm font-medium text-ink" title={drawing.fileName}>
          {drawing.fileName}
        </h3>

        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-ink-2">
          <div>
            <dt className="inline">Content </dt>
            <dd className="inline font-mono text-ink">{pagesLabel}</dd>
          </div>
          <div>
            <dt className="inline">Size </dt>
            <dd className="inline font-mono text-ink">{formatBytes(size.data)}</dd>
          </div>
          <div className="col-span-2">
            <dt className="inline">Uploaded </dt>
            <dd className="inline font-mono text-ink">{formatDate(drawing.createdAt)}</dd>
          </div>
        </dl>

        {drawing.status === "error" && drawing.error && (
          <p className="rounded-md bg-fail-wash px-2 py-1 text-[11px] text-fail">{drawing.error}</p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          <Button size="sm" asChild className="h-7 px-2">
            <Link to={viewerHref}>
              <Eye className="size-3.5" /> Open viewer
            </Link>
          </Button>
          <Button size="sm" variant="outline" className="h-7 px-2" disabled={active} onClick={onSetActive} aria-pressed={active}>
            <Pin className="size-3.5" /> {active ? "Active" : "Set active"}
          </Button>
          <Button size="sm" variant="ghost" className="h-7 px-2" asChild>
            <a href={drawingFileUrl(projectId, drawing.id)} download={drawing.fileName} target="_blank" rel="noopener noreferrer" aria-label={`Download ${drawing.fileName}`}>
              <Download className="size-3.5" /> Download
            </a>
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="icon-sm" variant="ghost" className="ml-auto text-ink-2 hover:text-fail" aria-label={`Delete ${drawing.fileName}`}>
                <Trash2 className="size-3.5" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this drawing?</AlertDialogTitle>
                <AlertDialogDescription>
                  {drawing.fileName} will be removed from this project. The file stays in storage, but the sheet no longer appears in the drawing
                  register. This cannot be undone in the app.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep drawing</AlertDialogCancel>
                <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={() => remove.mutate()}>
                  Delete drawing
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </article>
  );
}
