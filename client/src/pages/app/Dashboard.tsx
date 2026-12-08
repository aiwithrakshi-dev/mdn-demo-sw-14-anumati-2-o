import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from "recharts";
import {
  AlertTriangle, CheckCircle2, ChevronRight, ClipboardList, FolderKanban, Gauge, Layers, Send, Target,
} from "lucide-react";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, relativeDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PROJECT_STATUS_LABEL, PRECHECK_DISCLAIMER, type ProjectStatus } from "@shared/constants";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  EmptyState, ErrorState, KPI, NewProjectButton, PageHeader, SectionTitle, StatusPill,
} from "@/components/product/common";

type TrendPoint = { week: string; checks: number; fails: number };

type DashboardData = {
  kpis: {
    active: number;
    ready: number;
    openFails: number;
    firstTimeRight: number;
    totalProjects: number;
    decidedSubmissions: number;
  };
  needsYou: {
    fails: { id: string; checkId: string; ruleCode: string; category: string; explanation: string | null; project: string; projectId?: string }[];
    queries: { id: string; text: string; dueOn: string | null; project: string }[];
    documents: { id: string; title: string; status: string; expiresOn: string | null; project: string }[];
    reports: { id: string; project: string; createdAt: string }[];
  };
  byStatus: Record<string, number>;
  recentChecks: {
    id: string;
    project: string;
    ranAt: string;
    summary: Record<string, number> | null;
    durationMs: number;
  }[];
  trend: TrendPoint[];
};

const STATUS_ORDER: ProjectStatus[] = [
  "draft", "checking", "needs_fixes", "ready", "submitted", "query", "approved", "rejected",
];

const STATUS_BAR: Record<ProjectStatus, string> = {
  draft: "bg-ink-2/50",
  checking: "bg-warn",
  needs_fixes: "bg-fail",
  ready: "bg-pass",
  submitted: "bg-primary",
  query: "bg-warn",
  approved: "bg-pass",
  rejected: "bg-fail",
};

function greetingPart(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function TrendTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  const checks = payload.find((p) => p.dataKey === "checks")?.value ?? 0;
  const fails = payload.find((p) => p.dataKey === "fails")?.value ?? 0;
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-1">
      <div className="label-mono mb-1 text-[10px] uppercase tracking-wider text-ink-2">Week of {label}</div>
      <div className="flex items-center justify-between gap-4 text-ink">
        <span>Checks</span>
        <span className="font-mono tabular-nums">{checks}</span>
      </div>
      <div className="flex items-center justify-between gap-4 text-ink">
        <span>Failing findings</span>
        <span className="font-mono tabular-nums text-fail">{fails}</span>
      </div>
    </div>
  );
}

function NeedRow({
  href,
  badge,
  title,
  meta,
  tone,
}: {
  href: string;
  badge: string;
  title: string;
  meta: string;
  tone: "fail" | "warn" | "needs" | "info";
}) {
  return (
    <li>
      <Link
        to={href}
        className="group flex items-start gap-3 rounded-md border border-transparent px-2 py-2.5 transition-colors hover:border-line hover:bg-surface-2"
      >
        <span
          aria-hidden="true"
          className={cn(
            "mt-1.5 size-1.5 shrink-0 rounded-full",
            tone === "fail" && "bg-fail",
            tone === "warn" && "bg-warn",
            tone === "needs" && "bg-needs",
            tone === "info" && "bg-primary",
          )}
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="label-mono text-[10px] uppercase tracking-wider text-ink-2">{badge}</span>
            <span className="text-sm font-medium text-ink group-hover:underline">{title}</span>
          </span>
          <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-ink-2">{meta}</span>
        </span>
        <ChevronRight className="mt-1 size-4 shrink-0 text-ink-2" aria-hidden="true" />
      </Link>
    </li>
  );
}

function TabEmpty({ children }: { children: string }) {
  return <p className="px-2 py-10 text-center text-sm text-ink-2">{children}</p>;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-[104px] w-full" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Skeleton className="h-80 w-full lg:col-span-2" />
        <Skeleton className="h-80 w-full" />
      </div>
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-56 w-full" />
    </div>
  );
}

