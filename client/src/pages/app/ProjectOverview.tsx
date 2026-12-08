import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle, ArrowRight, CheckCircle2, ClipboardCheck, FileCheck2, FileWarning, Gauge, Layers,
  ListChecks, Send, Upload,
} from "lucide-react";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime, relativeDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { KPI, EmptyState, ErrorState, LoadingBlock, SectionTitle, StatusPill } from "@/components/product/common";
import { useProject, useProjectId, useRunCheck, useTeamMap } from "@/components/project/useProject";
import { FindingTable } from "@/components/project/FindingTable";
import { ChecklistStatusPill } from "@/components/project/ChecklistItem";
import { actionLabel, checkStatusTone, daysBetween } from "@/components/project/helpers";
import type { ActivityPayload, CheckDetail, ChecklistPayload, Finding } from "@/components/project/types";

type ReportRow = { id: string; status: string; createdAt: string };

const SEVERITY: Record<Finding["status"], number> = { fail: 0, needs_info: 1, warning: 2, pass: 3, not_applicable: 4 };

export default function ProjectOverview() {
  const projectId = useProjectId();
  const { project, isLoading, error, refetch } = useProject();
  const { can } = useAuth();
  const runCheck = useRunCheck(projectId);
  const team = useTeamMap();

  const latestCheck = project?.latestCheck ?? null;
  const checkQuery = useQuery({
    queryKey: qk.check(latestCheck?.id ?? "none"),
    queryFn: () => api<CheckDetail>(`/checks/${latestCheck!.id}`),
    enabled: Boolean(latestCheck?.id),
  });
  const checklistQuery = useQuery({
    queryKey: qk.projectTab(projectId, "checklist"),
    queryFn: () => api<ChecklistPayload>(`/projects/${projectId}/checklist`),
    enabled: Boolean(project),
  });
  const activityQuery = useQuery({
    queryKey: qk.projectTab(projectId, "activity"),
    queryFn: () => api<ActivityPayload>(`/projects/${projectId}/activity`),
    enabled: Boolean(project),
  });
  const reportsQuery = useQuery({
    queryKey: qk.projectTab(projectId, "reports"),
    queryFn: () => api<{ items: ReportRow[] }>(`/projects/${projectId}/reports`),
    enabled: Boolean(project),
  });

  if (isLoading && !project) return <LoadingBlock rows={6} />;
  if (error && !project) return <ErrorState error={error} onRetry={refetch} />;
  if (!project) return <LoadingBlock rows={6} />;

  const findings = checkQuery.data?.findings ?? [];
  const openFails = findings.filter((f) => f.status === "fail" && f.resolution !== "fixed").length;
  const warnings = findings.filter((f) => f.status === "warning" && f.resolution !== "accepted_with_note").length;
  const needsInfo = findings.filter((f) => f.status === "needs_info").length;
  const applicable = findings.filter((f) => f.status !== "not_applicable").length;
  const passed = findings.filter((f) => f.status === "pass").length;
  const score = applicable > 0 ? Math.round((passed / applicable) * 100) : null;
  const daysSince = daysBetween(project.latestCheck?.ranAt);
  const checklist = checklistQuery.data?.summary ?? project.checklist;
  const entries = checklistQuery.data?.entries ?? [];
  const attention = entries.filter((e) => e.status !== "present");
  const reports = reportsQuery.data?.items ?? [];
  const latestReport = reports[0];

  const topIssues = [...findings]
    .filter((f) => f.status === "fail" || f.status === "needs_info" || f.status === "warning")
    .sort((a, b) => SEVERITY[a.status] - SEVERITY[b.status])
    .slice(0, 5);

  const nextSteps: { label: string; detail: string; to: string; done: boolean; blocked?: string }[] = [
    {
      label: openFails + needsInfo > 0 ? `Resolve ${openFails + needsInfo} failing finding${openFails + needsInfo === 1 ? "" : "s"}` : "Failures resolved",
      detail: openFails + needsInfo > 0 ? `${openFails} fail · ${needsInfo} need info. Fix the drawing or plan values, then run the check again.` : "The latest check has no open failures.",
      to: project.latestCheck ? `/app/checks/${project.latestCheck.id}` : `/app/projects/${projectId}/checks`,
      done: findings.length > 0 && openFails + needsInfo === 0,
    },
    {
      label: attention.length > 0 ? `Upload ${attention.length} document${attention.length === 1 ? "" : "s"}` : "Documents complete",
      detail: attention.length > 0 ? `${checklist?.missing ?? 0} missing · ${checklist?.expired ?? 0} expired · ${checklist?.expiring ?? 0} expiring soon.` : "Every required document is on file.",
      to: `/app/projects/${projectId}/documents`,
      done: Boolean(checklist?.complete),
    },
    {
      label: "Review measured plan values",
      detail: "Check setbacks, FAR area and height against the drawing before generating the report.",
      to: `/app/projects/${projectId}/plan-data`,
      done: false,
    },
    {
      label: latestReport ? "Pre-check report generated" : "Generate the pre-check report",
      detail: latestReport ? `Latest report is ${latestReport.status}.` : "Build a PDF for the client or the authority file.",
      to: latestReport ? `/app/reports/${latestReport.id}` : "/app/reports",
      done: Boolean(latestReport),
    },
    {
      label: "Submit to the authority",
      detail: "Record the submission reference and track authority queries.",
      to: `/app/projects/${projectId}/submission`,
      done: ["submitted", "query", "approved", "rejected"].includes(project.status),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KPI
          label="Compliance"
          value={score === null ? "—" : `${score}%`}
          tone={score === null ? "default" : score >= 90 ? "pass" : score >= 70 ? "warn" : "fail"}
          hint={applicable > 0 ? `${passed} of ${applicable} applicable rules pass` : "No check yet"}
          icon={<Gauge className="size-4" />}
        />
        <KPI label="Open fails" value={findings.length ? openFails : "—"} tone={openFails ? "fail" : "default"} hint={findings.length ? "Rules the plan breaks" : "Run a check"} icon={<AlertTriangle className="size-4" />} />
        <KPI label="Warnings" value={findings.length ? warnings : "—"} tone={warnings ? "warn" : "default"} hint="Review or accept with a note" icon={<FileWarning className="size-4" />} />
        <KPI label="Needs info" value={findings.length ? needsInfo : "—"} tone={needsInfo ? "warn" : "default"} hint="Values the rules could not read" icon={<ListChecks className="size-4" />} />
        <KPI
          label="Checklist"
          value={checklist ? `${checklist.present}/${checklist.total}` : "—"}
          tone={checklist?.complete ? "pass" : checklist && checklist.present < checklist.total ? "warn" : "default"}
          hint={checklist ? (checklist.complete ? "All required documents on file" : `${checklist.missing + checklist.expired} need action`) : "No checklist"}
          icon={<FileCheck2 className="size-4" />}
        />
        <KPI
          label="Since last check"
          value={daysSince === null ? "—" : daysSince === 0 ? "Today" : `${daysSince}d`}
          hint={project.latestCheck ? formatDate(project.latestCheck.ranAt) : "Never checked"}
          icon={<ClipboardCheck className="size-4" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="min-w-0 space-y-5 xl:col-span-2">
          <section className="rounded-lg border border-line bg-surface p-4 sm:p-5" aria-labelledby="latest-check-heading">
            <SectionTitle
              action={
                project.latestCheck ? (
                  <Button asChild variant="outline" size="sm">
                    <Link to={`/app/checks/${project.latestCheck.id}`}>Open check <ArrowRight className="size-3.5" /></Link>
                  </Button>
                ) : can("checks.run") && project.latestRevision ? (
                  <Button size="sm" onClick={() => runCheck.mutate(project.latestRevision!.id)} disabled={runCheck.isPending}>
                    Run first check
                  </Button>
                ) : null
              }
            >
              <span id="latest-check-heading">Latest check</span>
            </SectionTitle>

            {!project.latestCheck ? (
              <EmptyState
                icon={<ClipboardCheck className="size-6" />}
                title="No check has run yet"
                description="Anumati checks the latest revision against the pinned rule pack and lists what needs fixing."
              />
            ) : checkQuery.isLoading ? (
              <LoadingBlock rows={4} />
            ) : checkQuery.error ? (
              <ErrorState error={checkQuery.error} onRetry={() => void checkQuery.refetch()} />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                  <span className={cn("pill", checkStatusTone(project.latestCheck.summary).tone)}>{checkStatusTone(project.latestCheck.summary).label}</span>
                  <span className="font-mono text-xs tabular-nums text-ink-2">R{project.latestRevision?.number ?? "—"}</span>
                  <span className="text-xs text-ink-2">{formatDateTime(project.latestCheck.ranAt)}</span>
                  <span className="text-xs text-ink-2">· {project.latestCheck.durationMs} ms</span>
                  <span className="text-xs text-ink-2">· {project.latestCheck.summary.total ?? 0} rules evaluated</span>
                </div>

                <CategoryBreakdown findings={findings} />

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-2">Top issues</h3>
                    <span className="text-[11px] text-ink-2">{topIssues.length} of {findings.filter((f) => f.status !== "pass" && f.status !== "not_applicable").length}</span>
                  </div>
                  {topIssues.length === 0 ? (
                    <p className="flex items-center gap-2 rounded-md border border-pass/30 bg-pass-wash px-3 py-3 text-sm text-pass">
                      <CheckCircle2 className="size-4" /> No open failures, warnings or missing values on this check.
                    </p>
                  ) : (
                    <FindingTable findings={topIssues} checkId={project.latestCheck.id} showFilters={false} hideCategory={false} />
                  )}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-lg border border-line bg-surface p-4 sm:p-5" aria-labelledby="checklist-heading">
            <SectionTitle
              action={
                <Button asChild variant="ghost" size="sm">
                  <Link to={`/app/projects/${projectId}/documents`}>Open documents <ArrowRight className="size-3.5" /></Link>
                </Button>
              }
            >
              <span id="checklist-heading">Document checklist</span>
            </SectionTitle>
            {checklistQuery.isLoading ? (
              <LoadingBlock rows={3} />
            ) : checklistQuery.error ? (
              <ErrorState error={checklistQuery.error} onRetry={() => void checklistQuery.refetch()} />
            ) : !checklist ? (
              <EmptyState title="No checklist for this pack" description="The pinned rule pack does not define a document checklist." />
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs text-ink-2">
                    <span>{checklist.present} of {checklist.total} required documents on file</span>
                    <span className="font-mono tabular-nums">{Math.round((checklist.present / Math.max(1, checklist.total)) * 100)}%</span>
                  </div>
                  <Progress value={(checklist.present / Math.max(1, checklist.total)) * 100} aria-label="Checklist completeness" />
                </div>
                {attention.length === 0 ? (
                  <p className="flex items-center gap-2 text-sm text-pass"><CheckCircle2 className="size-4" /> All required documents are on file.</p>
                ) : (
                  <ul className="divide-y divide-line rounded-md border border-line">
                    {attention.slice(0, 5).map((entry) => (
                      <li key={entry.key} className="flex items-center justify-between gap-3 px-3 py-2.5">
                        <div className="min-w-0">
                          <div className="truncate text-sm">{entry.title}</div>
                          <div className="text-[11px] text-ink-2">{entry.reason}</div>
                        </div>
                        <ChecklistStatusPill status={entry.status} />
                      </li>
                    ))}
                    {attention.length > 5 && <li className="px-3 py-2 text-xs text-ink-2">+{attention.length - 5} more need action</li>}
                  </ul>
                )}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-5">
          <section className="rounded-lg border border-line bg-surface p-4 sm:p-5" aria-labelledby="next-steps-heading">
            <SectionTitle><span id="next-steps-heading">Next steps</span></SectionTitle>
            <p className="mb-3 text-xs text-ink-2">
              Recommended next action: <span className="font-medium text-ink">{project.nextAction}</span>
            </p>
            <ol className="space-y-3">
              {nextSteps.map((step, index) => (
                <li key={step.label} className="flex gap-3">
                  <span
                    className={cn(
                      "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px]",
                      step.done ? "border-pass bg-pass text-white" : "border-line bg-paper text-ink-2",
                    )}
                    aria-hidden="true"
                  >
                    {step.done ? <CheckCircle2 className="size-3.5" /> : index + 1}
                  </span>
                  <div className="min-w-0">
                    <Link to={step.to} className={cn("text-sm font-medium hover:text-primary hover:underline", step.done ? "text-ink-2 line-through decoration-line" : "text-ink")}>
                      {step.label}
                    </Link>
                    <p className="text-[11px] leading-relaxed text-ink-2">{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-lg border border-line bg-surface p-4 sm:p-5" aria-labelledby="revision-heading">
            <SectionTitle
              action={
                <Button asChild variant="ghost" size="sm">
                  <Link to={`/app/projects/${projectId}/revisions`}>All revisions</Link>
                </Button>
              }
            >
              <span id="revision-heading">Current revision</span>
            </SectionTitle>
            {project.latestRevision ? (
              <div className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-3xl font-medium tabular-nums">R{project.latestRevision.number}</span>
                  <span className={cn("pill", project.latestRevision.sanctioned ? "pill-pass" : "pill-neutral")}>
                    {project.latestRevision.sanctioned ? "Sanctioned" : "Working copy"}
                  </span>
                </div>
                <p className="text-sm text-ink-2">{project.latestRevision.note ?? "No revision note."}</p>
                <div className="dim-line" />
                <dl className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <dt className="text-ink-2">Created</dt>
                    <dd className="font-mono tabular-nums">{formatDate(project.latestRevision.createdAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-2">Revisions</dt>
                    <dd className="font-mono tabular-nums">{project.revisionCount}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-2">Rule pack</dt>
                    <dd>v{project.pack.version} · {project.pack.status}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-2">Checklist</dt>
                    <dd>{checklist ? `${checklist.present}/${checklist.total}` : "—"}</dd>
                  </div>
                </dl>
              </div>
            ) : (
              <EmptyState icon={<Upload className="size-5" />} title="No revision yet" description="Upload a drawing to create the first revision." />
            )}
          </section>

          <section className="rounded-lg border border-line bg-surface p-4 sm:p-5" aria-labelledby="activity-heading">
            <SectionTitle
              action={
                <Button asChild variant="ghost" size="sm">
                  <Link to={`/app/projects/${projectId}/activity`}>View all</Link>
                </Button>
              }
            >
              <span id="activity-heading">Recent activity</span>
            </SectionTitle>
            {activityQuery.isLoading ? (
              <LoadingBlock rows={3} />
            ) : activityQuery.error ? (
              <ErrorState error={activityQuery.error} onRetry={() => void activityQuery.refetch()} />
            ) : (activityQuery.data?.items.length ?? 0) === 0 ? (
              <p className="text-sm text-ink-2">No activity recorded yet.</p>
            ) : (
              <ol className="space-y-3">
                {activityQuery.data!.items.slice(0, 6).map((entry) => {
                  const actor = entry.actorId ? team.get(entry.actorId)?.name : null;
                  return (
                    <li key={entry.id} className="flex gap-2.5">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-sm">{actionLabel(entry.action)}</div>
                        <div className="truncate text-[11px] text-ink-2">{entry.summary}</div>
                        <div className="text-[11px] text-ink-2">{actor ?? "Team member"} · {relativeDate(entry.createdAt)}</div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function CategoryBreakdown({ findings }: { findings: Finding[] }) {
  if (findings.length === 0) return null;
  const map = new Map<string, { pass: number; fail: number; warning: number; needs_info: number }>();
  for (const finding of findings) {
    if (finding.status === "not_applicable") continue;
    const row = map.get(finding.category) ?? { pass: 0, fail: 0, warning: 0, needs_info: 0 };
    row[finding.status] += 1;
    map.set(finding.category, row);
  }
  const rows = Array.from(map.entries()).sort((a, b) => {
    const badA = a[1].fail * 3 + a[1].needs_info * 2 + a[1].warning;
    const badB = b[1].fail * 3 + b[1].needs_info * 2 + b[1].warning;
    return badB - badA || a[0].localeCompare(b[0]);
  });

  return (
    <div className="space-y-2" aria-label="Findings by category">
      {rows.map(([category, counts]) => {
        const total = counts.pass + counts.fail + counts.warning + counts.needs_info;
        const segments = [
          { key: "fail", value: counts.fail, className: "bg-fail" },
          { key: "needs", value: counts.needs_info, className: "bg-needs" },
          { key: "warn", value: counts.warning, className: "bg-warn" },
          { key: "pass", value: counts.pass, className: "bg-pass" },
        ];
        return (
          <div key={category} className="grid grid-cols-[7rem_1fr_auto] items-center gap-2 sm:grid-cols-[10rem_1fr_auto]">
            <span className="truncate text-xs text-ink-2" title={category}>{category}</span>
            <span className="flex h-2.5 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${category}: ${counts.fail} fail, ${counts.needs_info} needs info, ${counts.warning} warning, ${counts.pass} pass`}>
              {segments.map((s) =>
                s.value > 0 ? <span key={s.key} className={s.className} style={{ width: `${(s.value / total) * 100}%` }} /> : null,
              )}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-ink-2">
              {counts.fail > 0 && <span className="text-fail">{counts.fail}F </span>}
              {counts.warning > 0 && <span className="text-warn">{counts.warning}W </span>}
              {counts.needs_info > 0 && <span className="text-needs">{counts.needs_info}N </span>}
              {counts.pass}P
            </span>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-3 pt-1 text-[10px] text-ink-2">
        <Legend className="bg-fail" label="Fail" />
        <Legend className="bg-needs" label="Needs info" />
        <Legend className="bg-warn" label="Warning" />
        <Legend className="bg-pass" label="Pass" />
      </div>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1"><span className={cn("size-2 rounded-sm", className)} aria-hidden="true" />{label}</span>
  );
}
