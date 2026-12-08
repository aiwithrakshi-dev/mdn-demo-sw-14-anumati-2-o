import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileUp, Loader2, Upload } from "lucide-react";
import { api, qk } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { DrawingKind } from "./types";

const MAX_BYTES = 15 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("The file could not be read."));
    reader.readAsDataURL(file);
  });
}

export default function UploadDrawingDialog({
  projectId,
  open,
  onOpenChange,
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<DrawingKind>("pdf");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Choose a PDF or DXF file first.");
      if (file.size > MAX_BYTES) throw new Error("Files must be 15 MB or smaller.");
      const data = await readAsBase64(file);
      return api<{ id: string; status: string; error: string | null }>(`/projects/${projectId}/drawings`, {
        method: "POST",
        body: { kind, fileName: file.name, data },
      });
    },
    onSuccess: (result) => {
      if (result.status === "error") {
        toast.warning("Drawing uploaded, but its outlines could not be read", { description: result.error ?? undefined });
      } else {
        toast.success("Drawing uploaded", { description: file?.name });
      }
      void queryClient.invalidateQueries({ queryKey: qk.projectTab(projectId, "drawings") });
      void queryClient.invalidateQueries({ queryKey: qk.project(projectId) });
      reset();
      onOpenChange(false);
    },
    onError: (err) => setError(err instanceof Error ? err.message : "The upload failed."),
  });

  const reset = () => {
    setFile(null);
    setError(null);
    setKind("pdf");
    mutation.reset();
    if (inputRef.current) inputRef.current.value = "";
  };

  const pickFile = (selected: File | null) => {
    setError(null);
    if (!selected) {
      setFile(null);
      return;
    }
    const ext = selected.name.split(".").pop()?.toLowerCase();
    if (ext !== "pdf" && ext !== "dxf") {
      setError("Only .pdf and .dxf files are accepted.");
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError(`This file is ${formatBytes(selected.size)}. Files must be 15 MB or smaller.`);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    setKind(ext);
    setFile(selected);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload a drawing</DialogTitle>
          <DialogDescription>
            Add a PDF sheet or a DXF drawing. DXF files are parsed on the server for plot and building outlines; PDF sheets are measured by hand in
            the viewer.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-[140px_minmax(0,1fr)] sm:items-center">
            <Label htmlFor="drawing-kind">Format</Label>
            <Select value={kind} onValueChange={(value) => setKind(value as DrawingKind)}>
              <SelectTrigger id="drawing-kind" className="w-full">
                <SelectValue placeholder="Select a format" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pdf">PDF sheet</SelectItem>
                <SelectItem value="dxf">DXF drawing</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="drawing-file">File</Label>
            <label
              htmlFor="drawing-file"
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-line bg-surface-2/50 px-4 py-6 text-center transition-colors hover:bg-surface-2 focus-within:ring-2 focus-within:ring-ring/50",
                file && "border-primary/40 bg-primary-wash/40",
              )}
            >
              <FileUp className="size-6 text-ink-2" aria-hidden="true" />
              {file ? (
                <>
                  <span className="text-sm font-medium text-ink">{file.name}</span>
                  <span className="font-mono text-xs text-ink-2">{formatBytes(file.size)}</span>
                </>
              ) : (
                <>
                  <span className="text-sm font-medium text-ink">Choose a .pdf or .dxf file</span>
                  <span className="text-xs text-ink-2">Up to 15 MB</span>
                </>
              )}
              <input
                ref={inputRef}
                id="drawing-file"
                type="file"
                accept=".pdf,.dxf,application/pdf,application/dxf"
                className="sr-only"
                onChange={(event) => pickFile(event.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          <div className="rounded-md border border-line bg-surface-2/60 p-3 text-xs leading-relaxed text-ink-2">
            <p className="mb-1 font-medium text-ink">Before you upload, check the sheet has:</p>
            <ul className="list-disc space-y-0.5 pl-4">
              <li>a title block with project, survey number, scale and date;</li>
              <li>a graphic scale bar, so the viewer scale can be calibrated;</li>
              <li>a north arrow, and a road edge marked on the front side;</li>
              <li>
                for DXF: closed polylines on layers named <span className="font-mono">PLOT</span> or <span className="font-mono">BOUNDARY</span>, and{" "}
                <span className="font-mono">BUILDING</span> or <span className="font-mono">GF</span>.
              </li>
            </ul>
          </div>

          <p className="text-[11px] text-ink-2">
            Demo note: sample drawings in this workspace are generated from the project&apos;s measured geometry, so they match the plan values
            already on file.
          </p>

          {error && (
            <p role="alert" className="rounded-md border border-fail/30 bg-fail-wash px-3 py-2 text-xs text-fail">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              reset();
              onOpenChange(false);
            }}
          >
            Cancel
          </Button>
          <Button disabled={!file || mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
            {mutation.isPending ? "Uploading…" : "Upload drawing"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
