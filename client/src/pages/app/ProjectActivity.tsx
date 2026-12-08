import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ClipboardCheck, FileBarChart, FileText, FolderKanban, GitBranch, Ruler, Scale, Send, Activity as ActivityIcon,
} from "lucide-react";
import { documentTypeLabel } from "@shared/constants";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime, relativeDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingBlock, SectionTitle } from "@/components/product/common";
import { useProject, useProjectId, useTeamMap } from "@/components/project/useProject";
import { actionLabel, activityGroup, type ActivityGroup } from "@/components/project/helpers";
import type { ActivityPayload, AuditEntry } from "@/components/project/types";

const GROUPS: { value: ActivityGroup; label: string; icon: typeof FolderKanban }[] = [
  { value: "all", label: "All", icon: ActivityIcon },
  { value: "check", label: "Checks", icon: ClipboardCheck },
  { value: "document", label: "Documents", icon: FileText },
  { value: "revision", label: "Revisions", icon: GitBranch },
  { value: "plan", label: "Plan values", icon: Ruler },
  { value: "submission", label: "Submission", icon: Send },
  { value: "deviation", label: "Deviation", icon: Scale },
  { value: "report", label: "Reports", icon: FileBarChart },
  { value: "project", label: "Project", icon: FolderKanban },
];

const GROUP_ICON: Record<Exclude<ActivityGroup, "all">, typeof FolderKanban> = {
  project: FolderKanban,
  check: ClipboardCheck,
  revision: GitBranch,
  document: FileText,
  plan: Ruler,
  submission: Send,
  deviation: Scale,
  report: FileBarChart,
};

