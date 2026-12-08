import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { GitCompare, ScrollText, Search, ShieldCheck } from "lucide-react";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { SAMPLE_BANNER } from "@shared/constants";
import { EmptyState, ErrorState, LoadingBlock, PageHeader, SampleBanner } from "@/components/product/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PackStatusPill } from "@/components/checks/PackStatus";
import { applicationTypeLabel, type RulePackDetail, type RulePackListItem } from "@/components/checks/types";

export default function RulePacks() {
  const { me } = useAuth();
  const [jurisdiction, setJurisdiction] = useState("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");

  const packs = useQuery({
    queryKey: qk.packs,
    queryFn: () => api<{ items: RulePackListItem[] }>("/rule-packs"),
  });

  const items = useMemo(() => packs.data?.items ?? [], [packs.data]);

  const detailQueries = useQueries({
    queries: items.map((pack) => ({
      queryKey: qk.pack(pack.id),
      queryFn: () => api<RulePackDetail>(`/rule-packs/${pack.id}`),
      staleTime: 120_000,
    })),
  });

  const details = useMemo(() => {
    const map = new Map<string, RulePackDetail>();
    items.forEach((pack, index) => {
      const detail = detailQueries[index]?.data;
      if (detail) map.set(pack.id, detail);
    });
    return map;
  }, [items, detailQueries]);

  const previousVersion = useMemo(() => {
    const map = new Map<string, RulePackListItem>();
    const groups = new Map<string, RulePackListItem[]>();
    for (const pack of items) {
      const key = `${pack.jurisdiction}|${pack.applicationType}`;
      groups.set(key, [...(groups.get(key) ?? []), pack]);
    }
    for (const list of groups.values()) {
      const sorted = [...list].sort((a, b) => a.version - b.version);
      for (const pack of sorted) {
        const earlier = sorted.filter((candidate) => candidate.version < pack.version);
        if (earlier.length) map.set(pack.id, earlier[earlier.length - 1]);
      }
    }
    return map;
  }, [items]);

  const jurisdictions = useMemo(() => [...new Set(items.map((pack) => pack.jurisdiction))].sort(), [items]);
  const anySample = items.some((pack) => pack.status === "sample");

  const filtered = items.filter((pack) => {
    if (jurisdiction !== "all" && pack.jurisdiction !== jurisdiction) return false;
    if (status !== "all" && pack.status !== status) return false;
    const term = search.trim().toLowerCase();
    if (term && !pack.name.toLowerCase().includes(term) && !pack.authority.toLowerCase().includes(term)) return false;
    return true;
  });

  const filtersActive = jurisdiction !== "all" || status !== "all" || search.trim() !== "";

  return (
    <div>
      <PageHeader
        title="Rule packs"
        eyebrow="Building bye-laws"
        description="Versioned rule packs that every check runs against. Each pack cites its sources and is frozen once notified."
        actions={
          me?.isPlatformAdmin ? (
            <Button variant="outline" asChild>
              <Link to="/admin/rule-packs">
                <ShieldCheck className="size-4" aria-hidden="true" /> Manage packs
              </Link>
            </Button>
          ) : undefined
        }
      />

      {anySample && (
        <div className="mb-4">
          <SampleBanner>{SAMPLE_BANNER}</SampleBanner>
        </div>
      )}

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-2" aria-hidden="true" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search packs or authorities"
            aria-label="Search rule packs"
            className="h-9 pl-8 text-sm"
          />
        </div>
        <Select value={jurisdiction} onValueChange={setJurisdiction}>
          <SelectTrigger className="h-9 w-full sm:w-64" aria-label="Filter by jurisdiction">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All jurisdictions</SelectItem>
            {jurisdictions.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-9 w-full sm:w-40" aria-label="Filter by pack status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="sample">Sample</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="notified">Notified</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {packs.isLoading ? (
        <LoadingBlock rows={4} />
      ) : packs.error ? (
        <ErrorState error={packs.error} onRetry={() => void packs.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ScrollText className="size-6" />}
          title="No rule packs published"
          description="Rule packs for Bengaluru, Mysuru and Hassan are loaded by the platform team. Check back once a pack has been seeded."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No packs match these filters"
          description="Try another jurisdiction or status."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setJurisdiction("all");
                setStatus("all");
                setSearch("");
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <>
          <p className="mb-3 font-mono text-[11px] tabular-nums text-ink-2">
            {filtered.length} of {items.length} packs
          </p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((pack) => {
              const detail = details.get(pack.id);
              const previous = previousVersion.get(pack.id);
              return (
                <article key={pack.id} className="flex flex-col rounded-lg border border-line bg-surface p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">{pack.jurisdiction}</div>
                      <h2 className="mt-1 text-base font-semibold leading-snug text-ink">{pack.name}</h2>
                    </div>
                    <PackStatusPill status={pack.status} className="shrink-0" />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-2">
                    <span className="pill pill-info">{applicationTypeLabel(pack.applicationType)}</span>
                    <span className="font-mono">v{pack.version}</span>
                    <span>· {pack.authority}</span>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-line pt-3 text-xs">
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-ink-2">Effective from</dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-ink">{formatDate(pack.effectiveFrom)}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-ink-2">Rules</dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-ink">{detail ? detail.rules.length : "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-ink-2">Sources</dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-ink">{detail ? detail.sources.length : "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-ink-2">Projects pinned</dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-ink">{pack.projectCount}</dd>
                    </div>
                  </dl>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                    <Button size="sm" asChild>
                      <Link to={`/app/rule-packs/${pack.id}`}>View pack</Link>
                    </Button>
                    {previous ? (
                      <Button variant="outline" size="sm" asChild>
                        <Link
                          to={`/app/rule-packs/${pack.id}?compare=${previous.id}`}
                          title={`Compare version ${previous.version} with version ${pack.version}`}
                        >
                          <GitCompare className="size-3.5" aria-hidden="true" /> Compare v{previous.version}
                        </Link>
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" disabled title="This is the first version of this pack — nothing to compare">
                        <GitCompare className="size-3.5" aria-hidden="true" /> First version
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {!me?.isPlatformAdmin && (
        <p className="mt-6 text-[11px] leading-relaxed text-ink-2">
          Rule packs are maintained by the platform team. Architects can read every pack; only platform admins can edit drafts and publish new versions.
          {filtersActive ? " Filters apply to this list only." : ""}
        </p>
      )}
    </div>
  );
}
