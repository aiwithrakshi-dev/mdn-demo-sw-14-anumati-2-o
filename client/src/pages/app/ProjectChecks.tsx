import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ClipboardCheck, Loader2, Play } from "lucide-react";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingBlock, SectionTitle } from "@/components/product/common";
import { useProject, useProjectId, useRunCheck } from "@/components/project/useProject";
import { FindingTable } from "@/components/project/FindingTable";
import { checkStatusTone } from "@/components/project/helpers";
import type { CheckDetail, CheckRow } from "@/components/project/types";

export default function ProjectChecks() {
  const projectId = useProjectId();
  const { project, isLoading, error, refetch } = useProject();
  const { can } = useAuth();
  const runCheck = useRunCheck(projectId);
  const navigate = useNavigate();

  const checksQuery = useQuery({
    queryKey: qk.projectTab(projectId, "checks"),
    queryFn: () => api<{ items: CheckRow[] }>(`/projects/${projectId}/checks`),
    enabled: Boolean(project),
  });

  const checks = checksQuery.data?.items ?? [];
  const latest = checks[0] ?? null;
  const checkQuery = useQuery({
    queryKey: qk.check(latest?.id ?? "none"),
    queryFn: () => api<CheckDetail>(`/checks/${latest!.id}`),
    enabled: Boolean(latest?.id),
  });

  if (isLoading && !project) return <LoadingBlock rows={6} />;
  if (error && !project) return <ErrorState error={error} onRetry={refetch} />;
  if (!project) return <LoadingBlock rows={6} />;

  const revisionLabel = (revisionId: string) => {
    const rev = (project.revisions ?? []).find((r) => r.id === revisionId);
    return rev ? `R${rev.number}` : "—";
  };
  const canRun = can("checks.run");
  const runTitle = !canRun
    ? "You need the checks.run permission to run a check."
    : !project.latestRevision
      ? "Create a revision before running a check."
      : `Run a check on R${project.latestRevision.number}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Checks</h2>
          <p className="mt-0.5 max-w-2xl text-sm text-ink-2">
            Every run evaluates the revision against the pinned rule pack. Results are a snapshot: change the plan and run again.
          </p>
        </div>
        <Button
          onClick={() => project.latestRevision && runCheck.mutate(project.latestRevision.id)}
          disabled={!project.latestRevision || !canRun || runCheck.isPending}
          title={runTitle}
        >
          {runCheck.isPending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
          {runCheck.isPending ? "Running" : "Run check"}
        </Button>
      </div>

      {checksQuery.isLoading ? (
        <LoadingBlock rows={5} />
      ) : checksQuery.error ? (
        <ErrorState error={checksQuery.error} onRetry={() => void checksQuery.refetch()} />
      ) : checks.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="size-6" />}
          title="No checks yet"
          description="Run the first check to see how this revision measures up against the rule pack."
          action={
            <Button onClick={() => project.latestRevision && runCheck.mutate(project.latestRevision.id)} disabled={!project.latestRevision || !canRun} title={runTitle}>
              <Play className="size-4" /> Run first check
            </Button>
          }
        />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-lg border border-line bg-surface [contain:layout] md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-ink-2">
                  <th scope="col" className="px-4 py-2.5 font-medium">Run</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Revision</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Pack</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Pass</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Fail</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Warn</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Needs</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Duration</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
                  <th scope="col" className="w-10 px-4 py-2.5"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {checks.map((check, index) => {
                  const status = checkStatusTone(check.summary);
                  const isLatest = index === 0;
                  return (
                    <tr
                      key={check.id}
                      onClick={() => navigate(`/app/checks/${check.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          navigate(`/app/checks/${check.id}`);
                        }
                      }}
                      tabIndex={0}
                      role="link"
                      aria-label={`Open check from ${formatDateTime(check.ranAt)}`}
                      className={cn(
                        "cursor-pointer border-b border-line/70 last:border-0 hover:bg-surface-2/60 focus-visible:outline-2 focus-visible:outline-primary",
                        isLatest && "bg-primary-wash/30",
                      )}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs tabular-nums">{formatDateTime(check.ranAt)}</span>
                          {isLatest && <span className="pill pill-info text-[10px]">Latest</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{revisionLabel(check.revisionId)}</td>
                      <td className="px-4 py-3 text-xs text-ink-2">
                        {check.packId === project.pinnedPackId ? `v${project.pack.version}` : "Older pack"}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-pass">{check.summary.pass ?? 0}</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-fail">{check.summary.fail ?? 0}</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-warn">{check.summary.warning ?? 0}</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-needs">{check.summary.needs_info ?? 0}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-ink-2">{check.durationMs} ms</td>
                      <td className="px-4 py-3"><span className={cn("pill", status.tone)}>{status.label}</span></td>
                      <td className="px-4 py-3 text-right text-ink-2"><ArrowRight className="size-4" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="space-y-2 md:hidden">
            {checks.map((check, index) => {
              const status = checkStatusTone(check.summary);
              return (
                <li key={check.id}>
                  <Link
                    to={`/app/checks/${check.id}`}
                    className={cn("block rounded-lg border border-line bg-surface p-3 hover:border-primary/40", index === 0 && "border-primary/40 bg-primary-wash/20")}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs tabular-nums">{formatDateTime(check.ranAt)}</span>
                      <span className={cn("pill", status.tone)}>{status.label}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-2">
                      <span className="font-mono">{revisionLabel(check.revisionId)}</span>
                      {index === 0 && <span className="pill pill-info text-[10px]">Latest</span>}
                      <span>v{project.pack.version}</span>
                      <span>{check.durationMs} ms</span>
                    </div>
                    <div className="mt-2 flex gap-3 font-mono text-xs tabular-nums">
                      <span className="text-pass">{check.summary.pass ?? 0} pass</span>
                      <span className="text-fail">{check.summary.fail ?? 0} fail</span>
                      <span className="text-warn">{check.summary.warning ?? 0} warn</span>
                      <span className="text-needs">{check.summary.needs_info ?? 0} needs</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>

          <p className="text-xs text-ink-2">
            {checks.length} check run{checks.length === 1 ? "" : "s"} · newest first. The latest run is highlighted.
          </p>
        </>
      )}

      {latest && (
        <section className="rounded-lg border border-line bg-surface p-4 sm:p-5" aria-labelledby="latest-findings-heading">
          <SectionTitle
            action={
              <Button asChild variant="outline" size="sm">
                <Link to={`/app/checks/${latest.id}`}>Open full check <ArrowRight className="size-3.5" /></Link>
              </Button>
            }
          >
            <span id="latest-findings-heading">Latest check findings</span>
          </SectionTitle>
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-2">
            <span className="font-mono">{revisionLabel(latest.revisionId)}</span>
            <span>{formatDateTime(latest.ranAt)}</span>
            <span className={cn("pill", checkStatusTone(latest.summary).tone)}>{checkStatusTone(latest.summary).label}</span>
          </div>
          {checkQuery.isLoading ? (
            <LoadingBlock rows={4} />
          ) : checkQuery.error ? (
            <ErrorState error={checkQuery.error} onRetry={() => void checkQuery.refetch()} />
          ) : (
            <FindingTable findings={checkQuery.data?.findings ?? []} checkId={latest.id} />
          )}
        </section>
      )}
    </div>
  );
}
