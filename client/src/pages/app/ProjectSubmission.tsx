import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Clock, Loader2, MessageSquare, Plus, Send } from "lucide-react";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime, relativeDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, ErrorState, LoadingBlock, SectionTitle } from "@/components/product/common";
import { useProject, useProjectId } from "@/components/project/useProject";
import { SubmissionTimeline } from "@/components/project/SubmissionTimeline";
import type { AuthorityQuery, Submission, SubmissionsPayload } from "@/components/project/types";

const OUTCOME_META: Record<Submission["outcome"], { label: string; tone: string }> = {
  pending: { label: "Awaiting decision", tone: "pill-info" },
  query: { label: "Query raised", tone: "pill-warn" },
  approved: { label: "Approved", tone: "pill-pass" },
  rejected: { label: "Rejected", tone: "pill-fail" },
};

function toDateInput(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export default function ProjectSubmission() {
  const projectId = useProjectId();
  const { project, isLoading, error, refetch } = useProject();
  const { can } = useAuth();
  const [createOpen, setCreateOpen] = useState(false);
  const [queryOpen, setQueryOpen] = useState(false);
  const [respondTarget, setRespondTarget] = useState<AuthorityQuery | null>(null);

  const submissionsQuery = useQuery({
    queryKey: qk.projectTab(projectId, "submissions"),
    queryFn: () => api<SubmissionsPayload>(`/projects/${projectId}/submissions`),
    enabled: Boolean(project),
  });

  if (isLoading && !project) return <LoadingBlock rows={6} />;
  if (error && !project) return <ErrorState error={error} onRetry={refetch} />;
  if (!project) return <LoadingBlock rows={6} />;

  const data = submissionsQuery.data;
  const submissions = data?.items ?? [];
  const queries = data?.queries ?? [];
  const openQueries = queries.filter((q) => q.status === "open");
  const canWrite = can("submissions.write");
  const readiness = {
    fails: project.latestCheck?.summary.fail ?? 0,
    needs: project.latestCheck?.summary.needs_info ?? 0,
    checklistComplete: Boolean(project.checklist?.complete),
    hasCheck: Boolean(project.latestCheck),
  };
  const ready = readiness.hasCheck && readiness.fails === 0 && readiness.needs === 0 && readiness.checklistComplete;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Submission</h2>
          <p className="mt-0.5 max-w-2xl text-sm text-ink-2">
            Record the submission reference and track the authority's decision and queries. Nothing is transmitted to a government portal.
          </p>
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          disabled={!canWrite}
          title={!canWrite ? "You need the submissions.write permission to record a submission." : "Record a submission against the latest check"}
        >
          <Send className="size-4" /> Record submission
        </Button>
      </div>

      <ReadinessPanel readiness={readiness} ready={ready} />

      {submissionsQuery.isLoading ? (
        <LoadingBlock rows={5} />
      ) : submissionsQuery.error ? (
        <ErrorState error={submissionsQuery.error} onRetry={() => void submissionsQuery.refetch()} />
      ) : submissions.length === 0 ? (
        <EmptyState
          icon={<Send className="size-6" />}
          title="No submission recorded"
          description={
            ready
              ? "The latest check and document checklist are ready. Record the submission reference once you file with the authority."
              : "Resolve the failing findings and complete the document checklist before recording a submission."
          }
          action={
            <Button onClick={() => setCreateOpen(true)} disabled={!canWrite} title={!canWrite ? "You need the submissions.write permission." : undefined}>
              <Send className="size-4" /> Record submission
            </Button>
          }
        />
      ) : (
        <section className="space-y-3" aria-labelledby="submissions-heading">
          <SectionTitle><span id="submissions-heading">Recorded submissions</span></SectionTitle>
          {submissions.map((submission) => (
            <SubmissionCard key={submission.id} projectId={projectId} submission={submission} canWrite={canWrite} onAddQuery={() => setQueryOpen(true)} />
          ))}
        </section>
      )}

      <section className="space-y-3" aria-labelledby="queries-heading">
        <SectionTitle
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => setQueryOpen(true)}
              disabled={!canWrite}
              title={!canWrite ? "You need the submissions.write permission to add a query." : "Add an authority query"}
            >
              <Plus className="size-3.5" /> Add query
            </Button>
          }
        >
          <span id="queries-heading">Authority queries</span>
        </SectionTitle>
        <p className="text-xs text-ink-2">{openQueries.length} open · {queries.length - openQueries.length} answered. Overdue queries are highlighted in red.</p>
        {submissionsQuery.isLoading ? (
          <LoadingBlock rows={3} />
        ) : queries.length === 0 ? (
          <div className="rounded-lg border border-dashed border-line px-4 py-8 text-center">
            <MessageSquare className="mx-auto mb-2 size-5 text-ink-2" />
            <p className="text-sm font-medium">No authority queries</p>
            <p className="mt-0.5 text-xs text-ink-2">Add a query when the authority asks for more information, and track its due date here.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {queries.map((query) => (
              <QueryCard key={query.id} query={query} canWrite={canWrite} onRespond={() => setRespondTarget(query)} />
            ))}
          </ul>
        )}
      </section>

      {createOpen && <CreateSubmissionDialog projectId={projectId} ready={ready} onClose={() => setCreateOpen(false)} />}
      {queryOpen && <AddQueryDialog projectId={projectId} submissions={submissions} onClose={() => setQueryOpen(false)} />}
      {respondTarget && <RespondDialog projectId={projectId} query={respondTarget} onClose={() => setRespondTarget(null)} />}
    </div>
  );
}

