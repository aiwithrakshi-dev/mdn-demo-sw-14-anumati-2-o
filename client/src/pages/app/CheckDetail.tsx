import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, FileWarning, Search } from "lucide-react";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PRECHECK_DISCLAIMER, SAMPLE_BANNER } from "@shared/constants";
import { ErrorState, LoadingBlock, PackBadge, SampleBanner } from "@/components/product/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CategoryBreakdown } from "@/components/checks/CategoryBreakdown";
import { CheckDiffDialog } from "@/components/checks/CheckDiffDialog";
import { CheckSummaryStrip, ScoreDonut } from "@/components/checks/CheckSummary";
import { CommentsPanel } from "@/components/checks/CommentsPanel";
import { FindingRow } from "@/components/checks/FindingRow";
import { FINDING_LABEL, FINDING_ORDER, severityRank } from "@/components/checks/format";
import type { CheckPayload, Finding, FindingStatus, RevisionRecord } from "@/components/checks/types";

type StatusFilter = "all" | FindingStatus;

const TABS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "fail", label: "Fail" },
  { value: "warning", label: "Warning" },
  { value: "needs_info", label: "Needs info" },
  { value: "pass", label: "Pass" },
  { value: "not_applicable", label: "N/A" },
];

function sortFindings(findings: Finding[], sort: string): Finding[] {
  const copy = [...findings];
  if (sort === "code") return copy.sort((a, b) => a.ruleCode.localeCompare(b.ruleCode));
  return copy.sort((a, b) => severityRank(a.status) - severityRank(b.status) || a.ruleCode.localeCompare(b.ruleCode));
}

