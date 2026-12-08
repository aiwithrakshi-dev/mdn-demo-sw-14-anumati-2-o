import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle, ArrowLeft, CalendarDays, CheckCircle2, Download, FileText, Info, Link2Off, ShieldAlert,
} from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import { formatDate, formatDateTime, formatValue, type Units } from "@/lib/format";
import { StatusPill } from "@/components/product/common";
import { Logo } from "@/components/auth/Brand";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { DeveloperCredit } from "@/components/DeveloperCredit";
import { cn } from "@/lib/utils";

type Finding = {
  id: string;
  ruleCode: string;
  title: string;
  category: string;
  status: string;
  measured: number | null;
  allowed: number | null;
  unit: string;
  difference: number | null;
  explanation: string;
  fix: string | null;
  clauseRef: string;
  clauseText: string;
  page: number | null;
  resolution: string;
};

type ChecklistItem = {
  key: string;
  type: string;
  title: string;
  reason: string;
  required: boolean;
  status: "present" | "expiring" | "expired" | "missing";
  expiresOn: string | null;
  daysToExpiry: number | null;
};

type ShareReport = {
  reportId: string;
  status: string;
  firm: { name: string; logoUrl: string | null };
  project: {
    name: string;
    client: string | null;
    surveyNo: string | null;
    address: string | null;
    phone: string;
    revision: number;
  };
  pack: { name: string; version: number; status: string; effectiveFrom: string; tolerancePct: number };
  check: { ranAt: string; summary: Record<string, number>; durationMs: number | null };
  findings: Finding[];
  values: Record<string, number | boolean | string>;
  checklist: ChecklistItem[];
  sampleBanner: string | null;
  disclaimer: string;
  expiresAt: string;
};

const PACK_LABEL: Record<string, string> = { sample: "Sample pack", draft: "Draft pack", notified: "Notified pack" };
const REPORT_LABEL: Record<string, string> = { approved: "Approved for sharing", draft: "Draft" };

const CHECKLIST_TONE: Record<ChecklistItem["status"], { pill: string; label: string }> = {
  present: { pill: "pill-pass", label: "Attached" },
  expiring: { pill: "pill-warn", label: "Expiring" },
  expired: { pill: "pill-fail", label: "Expired" },
  missing: { pill: "pill-fail", label: "Missing" },
};

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">{label}</dt>
      <dd className="mt-0.5 truncate text-[13px] font-medium text-ink">{value}</dd>
    </div>
  );
}

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-paper">
      <header className="border-b border-line bg-paper/95 print:border-none">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            <span className="label-mono hidden text-[10px] uppercase tracking-[0.14em] text-ink-2 sm:inline">
              Shared pre-check
            </span>
            <Link
              to="/rule-packs"
              className="rounded-sm text-xs font-medium text-ink-2 underline-offset-4 hover:text-ink hover:underline"
            >
              Rule packs
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
        {children}
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-4xl flex-col gap-2 px-4 py-5 text-[11px] leading-5 text-ink-2 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span className="label-mono uppercase tracking-[0.12em]">Anumati · pre-check, not approval</span>
          <span>Bengaluru · Mysuru · Hassan rule packs</span>
        </div>
      </footer>
    </div>
  );
}

function ReportProblem({ error, token }: { error: unknown; token: string }) {
  const apiError = error instanceof ApiRequestError ? error : null;
  const revoked = apiError?.code === "REVOKED" || apiError?.status === 410;
  const missing = apiError?.status === 404;
  const title = revoked ? "This link is no longer active." : missing ? "This report link is not valid." : "This report can't be loaded.";
  const message =
    apiError?.message ??
    "We could not reach the server. Check your connection and try again, or ask the firm to resend the link.";
  return (
    <PageShell>
      <div className="mx-auto max-w-xl rounded-lg border border-line bg-surface p-6 shadow-1 sm:p-8">
        <span className="flex size-11 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-2">
          {revoked ? <Link2Off className="size-5" aria-hidden="true" /> : <ShieldAlert className="size-5" aria-hidden="true" />}
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        <p role="alert" className="mt-2 text-sm leading-6 text-ink-2">
          {message}
        </p>
        <div className="mt-5 rounded-md border border-line bg-surface-2/50 p-3 text-xs leading-5 text-ink-2">
          <p className="font-medium text-ink">Why this happens</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            <li>The firm revoked the link after sending it.</li>
            <li>The link expired. Share links are time-limited on purpose.</li>
            <li>The token was copied incompletely from the email.</li>
          </ul>
        </div>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Button asChild variant="outline">
            <Link to="/">
              <ArrowLeft className="size-4" aria-hidden="true" /> Anumati home
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to={`/rule-packs`}>Browse public rule packs</Link>
          </Button>
        </div>
        <p className="mt-4 text-[11px] text-ink-2">Link reference: {token.slice(0, 6)}…</p>
      </div>
    </PageShell>
  );
}