export default function ProjectActivity() {
  const projectId = useProjectId();
  const { project, isLoading, error, refetch } = useProject();
  const { me } = useAuth();
  const team = useTeamMap();
  const [filter, setFilter] = useState<ActivityGroup>("all");

  const activityQuery = useQuery({
    queryKey: qk.projectTab(projectId, "activity"),
    queryFn: () => api<ActivityPayload>(`/projects/${projectId}/activity`),
    enabled: Boolean(project),
  });

  if (isLoading && !project) return <LoadingBlock rows={6} />;
  if (error && !project) return <ErrorState error={error} onRetry={refetch} />;
  if (!project) return <LoadingBlock rows={6} />;

  const items = activityQuery.data?.items ?? [];
  const documents = activityQuery.data?.documents ?? [];
  const counts = items.reduce<Record<string, number>>((acc, item) => {
    const group = activityGroup(item.action);
    acc[group] = (acc[group] ?? 0) + 1;
    return acc;
  }, {});
  const filtered = filter === "all" ? items : items.filter((item) => activityGroup(item.action) === filter);
  const actorName = (actorId: string | null) => {
    if (!actorId) return "System";
    if (actorId === me?.user?.id) return me.user?.name ?? "You";
    return team.get(actorId)?.name ?? "Team member";
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Activity</h2>
        <p className="mt-0.5 max-w-2xl text-sm text-ink-2">
          An audit trail of changes to this project: checks, revisions, documents, plan values and submissions.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter activity by type">
        {GROUPS.map((group) => {
          const count = group.value === "all" ? items.length : (counts[group.value] ?? 0);
          const Icon = group.icon;
          return (
            <button
              key={group.value}
              type="button"
              aria-pressed={filter === group.value}
              onClick={() => setFilter(group.value)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                filter === group.value ? "border-primary bg-primary-wash text-primary" : "border-line bg-surface text-ink-2 hover:text-ink",
              )}
            >
              <Icon className="size-3" aria-hidden="true" />
              {group.label}
              <span className="font-mono text-[10px] tabular-nums opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_18rem]">
        <section className="min-w-0 rounded-lg border border-line bg-surface" aria-labelledby="activity-log-heading">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <SectionTitle><span id="activity-log-heading">Audit log</span></SectionTitle>
            <span className="text-[11px] text-ink-2">Showing {filtered.length} of {items.length} events</span>
          </div>

          {activityQuery.isLoading ? (
            <div className="p-4"><LoadingBlock rows={6} /></div>
          ) : activityQuery.error ? (
            <div className="p-4"><ErrorState error={activityQuery.error} onRetry={() => void activityQuery.refetch()} /></div>
          ) : items.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={<ActivityIcon className="size-6" />}
                title="No activity yet"
                description="Upload a drawing or run a check and the events will appear here."
              />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-4">
              <EmptyState title="No events of this type" description="Choose another filter to see the rest of the log." />
            </div>
          ) : (
            <ol className="divide-y divide-line">
              {filtered.map((entry) => (
                <ActivityRow key={entry.id} entry={entry} projectId={projectId} actor={actorName(entry.actorId)} />
              ))}
            </ol>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3">
            <p className="text-[11px] text-ink-2">The activity API returns the latest 40 events for this project.</p>
            <Button
              variant="outline"
              size="sm"
              disabled
              title="Pagination is not supported: the activity API returns the latest 40 events."
            >
              Load older events
            </Button>
          </div>
        </section>

        <aside className="space-y-4">
          <section className="rounded-lg border border-line bg-surface p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-2">Summary</h3>
            <dl className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-ink-2">Events</dt>
                <dd className="font-mono tabular-nums">{items.length}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink-2">Last event</dt>
                <dd className="font-mono text-xs tabular-nums">{items[0] ? relativeDate(items[0].createdAt) : "—"}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink-2">People</dt>
                <dd className="font-mono tabular-nums">{new Set(items.map((i) => i.actorId).filter(Boolean)).size}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-lg border border-line bg-surface p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-2">Recent documents</h3>
            {documents.length === 0 ? (
              <p className="text-xs text-ink-2">No documents uploaded.</p>
            ) : (
              <ul className="space-y-2">
                {documents.slice(0, 6).map((doc) => (
                  <li key={doc.id} className="flex items-start gap-2">
                    <FileText className="mt-0.5 size-3.5 shrink-0 text-ink-2" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium" title={doc.title}>{doc.title}</div>
                      <div className="text-[11px] text-ink-2">{documentTypeLabel(doc.type)} · {formatDate(doc.createdAt)}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <Button asChild variant="ghost" size="sm" className="mt-2 px-0">
              <Link to={`/app/projects/${projectId}/documents`}>Open documents</Link>
            </Button>
          </section>
        </aside>
      </div>
    </div>
  );
}

function ActivityRow({ entry, projectId, actor }: { entry: AuditEntry; projectId: string; actor: string }) {
  const group = activityGroup(entry.action);
  const Icon = GROUP_ICON[group];
  const href = linkFor(entry, projectId);
  return (
    <li className="flex gap-3 px-4 py-3">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-paper text-ink-2" aria-hidden="true">
        <Icon className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <span className="text-sm font-medium">
            {href ? <Link to={href} className="hover:text-primary hover:underline">{actionLabel(entry.action)}</Link> : actionLabel(entry.action)}
          </span>
          <time className="label-mono text-[11px] tabular-nums text-ink-2" dateTime={entry.createdAt} title={formatDateTime(entry.createdAt)}>
            {formatDateTime(entry.createdAt)}
          </time>
        </div>
        <p className="mt-0.5 break-words text-xs text-ink-2">{entry.summary ?? "No summary recorded."}</p>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-ink-2">
          <span>{actor}</span>
          <span>· {relativeDate(entry.createdAt)}</span>
          {entry.entity && <span>· {entry.entity}</span>}
          {entry.entityId && <span className="label-mono">· {entry.entityId.slice(0, 8)}</span>}
          {entry.ip && <span className="label-mono">· {entry.ip}</span>}
        </div>
      </div>
    </li>
  );
}

function linkFor(entry: AuditEntry, projectId: string): string | null {
  if (entry.action.startsWith("check.") && entry.entity === "check" && entry.entityId) return `/app/checks/${entry.entityId}`;
  if (entry.action.startsWith("document.")) return `/app/projects/${projectId}/documents`;
  if (entry.action.startsWith("revision.") || entry.action.startsWith("drawing.")) return `/app/projects/${projectId}/revisions`;
  if (entry.action.startsWith("plan_value.")) return `/app/projects/${projectId}/plan-data`;
  if (entry.action.startsWith("submission.")) return `/app/projects/${projectId}/submission`;
  if (entry.action.startsWith("deviation.")) return `/app/projects/${projectId}/deviation`;
  if (entry.action.startsWith("report.") || entry.action.startsWith("share_link.")) return "/app/reports";
  return null;
}
