import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Download, ExternalLink, FileText, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/format";
import { PRECHECK_DISCLAIMER } from "@shared/constants";
import { ErrorState, LoadingBlock, PackBadge, SampleBanner, StatusPill } from "@/components/product/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ShareLinksCard } from "@/components/reports/ShareLinksCard";
import type { ReportDetail as ReportDetailType } from "@/components/reports/types";

export default function ReportDetail() {
  const { reportId = "" } = useParams();
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const [approveOpen, setApproveOpen] = useState(false);

  const report = useQuery({
    queryKey: qk.report(reportId),
    queryFn: () => api<ReportDetailType>(`/reports/${reportId}`),
    enabled: Boolean(reportId),
  });

  const team = useQuery({
    queryKey: qk.team,
    queryFn: () => api<{ items: { userId: string; name: string }[] }>("/team"),
    staleTime: 60_000,
  });

  const names = useMemo(() => Object.fromEntries((team.data?.items ?? []).map((member) => [member.userId, member.name])), [team.data]);

  const approve = useMutation({
    mutationFn: () => api<{ ok: true }>(`/reports/${reportId}/approve`, { method: "POST" }),
    onSuccess: () => {
      setApproveOpen(false);
      toast.success("Report approved.");
      void queryClient.invalidateQueries({ queryKey: qk.report(reportId) });
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (report.isLoading) {
    return (
      <div className="space-y-4">
        <LoadingBlock rows={2} />
        <LoadingBlock rows={8} />
      </div>
    );
  }

  if (report.error || !report.data) {
    return (
      <div className="space-y-4">
        <ErrorState error={report.error ?? new Error("Report not found.")} onRetry={() => void report.refetch()} />
        <Button variant="outline" asChild>
          <Link to="/app/reports">Back to reports</Link>
        </Button>
      </div>
    );
  }

  const data = report.data;
  const { report: record, project, pack, check } = data;
  const summary = check.summary ?? {};
  const openFails = data.findings.filter((finding) => finding.status === "fail").length;
  const canApprove = can("reports.approve");
  const approved = record.status === "approved";
  const approveDisabled = !canApprove || approved || openFails > 0;
  const approveTitle = !canApprove
    ? "Approving needs the reports.approve permission"
    : approved
      ? "This report is already approved"
      : openFails > 0
        ? `Fix ${openFails} failing finding${openFails === 1 ? "" : "s"} and re-run the check before approving`
        : "Approve this report";
  const checklist = data.checklistSummary;
  const checklistPct = checklist.total ? Math.round(((checklist.total - checklist.missing - checklist.expired) / checklist.total) * 100) : 0;

  return (
    <div>
      <header className="mb-5 border-b border-line pb-5">
        <Link to="/app/reports" className="text-xs text-ink-2 hover:text-ink">
          ← All reports
        </Link>
        <div className="mt-2 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="label-mono text-[11px] uppercase tracking-[0.14em] text-ink-2">
              Report · R-{record.id.slice(0, 8).toUpperCase()} · generated {formatDate(record.createdAt)}
            </div>
            <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">{project.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-2">
              <StatusPill status={record.status} />
              <PackBadge status={pack.status} version={pack.version} />
              <span>Check {formatDate(check.ranAt)}</span>
              <span>·</span>
              <span>
                Approved{" "}
                {record.approvedAt
                  ? `${formatDate(record.approvedAt)} by ${record.approvedBy ? names[record.approvedBy] ?? "Team member" : "—"}`
                  : "—"}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/v1/reports/${record.id}/pdf`} target="_blank" rel="noopener noreferrer" title="Open the PDF in a new tab">
                <Download className="size-3.5" aria-hidden="true" /> Download PDF
              </a>
            </Button>
            <Button size="sm" variant="outline" onClick={() => document.getElementById("share-heading")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              <Share2 className="size-3.5" aria-hidden="true" /> Share
            </Button>
            <Button size="sm" onClick={() => setApproveOpen(true)} disabled={approveDisabled} title={approveTitle}>
              <CheckCircle2 className="size-3.5" aria-hidden="true" /> {approved ? "Approved" : "Approve"}
            </Button>
          </div>
        </div>
        {openFails > 0 && !approved && (
          <p className="mt-3 rounded-md border border-fail/30 bg-fail-wash px-3 py-2 text-xs text-ink">
            This check has {openFails} open failure{openFails === 1 ? "" : "s"}. Fix them, re-run the check and generate a new report before approving.
          </p>
        )}
        {data.sampleBanner && (
          <div className="mt-3">
            <SampleBanner>{data.sampleBanner}</SampleBanner>
          </div>
        )}
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section aria-labelledby="preview-heading" className="min-w-0">
          <div className="mb-2 flex items-end justify-between gap-2">
            <h2 id="preview-heading" className="text-sm font-semibold uppercase tracking-wider text-ink-2">
              PDF preview
            </h2>
            <a href={`/api/v1/reports/${record.id}/pdf`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
              Open in new tab <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          </div>
          <div className="relative overflow-hidden rounded-lg border border-line bg-surface-2/40 p-1.5">
            <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-sm bg-surface/90 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-2">
              <FileText className="size-3" aria-hidden="true" /> A4 · {data.firm.name}
            </div>
            <iframe
              title={`PDF preview of the report for ${project.name}`}
              src={`/api/v1/reports/${record.id}/pdf#view=FitH`}
              className="h-[70vh] min-h-[420px] w-full rounded-md bg-white"
            />
          </div>
          <p className="mt-2 text-xs text-ink-2">
            If the preview stays blank, your browser cannot embed PDFs. Use{" "}
            <a href={`/api/v1/reports/${record.id}/pdf`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              open in new tab
            </a>{" "}
            to read or print the report.
          </p>

          <section className="mt-5 rounded-lg border border-line bg-surface p-4" aria-labelledby="findings-summary-heading">
            <div className="flex items-center justify-between gap-2">
              <h2 id="findings-summary-heading" className="text-sm font-semibold text-ink">
                Findings in this report
              </h2>
              <Button variant="outline" size="sm" asChild>
                <Link to={`/app/checks/${check.id}`}>Open check</Link>
              </Button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[
                { label: "Total", value: summary.total ?? data.findings.length, tone: "text-ink" },
                { label: "Pass", value: summary.pass ?? 0, tone: "text-pass" },
                { label: "Fail", value: summary.fail ?? 0, tone: "text-fail" },
                { label: "Warning", value: summary.warning ?? 0, tone: "text-warn" },
                { label: "Needs info", value: summary.needs_info ?? 0, tone: "text-needs" },
              ].map((tile) => (
                <div key={tile.label} className="rounded-md border border-line bg-paper/60 p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-ink-2">{tile.label}</div>
                  <div className={`mt-1 font-mono text-xl font-medium tabular-nums ${tile.tone}`}>{tile.value}</div>
                </div>
              ))}
            </div>
          </section>

          <div className="mt-5 rounded-lg border border-warn/30 bg-warn-wash p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">Pre-check disclaimer</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink">{data.disclaimer || PRECHECK_DISCLAIMER}</p>
          </div>
        </section>

        <aside className="space-y-4">
          <section className="rounded-lg border border-line bg-surface p-4" aria-labelledby="meta-heading">
            <h2 id="meta-heading" className="text-sm font-semibold text-ink">
              Report details
            </h2>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Project</dt>
                <dd className="text-right text-ink">
                  <Link to={`/app/projects/${project.id}`} className="hover:text-primary hover:underline">
                    {project.name}
                  </Link>
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Client</dt>
                <dd className="text-right text-ink">{project.clientName}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Firm</dt>
                <dd className="text-right text-ink">{data.firm.name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Generated</dt>
                <dd className="text-right font-mono text-[11px] text-ink">{formatDateTime(record.createdAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Approved by</dt>
                <dd className="text-right text-ink">{record.approvedBy ? names[record.approvedBy] ?? "Team member" : "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Approved on</dt>
                <dd className="text-right font-mono text-[11px] text-ink">{record.approvedAt ? formatDateTime(record.approvedAt) : "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Rule pack</dt>
                <dd className="max-w-[190px] text-right text-ink">
                  v{pack.version} · {pack.status}
                  <span className="mt-0.5 block text-[10px] text-ink-2">{pack.name}</span>
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Pack effective</dt>
                <dd className="text-right font-mono text-[11px] text-ink">{formatDate(pack.effectiveFrom)}</dd>
              </div>
            </dl>
            {pack.status === "sample" && (
              <p className="mt-3 rounded-sm border border-warn/30 bg-warn-wash px-2 py-1.5 text-[11px] text-ink">
                This report was checked against a sample rule pack. Values are illustrative.
              </p>
            )}
          </section>

          <section className="rounded-lg border border-line bg-surface p-4" aria-labelledby="docs-heading">
            <div className="flex items-center justify-between gap-2">
              <h2 id="docs-heading" className="text-sm font-semibold text-ink">
                Document checklist
              </h2>
              <span className="font-mono text-[11px] tabular-nums text-ink-2">{checklistPct}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
              <div className="h-full rounded-full bg-pass" style={{ width: `${checklistPct}%` }} />
            </div>
            <p className="mt-2 text-xs text-ink-2">
              {checklist.present} present · {checklist.expiring} expiring · {checklist.expired} expired · {checklist.missing} missing of {checklist.total}.
            </p>
          </section>

          <ShareLinksCard reportId={record.id} links={data.shareLinks} status={record.status} canManage={canApprove} />
        </aside>
      </div>

      <Dialog open={approveOpen} onOpenChange={setApproveOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Approve this report?</DialogTitle>
            <DialogDescription>
              Approving signs off the report for {project.name} against rule pack v{pack.version}. Share links can be created afterwards.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-md border border-line bg-surface-2/50 p-3 text-xs text-ink-2">
            <p>
              {summary.pass ?? 0} pass · {summary.fail ?? 0} fail · {summary.warning ?? 0} warning · {summary.needs_info ?? 0} needs info
            </p>
            <p className="mt-1">Check ran {formatDateTime(check.ranAt)}.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => approve.mutate()} disabled={approve.isPending || approveDisabled}>
              {approve.isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {approve.isPending ? "Approving" : "Approve report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
