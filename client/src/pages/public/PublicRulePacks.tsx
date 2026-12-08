import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueries } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, FileText, Filter, Info, Layers, ScrollText, ShieldAlert } from "lucide-react";
import { PACK_STATUS_LABEL, PRECHECK_DISCLAIMER, SAMPLE_BANNER, type PackStatus } from "@shared/constants";
import { api, qk } from "@/lib/api";
import { formatArea, formatDate, formatLength, formatNumber } from "@/lib/format";
import { ErrorState } from "@/components/product/common";
import { PublicHeader } from "@/components/auth/PublicHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DeveloperCredit } from "@/components/DeveloperCredit";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ types */

type PackListItem = {
  id: string;
  name: string;
  version: number;
  status: PackStatus;
  effectiveFrom: string;
  applicationType: string;
  jurisdiction: string;
  authority: string;
  projectCount: number;
};

type RuleExpression = { tolerancePct?: number; unit?: string } | null;

type Rule = {
  id: string;
  code: string;
  title: string;
  category: string;
  clauseRef: string;
  clauseText: string;
  page: number | null;
  sortOrder: number;
  expression: RuleExpression;
};

type PackDetail = {
  pack: {
    id: string;
    name: string;
    version: number;
    status: PackStatus;
    effectiveFrom: string;
    tolerancePct: number;
    notes: string | null;
    jurisdiction: string;
    authority: string;
    applicationType: string;
  };
  sources: { id: string; title: string; documentRef: string }[];
  rules: Rule[];
  tables: { id: string; key: string; label: string; columns: string[]; rows: Record<string, number | string>[] }[];
  checklist: { title: string; reason: string; type: string }[];
};

const APPLICATION_LABEL: Record<string, string> = {
  new_building: "New building",
  extension: "Extension",
  alteration: "Alteration",
  occupancy: "Occupancy certificate",
  layout: "Layout",
};

const STATUS_TONE: Record<string, string> = {
  sample: "pill-warn",
  draft: "pill-neutral",
  notified: "pill-pass",
};

const COLUMN_LABEL: Record<string, string> = {
  plot_area_mm2_max: "Plot area up to",
  plot_area_mm2_min: "Plot area from",
  front_mm: "Front",
  rear_mm: "Rear",
  left_mm: "Left",
  right_mm: "Right",
  road_width_mm_max: "Road width up to",
  road_width_mm_min: "Road width from",
  far: "FAR",
  coverage_pct: "Coverage",
  height_mm: "Height",
  floors_max: "Max floors",
  parking_pct: "Parking",
};

/** The packs use a very large number as an open-ended upper bound. */
const NO_LIMIT = 1e11;

function applicationLabel(value: string): string {
  return APPLICATION_LABEL[value] ?? value.replace(/_/g, " ");
}

function columnLabel(column: string): string {
  if (COLUMN_LABEL[column]) return COLUMN_LABEL[column];
  const suffix = column.endsWith("_max") ? " up to" : column.endsWith("_min") ? " from" : "";
  const base = column.replace(/_max$/, "").replace(/_min$/, "").replace(/_mm2$/, "").replace(/_mm$/, "").replace(/_pct$/, "").replace(/_/g, " ");
  return `${base}${suffix}`;
}

function cellValue(column: string, value: number | string | undefined): string {
  if (value === undefined || value === null) return "—";
  if (typeof value === "string") return value;
  if (value >= NO_LIMIT) return "No limit";
  if (column.endsWith("_pct")) return `${formatNumber(value)}%`;
  if (column.endsWith("_mm2") || column.endsWith("_mm2_max")) return formatArea(value);
  if (column.endsWith("_mm") || column.endsWith("_mm_max") || column.endsWith("_mm_min")) return formatLength(value);
  return formatNumber(value);
}

function PackStatusPill({ status }: { status: string }) {
  return <span className={cn("pill", STATUS_TONE[status] ?? "pill-neutral")}>{PACK_STATUS_LABEL[status as PackStatus] ?? status}</span>;
}

/* ------------------------------------------------------------------ list */