function ReadinessPanel({
  readiness,
  ready,
}: {
  readiness: { fails: number; needs: number; checklistComplete: boolean; hasCheck: boolean };
  ready: boolean;
}) {
  const rows = [
    { ok: readiness.hasCheck, label: readiness.hasCheck ? "A check has run" : "Run a check first" },
    { ok: readiness.fails === 0, label: readiness.fails === 0 ? "No failing findings" : `${readiness.fails} failing finding${readiness.fails === 1 ? "" : "s"} to resolve` },
    { ok: readiness.needs === 0, label: readiness.needs === 0 ? "No missing plan values" : `${readiness.needs} plan value${readiness.needs === 1 ? "" : "s"} need input` },
    { ok: readiness.checklistComplete, label: readiness.checklistComplete ? "Document checklist complete" : "Document checklist incomplete" },
  ];
  return (
    <section className={cn("rounded-lg border p-4", ready ? "border-pass/30 bg-pass-wash/50" : "border-line bg-surface")} aria-labelledby="readiness-heading">
      <div className="flex items-center justify-between gap-2">
        <h3 id="readiness-heading" className="text-xs font-semibold uppercase tracking-wider text-ink-2">Submission readiness</h3>
        <span className={cn("pill", ready ? "pill-pass" : "pill-warn")}>{ready ? "Ready" : "Not ready"}</span>
      </div>
      <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center gap-2 text-sm">
            {row.ok ? <CheckCircle2 className="size-4 shrink-0 text-pass" /> : <AlertTriangle className="size-4 shrink-0 text-warn" />}
            <span className={row.ok ? "text-ink" : "text-ink-2"}>{row.label}</span>
          </li>
        ))}
      </ul>
      {!ready && <p className="mt-2 text-[11px] text-ink-2">The API refuses a submission until these are resolved. Fix them on the checks, plan data and documents tabs.</p>}
    </section>
  );
}

