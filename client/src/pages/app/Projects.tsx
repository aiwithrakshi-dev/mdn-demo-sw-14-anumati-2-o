import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown, ArrowUp, ArrowUpDown, Bookmark, Copy, Download, ExternalLink, FolderKanban, LayoutGrid, List,
  MoreHorizontal, Play, Search, Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  getCoreRowModel, getSortedRowModel, legacyCreateColumnHelper, useLegacyTable,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy";
import type { SortingState } from "@tanstack/react-table";
import { api, ApiRequestError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatArea, formatLength, relativeDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PROJECT_STATUS_LABEL, type ProjectStatus } from "@shared/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, NewProjectButton, PageHeader, StatusPill } from "@/components/product/common";

type ProjectItem = {
  id: string;
  name: string;
  clientName: string;
  surveyNo: string | null;
  address: string | null;
  zone: string | null;
  roadWidthMm: number;
  plotShape: { width_mm?: number; depth_mm?: number } | null;
  useType: string;
  applicationType: string;
  unitsCount: number;
  status: string;
  jurisdictionId: string;
  updatedAt: string;
  latestCheck: {
    id: string;
    ranAt: string;
    summary: Record<string, number> | null;
    durationMs: number;
  } | null;
  pack: { id: string; name: string; version: number; status: string };
  nextAction: string;
  revisionCount: number;
};

type ListResponse = { items: ProjectItem[]; nextCursor: string | null };

const STATUS_OPTIONS: ProjectStatus[] = [
  "draft", "checking", "needs_fixes", "ready", "submitted", "query", "approved", "rejected",
];

const SORT_OPTIONS = [
  { value: "updated", label: "Recently updated" },
  { value: "name", label: "Name A–Z" },
  { value: "fails", label: "Most failures" },
  { value: "area", label: "Largest plot" },
] as const;

const HEADERS: Record<string, string> = {
  name: "Project",
  status: "Status",
  area: "Plot · road",
  use: "Use · units",
  fails: "Last check",
  updated: "Updated",
  actions: "",
};

const plotArea = (p: ProjectItem) => {
  const shape = p.plotShape ?? {};
  const w = Number(shape.width_mm ?? 0);
  const d = Number(shape.depth_mm ?? 0);
  return w > 0 && d > 0 ? w * d : 0;
};

const failCount = (p: ProjectItem) => (p.latestCheck ? p.latestCheck.summary?.fail ?? 0 : -1);

const columnHelper = legacyCreateColumnHelper<ProjectItem>();

const columns: LegacyColumnDef<ProjectItem, any>[] = [
  columnHelper.accessor("name", { id: "name", header: "Project", sortFn: "alphanumeric" }),
  columnHelper.accessor("status", { id: "status", header: "Status" }),
  columnHelper.accessor((p) => plotArea(p), { id: "area", header: "Plot · road" }),
  columnHelper.accessor((p) => p.useType, { id: "use", header: "Use · units" }),
  columnHelper.accessor((p) => failCount(p), { id: "fails", header: "Last check" }),
  columnHelper.accessor((p) => new Date(p.updatedAt).getTime(), { id: "updated", header: "Updated" }),
  columnHelper.display({ id: "actions", header: "" }),
];

function SortHeader({ label, sorted, onClick }: { label: string; sorted: false | "asc" | "desc"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="-ml-1 inline-flex items-center gap-1 rounded px-1 py-0.5 hover:text-ink focus-visible:outline-2"
      aria-label={`Sort by ${label}`}
    >
      {label}
      {sorted === "asc" ? (
        <ArrowUp className="size-3" aria-hidden="true" />
      ) : sorted === "desc" ? (
        <ArrowDown className="size-3" aria-hidden="true" />
      ) : (
        <ArrowUpDown className="size-3 opacity-50" aria-hidden="true" />
      )}
    </button>
  );
}

function LastCheck({ project }: { project: ProjectItem }) {
  if (!project.latestCheck) {
    return <span className="text-xs text-ink-2">Not run yet</span>;
  }
  const fails = project.latestCheck.summary?.fail ?? 0;
  const warns = project.latestCheck.summary?.warning ?? 0;
  return (
    <span className="flex flex-col leading-tight">
      <span className={cn("font-mono text-sm tabular-nums", fails > 0 ? "text-fail" : "text-pass")}>
        {fails} fail{fails === 1 ? "" : "s"}
      </span>
      <span className="text-[11px] text-ink-2">
        {warns > 0 ? `${warns} warn · ` : ""}
        {relativeDate(project.latestCheck.ranAt)}
      </span>
    </span>
  );
}