function PackCard({ pack, detail }: { pack: PackListItem; detail?: PackDetail }) {
  const ruleCount = detail?.rules.length;
  return (
    <li>
      <Link
        to={`/rule-packs/${pack.id}`}
        className="group flex h-full flex-col rounded-lg border border-line bg-surface p-5 shadow-1 transition-colors hover:border-ink-2/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">{pack.jurisdiction}</span>
          <PackStatusPill status={pack.status} />
        </div>

        <h2 className="mt-2 text-[15px] font-semibold leading-6 text-ink">{pack.name}</h2>
        <p className="mt-0.5 text-xs text-ink-2">
          {applicationLabel(pack.applicationType)} · {pack.authority}
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line pt-3 text-xs">
          <div>
            <dt className="label-mono text-[10px] uppercase tracking-[0.1em] text-ink-2">Version</dt>
            <dd className="mt-0.5 font-mono text-[13px] text-ink">v{pack.version}</dd>
          </div>
          <div>
            <dt className="label-mono text-[10px] uppercase tracking-[0.1em] text-ink-2">Rules</dt>
            <dd className="mt-0.5 font-mono text-[13px] text-ink">
              {ruleCount !== undefined ? ruleCount : <span className="text-ink-2">—</span>}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="label-mono text-[10px] uppercase tracking-[0.1em] text-ink-2">Effective from</dt>
            <dd className="mt-0.5 text-[13px] text-ink">{formatDate(pack.effectiveFrom)}</dd>
          </div>
        </dl>

        {detail?.pack.notes && <p className="mt-3 line-clamp-2 text-xs leading-5 text-ink-2">{detail.pack.notes}</p>}

        <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-primary group-hover:underline">
          View rules <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </Link>
    </li>
  );
}

