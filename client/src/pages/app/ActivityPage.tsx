import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Activity as ActivityIcon, ChevronRight, RefreshCw, Search } from "lucide-react";
import { api, qk } from "@/lib/api";
import { formatDate, formatDateTime, relativeDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from "@/components/product/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type ActivityItem = {
  id: string;
  kind: string;
  action: string;
  summary: string | null;
  actor: string;
  createdAt: string;
  href: string | null;
};

const ACTION_LABEL: Record<string, string> = {
  "check.run": "Check run",
  "check.completed": "Check completed",
  "project.created": "Project created",
  "project.updated": "Project updated",
  "project.approved": "Project approved",
  "project.deleted": "Project deleted",
  "project.pack_moved": "Rule pack changed",
  "report.generated": "Report generated",
  "report.approved": "Report approved",
  "share_link.created": "Share link created",
  "document.added": "Document added",
  "drawing.uploaded": "Drawing uploaded",
  "revision.created": "Revision created",
  "revision.sanctioned": "Revision sanctioned",
  "submission.created": "Submission recorded",
  "submission.outcome": "Submission outcome",
  "deviation.run": "Deviation check",
  "plan_value.overridden": "Plan value overridden",
  "team.invited": "Teammate invited",
  "org.updated": "Workspace updated",
  "org.demo_reset": "Demo data reset",
};

function actionLabel(action: string): string {
  return ACTION_LABEL[action] ?? action.replace(/[._]/g, " ");
}