function SubmissionCard({
  projectId,
  submission,
  canWrite,
  onAddQuery,
}: {
  projectId: string;
  submission: Submission;
  canWrite: boolean;
  onAddQuery: () => void;
}) {
  const queryClient = useQueryClient();
  const meta = OUTCOME_META[submission.outcome];
  const mutation = useMutation({
    mutationFn: (outcome: Submission["outcome"]) => api(`/submissions/${submission.id}`, { method: "PATCH", body: { outcome } }),
    onSuccess: () => {
      toast.success("Submission outcome updated");
      void queryClient.invalidateQueries({ queryKey: qk.projectTab(projectId, "submissions") });
      void queryClient.invalidateQueries({ queryKey: qk.project(projectId) });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
    onError: (error: Error) => toast.error("Could not update the outcome", { description: error.message }),
  });

  return (
    <article className="rounded-lg border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="label-mono text-sm font-medium">{submission.referenceNo}</span>
            <span className={cn("pill", meta.tone)}>{meta.label}</span>
            {submission.simulated && <span className="pill pill-neutral text-[10px]">Simulated portal</span>}
          </div>
          <div className="mt-0.5 text-[11px] text-ink-2">
            Recorded {formatDate(submission.submittedAt)}
            {submission.decidedAt ? ` · decided ${formatDate(submission.decidedAt)}` : ""}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="sm" onClick={onAddQuery} disabled={!canWrite} title={!canWrite ? "You need the submissions.write permission." : "Add a query for this project"}>
            <MessageSquare className="size-3.5" /> Add query
          </Button>
          <div className="w-44">
            <Select
              value={submission.outcome}
              onValueChange={(value) => mutation.mutate(value as Submission["outcome"])}
              disabled={!canWrite || mutation.isPending}
            >
              <SelectTrigger aria-label="Update submission outcome" title={!canWrite ? "You need the submissions.write permission." : "Update the outcome"}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Awaiting decision</SelectItem>
                <SelectItem value="query">Query raised</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
      <div className="mt-4 border-t border-line pt-3">
        <SubmissionTimeline submission={submission} />
      </div>
    </article>
  );
}

function QueryCard({ query, canWrite, onRespond }: { query: AuthorityQuery; canWrite: boolean; onRespond: () => void }) {
  const due = new Date(query.dueOn);
  const days = Math.ceil((due.getTime() - Date.now()) / 86_400_000);
  const overdue = query.status === "open" && days < 0;
  const dueSoon = query.status === "open" && days >= 0 && days <= 7;
  return (
    <li className={cn("rounded-lg border bg-surface p-4", overdue ? "border-fail/50 bg-fail-wash/40" : "border-line")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("pill", query.status === "answered" ? "pill-pass" : overdue ? "pill-fail" : "pill-warn")}>
              {query.status === "answered" ? "Answered" : overdue ? "Overdue" : "Open"}
            </span>
            <span className={cn("inline-flex items-center gap-1 text-xs", overdue ? "font-medium text-fail" : dueSoon ? "text-warn" : "text-ink-2")}>
              <Clock className="size-3.5" /> Due {formatDate(query.dueOn)} · {relativeDate(query.dueOn)}
            </span>
          </div>
          <p className="mt-2 max-w-3xl text-sm text-ink">{query.text}</p>
          {query.response && (
            <p className="mt-2 rounded-md border-l-2 border-pass bg-pass-wash/50 px-3 py-2 text-xs text-ink">
              <span className="font-medium">Response: </span>{query.response}
            </p>
          )}
        </div>
        {query.status === "open" && (
          <Button variant="outline" size="sm" onClick={onRespond} disabled={!canWrite} title={!canWrite ? "You need the submissions.write permission to respond." : "Record the response"}>
            Respond
          </Button>
        )}
      </div>
    </li>
  );
}

function CreateSubmissionDialog({ projectId, ready, onClose }: { projectId: string; ready: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [authority, setAuthority] = useState("BBMP");
  const [submittedOn, setSubmittedOn] = useState(toDateInput(new Date()));
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      api<{ id: string; referenceNo: string; simulated: boolean }>(`/projects/${projectId}/submissions`, {
        method: "POST",
        body: { authority, submittedOn, notes },
      }),
    onSuccess: (result) => {
      toast.success("Submission recorded", { description: `Reference ${result.referenceNo}` });
      void queryClient.invalidateQueries({ queryKey: qk.projectTab(projectId, "submissions") });
      void queryClient.invalidateQueries({ queryKey: qk.project(projectId) });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record a submission</DialogTitle>
          <DialogDescription>
            The simulated portal assigns a reference number and records the submission date. No file leaves Anumati.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {!ready && (
            <p className="flex items-start gap-2 rounded-md border border-warn/30 bg-warn-wash px-3 py-2 text-xs">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warn" />
              The project is not ready. The API will refuse the submission until failures and missing documents are resolved.
            </p>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="sub-authority">Authority</Label>
            <Select value={authority} onValueChange={setAuthority}>
              <SelectTrigger id="sub-authority" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="BBMP">BBMP</SelectItem>
                <SelectItem value="BDA">BDA</SelectItem>
                <SelectItem value="BMRDA">BMRDA</SelectItem>
                <SelectItem value="Other">Other local body</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sub-date">Submitted on</Label>
            <Input id="sub-date" type="date" value={submittedOn} onChange={(e) => setSubmittedOn(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sub-notes">Notes</Label>
            <Textarea id="sub-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Counter receipt, officer name, or anything to remember about this filing." />
          </div>
          <p className="rounded-md bg-surface-2 px-3 py-2 text-[11px] text-ink-2">
            Demo API note: the authority, date and notes above are not stored by this API version; the submission reference, simulated flag and outcome are.
          </p>
          {error && <p className="rounded-md bg-fail-wash px-3 py-2 text-xs text-fail" role="alert">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="size-4 animate-spin" />} Record submission
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddQueryDialog({ projectId, submissions, onClose }: { projectId: string; submissions: Submission[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [dueOn, setDueOn] = useState(toDateInput(new Date(Date.now() + 7 * 86_400_000)));
  const [submissionId, setSubmissionId] = useState(submissions[0]?.id ?? "none");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      api(`/projects/${projectId}/queries`, {
        method: "POST",
        body: { text: text.trim(), dueOn, submissionId: submissionId === "none" ? undefined : submissionId },
      }),
    onSuccess: () => {
      toast.success("Query added");
      void queryClient.invalidateQueries({ queryKey: qk.projectTab(projectId, "submissions") });
      void queryClient.invalidateQueries({ queryKey: qk.project(projectId) });
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  const submit = () => {
    if (text.trim().length < 5) {
      setError("Describe the authority's query in at least 5 characters.");
      return;
    }
    if (!dueOn) {
      setError("Set the response due date.");
      return;
    }
    setError(null);
    mutation.mutate();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add an authority query</DialogTitle>
          <DialogDescription>Track what the authority asked for and when the response is due.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="query-text">Query</Label>
            <Textarea id="query-text" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Submit the latest encumbrance certificate and a revised parking layout." />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="query-due">Response due</Label>
              <Input id="query-due" type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="query-submission">Submission</Label>
              <Select value={submissionId} onValueChange={setSubmissionId}>
                <SelectTrigger id="query-submission" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No submission</SelectItem>
                  {submissions.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.referenceNo}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {error && <p className="rounded-md bg-fail-wash px-3 py-2 text-xs text-fail" role="alert">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="size-4 animate-spin" />} Add query
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RespondDialog({ projectId, query, onClose }: { projectId: string; query: AuthorityQuery; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [response, setResponse] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => api(`/queries/${query.id}`, { method: "PATCH", body: { status: "answered", response: response.trim() } }),
    onSuccess: () => {
      toast.success("Query marked answered");
      void queryClient.invalidateQueries({ queryKey: qk.projectTab(projectId, "submissions") });
      void queryClient.invalidateQueries({ queryKey: qk.project(projectId) });
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Respond to the query</DialogTitle>
          <DialogDescription>Due {formatDateTime(query.dueOn)}. The response is saved against this query.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <p className="rounded-md bg-surface-2 px-3 py-2 text-sm">{query.text}</p>
          <div className="space-y-1.5">
            <Label htmlFor="query-response">Your response</Label>
            <Textarea id="query-response" rows={4} value={response} onChange={(e) => setResponse(e.target.value)} placeholder="What you submitted, and the reference for it." />
          </div>
          {error && <p className="rounded-md bg-fail-wash px-3 py-2 text-xs text-fail" role="alert">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            onClick={() => {
              if (response.trim().length < 3) {
                setError("Write the response before marking this query answered.");
                return;
              }
              setError(null);
              mutation.mutate();
            }}
            disabled={mutation.isPending}
          >
            {mutation.isPending && <Loader2 className="size-4 animate-spin" />} Mark answered
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
