import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, FileText, HardDrive, Loader2, Lock, Trash2, Upload } from "lucide-react";
import { DOCUMENT_TYPES, documentTypeLabel } from "@shared/constants";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, ErrorState, LoadingBlock, SectionTitle } from "@/components/product/common";
import { useProject, useProjectId } from "@/components/project/useProject";
import { ChecklistItem, ChecklistStatusPill } from "@/components/project/ChecklistItem";
import { fileToBase64, humanFileSize, validateDocumentFile } from "@/components/project/helpers";
import type { ChecklistEntry, ChecklistPayload, DocumentRecord } from "@/components/project/types";

type Target = { entry: ChecklistEntry; document?: DocumentRecord };

export default function ProjectDocuments() {
  const projectId = useProjectId();
  const { project, isLoading, error, refetch } = useProject();
  const { can } = useAuth();
  const [uploadTarget, setUploadTarget] = useState<Target | null>(null);
  const [detailsTarget, setDetailsTarget] = useState<Target | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Target | null>(null);

  const checklistQuery = useQuery({
    queryKey: qk.projectTab(projectId, "checklist"),
    queryFn: () => api<ChecklistPayload>(`/projects/${projectId}/checklist`),
    enabled: Boolean(project),
  });

  if (isLoading && !project) return <LoadingBlock rows={6} />;
  if (error && !project) return <ErrorState error={error} onRetry={refetch} />;
  if (!project) return <LoadingBlock rows={6} />;

  const canEdit = can("projects.write");
  const data = checklistQuery.data;
  const entries = data?.entries ?? [];
  const documents = data?.documents ?? [];
  const summary = data?.summary;
  const docById = new Map(documents.map((d) => [d.id, d]));
  const docFor = (entry: ChecklistEntry) => (entry.documentId ? docById.get(entry.documentId) : undefined);
  const attention = entries.filter((e) => e.status !== "present");
  const onFile = entries.filter((e) => e.status === "present");
  const linkedIds = new Set(entries.map((e) => e.documentId).filter(Boolean));
  const extraDocs = documents.filter((d) => !linkedIds.has(d.id));

  const openDetails = (entry: ChecklistEntry, document: DocumentRecord) => setDetailsTarget({ entry, document });
  const openUpload = (entry: ChecklistEntry, document?: DocumentRecord) => setUploadTarget({ entry, document });
  const openDelete = (entry: ChecklistEntry, document: DocumentRecord) => setDeleteTarget({ entry, document });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Documents</h2>
        <p className="mt-0.5 max-w-2xl text-sm text-ink-2">
          Required documents for this rule pack. Uploads stay in this workspace; nothing is sent to an authority portal.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-md border border-line bg-surface-2 px-3 py-2 text-xs text-ink-2">
        <HardDrive className="mt-0.5 size-3.5 shrink-0" />
        <span>Files are stored in demo storage. Use PDF, JPG or PNG under 10 MB. Expiry dates drive the expiring and expired states.</span>
      </div>

      {!canEdit && (
        <div className="flex items-start gap-2 rounded-md border border-line bg-surface px-3 py-2 text-xs text-ink-2">
          <Lock className="mt-0.5 size-3.5 shrink-0" />
          <span>You have read-only access. Uploading or deleting documents needs the projects.write permission.</span>
        </div>
      )}

      {checklistQuery.isLoading ? (
        <LoadingBlock rows={6} />
      ) : checklistQuery.error ? (
        <ErrorState error={checklistQuery.error} onRetry={() => void checklistQuery.refetch()} />
      ) : !data || !summary ? (
        <EmptyState title="No checklist available" description="The pinned rule pack does not define required documents." />
      ) : (
        <>
          <section className="rounded-lg border border-line bg-surface p-4 sm:p-5" aria-labelledby="doc-progress-heading">
            <SectionTitle><span id="doc-progress-heading">Checklist progress</span></SectionTitle>
            <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium">{summary.present} of {summary.total} required documents on file</span>
                  <span className="font-mono tabular-nums text-ink-2">{Math.round((summary.present / Math.max(1, summary.total)) * 100)}%</span>
                </div>
                <Progress value={(summary.present / Math.max(1, summary.total)) * 100} className="mt-2" aria-label="Required documents on file" />
                <p className="mt-2 text-xs text-ink-2">
                  {summary.complete ? "The document checklist is complete." : "The checklist must be complete before a submission can be recorded."}
                </p>
              </div>
              <dl className="grid grid-cols-4 gap-3 text-center sm:gap-4">
                <Stat label="On file" value={summary.present} tone="text-pass" />
                <Stat label="Expiring" value={summary.expiring} tone="text-warn" />
                <Stat label="Expired" value={summary.expired} tone="text-fail" />
                <Stat label="Missing" value={summary.missing} tone="text-fail" />
              </dl>
            </div>
          </section>

          <section aria-labelledby="attention-heading">
            <SectionTitle><span id="attention-heading">Needs attention</span></SectionTitle>
            {attention.length === 0 ? (
              <p className="flex items-center gap-2 rounded-lg border border-pass/30 bg-pass-wash px-4 py-3 text-sm text-pass">
                <CheckCircle2 className="size-4" /> Every required document is on file and current.
              </p>
            ) : (
              <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
                {attention.map((entry) => (
                  <ChecklistItem
                    key={entry.key}
                    entry={entry}
                    document={docFor(entry)}
                    canEdit={canEdit}
                    onUpload={openUpload}
                    onDelete={openDelete}
                    onDetails={openDetails}
                  />
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="onfile-heading">
            <SectionTitle><span id="onfile-heading">On file</span></SectionTitle>
            {onFile.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-ink-2">No documents are on file yet.</p>
            ) : (
              <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
                {onFile.map((entry) => (
                  <ChecklistItem
                    key={entry.key}
                    entry={entry}
                    document={docFor(entry)}
                    canEdit={canEdit}
                    onUpload={openUpload}
                    onDelete={openDelete}
                    onDetails={openDetails}
                  />
                ))}
              </ul>
            )}
          </section>

          {extraDocs.length > 0 && (
            <section aria-labelledby="extra-docs-heading">
              <SectionTitle><span id="extra-docs-heading">Other documents</span></SectionTitle>
              <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
                {extraDocs.map((doc) => (
                  <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <FileText className="size-4 text-ink-2" />
                        <span className="text-sm font-medium">{doc.title}</span>
                        <span className="label-mono rounded border border-line px-1.5 py-0.5 text-[10px] text-ink-2">{documentTypeLabel(doc.type)}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-ink-2">
                        {doc.fileName ?? "No file"} · uploaded {formatDate(doc.createdAt)}
                        {doc.expiresOn ? ` · expires ${formatDate(doc.expiresOn)}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setDetailsTarget({ entry: { ...emptyEntry(doc) }, document: doc })}>Details</Button>
                      {canEdit && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-ink-2 hover:text-fail"
                          aria-label={`Delete ${doc.title}`}
                          onClick={() => setDeleteTarget({ entry: emptyEntry(doc), document: doc })}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="text-xs text-ink-2">
            Looking for the document requirements in the rule pack? <Link to="/app/rule-packs" className="text-primary hover:underline">Browse rule packs</Link>.
          </p>
        </>
      )}

      {uploadTarget && (
        <DocumentUploadDialog
          projectId={projectId}
          target={uploadTarget}
          onClose={() => setUploadTarget(null)}
        />
      )}
      {detailsTarget && <DocumentDetailsDialog target={detailsTarget} onClose={() => setDetailsTarget(null)} />}
      {deleteTarget && <DeleteDocumentDialog projectId={projectId} target={deleteTarget} onClose={() => setDeleteTarget(null)} />}
    </div>
  );
}

function emptyEntry(doc: DocumentRecord): ChecklistEntry {
  return {
    key: doc.id,
    type: doc.type,
    title: doc.title,
    reason: "Uploaded document not currently required by the checklist.",
    requiresExpiry: Boolean(doc.expiresOn),
    required: false,
    status: doc.status,
    documentId: doc.id,
    expiresOn: doc.expiresOn,
    daysToExpiry: null,
  };
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wider text-ink-2">{label}</dt>
      <dd className={cn("font-mono text-xl tabular-nums", tone)}>{value}</dd>
    </div>
  );
}

function DocumentUploadDialog({ projectId, target, onClose }: { projectId: string; target: Target; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [type, setType] = useState(target.entry.type);
  const [title, setTitle] = useState(target.document?.title ?? target.entry.title);
  const [expiresOn, setExpiresOn] = useState(target.document?.expiresOn?.slice(0, 10) ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Choose a file to upload.");
      const data = await fileToBase64(file);
      const result = await api<{ id: string }>(`/projects/${projectId}/documents`, {
        method: "POST",
        body: { type, title: title.trim(), fileName: file.name, data, expiresOn: expiresOn || undefined },
      });
      if (target.document && target.document.id !== result.id) {
        try {
          await api(`/projects/${projectId}/documents/${target.document.id}`, { method: "DELETE" });
        } catch {
          // The replacement is already linked; leaving the old record is harmless.
        }
      }
      return result;
    },
    onSuccess: () => {
      toast.success(target.document ? "Document replaced" : "Document uploaded");
      void queryClient.invalidateQueries({ queryKey: qk.projectTab(projectId, "checklist") });
      void queryClient.invalidateQueries({ queryKey: qk.project(projectId) });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  const onFile = (selected: File | null) => {
    if (!selected) {
      setFile(null);
      return;
    }
    const problem = validateDocumentFile(selected);
    if (problem) {
      setError(problem);
      setFile(null);
      return;
    }
    setError(null);
    setFile(selected);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{target.document ? "Replace document" : "Upload document"}</DialogTitle>
          <DialogDescription>
            For <span className="font-medium text-ink">{target.entry.title}</span>. {target.entry.reason}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="doc-type">Document type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger id="doc-type" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {DOCUMENT_TYPES.map((docType) => (
                  <SelectItem key={docType.value} value={docType.value}>{docType.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doc-title">Title</Label>
            <Input id="doc-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doc-file">File</Label>
            <Input
              id="doc-file"
              type="file"
              accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
              onChange={(e) => onFile(e.target.files?.[0] ?? null)}
              className="h-auto py-1.5 file:mr-2 file:rounded file:border-0 file:bg-surface-2 file:px-2 file:py-1 file:text-xs"
            />
            <p className="text-[11px] text-ink-2">PDF, JPG or PNG · up to 10 MB{file ? ` · ${humanFileSize(file.size)} selected` : ""}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doc-expiry">Expires on {target.entry.requiresExpiry ? "" : "(optional)"}</Label>
            <Input id="doc-expiry" type="date" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} />
            {target.entry.requiresExpiry && <p className="text-[11px] text-ink-2">This requirement carries an expiry. Documents expiring within 30 days are flagged.</p>}
          </div>
          {error && <p className="rounded-md bg-fail-wash px-3 py-2 text-xs text-fail" role="alert">{error}</p>}
          <p className="text-[11px] text-ink-2">The file is stored in demo storage and is not sent to any authority.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || !title.trim() || title.trim().length < 2}>
            {mutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
            {target.document ? "Replace" : "Upload"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DocumentDetailsDialog({ target, onClose }: { target: Target; onClose: () => void }) {
  const doc = target.document!;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{doc.title}</DialogTitle>
          <DialogDescription>{target.entry.reason}</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <Detail label="Type" value={documentTypeLabel(doc.type)} />
          <Detail label="Status" value={<ChecklistStatusPill status={doc.status} />} />
          <Detail label="File" value={doc.fileName ?? "No file"} />
          <Detail label="Uploaded" value={formatDate(doc.createdAt)} />
          <Detail label="Issued" value={doc.issuedOn ? formatDate(doc.issuedOn) : "—"} />
          <Detail label="Expires" value={doc.expiresOn ? formatDate(doc.expiresOn) : "—"} />
        </dl>
        <p className="rounded-md bg-surface-2 px-3 py-2 text-[11px] text-ink-2">
          File preview is not available in this demo. The document record is linked to the checklist; replace it to attach a new file.
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button disabled title="File preview is not available in this demo.">Open file</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wider text-ink-2">{label}</dt>
      <dd className="mt-0.5 text-sm">{value}</dd>
    </div>
  );
}

function DeleteDocumentDialog({ projectId, target, onClose }: { projectId: string; target: Target; onClose: () => void }) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => api(`/projects/${projectId}/documents/${target.document!.id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Document deleted");
      void queryClient.invalidateQueries({ queryKey: qk.projectTab(projectId, "checklist") });
      void queryClient.invalidateQueries({ queryKey: qk.project(projectId) });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      onClose();
    },
    onError: (error: Error) => toast.error("Could not delete the document", { description: error.message }),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete this document?</DialogTitle>
          <DialogDescription>
            {target.document!.title} will be removed from the checklist. The project may drop back to “Checking” until it is replaced.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="destructive" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="size-4 animate-spin" />} Delete document
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