function entityOf(action: string): string {
  return action.split(".")[0] ?? "other";
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "??";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function dayKey(value: string): string {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dayLabel(value: string): string {
  const key = dayKey(value);
  const today = dayKey(new Date().toISOString());
  const yesterday = dayKey(new Date(Date.now() - 86_400_000).toISOString());
  if (key === today) return "Today";
  if (key === yesterday) return "Yesterday";
  return formatDate(value);
}

function linkLabel(href: string | null, action: string): string {
  if (!href) return "No linked record";
  if (href.startsWith("/app/checks/")) return "Open check";
  if (href.startsWith("/app/projects/")) return entityOf(action) === "check" ? "Open project" : "Open project";
  return "Open record";
}

export default function ActivityPage() {
  const activity = useQuery({
    queryKey: qk.activity,
    queryFn: () => api<{ items: ActivityItem[] }>("/activity"),
  });

  const [action, setAction] = useState("all");
  const [actor, setActor] = useState("all");
  const [entity, setEntity] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const items = activity.data?.items ?? [];
  const actions = useMemo(() => [...new Set(items.map((item) => item.action))].sort(), [items]);
  const actors = useMemo(() => [...new Set(items.map((item) => item.actor))].sort(), [items]);
  const entities = useMemo(() => [...new Set(items.map((item) => entityOf(item.action)))].sort(), [items]);

  const filtered = items.filter((item) => {
    if (action !== "all" && item.action !== action) return false;
    if (actor !== "all" && item.actor !== actor) return false;
    if (entity !== "all" && entityOf(item.action) !== entity) return false;
    if (from && dayKey(item.createdAt) < from) return false;
    if (to && dayKey(item.createdAt) > to) return false;
    const term = search.trim().toLowerCase();
    if (term && !(item.summary ?? "").toLowerCase().includes(term) && !item.actor.toLowerCase().includes(term)) return false;
    return true;
  });

  const groups = useMemo(() => {
    const map = new Map<string, ActivityItem[]>();
    for (const item of filtered) {
      const key = dayKey(item.createdAt);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [filtered]);

  const filtersActive = action !== "all" || actor !== "all" || entity !== "all" || Boolean(from) || Boolean(to) || search.trim() !== "";

  const clear = () => {
    setAction("all");
    setActor("all");
    setEntity("all");
    setFrom("");
    setTo("");
    setSearch("");
  };

  return (
    <div>
      <PageHeader
        title="Activity"
        eyebrow="Workspace audit trail"
        description="Every check, report, document and share link recorded for this workspace, newest first. Showing the most recent 80 events."
        actions={
          <Button variant="outline" size="sm" onClick={() => void activity.refetch()} disabled={activity.isFetching} title="Reload the activity feed">
            <RefreshCw className={cn("size-3.5", activity.isFetching && "animate-spin")} aria-hidden="true" /> Refresh
          </Button>
        }
      />

      <div className="mb-4 rounded-lg border border-line bg-surface p-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-2" aria-hidden="true" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search summaries or people"
              aria-label="Search activity"
              className="h-9 pl-8 text-sm"
            />
          </div>
          <Select value={action} onValueChange={setAction}>
            <SelectTrigger className="h-9 w-full" aria-label="Filter by action">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All actions</SelectItem>
              {actions.map((value) => (
                <SelectItem key={value} value={value}>
                  {actionLabel(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={entity} onValueChange={setEntity}>
            <SelectTrigger className="h-9 w-full" aria-label="Filter by entity">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All entities</SelectItem>
              {entities.map((value) => (
                <SelectItem key={value} value={value} className="capitalize">
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={actor} onValueChange={setActor}>
            <SelectTrigger className="h-9 w-full" aria-label="Filter by person">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All people</SelectItem>
              {actors.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center lg:col-span-3">
            <label htmlFor="activity-from" className="sr-only">
              From date
            </label>
            <Input id="activity-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-9 w-full text-xs" aria-label="From date" />
            <span className="text-xs text-ink-2" aria-hidden="true">–</span>
            <label htmlFor="activity-to" className="sr-only">
              To date
            </label>
            <Input id="activity-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-9 w-full text-xs" aria-label="To date" />
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[11px] tabular-nums text-ink-2">
            {filtered.length} of {items.length} events
          </p>
          {filtersActive && (
            <button type="button" className="text-xs text-primary hover:underline" onClick={clear}>
              Clear filters
            </button>
          )}
        </div>
      </div>

      {activity.isLoading ? (
        <LoadingBlock rows={8} />
      ) : activity.error ? (
        <ErrorState error={activity.error} onRetry={() => void activity.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ActivityIcon className="size-6" />}
          title="No activity yet"
          description="Checks, reports and document changes will appear here as your team works."
          action={
            <Button variant="outline" asChild>
              <Link to="/app/projects">Open projects</Link>
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No events match these filters"
          description="Widen the date range or choose a different action or person."
          action={
            <Button variant="outline" onClick={clear}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-7">
          {groups.map(([day, events]) => (
            <section key={day} aria-labelledby={`day-${day}`}>
              <div className="mb-2 flex items-center gap-3">
                <h2 id={`day-${day}`} className="text-xs font-semibold uppercase tracking-wider text-ink-2">
                  {dayLabel(events[0].createdAt)}
                </h2>
                <span className="h-px flex-1 bg-line" aria-hidden="true" />
                <span className="font-mono text-[11px] tabular-nums text-ink-2">{events.length}</span>
              </div>
              <ol className="relative ml-2 border-l border-line">
                {events.map((item) => {
                  const isOpen = expanded.has(item.id);
                  const time = new Date(item.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
                  return (
                    <li key={item.id} className="relative pb-3 pl-5 last:pb-0">
                      <span
                        className={cn(
                          "absolute -left-[4.5px] top-4 size-2 rounded-full border-2 border-paper",
                          item.kind === "check" ? "bg-primary" : entityOf(item.action) === "report" ? "bg-pass" : "bg-ink-2",
                        )}
                        aria-hidden="true"
                      />
                      <div className="rounded-lg border border-line bg-surface p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex min-w-0 gap-2.5">
                            <span
                              className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-wash font-mono text-[10px] font-semibold text-primary"
                              aria-hidden="true"
                            >
                              {initials(item.actor)}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm text-ink">
                                <span className="font-medium">{item.actor}</span>{" "}
                                <span className="text-ink-2">{item.summary ?? actionLabel(item.action)}</span>
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-2">
                                <span className="pill pill-neutral font-mono">{actionLabel(item.action)}</span>
                                <span className="font-mono">{time}</span>
                                <span aria-hidden="true">·</span>
                                <time dateTime={item.createdAt}>{relativeDate(item.createdAt)}</time>
                                <span className="capitalize">· {entityOf(item.action)}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            {item.href && !item.action.endsWith(".deleted") && (
                              <Button variant="ghost" size="sm" asChild>
                                <Link to={item.href}>{linkLabel(item.href, item.action)}</Link>
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-expanded={isOpen}
                              aria-label={`${isOpen ? "Hide" : "Show"} details for ${actionLabel(item.action)} at ${time}`}
                              title={isOpen ? "Hide details" : "Show details"}
                              onClick={() =>
                                setExpanded((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(item.id)) next.delete(item.id);
                                  else next.add(item.id);
                                  return next;
                                })
                              }
                            >
                              <ChevronRight className={cn("size-4 transition-transform", isOpen && "rotate-90")} />
                            </Button>
                          </div>
                        </div>
                        {isOpen && (
                          <dl className="mt-2.5 grid gap-x-4 gap-y-1 border-t border-line pt-2.5 text-[11px] sm:grid-cols-2">
                            <div className="flex justify-between gap-2 sm:block">
                              <dt className="text-ink-2">Action</dt>
                              <dd className="font-mono text-ink">{item.action}</dd>
                            </div>
                            <div className="flex justify-between gap-2 sm:block">
                              <dt className="text-ink-2">Source</dt>
                              <dd className="font-mono text-ink">{item.kind}</dd>
                            </div>
                            <div className="flex justify-between gap-2 sm:block">
                              <dt className="text-ink-2">Record</dt>
                              <dd className="font-mono text-ink">{item.id.slice(0, 8)}</dd>
                            </div>
                            <div className="flex justify-between gap-2 sm:block">
                              <dt className="text-ink-2">Recorded</dt>
                              <dd className="font-mono text-ink">{formatDateTime(item.createdAt)}</dd>
                            </div>
                            <div className="sm:col-span-2">
                              <dt className="text-ink-2">Summary</dt>
                              <dd className="text-ink">{item.summary ?? "—"}</dd>
                            </div>
                          </dl>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
