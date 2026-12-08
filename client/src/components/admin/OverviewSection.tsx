import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowUpRight, Building2, FolderKanban, ScrollText, Users } from "lucide-react";
import { api } from "@/lib/api";
import { formatDateTime, formatNumber } from "@/lib/format";
import { KPI, LoadingBlock, ErrorState } from "@/components/product/common";
import { AdminCard, JobStatusPill, Mono } from "./ui";
import { formatDuration, formatUptime, type AdminPack, type SystemResponse } from "./types";

const QUICK_LINKS = [
  { to: "/admin/rule-packs", label: "Rule packs", description: "Clone, test and publish packs", icon: ScrollText },
  { to: "/admin/organizations", label: "Organisations", description: "Demo firms and their project counts", icon: Building2 },
  { to: "/admin/users", label: "Users", description: "Accounts and platform roles", icon: Users },
  { to: "/admin/system", label: "System", description: "Jobs, environment and outbox", icon: FolderKanban },
];

export function OverviewSection() {
  const system = useQuery({ queryKey: ["admin", "system"], queryFn: () => api<SystemResponse>("/admin/system") });
  const packs = useQuery({ queryKey: ["admin", "rule-packs"], queryFn: () => api<{ items: AdminPack[] }>("/admin/rule-packs") });

  if (system.isLoading) return <LoadingBlock rows={6} />;
  if (system.error) return <ErrorState error={system.error} onRetry={() => void system.refetch()} />;

  const jobs = system.data!.jobs;
  const counts = system.data!.counts;
  const draftPacks = packs.data?.items.filter((p) => p.status === "draft").length ?? 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <KPI label="Organisations" value={formatNumber(counts.organizations)} hint="All firms" icon={<Building2 className="size-4" />} />
        <KPI label="Users" value={formatNumber(counts.users)} hint="All accounts" icon={<Users className="size-4" />} />
        <KPI label="Projects" value={formatNumber(counts.projects)} hint="Across all firms" icon={<FolderKanban className="size-4" />} />
        <KPI label="Checks" value={formatNumber(counts.checks)} hint="Runs recorded" />
        <KPI label="Findings" value={formatNumber(counts.findings)} hint="Clause results" />
        <KPI label="Reports" value={formatNumber(counts.reports)} hint="Generated" />
      </div>

      <p className="rounded-md border border-line bg-surface-2/60 px-3 py-2 text-xs leading-relaxed text-ink-2">
        Counts are live from the platform database through <Mono>/admin/system</Mono>. Database latency and on-disk size are
        managed by Manus hosting and are not exposed here.
      </p>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <AdminCard
          title="Recent job runs"
          description="Scheduled maintenance jobs. Durations are derived from start and finish times."
          actions={
            <Link to="/admin/system" className="text-xs font-medium text-primary hover:underline">
              All jobs
            </Link>
          }
        >
          {jobs.length === 0 ? (
            <p className="text-sm text-ink-2">No job runs have been recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line text-left">
                    <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Job</th>
                    <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Status</th>
                    <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Started</th>
                    <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Duration</th>
                    <th className="py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.slice(0, 6).map((job) => (
                    <tr key={job.id} className="border-b border-line/70 last:border-b-0">
                      <td className="whitespace-nowrap py-2 pr-3">
                        <span className="font-mono text-[12px]">{job.name}</span>
                      </td>
                      <td className="py-2 pr-3">
                        <JobStatusPill status={job.status} />
                      </td>
                      <td className="whitespace-nowrap py-2 pr-3 text-xs text-ink-2">{formatDateTime(job.startedAt)}</td>
                      <td className="whitespace-nowrap py-2 pr-3 text-xs tabular-nums text-ink-2">{formatDuration(job.startedAt, job.finishedAt)}</td>
                      <td className="max-w-[240px] py-2 text-xs text-ink-2" title={job.detail ?? undefined}>
                        {job.detail ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>

        <div className="space-y-5">
          <AdminCard title="Environment" description="Runtime details reported by the platform.">
            <dl className="grid gap-2 text-sm">
              {[
                { label: "Database", value: system.data!.database },
                { label: "Storage", value: system.data!.storage },
                { label: "Uptime", value: formatUptime(system.data!.uptime) },
                { label: "Email mode", value: "Simulated outbox (no external email)" },
                { label: "Rule packs", value: packs.data ? `${packs.data.items.length} packs · ${draftPacks} draft` : "—" },
              ].map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-3 border-b border-line pb-2 last:border-b-0">
                  <dt className="text-xs uppercase tracking-wider text-ink-2">{row.label}</dt>
                  <dd className="text-right text-sm text-ink">{row.value}</dd>
                </div>
              ))}
            </dl>
          </AdminCard>
        </div>
      </div>

      <AdminCard title="Quick links" description="Jump to the console sections.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {QUICK_LINKS.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="group flex items-start justify-between gap-2 rounded-md border border-line bg-surface p-3 transition-colors hover:border-primary/40 hover:bg-primary-wash/40"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-medium text-ink">
                  <link.icon className="size-4 text-ink-2" /> {link.label}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ink-2">{link.description}</p>
              </div>
              <ArrowUpRight className="size-4 shrink-0 text-ink-2 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </AdminCard>
    </div>
  );
}