export default function Dashboard() {
  const { me } = useAuth();
  const dashboard = useQuery({
    queryKey: qk.dashboard,
    queryFn: () => api<DashboardData>("/dashboard"),
  });
  const projectIndex = useQuery({
    queryKey: ["dashboard", "project-index"],
    queryFn: () => api<{ items: { id: string; name: string }[] }>("/projects?limit=100"),
    staleTime: 60_000,
  });

  const projectIdByName = useMemo(
    () => new Map((projectIndex.data?.items ?? []).map((p) => [p.name, p.id])),
    [projectIndex.data],
  );

  const data = dashboard.data;
  const firstName = me?.user?.name?.split(" ")[0] ?? "there";
  const orgName = me?.org?.name ?? "your workspace";

  const projectHref = (name: string, tab?: string) => {
    const id = projectIdByName.get(name);
    if (id) return tab ? `/app/projects/${id}/${tab}` : `/app/projects/${id}`;
    return `/app/projects?q=${encodeURIComponent(name)}`;
  };

  const statusRows = useMemo(() => {
    const byStatus = data?.byStatus ?? {};
    const total = STATUS_ORDER.reduce((sum, s) => sum + (byStatus[s] ?? 0), 0);
    const max = Math.max(1, ...STATUS_ORDER.map((s) => byStatus[s] ?? 0));
    return STATUS_ORDER.map((status) => ({
      status,
      count: byStatus[status] ?? 0,
      pct: total ? ((byStatus[status] ?? 0) / total) * 100 : 0,
      width: ((byStatus[status] ?? 0) / max) * 100,
    }));
  }, [data?.byStatus]);

  const needsCount =
    (data?.needsYou.fails.length ?? 0) +
    (data?.needsYou.queries.length ?? 0) +
    (data?.needsYou.documents.length ?? 0) +
    (data?.needsYou.reports.length ?? 0);

  const hasProjects = (data?.kpis.totalProjects ?? 0) > 0;

  return (
    <div>
      <PageHeader
        eyebrow={orgName}
        title="Dashboard"
        description={
          <>
            {greetingPart()}, {firstName}. Here is what needs your attention before the next submission.
          </>
        }
        actions={<NewProjectButton />}
      />

      {dashboard.isLoading ? (
        <DashboardSkeleton />
      ) : dashboard.isError || !data ? (
        <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />
      ) : (
        <div className="space-y-6">
          <section aria-label="Key figures" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <KPI label="Active" value={data.kpis.active} hint="Open projects" icon={<FolderKanban className="size-4" />} />
            <KPI label="Ready to submit" value={data.kpis.ready} tone="pass" hint="All checks passing" icon={<CheckCircle2 className="size-4" />} />
            <KPI label="Open failures" value={data.kpis.openFails} tone={data.kpis.openFails ? "fail" : "default"} hint="In latest checks" icon={<AlertTriangle className="size-4" />} />
            <KPI label="First-time right" value={`${Math.round(data.kpis.firstTimeRight)}%`} hint={`${data.kpis.decidedSubmissions} decided submissions`} icon={<Target className="size-4" />} />
            <KPI label="Total projects" value={data.kpis.totalProjects} hint="In this workspace" icon={<Layers className="size-4" />} />
            <KPI label="Decided" value={data.kpis.decidedSubmissions} hint="Authority decisions" icon={<Send className="size-4" />} />
          </section>

          {!hasProjects ? (
            <EmptyState
              icon={<Gauge className="size-8" />}
              title="Your workspace is ready for its first project"
              description="Add a project with its plot and road dimensions, pick the rule pack, and run a pre-check before you file with the authority."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <NewProjectButton />
                  <Button variant="outline" asChild>
                    <Link to="/app/rule-packs">Browse rule packs</Link>
                  </Button>
                </div>
              }
            />
          ) : (
            <>
              <div className="grid gap-5 lg:grid-cols-3">
                <section aria-labelledby="needs-you-title" className="min-w-0 max-w-full overflow-hidden rounded-lg border border-line bg-surface lg:col-span-2">
                  <div className="flex items-center justify-between gap-3 border-b border-line px-4 pt-4">
                    <h2 id="needs-you-title" className="text-sm font-semibold uppercase tracking-wider text-ink-2">
                      Needs you
                    </h2>
                    <span className="label-mono pb-1 text-xs text-ink-2">{needsCount} open</span>
                  </div>
                  <Tabs defaultValue="fails" className="min-w-0 p-2">
                    <TabsList className="h-auto w-full max-w-full flex-wrap justify-start gap-1 bg-transparent p-0">
                      <TabsTrigger value="fails" className="gap-1.5 text-xs">
                        Failures <span className="font-mono tabular-nums text-fail">{data.needsYou.fails.length}</span>
                      </TabsTrigger>
                      <TabsTrigger value="queries" className="gap-1.5 text-xs">
                        Queries <span className="font-mono tabular-nums text-warn">{data.needsYou.queries.length}</span>
                      </TabsTrigger>
                      <TabsTrigger value="documents" className="gap-1.5 text-xs">
                        Documents <span className="font-mono tabular-nums text-warn">{data.needsYou.documents.length}</span>
                      </TabsTrigger>
                      <TabsTrigger value="reports" className="gap-1.5 text-xs">
                        Draft reports <span className="font-mono tabular-nums text-primary">{data.needsYou.reports.length}</span>
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="fails" className="mt-2">
                      {data.needsYou.fails.length === 0 ? (
                        <TabEmpty>No failing findings in the latest checks. Keep it that way.</TabEmpty>
                      ) : (
                        <ul className="divide-y divide-line/70">
                          {data.needsYou.fails.map((f) => (
                            <NeedRow
                              key={f.id}
                              href={`/app/checks/${f.checkId}`}
                              badge={f.ruleCode}
                              title={f.project}
                              meta={f.explanation ?? `${f.category} finding needs attention.`}
                              tone="fail"
                            />
                          ))}
                        </ul>
                      )}
                    </TabsContent>

                    <TabsContent value="queries" className="mt-2">
                      {data.needsYou.queries.length === 0 ? (
                        <TabEmpty>No open authority queries.</TabEmpty>
                      ) : (
                        <ul className="divide-y divide-line/70">
                          {data.needsYou.queries.map((q) => (
                            <NeedRow
                              key={q.id}
                              href={projectHref(q.project, "submission")}
                              badge={q.dueOn ? `Due ${relativeDate(q.dueOn)}` : "Authority query"}
                              title={q.project}
                              meta={q.text}
                              tone="warn"
                            />
                          ))}
                        </ul>
                      )}
                    </TabsContent>

                    <TabsContent value="documents" className="mt-2">
                      {data.needsYou.documents.length === 0 ? (
                        <TabEmpty>No documents are expiring in the next month.</TabEmpty>
                      ) : (
                        <ul className="divide-y divide-line/70">
                          {data.needsYou.documents.map((d) => (
                            <NeedRow
                              key={d.id}
                              href={projectHref(d.project, "documents")}
                              badge={d.status === "expired" ? "Expired" : "Expiring"}
                              title={`${d.title} · ${d.project}`}
                              meta={d.expiresOn ? `Valid until ${formatDate(d.expiresOn)} (${relativeDate(d.expiresOn)})` : "No expiry recorded"}
                              tone={d.status === "expired" ? "fail" : "warn"}
                            />
                          ))}
                        </ul>
                      )}
                    </TabsContent>

                    <TabsContent value="reports" className="mt-2">
                      {data.needsYou.reports.length === 0 ? (
                        <TabEmpty>No draft reports waiting for approval.</TabEmpty>
                      ) : (
                        <ul className="divide-y divide-line/70">
                          {data.needsYou.reports.map((r) => (
                            <NeedRow
                              key={r.id}
                              href={`/app/reports/${r.id}`}
                              badge="Draft report"
                              title={r.project}
                              meta={`Created ${relativeDate(r.createdAt)} · review and approve to share with the client`}
                              tone="info"
                            />
                          ))}
                        </ul>
                      )}
                    </TabsContent>
                  </Tabs>
                </section>

                <section aria-labelledby="by-status-title" className="rounded-lg border border-line bg-surface p-4">
                  <SectionTitle
                    action={
                      <Link to="/app/projects" className="text-xs text-primary hover:underline">
                        All projects
                      </Link>
                    }
                  >
                    <span id="by-status-title">Projects by status</span>
                  </SectionTitle>
                  <ul className="space-y-2.5">
                    {statusRows.map((row) => (
                      <li key={row.status}>
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="text-ink">{PROJECT_STATUS_LABEL[row.status]}</span>
                          <span className="font-mono tabular-nums text-ink-2">
                            {row.count}
                            <span className="ml-1 text-[10px]">{row.count ? `· ${Math.round(row.pct)}%` : ""}</span>
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                          <div
                            className={cn("h-full rounded-full transition-[width]", STATUS_BAR[row.status])}
                            style={{ width: `${row.width}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-4 border-t border-line pt-3 text-[11px] leading-snug text-ink-2">
                    Status is updated automatically after every check and submission.
                  </p>
                </section>
              </div>

              <section aria-labelledby="trend-title" className="rounded-lg border border-line bg-surface p-4">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 id="trend-title" className="text-sm font-semibold uppercase tracking-wider text-ink-2">
                      Checks vs failures
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-2">Weekly totals across the last eight weeks.</p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-ink-2">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-0.5 w-4 bg-primary" aria-hidden="true" /> Checks run
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-0.5 w-4 bg-fail" aria-hidden="true" /> Failing findings
                    </span>
                  </div>
                </div>
                <figure>
                  <figcaption className="sr-only">
                    Area chart of checks run and failing findings per week for the last eight weeks.
                  </figcaption>
                  <div className="h-64 w-full" role="img" aria-label="Checks run and failing findings per week, last eight weeks">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={data.trend} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                        <defs>
                          <linearGradient id="checksFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.22} />
                            <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
                          </linearGradient>
                          <linearGradient id="failsFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--fail)" stopOpacity={0.18} />
                            <stop offset="100%" stopColor="var(--fail)" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" vertical={false} />
                        <XAxis
                          dataKey="week"
                          tickLine={false}
                          axisLine={{ stroke: "var(--line)" }}
                          tick={{ fontSize: 11, fill: "var(--ink-2)", fontFamily: "var(--font-mono)" }}
                        />
                        <YAxis
                          allowDecimals={false}
                          width={48}
                          tickLine={false}
                          axisLine={false}
                          tick={{ fontSize: 11, fill: "var(--ink-2)", fontFamily: "var(--font-mono)" }}
                        />
                        <Tooltip content={<TrendTooltip />} cursor={{ stroke: "var(--ink-2)", strokeDasharray: "3 3" }} />
                        <Area
                          type="monotone"
                          dataKey="checks"
                          name="Checks"
                          stroke="var(--primary)"
                          strokeWidth={2}
                          fill="url(#checksFill)"
                          activeDot={{ r: 3 }}
                        />
                        <Area
                          type="monotone"
                          dataKey="fails"
                          name="Failing findings"
                          stroke="var(--fail)"
                          strokeWidth={2}
                          fill="url(#failsFill)"
                          activeDot={{ r: 3 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  <table className="sr-only">
                    <caption>Checks and failing findings by week</caption>
                    <thead>
                      <tr>
                        <th scope="col">Week</th>
                        <th scope="col">Checks</th>
                        <th scope="col">Failing findings</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.trend.map((t) => (
                        <tr key={t.week}>
                          <th scope="row">{t.week}</th>
                          <td>{t.checks}</td>
                          <td>{t.fails}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </figure>
              </section>

              <section aria-labelledby="recent-checks-title" className="min-w-0 max-w-full overflow-hidden rounded-lg border border-line bg-surface">
                <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                  <h2 id="recent-checks-title" className="text-sm font-semibold uppercase tracking-wider text-ink-2">
                    Recent checks
                  </h2>
                  <span className="label-mono text-xs text-ink-2">{data.recentChecks.length} shown</span>
                </div>
                {data.recentChecks.length === 0 ? (
                  <p className="px-4 py-10 text-center text-sm text-ink-2">
                    No checks have run yet. Open a project and run its first check.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Project</TableHead>
                          <TableHead>When</TableHead>
                          <TableHead className="text-right">Pass</TableHead>
                          <TableHead className="text-right">Fail</TableHead>
                          <TableHead className="text-right">Warn</TableHead>
                          <TableHead className="text-right">Duration</TableHead>
                          <TableHead className="text-right">
                            <span className="sr-only">Open</span>
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.recentChecks.map((c) => {
                          const summary = c.summary ?? {};
                          return (
                            <TableRow key={c.id}>
                              <TableCell className="font-medium">
                                <Link to={`/app/checks/${c.id}`} className="hover:text-primary hover:underline">
                                  {c.project}
                                </Link>
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-ink-2" title={formatDate(c.ranAt)}>
                                {relativeDate(c.ranAt)}
                              </TableCell>
                              <TableCell className="text-right font-mono tabular-nums text-pass">{summary.pass ?? 0}</TableCell>
                              <TableCell className="text-right font-mono tabular-nums">
                                <span className={cn((summary.fail ?? 0) > 0 ? "text-fail" : "text-ink-2")}>{summary.fail ?? 0}</span>
                              </TableCell>
                              <TableCell className="text-right font-mono tabular-nums">
                                <span className={cn((summary.warning ?? 0) > 0 ? "text-warn" : "text-ink-2")}>{summary.warning ?? 0}</span>
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-right font-mono text-xs tabular-nums text-ink-2">
                                {c.durationMs} ms
                              </TableCell>
                              <TableCell className="text-right">
                                <Link
                                  to={`/app/checks/${c.id}`}
                                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                                >
                                  Open <ChevronRight className="size-3" aria-hidden="true" />
                                </Link>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </section>
            </>
          )}

          <p className="flex items-start gap-2 border-t border-line pt-4 text-[11px] leading-snug text-ink-2">
            <ClipboardList className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {PRECHECK_DISCLAIMER}
          </p>
        </div>
      )}
    </div>
  );
}
