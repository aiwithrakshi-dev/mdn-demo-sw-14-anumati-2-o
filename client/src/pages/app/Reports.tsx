import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileStack, FileText, Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, relativeDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EmptyState, ErrorState, LoadingBlock, PageHeader, StatusPill } from "@/components/product/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { activeShareLinks, type ReportDetail, type ReportListItem } from "@/components/reports/types";

type ProjectOption = {
  id: string;
  name: string;
  status: string;
  latestCheck: { id: string; ranAt: string } | null;
};

function shortId(id: string): string {
  return `R-${id.slice(0, 8).toUpperCase()}`;
}

function NewReportDialog() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const allowed = can("reports.approve");
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState("");

  const projects = useQuery({
    queryKey: ["projects", "report-picker"],
    queryFn: () => api<{ items: ProjectOption[] }>("/projects?limit=100"),
    enabled: open,
  });

  const options = (projects.data?.items ?? []).filter((project) => project.latestCheck);

  const create = useMutation({
    mutationFn: (id: string) => api<{ id: string }>(`/projects/${id}/reports`, { method: "POST", body: {} }),
    onSuccess: (result) => {
      toast.success("Draft report generated from the latest check.");
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
      void queryClient.invalidateQueries({ queryKey: qk.report(result.id) });
      setOpen(false);
      setProjectId("");
      navigate(`/app/reports/${result.id}`);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={!allowed} title={!allowed ? "Creating reports needs the reports.approve permission" : "Generate a report from a project's latest check"}>
          <Plus className="size-4" aria-hidden="true" /> New report
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New report</DialogTitle>
          <DialogDescription>
            A report snapshots the project&apos;s latest check against its pinned rule pack. You can approve and share it once generated.
          </DialogDescription>
        </DialogHeader>
        {projects.isLoading ? (
          <LoadingBlock rows={2} />
        ) : projects.error ? (
          <ErrorState error={projects.error} onRetry={() => void projects.refetch()} />
        ) : options.length === 0 ? (
          <div className="space-y-3 text-sm text-ink-2">
            <p>No project has a completed check yet. Run a check first, then generate the report.</p>
            <Button variant="outline" size="sm" asChild>
              <Link to="/app/projects">Open projects</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <label htmlFor="report-project" className="block text-xs font-medium text-ink">
              Project with a completed check
            </label>
            <Select value={projectId} onValueChange={setProjectId}>
              <SelectTrigger id="report-project" className="w-full" aria-label="Project">
                <SelectValue placeholder="Choose a project" />
              </SelectTrigger>
              <SelectContent>
                {options.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    {project.name} · checked {formatDate(project.latestCheck?.ranAt)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-ink-2">The most recent check is used. Reports are also generated from a project&apos;s workspace.</p>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => projectId && create.mutate(projectId)}
            disabled={!projectId || create.isPending}
            title={!projectId ? "Choose a project first" : undefined}
          >
            {create.isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {create.isPending ? "Generating" : "Generate report"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Reports() {
  const { can } = useAuth();
  const [status, setStatus] = useState("all");
  const [project, setProject] = useState("all");
  const [search, setSearch] = useState("");

  const reports = useQuery({
    queryKey: ["reports"],
    queryFn: () => api<{ items: ReportListItem[] }>("/reports"),
  });

  const team = useQuery({
    queryKey: qk.team,
    queryFn: () => api<{ items: { userId: string; name: string }[] }>("/team"),
    staleTime: 60_000,
  });

  const items = reports.data?.items ?? [];

  const detailQueries = useQueries({
    queries: items.map((report) => ({
      queryKey: qk.report(report.id),
      queryFn: () => api<ReportDetail>(`/reports/${report.id}`),
      staleTime: 60_000,
    })),
  });

  const details = useMemo(() => {
    const map = new Map<string, ReportDetail>();
    items.forEach((report, index) => {
      const detail = detailQueries[index]?.data;
      if (detail) map.set(report.id, detail);
    });
    return map;
  }, [items, detailQueries]);

  const names = useMemo(() => Object.fromEntries((team.data?.items ?? []).map((member) => [member.userId, member.name])), [team.data]);
  const projectOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) map.set(item.projectId, item.projectName);
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [items]);

  const filtered = items.filter((item) => {
    if (status !== "all" && item.status !== status) return false;
    if (project !== "all" && item.projectId !== project) return false;
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      item.projectName.toLowerCase().includes(term) ||
      item.id.toLowerCase().includes(term) ||
      shortId(item.id).toLowerCase().includes(term)
    );
  });

  const canApprove = can("reports.approve");
  const filtersActive = status !== "all" || project !== "all" || search.trim() !== "";

  return (
    <div>
      <PageHeader
        title="Reports"
        eyebrow="Pre-check reports"
        description="Signed-off summaries of a check against a pinned rule pack. Every PDF carries the pack version and the pre-check disclaimer."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/app/projects">Projects</Link>
            </Button>
            <NewReportDialog />
          </>
        }
      />

      {!canApprove && (
        <p className="mb-4 rounded-md border border-line bg-surface-2 px-3 py-2 text-xs text-ink-2">
          You can open and download reports. Generating, approving and sharing reports needs the <span className="font-mono">reports.approve</span> permission.
        </p>
      )}

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-2" aria-hidden="true" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by project or report id"
            aria-label="Search reports"
            className="h-9 pl-8 text-sm"
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-9 w-full sm:w-40" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
          </SelectContent>
        </Select>
        <Select value={project} onValueChange={setProject}>
          <SelectTrigger className="h-9 w-full sm:w-52" aria-label="Filter by project">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All projects</SelectItem>
            {projectOptions.map(([id, name]) => (
              <SelectItem key={id} value={id}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {reports.isLoading ? (
        <LoadingBlock rows={4} />
      ) : reports.error ? (
        <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FileStack className="size-6" />}
          title="No reports yet"
          description="Reports are generated from a project's latest check. Run a check, then create a report here or from the project workspace."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <NewReportDialog />
              <Button variant="outline" asChild>
                <Link to="/app/projects">Open projects</Link>
              </Button>
            </div>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No reports match these filters"
          description="Try a different status, project or search term."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setStatus("all");
                setProject("all");
                setSearch("");
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-3 flex items-baseline justify-between">
            <p className="font-mono text-[11px] tabular-nums text-ink-2">
              {filtered.length} of {items.length} reports
            </p>
            {filtersActive && (
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={() => {
                  setStatus("all");
                  setProject("all");
                  setSearch("");
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((report) => {
              const detail = details.get(report.id);
              const links = activeShareLinks(detail?.shareLinks);
              return (
                <article key={report.id} className="flex flex-col rounded-lg border border-line bg-surface p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">{shortId(report.id)}</span>
                    <StatusPill status={report.status} />
                  </div>
                  <h2 className="mt-2 min-w-0 text-base font-semibold leading-snug text-ink">
                    <Link to={`/app/projects/${report.projectId}`} className="hover:text-primary hover:underline">
                      {report.projectName}
                    </Link>
                  </h2>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-2">
                    <span className="text-[10px] uppercase tracking-wider">Project</span>
                    <StatusPill status={report.projectStatus} />
                    <span>Generated {relativeDate(report.createdAt)}</span>
                  </p>

                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-line pt-3 text-xs">
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-ink-2">Rule pack</dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-ink" title={detail?.pack.name}>
                        {detail ? `v${detail.pack.version} · ${detail.pack.status}` : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-ink-2">Check date</dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-ink">{detail ? formatDate(detail.check.ranAt) : "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-ink-2">Approved</dt>
                      <dd className="mt-0.5 text-[11px] text-ink">
                        {report.approvedAt ? `${formatDate(report.approvedAt)}${report.approvedBy ? ` · ${names[report.approvedBy] ?? "Team member"}` : ""}` : "Not yet"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-ink-2">Share links</dt>
                      <dd className="mt-0.5 font-mono text-[11px] tabular-nums text-ink">
                        {detail ? `${links.length} active` : "—"}
                        {detail && links.length > 0 ? <span className="text-ink-2"> · {links.reduce((sum, link) => sum + link.views, 0)} views</span> : null}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                    <Button size="sm" asChild>
                      <Link to={`/app/reports/${report.id}`}>
                        <FileText className="size-3.5" aria-hidden="true" /> Open
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <a href={`/api/v1/reports/${report.id}/pdf`} target="_blank" rel="noopener noreferrer" title="Open the PDF in a new tab">
                        <Download className="size-3.5" aria-hidden="true" /> PDF
                      </a>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <p className={cn("mt-6 max-w-3xl text-[11px] leading-relaxed text-ink-2")}>
        Report statuses: <span className="font-mono">draft</span> while findings are still being resolved, <span className="font-mono">approved</span> once a reviewer signs off.
        Share links are only issued for approved reports.
      </p>
    </div>
  );
}