function ReportSkeleton() {
  return (
    <PageShell>
      <div className="space-y-4" aria-busy="true" aria-label="Loading the shared report">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </PageShell>
  );
}

export default function SharedReport() {
  const { token = "" } = useParams<{ token: string }>();
  const query = useQuery({
    queryKey: ["share", token],
    queryFn: () => api<ShareReport>(`/share/${encodeURIComponent(token)}`),
    retry: false,
  });

  const units: Units = "metric";

  const grouped = useMemo(() => {
    const map = new Map<string, Finding[]>();
    for (const finding of query.data?.findings ?? []) {
      const list = map.get(finding.category) ?? [];
      list.push(finding);
      map.set(finding.category, list);
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([category, items]) => ({
        category,
        items: items.sort((a, b) => a.ruleCode.localeCompare(b.ruleCode)),
        fails: items.filter((i) => i.status === "fail").length,
        warnings: items.filter((i) => i.status === "warning" || i.status === "needs_info").length,
      }));
  }, [query.data]);

  if (query.isLoading) return <ReportSkeleton />;
  if (query.isError || !query.data) return <ReportProblem error={query.error} token={token} />;

  const data = query.data;
  const summary = data.check.summary;
  const total = Number(summary.total ?? data.findings.length);
  const na = Number(summary.not_applicable ?? 0);
  const applicable = Math.max(0, total - na);
  const passed = Number(summary.pass ?? 0);
  const fails = Number(summary.fail ?? 0);
  const warnings = Number(summary.warning ?? 0);
  const needsInfo = Number(summary.needs_info ?? 0);
  const pct = applicable > 0 ? Math.round((passed / applicable) * 100) : 0;
  const ready = fails === 0 && needsInfo === 0;
  const requiredDocs = data.checklist.filter((d) => d.required);
  const docsAttached = requiredDocs.filter((d) => d.status === "present" || d.status === "expiring").length;
  const docsAttention = requiredDocs.filter((d) => d.status !== "present").length;
  const pdfHref = `/api/v1/share/${encodeURIComponent(token)}/pdf`;

  return (
    <PageShell>
      <article className="space-y-5">
        {/* report header */}
        <header className="rounded-lg border border-line bg-surface p-5 shadow-1 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="label-mono flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-ink-2">
                <span className="h-px w-5 bg-ink/25" aria-hidden="true" />
                {data.firm.name}
              </div>
              <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-tight text-ink sm:text-[32px]">
                Pre-check report
              </h1>
              <p className="mt-1 text-sm text-ink-2">
                {data.project.name}
                {data.project.client ? ` · for ${data.project.client}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn("pill", data.status === "approved" ? "pill-pass" : "pill-neutral")}>
                {REPORT_LABEL[data.status] ?? data.status}
              </span>
              <Button asChild size="sm" variant="outline" className="print:hidden">
                <a href={pdfHref} target="_blank" rel="noopener noreferrer">
                  <Download className="size-4" aria-hidden="true" /> Download PDF
                </a>
              </Button>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 sm:grid-cols-4">
            <Field label="Survey no." value={data.project.surveyNo ?? "—"} />
            <Field label="Revision" value={`R${data.project.revision}`} />
            <Field label="Checked on" value={formatDate(data.check.ranAt)} />
            <Field label="Link expires" value={formatDate(data.expiresAt)} />
            <div className="col-span-2 sm:col-span-4">
              <dt className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">Site address</dt>
              <dd className="mt-0.5 text-[13px] text-ink">{data.project.address ?? "—"}</dd>
            </div>
          </dl>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line pt-3 text-[11px] text-ink-2">
            <span className="pill pill-neutral font-mono">
              {PACK_LABEL[data.pack.status] ?? data.pack.status} · v{data.pack.version}
            </span>
            <span className="min-w-0">{data.pack.name}</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span>Effective {formatDate(data.pack.effectiveFrom)}</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span>Tolerance ±{data.pack.tolerancePct}%</span>
          </div>
        </header>

        {data.sampleBanner && (
          <div className="flex items-start gap-2.5 rounded-md border border-warn/30 bg-warn-wash px-3.5 py-3 text-xs leading-5 text-ink">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden="true" />
            <span>
              <span className="font-medium">Sample pack values. </span>
              {data.sampleBanner}
            </span>
          </div>
        )}

        {/* score + counts */}
        <section aria-labelledby="summary-heading" className="rounded-lg border border-line bg-surface p-5 shadow-1 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="summary-heading" className="label-mono text-[11px] uppercase tracking-[0.14em] text-ink-2">
              Check summary
            </h2>
            <span className="text-xs text-ink-2">{total} rules evaluated · {data.check.durationMs ?? 0} ms</span>
          </div>

          <div className="mt-4 grid gap-5 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)] sm:items-center">
            <div>
              <div className="flex items-baseline gap-2">
                <span className={cn("font-mono text-5xl font-medium tabular-nums tracking-tight", ready ? "text-pass" : "text-fail")}>
                  {pct}
                </span>
                <span className="text-lg text-ink-2">%</span>
              </div>
              <p className="mt-1 text-sm text-ink">
                <span className="font-medium">{passed}</span> of {applicable} applicable checks passed
              </p>
              <p className={cn("mt-1 text-xs font-medium", ready ? "text-pass" : "text-fail")}>
                {ready ? "No blocking failures in this pre-check." : `${fails} failure${fails === 1 ? "" : "s"} to fix before submission.`}
              </p>
              <div
                className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-2"
                role="progressbar"
                aria-label="Checks passed"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
              >
                <div className={cn("h-full rounded-full", ready ? "bg-pass" : "bg-fail")} style={{ width: `${pct}%` }} />
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Pass", value: passed, tone: "text-pass", bg: "bg-pass-wash border-pass/25" },
                { label: "Fail", value: fails, tone: "text-fail", bg: "bg-fail-wash border-fail/25" },
                { label: "Warning", value: warnings, tone: "text-warn", bg: "bg-warn-wash border-warn/25" },
                { label: "Needs info", value: needsInfo, tone: "text-needs", bg: "bg-needs-wash border-needs/25" },
              ].map((tile) => (
                <div key={tile.label} className={cn("rounded-md border px-3 py-2.5", tile.bg)}>
                  <dt className="text-[11px] font-medium text-ink-2">{tile.label}</dt>
                  <dd className={cn("font-mono text-2xl font-medium tabular-nums", tile.tone)}>{tile.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          {na > 0 && (
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-2">
              <Info className="size-3.5" aria-hidden="true" />
              {na} rules did not apply to this plot's use, size or road width and are excluded from the score.
            </p>
          )}
        </section>

        {/* findings */}
        <section aria-labelledby="findings-heading" className="rounded-lg border border-line bg-surface shadow-1">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-line px-5 py-4 sm:px-6">
            <div>
              <h2 id="findings-heading" className="text-base font-semibold text-ink">
                Findings by category
              </h2>
              <p className="mt-0.5 text-xs text-ink-2">Measured against the allowed value from the pack, with the clause cited.</p>
            </div>
            <span className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">{data.findings.length} findings</span>
          </div>

          {grouped.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-ink-2 sm:px-6">This check has no findings yet.</p>
          ) : (
            <div className="divide-y divide-line">
              {grouped.map((group) => (
                <details key={group.category} open={group.fails > 0 || group.warnings > 0} className="group/cat">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 hover:bg-surface-2/50 sm:px-6 [&::-webkit-details-marker]:hidden">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="text-[13px] font-medium text-ink">{group.category}</span>
                      <span className="label-mono text-[10px] text-ink-2">{group.items.length}</span>
                      {group.fails > 0 && <span className="pill pill-fail">{group.fails} fail</span>}
                      {group.warnings > 0 && <span className="pill pill-warn">{group.warnings} warn</span>}
                    </span>
                    <span className="label-mono shrink-0 text-[10px] uppercase tracking-[0.1em] text-ink-2 group-open/cat:hidden">Show</span>
                    <span className="label-mono hidden shrink-0 text-[10px] uppercase tracking-[0.1em] text-ink-2 group-open/cat:inline">Hide</span>
                  </summary>

                  <ul className="space-y-2 px-3 pb-4 sm:px-4">
                    {group.items.map((finding) => {
                      const serious = finding.status === "fail" || finding.status === "warning" || finding.status === "needs_info";
                      return (
                        <li
                          key={finding.id}
                          className={cn(
                            "rounded-md border px-3.5 py-3",
                            serious ? "border-line bg-surface-2/40" : "border-transparent bg-transparent",
                          )}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="label-mono rounded-sm border border-line bg-surface px-1.5 py-px text-[10px] text-ink-2">
                                  {finding.ruleCode}
                                </span>
                                <span className={cn("text-[13px]", serious ? "font-medium text-ink" : "text-ink")}>{finding.title}</span>
                              </div>
                              <p className="mt-1 text-xs leading-5 text-ink-2">
                                Measured{" "}
                                <span className="font-mono text-ink">
                                  {formatValue(finding.measured, finding.unit, units)}
                                </span>{" "}
                                · Allowed{" "}
                                <span className="font-mono text-ink">
                                  {formatValue(finding.allowed, finding.unit, units)}
                                </span>
                                {finding.clauseRef && finding.clauseRef !== "—" ? ` · Clause ${finding.clauseRef}` : ""}
                              </p>
                            </div>
                            <StatusPill status={finding.status} />
                          </div>

                          {serious && (
                            <div className="mt-2 space-y-1.5 border-t border-line/80 pt-2 text-xs leading-5">
                              <p className="text-ink-2">{finding.explanation}</p>
                              {finding.fix && (
                                <p className="flex items-start gap-1.5 text-ink">
                                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warn" aria-hidden="true" />
                                  <span>
                                    <span className="font-medium">Fix: </span>
                                    {finding.fix}
                                  </span>
                                </p>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </details>
              ))}
            </div>
          )}
        </section>

        {/* documents */}
        <section aria-labelledby="documents-heading" className="rounded-lg border border-line bg-surface shadow-1">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-line px-5 py-4 sm:px-6">
            <div>
              <h2 id="documents-heading" className="text-base font-semibold text-ink">
                Document checklist
              </h2>
              <p className="mt-0.5 text-xs text-ink-2">
                {docsAttached} of {requiredDocs.length} required documents attached
                {docsAttention > 0 ? ` · ${docsAttention} need attention` : ""}.
              </p>
            </div>
            <span className="pill pill-neutral">{docsAttached}/{requiredDocs.length}</span>
          </div>
          {requiredDocs.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-ink-2 sm:px-6">No documents are required by this pack.</p>
          ) : (
            <ul className="divide-y divide-line">
              {requiredDocs.map((doc) => {
                const tone = CHECKLIST_TONE[doc.status];
                return (
                  <li key={doc.key} className="flex items-start justify-between gap-3 px-5 py-3 sm:px-6">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <FileText className="mt-0.5 size-4 shrink-0 text-ink-2" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-ink">{doc.title}</div>
                        <div className="text-xs leading-5 text-ink-2">
                          {doc.expiresOn ? `Valid until ${formatDate(doc.expiresOn)}` : doc.reason}
                        </div>
                      </div>
                    </div>
                    <span className={cn("pill", tone.pill)}>{tone.label}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* disclaimer + footer */}
        <footer className="rounded-lg border border-line bg-surface-2/50 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-ink-2" aria-hidden="true" />
            <div>
              <h2 className="text-[13px] font-semibold text-ink">Pre-check, not approval</h2>
              <p className="mt-1 text-xs leading-5 text-ink-2">{data.disclaimer}</p>
            </div>
          </div>
          <dl className="mt-4 grid gap-3 border-t border-line pt-4 text-xs sm:grid-cols-3">
            <div className="flex items-start gap-2">
              <CalendarDays className="mt-0.5 size-3.5 shrink-0 text-ink-2" aria-hidden="true" />
              <div>
                <dt className="text-ink-2">Generated</dt>
                <dd className="font-medium text-ink">{formatDateTime(data.check.ranAt)}</dd>
              </div>
            </div>
            <div>
              <dt className="text-ink-2">Shared by</dt>
              <dd className="font-medium text-ink">{data.firm.name}</dd>
            </div>
            <div>
              <dt className="text-ink-2">Rule pack</dt>
              <dd className="font-medium text-ink">
                v{data.pack.version} · {PACK_LABEL[data.pack.status] ?? data.pack.status}
              </dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap items-center gap-2 print:hidden">
            <Button asChild size="sm" variant="outline">
              <a href={pdfHref} target="_blank" rel="noopener noreferrer">
                <Download className="size-4" aria-hidden="true" /> Download PDF
              </a>
            </Button>
            <span className="flex items-center gap-1 text-[11px] text-ink-2">
              <CheckCircle2 className="size-3.5 text-pass" aria-hidden="true" /> Opens in a new tab
            </span>
          </div>
          <DeveloperCredit className="mt-4" />
        </footer>
      </article>
    </PageShell>
  );
}
