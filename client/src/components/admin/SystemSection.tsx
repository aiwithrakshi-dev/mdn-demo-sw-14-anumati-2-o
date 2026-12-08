import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { LoadingBlock, ErrorState } from "@/components/product/common";
import { AdminCard, DataGapNote, JobStatusPill } from "./ui";
import { formatDuration, formatUptime, type AdminPack, type SystemResponse } from "./types";

export function SystemSection() {
  const { me } = useAuth();
  const system = useQuery({ queryKey: ["admin", "system"], queryFn: () => api<SystemResponse>("/admin/system") });
  const packs = useQuery({ queryKey: ["admin", "rule-packs"], queryFn: () => api<{ items: AdminPack[] }>("/admin/rule-packs") });
  const [jobFilter, setJobFilter] = useState("all");

  if (system.isLoading) return <LoadingBlock rows={6} />;
  if (system.error) return <ErrorState error={system.error} onRetry={() => void system.refetch()} />;
  const data = system.data!;
  const jobNames = Array.from(new Set(data.jobs.map((job) => job.name)));
  const jobs = jobFilter === "all" ? data.jobs : data.jobs.filter((job) => job.name === jobFilter);
  const samplePacks = packs.data?.items.filter((p) => p.status === "sample").length;

  return (
    <div className="space-y-4">
      <AdminCard
        title="Environment"
        description="Runtime details reported by the platform. Values update on each page load."
      >
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { label: "Database", value: data.database, note: "Latency and size are not reported" },
            { label: "Storage", value: data.storage, note: "Object storage for drawings and reports" },
            { label: "Uptime", value: formatUptime(data.uptime), note: "Since the last process restart" },
            { label: "Email mode", value: "Simulated outbox", note: `${data.outbox.length} messages queued` },
            { label: "Demo mode", value: me?.demoMode ? "Enabled" : "Disabled", note: "Set by DEMO_MODE on the server" },
            {
              label: "Rule packs",
              value: packs.data ? `${packs.data.items.length} total` : "—",
              note: packs.data ? `${samplePacks} sample packs seeded` : "loading",
            },
          ].map((row) => (
            <div key={row.label} className="rounded-md border border-line bg-surface-2/40 p-3">
              <dt className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">{row.label}</dt>
              <dd className="mt-1 text-sm font-medium text-ink">{row.value}</dd>
              <dd className="mt-0.5 text-[11px] text-ink-2">{row.note}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 space-y-2">
          <DataGapNote>
            Node version, database latency/size, feature flags and an audit-log tail are not returned by{" "}
            <span className="font-mono">/admin/system</span> in this build, so they are omitted rather than guessed.
          </DataGapNote>
        </div>
      </AdminCard>

      <AdminCard
        title="Job runs"
        description="Scheduled maintenance jobs recorded by the server: document expiry, authority query reminders and share-link expiry."
        actions={
          <Button
            size="sm"
            variant="outline"
            disabled
            title="Running a job on demand is not supported by this API build"
          >
            <Play className="size-3.5" /> Run job now
          </Button>
        }
      >
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Select value={jobFilter} onValueChange={setJobFilter}>
            <SelectTrigger className="w-[230px]" aria-label="Filter job runs by name">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All jobs</SelectItem>
              {jobNames.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-xs text-ink-2">
            {jobs.length} run{jobs.length === 1 ? "" : "s"} · newest first
          </span>
        </div>
        {jobs.length === 0 ? (
          <p className="text-sm text-ink-2">No job runs recorded for this filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Job</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Status</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Started</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Finished</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Duration</th>
                  <th className="py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Detail</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id} className="border-b border-line/70 last:border-b-0">
                    <td className="whitespace-nowrap py-2 pr-3 font-mono text-[12px]">{job.name}</td>
                    <td className="py-2 pr-3">
                      <JobStatusPill status={job.status} />
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3 text-xs text-ink-2">{formatDateTime(job.startedAt)}</td>
                    <td className="whitespace-nowrap py-2 pr-3 text-xs text-ink-2">{job.finishedAt ? formatDateTime(job.finishedAt) : "—"}</td>
                    <td className="whitespace-nowrap py-2 pr-3 text-xs tabular-nums text-ink-2">{formatDuration(job.startedAt, job.finishedAt)}</td>
                    <td className="max-w-[280px] py-2 text-xs text-ink-2">{job.detail ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      <AdminCard
        title="Message outbox"
        description="Every email, WhatsApp message and portal call the app would have sent. All are simulated."
      >
        {data.outbox.length === 0 ? (
          <p className="text-sm text-ink-2">The outbox is empty.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Channel</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Recipient</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Subject</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Organisation</th>
                  <th className="py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Queued</th>
                </tr>
              </thead>
              <tbody>
                {data.outbox.map((message) => (
                  <tr key={message.id} className="border-b border-line/70 last:border-b-0">
                    <td className="py-2 pr-3">
                      <span className="pill pill-neutral capitalize">{message.channel}</span>
                    </td>
                    <td className="max-w-[180px] truncate py-2 pr-3 text-xs text-ink-2">{message.recipient}</td>
                    <td className="max-w-[240px] truncate py-2 pr-3 text-xs text-ink">{message.subject ?? "—"}</td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-ink-2">{message.orgId ? `${message.orgId.slice(0, 8)}…` : "Platform"}</td>
                    <td className="whitespace-nowrap py-2 text-xs text-ink-2">{formatDateTime(message.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-ink-2">No external email or WhatsApp provider is configured; every row is marked simulated.</p>
      </AdminCard>
    </div>
  );
}