function ProjectActions({
  project,
  onDelete,
  onRunCheck,
  onCopy,
  canRun,
  canWrite,
  running,
}: {
  project: ProjectItem;
  onDelete: () => void;
  onRunCheck: () => void;
  onCopy: () => void;
  canRun: boolean;
  canWrite: boolean;
  running: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Actions for ${project.name}`}
          onClick={(event) => event.stopPropagation()}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52" onClick={(event) => event.stopPropagation()}>
        <DropdownMenuItem asChild>
          <Link to={`/app/projects/${project.id}`}>
            <ExternalLink className="size-4" /> Open project
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={!canRun || running}
          onClick={onRunCheck}
          title={!canRun ? "Your role cannot run checks." : running ? "A check is already running." : undefined}
        >
          <Play className="size-4" /> {running ? "Running check…" : "Run check"}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onCopy}>
          <Copy className="size-4" /> Copy link
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={!canWrite}
          onClick={onDelete}
          className="text-fail focus:text-fail"
          title={!canWrite ? "Your role cannot delete projects." : undefined}
        >
          <Trash2 className="size-4" /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading projects">
      {Array.from({ length: 7 }).map((_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}

export default function Projects() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();

  const q = params.get("q") ?? "";
  const status = params.get("status") ?? "all";

  const [search, setSearch] = useState(q);
  const [sorting, setSorting] = useState<SortingState>([{ id: "updated", desc: true }]);
  const [deleting, setDeleting] = useState<ProjectItem | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [view, setView] = useState<"table" | "board">("table");
  const [savedViews, setSavedViews] = useState<{ name: string; q: string; status: string; sort: string }[]>(() => {
    try {
      return JSON.parse(window.localStorage.getItem("anumati.projectViews") ?? "[]") as { name: string; q: string; status: string; sort: string }[];
    } catch {
      return [];
    }
  });

  // Keep the input in sync when the URL changes (back/forward, cleared filters).
  useEffect(() => {
    setSearch((current) => (current.trim() === q ? current : q));
  }, [q]);

  // Debounced search -> URL (?q=)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = search.trim();
      if (next === q) return;
      setParams(
        (prev) => {
          const out = new URLSearchParams(prev);
          if (next) out.set("q", next);
          else out.delete("q");
          return out;
        },
        { replace: true },
      );
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, q, setParams]);

  const setStatus = (value: string) => {
    setParams(
      (prev) => {
        const out = new URLSearchParams(prev);
        if (value === "all") out.delete("status");
        else out.set("status", value);
        return out;
      },
      { replace: true },
    );
  };

  const clearFilters = () => {
    setSearch("");
    setParams(new URLSearchParams(), { replace: true });
  };

  const list = useInfiniteQuery({
    queryKey: ["projects", "list", q, status],
    queryFn: ({ pageParam, signal }) => {
      const out = new URLSearchParams({ limit: "50" });
      if (q) out.set("q", q);
      if (status !== "all") out.set("status", status);
      if (pageParam) out.set("cursor", pageParam);
      return api<ListResponse>(`/projects?${out.toString()}`, { signal });
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage, pages) => {
      if (!lastPage.nextCursor) return undefined;
      // Guard against a server that returns the same first page again.
      const seen = new Set(pages.slice(0, -1).flatMap((page) => page.items.map((item) => item.id)));
      if (pages.length > 1 && lastPage.items.every((item) => seen.has(item.id))) return undefined;
      return lastPage.nextCursor;
    },
  });

  const items = useMemo(() => {
    const seen = new Set<string>();
    const out: ProjectItem[] = [];
    for (const page of list.data?.pages ?? []) {
      for (const item of page.items) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        out.push(item);
      }
    }
    return out;
  }, [list.data]);

  const table = useLegacyTable<ProjectItem>({
    data: items,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const sortKey = useMemo(() => {
    const first = sorting[0];
    if (!first) return "updated";
    if (first.id === "name" || first.id === "fails" || first.id === "area" || first.id === "updated") return first.id;
    return "custom";
  }, [sorting]);

  const applySort = (value: string) => {
    if (value === "name") setSorting([{ id: "name", desc: false }]);
    else if (value === "fails") setSorting([{ id: "fails", desc: true }]);
    else if (value === "area") setSorting([{ id: "area", desc: true }]);
    else setSorting([{ id: "updated", desc: true }]);
  };

  const saveView = () => {
    const name = `${status === "all" ? "All statuses" : PROJECT_STATUS_LABEL[status as ProjectStatus]}${q ? ` · “${q}”` : ""}`;
    const next = [...savedViews.filter((v) => v.name !== name), { name, q, status, sort: sortKey }];
    setSavedViews(next);
    window.localStorage.setItem("anumati.projectViews", JSON.stringify(next));
    toast.success("View saved", { description: "Find it under Saved views on this page." });
  };

  const applyView = (name: string) => {
    const saved = savedViews.find((v) => v.name === name);
    if (!saved) return;
    setSearch(saved.q);
    const out = new URLSearchParams();
    if (saved.q) out.set("q", saved.q);
    if (saved.status !== "all") out.set("status", saved.status);
    setParams(out, { replace: true });
    applySort(saved.sort);
  };

  const exportCsv = () => {
    const rows = table.getRowModel().rows.map((row) => row.original);
    const header = ["Project", "Client", "Survey no", "Status", "Use", "Plot width (mm)", "Plot depth (mm)", "Fails", "Updated"];
    const escape = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
    const body = rows.map((p) => [
      p.name, p.clientName, p.surveyNo ?? "", PROJECT_STATUS_LABEL[p.status as ProjectStatus] ?? p.status,
      p.useType, p.plotShape?.width_mm ?? "", p.plotShape?.depth_mm ?? "", p.latestCheck?.summary?.fail ?? "",
      new Date(p.updatedAt).toISOString(),
    ].map(escape).join(","));
    const blob = new Blob([[header.map(escape).join(","), ...body].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `anumati-projects-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} project${rows.length === 1 ? "" : "s"}`);
  };

  const runCheck = useMutation({
    mutationFn: (project: ProjectItem) =>
      api<{ id: string; summary: Record<string, number> }>(`/projects/${project.id}/checks`, {
        method: "POST",
        body: {},
      }),
    onMutate: (project) => setRunningId(project.id),
    onSuccess: (result) => {
      toast.success("Check complete", {
        description: `${result.summary?.fail ?? 0} failing, ${result.summary?.warning ?? 0} warning.`,
      });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      navigate(`/app/checks/${result.id}`);
    },
    onError: (error) => {
      toast.error(error instanceof ApiRequestError ? error.message : "The check could not run.");
    },
    onSettled: () => setRunningId(null),
  });

  const deleteProject = useMutation({
    mutationFn: (project: ProjectItem) => api(`/projects/${project.id}`, { method: "DELETE" }),
    onSuccess: (_data, project) => {
      toast.success(`${project.name} deleted`);
      setDeleting(null);
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error) => {
      toast.error(error instanceof ApiRequestError ? error.message : "The project could not be deleted.");
    },
  });

  const copyLink = async (project: ProjectItem) => {
    const url = `${window.location.origin}/app/projects/${project.id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Project link copied.");
    } catch {
      toast.info("Copy this project link", { description: url });
    }
  };

  const openProject = (project: ProjectItem) => navigate(`/app/projects/${project.id}`);
  const filtered = Boolean(q || status !== "all");
  const canRun = can("checks.run");
  const canWrite = can("projects.write");

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Every project in this workspace with its latest check result and next step."
        actions={<NewProjectButton />}
      />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative min-w-0 flex-1 sm:min-w-[240px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-2" aria-hidden="true" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search project, client or survey no."
            aria-label="Search projects"
            className="pl-8"
            type="search"
          />
        </div>

        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-full sm:w-48" aria-label="Filter by status">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUS_OPTIONS.map((option) => (
              <SelectItem key={option} value={option}>
                {PROJECT_STATUS_LABEL[option]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={sortKey} onValueChange={applySort}>
          <SelectTrigger className="w-full sm:w-48" aria-label="Sort projects">
            <SelectValue placeholder="Sort" />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
            <SelectItem value="custom" disabled>
              Custom (column)
            </SelectItem>
          </SelectContent>
        </Select>

        {savedViews.length > 0 && (
          <Select onValueChange={applyView}>
            <SelectTrigger className="w-full sm:w-44" aria-label="Apply a saved view">
              <SelectValue placeholder="Saved views" />
            </SelectTrigger>
            <SelectContent>
              {savedViews.map((v) => <SelectItem key={v.name} value={v.name}>{v.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}

        <Button variant="outline" size="sm" onClick={saveView} className="gap-1.5">
          <Bookmark className="size-4" /> Save view
        </Button>
        <Button variant="outline" size="sm" onClick={exportCsv} className="gap-1.5">
          <Download className="size-4" /> Export
        </Button>

        <div className="inline-flex rounded-md border border-line p-0.5" role="group" aria-label="Project layout">
          <Button
            variant={view === "table" ? "secondary" : "ghost"}
            size="sm"
            className="h-8 gap-1.5"
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            <List className="size-4" /> Table
          </Button>
          <Button
            variant={view === "board" ? "secondary" : "ghost"}
            size="sm"
            className="h-8 gap-1.5"
            aria-pressed={view === "board"}
            onClick={() => setView("board")}
          >
            <LayoutGrid className="size-4" /> Board
          </Button>
        </div>

        {filtered && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="label-mono text-xs uppercase tracking-wider text-ink-2" aria-live="polite">
          {list.isLoading ? "Loading…" : `${items.length} project${items.length === 1 ? "" : "s"}`}
          {filtered ? " · filtered" : ""}
        </p>
        <span className="hidden text-xs text-ink-2 sm:block">Sorted by {sortKey === "custom" ? "column" : SORT_OPTIONS.find((s) => s.value === sortKey)?.label}</span>
      </div>

      {list.isLoading ? (
        <ListSkeleton />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={<Search className="size-8" />}
            title="No projects match these filters"
            description="Try a different search term or clear the status filter."
            action={
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<FolderKanban className="size-8" />}
            title="No projects yet"
            description="Add your first project to pre-check it against the notified rule pack before you submit to the authority."
            action={<NewProjectButton />}
          />
        )
      ) : (
        <>
          {view === "board" && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {STATUS_OPTIONS.map((option) => {
                const group = table.getRowModel().rows.map((row) => row.original).filter((p) => p.status === option);
                return (
                  <section key={option} className="min-w-0 rounded-lg border border-line bg-surface" aria-labelledby={`board-${option}`}>
                    <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
                      <h2 id={`board-${option}`} className="text-sm font-medium text-ink">{PROJECT_STATUS_LABEL[option]}</h2>
                      <span className="label-mono text-[11px] text-ink-2">{group.length}</span>
                    </header>
                    <div className="space-y-2 p-2">
                      {group.length === 0 ? (
                        <p className="px-1 py-3 text-xs text-ink-2">No projects</p>
                      ) : (
                        group.map((project) => (
                          <Link
                            key={project.id}
                            to={`/app/projects/${project.id}`}
                            className="block rounded-md border border-line bg-paper p-2.5 transition-colors hover:border-primary/40 hover:bg-primary-wash/30"
                          >
                            <div className="truncate text-sm font-medium text-ink">{project.name}</div>
                            <div className="mt-0.5 truncate text-xs text-ink-2">{project.clientName}</div>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <StatusPill status={project.status} />
                              {project.latestCheck && (
                                <span className="text-[11px] text-ink-2">
                                  {project.latestCheck.summary?.fail ?? 0} fail · {relativeDate(project.latestCheck.ranAt)}
                                </span>
                              )}
                            </div>
                            <p className="mt-2 line-clamp-2 text-[11px] leading-snug text-ink-2">{project.nextAction}</p>
                          </Link>
                        ))
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {/* Desktop table */}
          <div className={cn("overflow-x-auto rounded-lg border border-line bg-surface", view === "board" ? "hidden" : "hidden md:block")}>
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      const canSort = header.column.getCanSort();
                      const sorted = header.column.getIsSorted();
                      return (
                        <TableHead
                          key={header.id}
                          className={cn(header.id === "actions" && "w-12 text-right", header.id === "updated" && "text-right")}
                          aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                        >
                          {header.id === "actions" ? (
                            <span className="sr-only">Actions</span>
                          ) : canSort ? (
                            <SortHeader
                              label={HEADERS[header.id] ?? header.id}
                              sorted={sorted}
                              onClick={header.column.getToggleSortingHandler() as () => void}
                            />
                          ) : (
                            HEADERS[header.id] ?? header.id
                          )}
                        </TableHead>
                      );
                    })}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows.map((row) => {
                  const project = row.original;
                  return (
                    <TableRow
                      key={row.id}
                      className="cursor-pointer"
                      onClick={() => openProject(project)}
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && event.target === event.currentTarget) openProject(project);
                      }}
                      aria-label={`Open ${project.name}`}
                    >
                      <TableCell>
                        <Link
                          to={`/app/projects/${project.id}`}
                          onClick={(event) => event.stopPropagation()}
                          className="font-medium text-ink hover:text-primary hover:underline"
                        >
                          {project.name}
                        </Link>
                        <div className="text-xs text-ink-2">
                          {project.clientName}
                          {project.surveyNo ? ` · ${project.surveyNo}` : ""}
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusPill status={project.status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs tabular-nums text-ink">
                        {formatArea(plotArea(project))}
                        <div className="text-[11px] text-ink-2">road {formatLength(project.roadWidthMm)}</div>
                      </TableCell>
                      <TableCell className="text-sm capitalize text-ink">
                        {project.useType.replace(/_/g, " ")}
                        <div className="text-[11px] text-ink-2">
                          {project.unitsCount} unit{project.unitsCount === 1 ? "" : "s"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <LastCheck project={project} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right text-xs text-ink-2">
                        {relativeDate(project.updatedAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <ProjectActions
                          project={project}
                          onDelete={() => setDeleting(project)}
                          onRunCheck={() => runCheck.mutate(project)}
                          onCopy={() => void copyLink(project)}
                          canRun={canRun}
                          canWrite={canWrite}
                          running={runningId === project.id}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile cards */}
          <ul className={cn("space-y-2 md:hidden", view === "board" && "hidden")}>
            {table.getRowModel().rows.map((row) => {
              const project = row.original;
              return (
                <li key={row.id}>
                  <div className="rounded-lg border border-line bg-surface p-3">
                    <div className="flex items-start justify-between gap-2">
                      <Link to={`/app/projects/${project.id}`} className="min-w-0 flex-1">
                        <div className="truncate font-medium text-ink">{project.name}</div>
                        <div className="truncate text-xs text-ink-2">
                          {project.clientName}
                          {project.surveyNo ? ` · ${project.surveyNo}` : ""}
                        </div>
                      </Link>
                      <ProjectActions
                        project={project}
                        onDelete={() => setDeleting(project)}
                        onRunCheck={() => runCheck.mutate(project)}
                        onCopy={() => void copyLink(project)}
                        canRun={canRun}
                        canWrite={canWrite}
                        running={runningId === project.id}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <StatusPill status={project.status} />
                      <span className="font-mono text-ink-2">
                        {formatArea(plotArea(project))} · road {formatLength(project.roadWidthMm)}
                      </span>
                      <span className="capitalize text-ink-2">
                        {project.useType.replace(/_/g, " ")} · {project.unitsCount} unit{project.unitsCount === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="mt-2 flex items-end justify-between gap-2 border-t border-line pt-2">
                      <LastCheck project={project} />
                      <span className="text-[11px] text-ink-2">Updated {relativeDate(project.updatedAt)}</span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-ink-2">Next: {project.nextAction}</p>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-ink-2">
              {list.hasNextPage
                ? "More projects are available."
                : items.length > 50
                  ? "All loaded projects shown."
                  : "All projects loaded."}
            </span>
            {list.hasNextPage && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void list.fetchNextPage()}
                disabled={list.isFetchingNextPage}
              >
                {list.isFetchingNextPage ? "Loading…" : "Load more"}
              </Button>
            )}
          </div>
        </>
      )}

      <AlertDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              The project, its revisions, checks and documents will be removed from this workspace. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteProject.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-fail text-white hover:bg-fail/90"
              disabled={deleteProject.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (deleting) deleteProject.mutate(deleting);
              }}
            >
              {deleteProject.isPending ? "Deleting…" : "Delete project"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