export default function CheckDetail() {
  const { checkId = "" } = useParams();
  const { can } = useAuth();

  const check = useQuery({
    queryKey: qk.check(checkId),
    queryFn: () => api<CheckPayload>(`/checks/${checkId}`),
    enabled: Boolean(checkId),
  });

  const data = check.data;
  const projectId = data?.project.id ?? "";

  const revisions = useQuery({
    queryKey: ["project-revisions", projectId],
    queryFn: () => api<{ items: RevisionRecord[] }>(`/projects/${projectId}/revisions`),
    enabled: Boolean(projectId),
  });

  const team = useQuery({
    queryKey: qk.team,
    queryFn: () => api<{ items: { userId: string; name: string }[] }>("/team"),
    staleTime: 60_000,
  });

  const names = useMemo(() => Object.fromEntries((team.data?.items ?? []).map((member) => [member.userId, member.name])), [team.data]);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("severity");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const findings = data?.findings ?? [];
  const categories = useMemo(() => [...new Set(findings.map((f) => f.category))].sort((a, b) => a.localeCompare(b)), [findings]);

  // Open and scroll to a finding when the URL points at its permalink.
  useEffect(() => {
    if (!data) return;
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash.startsWith("finding-")) return;
    const id = hash.slice("finding-".length);
    if (!data.findings.some((f) => f.id === id)) return;
    setExpanded((prev) => new Set(prev).add(id));
    window.setTimeout(() => document.getElementById(hash)?.scrollIntoView({ block: "center" }), 50);
  }, [data]);

  if (check.isLoading) {
    return (
      <div className="space-y-4">
        <LoadingBlock rows={2} />
        <LoadingBlock rows={6} />
      </div>
    );
  }

  if (check.error || !data) {
    return (
      <div className="space-y-4">
        <ErrorState error={check.error ?? new Error("Check not found.")} onRetry={() => void check.refetch()} />
        <Button variant="outline" asChild>
          <Link to="/app/projects">Back to projects</Link>
        </Button>
      </div>
    );
  }

  const { check: record, project, pack, comments } = data;
  const revision = revisions.data?.items.find((item) => item.id === record.revisionId);
  const summary = record.summary ?? {};
  const total = summary.total ?? findings.length;
  const ranByName = record.ranBy ? names[record.ranBy] ?? "Team member" : "System";
  const canResolve = can("findings.resolve");

  const tabCounts: Record<StatusFilter, number> = {
    all: total,
    pass: summary.pass ?? 0,
    fail: summary.fail ?? 0,
    warning: summary.warning ?? 0,
    needs_info: summary.needs_info ?? 0,
    not_applicable: summary.not_applicable ?? 0,
  };

  const filtered = findings.filter((finding) => {
    if (statusFilter !== "all" && finding.status !== statusFilter) return false;
    if (category !== "all" && finding.category !== category) return false;
    const term = search.trim().toLowerCase();
    if (term && !finding.ruleCode.toLowerCase().includes(term) && !finding.title.toLowerCase().includes(term)) return false;
    return true;
  });

  const groups = new Map<string, Finding[]>();
  for (const finding of filtered) {
    const list = groups.get(finding.category) ?? [];
    list.push(finding);
    groups.set(finding.category, list);
  }
  const grouped = [...groups.entries()]
    .map(([name, items]) => ({ name, items: sortFindings(items, sort) }))
    .sort((a, b) => {
      const failsA = a.items.filter((f) => f.status === "fail").length;
      const failsB = b.items.filter((f) => f.status === "fail").length;
      return failsB - failsA || a.name.localeCompare(b.name);
    });

  const filtersActive = statusFilter !== "all" || category !== "all" || search.trim() !== "";

  return (
    <div>
      <header className="mb-5 border-b border-line pb-5">
        <Link to={`/app/projects/${project.id}`} className="inline-flex items-center gap-1 text-xs text-ink-2 hover:text-ink">
          <ArrowLeft className="size-3.5" aria-hidden="true" /> Project workspace
        </Link>
        <div className="mt-2 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="label-mono text-[11px] uppercase tracking-[0.14em] text-ink-2">
              Check · {formatDateTime(record.ranAt)}
            </div>
            <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
              <Link to={`/app/projects/${project.id}`} className="hover:text-primary hover:underline">
                {project.name}
              </Link>
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-2">
              <PackBadge status={pack.status} version={pack.version} />
              <span className="pill pill-neutral">{revision ? `Revision ${revision.number}` : "Latest revision"}</span>
              <span className="label-mono">Run in {record.durationMs.toLocaleString("en-IN")} ms</span>
              <span>·</span>
              <span>Ran by {ranByName}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CheckDiffDialog checkId={record.id} projectId={project.id} currentRanAt={record.ranAt} />
            <Button variant="outline" size="sm" asChild>
              <Link to={`/app/projects/${project.id}/checks`}>All checks</Link>
            </Button>
          </div>
        </div>
        {pack.status === "sample" && (
          <div className="mt-4">
            <SampleBanner>{SAMPLE_BANNER}</SampleBanner>
          </div>
        )}
      </header>

      <section aria-labelledby="summary-heading" className="mb-6">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="summary-heading" className="text-sm font-semibold uppercase tracking-wider text-ink-2">
            Summary
          </h2>
          <span className="label-mono text-[11px] text-ink-2">
            {pack.name} · v{pack.version} · tolerance ±{pack.tolerancePct}%
          </span>
        </div>
        <div className="grid gap-3 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="rounded-lg border border-line bg-surface p-4">
            <ScoreDonut summary={summary} />
          </div>
          <CheckSummaryStrip summary={summary} onFilter={(value) => setStatusFilter(value)} />
        </div>
      </section>

      <div className="mb-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="rounded-lg border border-line bg-surface p-4" aria-labelledby="category-heading">
          <h2 id="category-heading" className="mb-3 text-sm font-semibold uppercase tracking-wider text-ink-2">
            Category breakdown
          </h2>
          <CategoryBreakdown findings={findings} />
        </section>
        <section className="rounded-lg border border-line bg-surface p-4" aria-labelledby="meta-heading">
          <h2 id="meta-heading" className="mb-3 text-sm font-semibold uppercase tracking-wider text-ink-2">
            Check details
          </h2>
          <dl className="space-y-2.5 text-xs">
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
              <dt className="text-ink-2">Use · units</dt>
              <dd className="text-right capitalize text-ink">
                {project.useType} · {project.unitsCount}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-2">Revision</dt>
              <dd className="text-right text-ink">{revision ? `R${revision.number}` : "—"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-2">Revision note</dt>
              <dd className="max-w-[170px] text-right text-ink">{revision?.note ?? "—"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-2">Rule pack</dt>
              <dd className="max-w-[170px] text-right text-ink">
                v{pack.version} · {pack.status}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-2">Ran at</dt>
              <dd className="text-right font-mono text-[11px] text-ink">{formatDateTime(record.ranAt)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-2">Run time</dt>
              <dd className="text-right font-mono text-[11px] text-ink">{record.durationMs.toLocaleString("en-IN")} ms</dd>
            </div>
          </dl>
          <div className="mt-4 border-t border-line pt-3 text-[11px] leading-relaxed text-ink-2">
            <p className="font-medium text-ink">Not an approval</p>
            <p className="mt-1">{PRECHECK_DISCLAIMER}</p>
          </div>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-labelledby="findings-heading" className="min-w-0">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="findings-heading" className="text-sm font-semibold uppercase tracking-wider text-ink-2">
              Findings
            </h2>
            <span className="font-mono text-[11px] tabular-nums text-ink-2">
              {filtered.length} of {findings.length}
            </span>
          </div>

          <div className="rounded-lg border border-line bg-surface">
            <div className="border-b border-line p-2">
              <div role="tablist" aria-label="Filter findings by status" className="scroll-thin flex gap-1 overflow-x-auto">
                {TABS.map((tab) => {
                  const active = statusFilter === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-controls="findings-list"
                      onClick={() => setStatusFilter(tab.value)}
                      className={cn(
                        "flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                        active ? "bg-primary text-on-primary" : "text-ink-2 hover:bg-surface-2 hover:text-ink",
                      )}
                    >
                      {tab.label}
                      <span className={cn("font-mono text-[10px] tabular-nums", active ? "text-on-primary/80" : "text-ink-2")}>{tabCounts[tab.value]}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-2" aria-hidden="true" />
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search by code or title"
                    aria-label="Search findings by code or title"
                    className="h-9 pl-8 text-sm"
                  />
                </div>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="h-9 w-full sm:w-44" aria-label="Filter by category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All categories</SelectItem>
                    {categories.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={sort} onValueChange={setSort}>
                  <SelectTrigger className="h-9 w-full sm:w-40" aria-label="Sort findings">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="severity">Sort: severity</SelectItem>
                    <SelectItem value="code">Sort: rule code</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div id="findings-list" role="tabpanel" aria-label="Findings">
            {findings.length === 0 ? (
              <div className="p-8 text-center text-sm text-ink-2">This check has no findings recorded.</div>
            ) : grouped.length === 0 ? (
              <div className="flex flex-col items-center gap-3 p-8 text-center">
                <FileWarning className="size-5 text-ink-2" aria-hidden="true" />
                <p className="text-sm text-ink-2">No findings match these filters.</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setStatusFilter("all");
                    setCategory("all");
                    setSearch("");
                  }}
                >
                  Clear filters
                </Button>
              </div>
            ) : (
              <div className="space-y-4 p-3">
                {grouped.map((group) => {
                  const fails = group.items.filter((f) => f.status === "fail").length;
                  const groupId = `cat-${group.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
                  return (
                    <section key={group.name} aria-labelledby={groupId} className="overflow-hidden rounded-md border border-line">
                      <header className="flex items-center justify-between gap-2 border-b border-line bg-surface-2/60 px-3 py-2">
                        <h3 id={groupId} className="text-[11px] font-semibold uppercase tracking-wider text-ink-2">
                          {group.name}
                        </h3>
                        <span className="font-mono text-[10px] tabular-nums text-ink-2">
                          {group.items.length} rule{group.items.length === 1 ? "" : "s"}
                          {fails > 0 ? ` · ${fails} fail` : ""}
                        </span>
                      </header>
                      {group.items.map((finding) => (
                        <FindingRow
                          key={finding.id}
                          finding={finding}
                          checkId={record.id}
                          projectId={project.id}
                          tolerancePct={pack.tolerancePct}
                          canResolve={canResolve}
                          open={expanded.has(finding.id)}
                          onToggle={() =>
                            setExpanded((prev) => {
                              const next = new Set(prev);
                              if (next.has(finding.id)) next.delete(finding.id);
                              else next.add(finding.id);
                              return next;
                            })
                          }
                        />
                      ))}
                    </section>
                  );
                })}
              </div>
            )}
            </div>
          </div>
          {filtersActive && (
            <p className="mt-2 flex items-center gap-1 text-[11px] text-ink-2">
              <ChevronRight className="size-3" aria-hidden="true" />
              Showing {statusFilter === "all" ? "all statuses" : FINDING_LABEL[statusFilter]}
              {category !== "all" ? ` in ${category}` : ""}
              {search.trim() ? ` matching “${search.trim()}”` : ""}.
            </p>
          )}
        </section>

        <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <CommentsPanel checkId={record.id} comments={comments} names={names} />
          <div className="rounded-lg border border-line bg-surface p-4 text-xs leading-relaxed text-ink-2">
            <h2 className="mb-2 text-sm font-semibold text-ink">Working with findings</h2>
            <ul className="space-y-1.5">
              <li>Failures must be fixed on the drawing; run the check again to confirm.</li>
              <li>Warnings within ±{pack.tolerancePct}% of a limit can be accepted with a note.</li>
              <li>Needs info means a plan value is missing — fill it on the plan data sheet.</li>
              <li>Every finding has a permalink; share the anchor to point a colleague at one rule.</li>
            </ul>
            <p className="mt-3 border-t border-line pt-2 font-mono text-[10px] uppercase tracking-wider text-ink-2">
              Status order: {FINDING_ORDER.map((s) => FINDING_LABEL[s]).join(" · ")}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
