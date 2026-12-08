import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Building2, Search } from "lucide-react";
import { api } from "@/lib/api";
import { formatDate, formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { LoadingBlock, ErrorState, EmptyState, KPI } from "@/components/product/common";
import { AdminCard, DataGapNote } from "./ui";
import type { AdminOrg } from "./types";

export function OrganisationsSection() {
  const query = useQuery({
    queryKey: ["admin", "organizations"],
    queryFn: () => api<{ items: AdminOrg[] }>("/admin/organizations"),
  });
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AdminOrg | null>(null);

  if (query.isLoading) return <LoadingBlock rows={6} />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const items = query.data!.items;
  const term = search.trim().toLowerCase();
  const filtered = term
    ? items.filter((org) => org.name.toLowerCase().includes(term) || org.slug.toLowerCase().includes(term))
    : items;
  const totalProjects = items.reduce((sum, org) => sum + org.projectCount, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <KPI label="Organisations" value={formatNumber(items.length)} hint={`${items.filter((o) => o.isDemo).length} demo workspaces`} />
        <KPI label="Projects" value={formatNumber(totalProjects)} hint="Sum across firms" />
        <KPI label="Largest firm" value={items.length ? items.reduce((a, b) => (a.projectCount > b.projectCount ? a : b)).name.split(" ")[0] : "—"} hint={items.length ? `${Math.max(...items.map((o) => o.projectCount))} projects` : ""} />
      </div>

      <AdminCard
        title="Organisations"
        description="Every firm on the platform. Demo workspaces are seeded with sample projects and checks."
      >
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-2" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name or slug"
              aria-label="Search organisations"
              className="pl-8"
            />
          </div>
          <span className="text-xs text-ink-2 sm:ml-auto">
            {filtered.length} of {items.length}
          </span>
        </div>

        {filtered.length === 0 ? (
          <EmptyState title="No organisations match" description="Clear the search to see all firms." icon={<Building2 className="size-5" />} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Firm</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Slug</th>
                  <th className="py-2 pr-3 text-right text-xs font-medium uppercase tracking-wider text-ink-2">Projects</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Created</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Type</th>
                  <th className="py-2 text-right text-xs font-medium uppercase tracking-wider text-ink-2">Detail</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((org) => (
                  <tr key={org.id} className="border-b border-line/70 last:border-b-0">
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-ink">{org.name}</div>
                      <div className="font-mono text-[11px] text-ink-2">{org.id.slice(0, 8)}…</div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[12px] text-ink-2">/{org.slug}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{org.projectCount}</td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-xs text-ink-2">{formatDate(org.createdAt)}</td>
                    <td className="py-2.5 pr-3">
                      <span className={org.isDemo ? "pill pill-info" : "pill pill-neutral"}>{org.isDemo ? "Demo" : "Customer"}</span>
                    </td>
                    <td className="py-2.5 text-right">
                      <Button size="sm" variant="outline" onClick={() => setSelected(org)}>
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      <Sheet open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="text-left">{selected?.name}</SheetTitle>
            <SheetDescription className="text-left">Workspace detail</SheetDescription>
          </SheetHeader>
          {selected && (
            <div className="space-y-4 px-4 pb-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className={selected.isDemo ? "pill pill-info" : "pill pill-neutral"}>
                  {selected.isDemo ? "Demo workspace" : "Customer workspace"}
                </span>
                <span className="pill pill-neutral">/{selected.slug}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <KPI label="Projects" value={formatNumber(selected.projectCount)} />
                <KPI label="Created" value={<span className="text-base">{formatDate(selected.createdAt)}</span>} />
              </div>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-3 border-b border-line pb-2">
                  <dt className="text-ink-2">Workspace ID</dt>
                  <dd className="truncate font-mono text-[11px]">{selected.id}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-line pb-2">
                  <dt className="text-ink-2">Slug</dt>
                  <dd className="font-mono text-[12px]">/{selected.slug}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-line pb-2">
                  <dt className="text-ink-2">Projects</dt>
                  <dd className="font-mono tabular-nums">{selected.projectCount}</dd>
                </div>
              </dl>
              <DataGapNote>
                Member lists, check counts and last activity per organisation are not returned by
                <span className="font-mono"> /admin/organizations</span> in this build. Only the project count is available.
              </DataGapNote>
              <p className="text-xs text-ink-2">
                No destructive actions are offered here: the admin API does not expose workspace suspension or deletion.
              </p>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