function PackList() {
  const query = useQuery({
    queryKey: qk.packs,
    queryFn: () => api<{ items: PackListItem[] }>("/rule-packs"),
    staleTime: 60_000,
  });
  const items = useMemo(() => query.data?.items ?? [], [query.data]);
  const [jurisdiction, setJurisdiction] = useState("all");
  const [status, setStatus] = useState("all");

  const detailQueries = useQueries({
    queries: items.map((pack) => ({
      queryKey: qk.pack(pack.id),
      queryFn: () => api<PackDetail>(`/rule-packs/${pack.id}`),
      staleTime: 5 * 60_000,
      retry: false,
    })),
  });

  const details = useMemo(() => {
    const map = new Map<string, PackDetail>();
    items.forEach((pack, index) => {
      const data = detailQueries[index]?.data;
      if (data) map.set(pack.id, data);
    });
    return map;
  }, [items, detailQueries]);

  const jurisdictions = useMemo(() => [...new Set(items.map((p) => p.jurisdiction))].sort(), [items]);
  const largestPack = useMemo(() => {
    const counts = [...details.values()].map((d) => d.rules.length);
    return counts.length ? Math.max(...counts) : undefined;
  }, [details]);
  const filtered = items.filter(
    (p) => (jurisdiction === "all" || p.jurisdiction === jurisdiction) && (status === "all" || p.status === status),
  );
  const filtering = jurisdiction !== "all" || status !== "all";

  return (
    <div className="min-h-dvh bg-paper">
      <PublicHeader />
      <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2.5">
            <span className="h-px w-7 bg-ink/30" aria-hidden="true" />
            <span className="label-mono text-[11px] uppercase tracking-[0.16em] text-ink-2">Public rule library</span>
          </div>
          <h1 className="mt-3 text-[30px] font-semibold leading-[1.12] tracking-tight text-ink sm:text-[40px]">
            The building bye-laws, clause by clause.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-2 sm:text-[15px]">
            Each pack is a versioned set of the rules Anumati checks a plan against — setbacks, FAR, coverage, parking,
            rainwater harvesting and the document checklist. Read them before you draw, or send a client the link.
          </p>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-3 border-y border-line py-4 sm:max-w-lg sm:grid-cols-3">
          <div>
            <dt className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">Pack versions</dt>
            <dd className="mt-1 font-mono text-2xl font-medium text-ink">{query.data ? items.length : "—"}</dd>
          </div>
          <div>
            <dt className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">Jurisdictions</dt>
            <dd className="mt-1 font-mono text-2xl font-medium text-ink">{query.data ? jurisdictions.length : "—"}</dd>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <dt className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">Largest pack</dt>
            <dd className="mt-1 font-mono text-2xl font-medium text-ink">{largestPack ?? "—"}</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-col gap-3 rounded-lg border border-line bg-surface p-3 sm:flex-row sm:items-end sm:gap-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink-2 sm:pb-2">
            <Filter className="size-3.5" aria-hidden="true" /> Filter
          </div>
          <div className="flex-1 space-y-1.5">
            <label htmlFor="filter-jurisdiction" className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">
              Jurisdiction
            </label>
            <select
              id="filter-jurisdiction"
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              className="h-9 w-full rounded-md border border-line bg-surface px-2.5 text-sm text-ink focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/20"
            >
              <option value="all">All jurisdictions</option>
              {jurisdictions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 space-y-1.5">
            <label htmlFor="filter-status" className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">
              Status
            </label>
            <select
              id="filter-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-9 w-full rounded-md border border-line bg-surface px-2.5 text-sm text-ink focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/20"
            >
              <option value="all">All statuses</option>
              <option value="sample">Sample</option>
              <option value="draft">Draft</option>
              <option value="notified">Notified</option>
            </select>
          </div>
          <div className="text-xs text-ink-2 sm:pb-2" aria-live="polite">
            {query.data ? `${filtered.length} of ${items.length} shown` : "Loading…"}
          </div>
        </div>

        <div className="mt-5">
          {query.isLoading ? (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading rule packs">
              {Array.from({ length: 4 }).map((_, i) => (
                <li key={i}>
                  <Skeleton className="h-64 w-full rounded-lg" />
                </li>
              ))}
            </ul>
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line bg-surface/60 px-6 py-14 text-center">
              <ScrollText className="mx-auto size-6 text-ink-2" aria-hidden="true" />
              <h2 className="mt-3 text-base font-medium text-ink">No rule packs published yet</h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-ink-2">
                Packs appear here once the Anumati team publishes them. Sign in to see the packs your firm has access to.
              </p>
              <Button asChild className="mt-4" variant="outline">
                <Link to="/login">Sign in</Link>
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line bg-surface/60 px-6 py-12 text-center">
              <h2 className="text-base font-medium text-ink">No packs match these filters</h2>
              <p className="mt-1 text-sm text-ink-2">Try another jurisdiction or status.</p>
              <Button
                className="mt-4"
                variant="outline"
                onClick={() => {
                  setJurisdiction("all");
                  setStatus("all");
                }}
              >
                Clear filters
              </Button>
            </div>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((pack) => (
                <PackCard key={pack.id} pack={pack} detail={details.get(pack.id)} />
              ))}
            </ul>
          )}
        </div>

        {filtering && filtered.length > 0 && (
          <p className="mt-4 text-xs text-ink-2">
            Filtered by {jurisdiction === "all" ? "all jurisdictions" : jurisdiction} · {status === "all" ? "all statuses" : PACK_STATUS_LABEL[status as PackStatus]}
          </p>
        )}

        <section className="mt-10 flex flex-col gap-3 rounded-lg border border-line bg-surface-2/50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 size-4 shrink-0 text-ink-2" aria-hidden="true" />
            <p className="max-w-2xl text-xs leading-5 text-ink-2">
              <span className="font-medium text-ink">These are working packs, not legal advice. </span>
              {PRECHECK_DISCLAIMER}
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link to="/signup">Check a plan against a pack</Link>
          </Button>
        </section>
        <footer className="container border-t border-line py-5">
          <DeveloperCredit />
        </footer>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ detail */

function RuleTable({ rules }: { rules: Rule[] }) {
  return (
    <>
      {/* desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left text-[13px]">
          <caption className="sr-only">Rules with requirement, tolerance and source clause</caption>
          <thead>
            <tr className="border-b border-line text-[10px] uppercase tracking-[0.1em] text-ink-2">
              <th scope="col" className="label-mono py-2 pr-3 font-medium">Code</th>
              <th scope="col" className="py-2 pr-3 font-medium">Rule</th>
              <th scope="col" className="py-2 pr-3 font-medium">Requirement in plain English</th>
              <th scope="col" className="label-mono py-2 pr-3 font-medium">Tolerance</th>
              <th scope="col" className="py-2 font-medium">Source clause</th>
            </tr>
          </thead>
          <tbody>
            {rules.map((rule) => (
              <tr key={rule.id} className="border-b border-line/70 align-top last:border-b-0">
                <td className="py-3 pr-3">
                  <span className="label-mono rounded-sm border border-line bg-surface-2 px-1.5 py-px text-[10px] text-ink-2">
                    {rule.code}
                  </span>
                </td>
                <th scope="row" className="w-[150px] py-3 pr-3 font-medium text-ink">{rule.title}</th>
                <td className="clause-text py-3 pr-3 leading-5 text-ink-2">{rule.clauseText}</td>
                <td className="py-3 pr-3 font-mono text-xs text-ink">
                  {typeof rule.expression?.tolerancePct === "number" ? `±${rule.expression.tolerancePct}%` : "—"}
                </td>
                <td className="py-3 text-xs text-ink">
                  <div className="font-mono">{rule.clauseRef}</div>
                  {rule.page ? <div className="text-ink-2">p. {rule.page}</div> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* mobile cards */}
      <ul className="space-y-3 md:hidden">
        {rules.map((rule) => (
          <li key={rule.id} className="rounded-md border border-line bg-surface p-3">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[13px] font-medium text-ink">{rule.title}</span>
              <span className="label-mono shrink-0 rounded-sm border border-line bg-surface-2 px-1.5 py-px text-[10px] text-ink-2">
                {rule.code}
              </span>
            </div>
            <p className="mt-1 text-xs leading-5 text-ink-2">{rule.clauseText}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-2 text-[11px] text-ink-2">
              <span>
                Tolerance{" "}
                <span className="font-mono text-ink">
                  {typeof rule.expression?.tolerancePct === "number" ? `±${rule.expression.tolerancePct}%` : "—"}
                </span>
              </span>
              <span>
                Clause <span className="font-mono text-ink">{rule.clauseRef}</span>
                {rule.page ? ` · p. ${rule.page}` : ""}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function PackDetailView({ packId }: { packId: string }) {
  const query = useQuery({
    queryKey: qk.pack(packId),
    queryFn: () => api<PackDetail>(`/rule-packs/${encodeURIComponent(packId)}`),
    staleTime: 60_000,
    retry: false,
  });

  const grouped = useMemo(() => {
    const map = new Map<string, Rule[]>();
    for (const rule of query.data?.rules ?? []) {
      const list = map.get(rule.category) ?? [];
      list.push(rule);
      map.set(rule.category, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [query.data]);

  const back = (
    <Link
      to="/rule-packs"
      className="inline-flex items-center gap-1.5 rounded-sm text-xs font-medium text-ink-2 underline-offset-4 hover:text-ink hover:underline"
    >
      <ArrowLeft className="size-3.5" aria-hidden="true" /> All rule packs
    </Link>
  );

  if (query.isLoading) {
    return (
      <div className="min-h-dvh bg-paper">
        <PublicHeader />
        <main id="main" className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
          <div className="space-y-4" aria-busy="true" aria-label="Loading rule pack">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </main>
      </div>
    );
  }

  if (query.isError || !query.data) {
    const notFound = query.error && "status" in query.error && (query.error as { status?: number }).status === 404;
    return (
      <div className="min-h-dvh bg-paper">
        <PublicHeader />
        <main id="main" className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
          <div className="mb-4">{back}</div>
          <div className="rounded-lg border border-line bg-surface p-6 shadow-1">
            <span className="flex size-10 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-2">
              <ScrollText className="size-5" aria-hidden="true" />
            </span>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink">
              {notFound ? "This rule pack doesn't exist." : "This rule pack can't be loaded."}
            </h1>
            <p role="alert" className="mt-1 text-sm leading-6 text-ink-2">
              {notFound
                ? "The link may be out of date, or the pack was replaced by a newer version."
                : query.error instanceof Error
                  ? query.error.message
                  : "Check your connection and try again."}
            </p>
            <div className="mt-4">
              <ErrorState error={query.error} onRetry={() => void query.refetch()} />
            </div>
            <Button asChild variant="outline" className="mt-4">
              <Link to="/rule-packs">Back to all rule packs</Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  const { pack, sources, rules, tables, checklist } = query.data;

  return (
    <div className="min-h-dvh bg-paper">
      <PublicHeader />
      <main id="main" className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          {back}
          <Button asChild variant="ghost" size="sm">
            <Link to="/login">Sign in to check a plan</Link>
          </Button>
        </div>

        <header className="rounded-lg border border-line bg-surface p-5 shadow-1 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="label-mono text-[10px] uppercase tracking-[0.14em] text-ink-2">{pack.jurisdiction}</span>
            <span aria-hidden="true" className="text-ink-2">·</span>
            <span className="text-xs text-ink-2">{applicationLabel(pack.applicationType)}</span>
          </div>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
            <h1 className="max-w-2xl text-[24px] font-semibold leading-tight tracking-tight text-ink sm:text-[30px]">
              {pack.name}
            </h1>
            <div className="flex flex-wrap items-center gap-1.5">
              <PackStatusPill status={pack.status} />
              <span className="pill pill-neutral font-mono">v{pack.version}</span>
            </div>
          </div>
          <p className="mt-1 text-sm text-ink-2">Enforced by {pack.authority}</p>

          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">Effective from</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 text-[13px] font-medium text-ink">
                <CalendarDays className="size-3.5 text-ink-2" aria-hidden="true" /> {formatDate(pack.effectiveFrom)}
              </dd>
            </div>
            <div>
              <dt className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">Rules</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 font-mono text-[13px] font-medium text-ink">
                <Layers className="size-3.5 text-ink-2" aria-hidden="true" /> {rules.length}
              </dd>
            </div>
            <div>
              <dt className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">Categories</dt>
              <dd className="mt-0.5 font-mono text-[13px] font-medium text-ink">{grouped.length}</dd>
            </div>
            <div>
              <dt className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">Tolerance</dt>
              <dd className="mt-0.5 font-mono text-[13px] font-medium text-ink">±{pack.tolerancePct}%</dd>
            </div>
          </dl>

          {pack.notes && (
            <p className="mt-4 rounded-md border border-line bg-surface-2/50 px-3 py-2 text-xs leading-5 text-ink-2">
              <span className="font-medium text-ink">Version note: </span>
              {pack.notes}
            </p>
          )}
        </header>

        {pack.status === "sample" && (
          <div className="mt-4 flex items-start gap-2.5 rounded-md border border-warn/30 bg-warn-wash px-3.5 py-3 text-xs leading-5 text-ink">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden="true" />
            <span>
              <span className="font-medium">Sample pack. </span>
              {SAMPLE_BANNER}
            </span>
          </div>
        )}

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)] lg:items-start">
          <div className="space-y-5">
            <section aria-labelledby="rules-heading" className="rounded-lg border border-line bg-surface shadow-1">
              <div className="flex flex-wrap items-end justify-between gap-2 border-b border-line px-4 py-4 sm:px-5">
                <div>
                  <h2 id="rules-heading" className="text-base font-semibold text-ink">
                    Rules by category
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-2">Each rule names the clause it comes from, with the page in the source PDF.</p>
                </div>
                <span className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">{rules.length} rules</span>
              </div>
              {grouped.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-ink-2">This version has no rules yet.</p>
              ) : (
                <div className="divide-y divide-line">
                  {grouped.map(([category, list]) => (
                    <section key={category} aria-labelledby={`cat-${category}`} className="px-4 py-4 sm:px-5">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h3 id={`cat-${category}`} className="text-[13px] font-semibold text-ink">
                          {category}
                        </h3>
                        <span className="label-mono text-[10px] text-ink-2">{list.length}</span>
                      </div>
                      <RuleTable rules={list} />
                    </section>
                  ))}
                </div>
              )}
            </section>

            <section aria-labelledby="tables-heading" className="rounded-lg border border-line bg-surface shadow-1">
              <div className="border-b border-line px-4 py-4 sm:px-5">
                <h2 id="tables-heading" className="text-base font-semibold text-ink">
                  Lookup tables
                </h2>
                <p className="mt-0.5 text-xs text-ink-2">Values the rules read from, for example minimum setbacks by plot area.</p>
              </div>
              {tables.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-ink-2">No lookup tables in this version.</p>
              ) : (
                <div className="divide-y divide-line">
                  {tables.map((table) => (
                    <div key={table.id} className="px-4 py-4 sm:px-5">
                      <h3 className="text-[13px] font-semibold text-ink">{table.label}</h3>
                      <div className="mt-2 overflow-x-auto rounded-md border border-line">
                        <table className="w-full border-collapse text-left text-xs">
                          <caption className="sr-only">{table.label}</caption>
                          <thead className="bg-surface-2/60">
                            <tr>
                              {table.columns.map((column) => (
                                <th key={column} scope="col" className="label-mono whitespace-nowrap px-2.5 py-2 text-[10px] font-medium uppercase tracking-[0.08em] text-ink-2">
                                  {columnLabel(column)}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {table.rows.map((row, index) => (
                              <tr key={index} className="border-t border-line">
                                {table.columns.map((column) => (
                                  <td key={column} className="whitespace-nowrap px-2.5 py-1.5 font-mono text-[11.5px] text-ink">
                                    {cellValue(column, row[column])}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="mt-1.5 text-[10px] text-ink-2">Lengths in metres, areas in m². Upper bounds include the value shown.</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-20">
            <section aria-labelledby="sources-heading" className="rounded-lg border border-line bg-surface p-4 shadow-1">
              <h2 id="sources-heading" className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                <BookOpen className="size-4 text-ink-2" aria-hidden="true" /> Sources
              </h2>
              {sources.length === 0 ? (
                <p className="mt-2 text-xs text-ink-2">No sources recorded.</p>
              ) : (
                <ul className="mt-2 space-y-2.5">
                  {sources.map((source) => (
                    <li key={source.id} className="border-l-2 border-line pl-2.5">
                      <div className="text-xs font-medium leading-5 text-ink">{source.title}</div>
                      <div className="label-mono text-[10.5px] leading-4 text-ink-2">{source.documentRef}</div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="checklist-heading" className="rounded-lg border border-line bg-surface p-4 shadow-1">
              <h2 id="checklist-heading" className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                <FileText className="size-4 text-ink-2" aria-hidden="true" /> Document checklist
              </h2>
              <p className="mt-1 text-[11px] leading-4 text-ink-2">Papers the pre-check looks for with each application.</p>
              {checklist.length === 0 ? (
                <p className="mt-2 text-xs text-ink-2">No checklist template in this version.</p>
              ) : (
                <ol className="mt-2.5 space-y-2">
                  {checklist.map((item, index) => (
                    <li key={`${item.type}-${index}`} className="flex gap-2 text-xs">
                      <span className="label-mono mt-px w-4 shrink-0 text-[10px] text-ink-2">{String(index + 1).padStart(2, "0")}</span>
                      <div>
                        <div className="font-medium leading-5 text-ink">{item.title}</div>
                        <div className="text-[11px] leading-4 text-ink-2">{item.reason}</div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <div className="rounded-lg border border-line bg-surface-2/50 p-4">
              <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                <ShieldAlert className="size-4 text-ink-2" aria-hidden="true" /> Pre-check, not approval
              </h2>
              <p className="mt-1 text-[11px] leading-5 text-ink-2">{PRECHECK_DISCLAIMER}</p>
            </div>
          </aside>
        </div>
        <footer className="container border-t border-line py-5">
          <DeveloperCredit />
        </footer>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ page */

export default function PublicRulePacks() {
  const { packId } = useParams<{ packId: string }>();
  if (packId) return <PackDetailView key={packId} packId={packId} />;
  return <PackList />;
}
