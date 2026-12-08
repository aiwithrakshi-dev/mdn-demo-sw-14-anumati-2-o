import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, FileText, GitCompare, ShieldCheck } from "lucide-react";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatArea, formatDate, formatLength, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SAMPLE_BANNER } from "@shared/constants";
import { ErrorState, LoadingBlock, SampleBanner, StatusPill } from "@/components/product/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PackStatusPill } from "@/components/checks/PackStatus";
import { compareSymbol, describeExpr, formatTolerance, humanizeKey } from "@/components/checks/format";
import {
  applicationTypeLabel,
  type ChecklistItem,
  type LookupTableRecord,
  type RuleCondition,
  type RulePackDiffResponse,
  type RulePackDetail as RulePackDetailType,
  type RulePackListItem,
  type RuleRecord,
} from "@/components/checks/types";

const COLUMN_LABEL: Record<string, string> = {
  plot_area_mm2: "Plot area",
  road_width_mm: "Road width",
  front_mm: "Front setback",
  rear_mm: "Rear setback",
  left_mm: "Left setback",
  right_mm: "Right setback",
  height_mm: "Max height",
  far: "FAR",
  coverage_pct: "Coverage",
  use_type: "Use",
  units_count: "Dwelling units",
};

function baseColumn(column: string): string {
  return column.replace(/_(max|min)$/, "");
}

function columnLabel(column: string): string {
  const base = baseColumn(column);
  const label = COLUMN_LABEL[base] ?? humanizeKey(base).replace(/\barea\b$/, "area");
  const threshold = column.endsWith("_max") ? " ≤" : column.endsWith("_min") ? " ≥" : "";
  const unit = base.endsWith("_mm2") ? " (m²)" : base.endsWith("_mm") ? " (m)" : base.endsWith("_pct") ? " (%)" : "";
  return `${label}${unit}${threshold}`;
}

function formatCell(column: string, value: number | string): string {
  if (typeof value !== "number") return String(value);
  const base = baseColumn(column);
  if (base.endsWith("_mm2")) return formatArea(value);
  if (base.endsWith("_mm")) return formatLength(value);
  if (base.endsWith("_pct")) return `${value}%`;
  return formatNumber(value);
}

function conditionText(condition: RuleCondition): string {
  const symbol = condition.op === "eq" ? "=" : condition.op === "gt" ? ">" : condition.op === "gte" ? "≥" : condition.op === "lt" ? "<" : condition.op === "lte" ? "≤" : "in";
  const value = Array.isArray(condition.value) ? condition.value.join(", ") : String(condition.value);
  return `${humanizeKey(condition.key)} ${symbol} ${value}`;
}

function LookupTableCard({ table }: { table: LookupTableRecord }) {
  return (
    <div className="overflow-hidden rounded-md border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2/60 px-3 py-2">
        <h3 className="text-sm font-medium text-ink">{table.label}</h3>
        <span className="font-mono text-[10px] text-ink-2">{table.key}</span>
      </div>
      <div className="scroll-thin overflow-x-auto">
        <table className="w-full min-w-[420px] text-xs">
          <thead className="text-left text-[10px] uppercase tracking-wider text-ink-2">
            <tr>
              {table.columns.map((column) => (
                <th key={column} scope="col" className="whitespace-nowrap px-3 py-2 font-medium">
                  {columnLabel(column)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, index) => (
              <tr key={index} className="border-t border-line">
                {table.columns.map((column) => (
                  <td key={column} className="whitespace-nowrap px-3 py-1.5 font-mono tabular-nums text-ink">
                    {formatCell(column, row[column])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RuleRow({ rule, tolerancePct }: { rule: RuleRecord; tolerancePct: number }) {
  const [open, setOpen] = useState(false);
  const expression = rule.expression;
  const tests = rule.tests ?? [];
  const panelId = `rule-panel-${rule.id}`;
  return (
    <div className="border-b border-line last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left hover:bg-surface-2/60 sm:items-center"
      >
        <ChevronRight className={cn("mt-0.5 size-4 shrink-0 text-ink-2 transition-transform sm:mt-0", open && "rotate-90")} aria-hidden="true" />
        <span className="w-[5.5rem] shrink-0 font-mono text-xs font-medium text-ink">{rule.code}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-ink">{rule.title}</span>
          <span className="mt-0.5 block font-mono text-[11px] text-ink-2">
            Clause {rule.clauseRef}
            {rule.page !== null ? ` · p.${rule.page}` : ""}
          </span>
        </span>
        <span className="hidden shrink-0 font-mono text-[11px] text-ink-2 sm:inline">{formatTolerance(expression.tolerancePct ?? tolerancePct)}</span>
        <span className={cn("pill shrink-0", tests.length ? "pill-info" : "pill-neutral")}>
          {tests.length} test{tests.length === 1 ? "" : "s"}
        </span>
      </button>
      {open && (
        <div id={panelId} className="space-y-3 border-t border-line bg-paper/50 px-4 py-3">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-ink-2">Requirement</div>
            <p className="clause-text mt-1 text-sm leading-relaxed text-ink">{rule.clauseText}</p>
          </div>
          <dl className="grid gap-px overflow-hidden rounded-md border border-line bg-line text-xs sm:grid-cols-2">
            <div className="bg-surface p-2.5">
              <dt className="text-[10px] uppercase tracking-wider text-ink-2">Measured</dt>
              <dd className="mt-1 font-mono text-[11px] leading-relaxed text-ink">{describeExpr(expression.measured)}</dd>
            </div>
            <div className="bg-surface p-2.5">
              <dt className="text-[10px] uppercase tracking-wider text-ink-2">Requirement</dt>
              <dd className="mt-1 font-mono text-[11px] leading-relaxed text-ink">
                {expression.kind === "condition"
                  ? "must be present (yes / no)"
                  : `measured ${compareSymbol(expression.cmp)} ${describeExpr(expression.allowed)}`}
              </dd>
            </div>
            <div className="bg-surface p-2.5">
              <dt className="text-[10px] uppercase tracking-wider text-ink-2">Unit · tolerance</dt>
              <dd className="mt-1 font-mono text-[11px] text-ink">
                {expression.unit} · {formatTolerance(expression.tolerancePct ?? tolerancePct)}
              </dd>
            </div>
            <div className="bg-surface p-2.5">
              <dt className="text-[10px] uppercase tracking-wider text-ink-2">Source clause</dt>
              <dd className="mt-1 text-[11px] text-ink">
                {rule.clauseRef}
                {rule.page !== null ? ` · page ${rule.page}` : ""}
              </dd>
            </div>
          </dl>
          {rule.appliesWhen && rule.appliesWhen.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-2">
              <span className="font-medium text-ink">Applies when</span>
              {rule.appliesWhen.map((condition, index) => (
                <span key={index} className="pill pill-neutral font-mono">
                  {conditionText(condition)}
                </span>
              ))}
            </div>
          )}
          {rule.fixTemplate && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-ink-2">Fix template</div>
              <p className="mt-1 font-mono text-[11px] leading-relaxed text-ink">{rule.fixTemplate}</p>
            </div>
          )}
          <div>
            <div className="mb-1.5 text-[10px] uppercase tracking-wider text-ink-2">Test status</div>
            {tests.length === 0 ? (
              <p className="text-xs text-ink-2">No tests are attached to this rule.</p>
            ) : (
              <ul className="space-y-1.5">
                {tests.map((test) => (
                  <li key={test.id} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-line bg-surface px-2.5 py-1.5 text-xs">
                    <span className="text-ink">{test.name}</span>
                    <span className="flex items-center gap-1.5 text-ink-2">
                      expects <StatusPill status={test.expected.status} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[11px] text-ink-2">Tests are replayed by the platform team before a version can be published.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function ChecklistRow({ item }: { item: ChecklistItem }) {
  return (
    <li className="border-b border-line px-3 py-2.5 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm text-ink">{item.title}</div>
          <div className="mt-0.5 text-[11px] text-ink-2">{item.reason}</div>
        </div>
        <span className="pill pill-neutral shrink-0 font-mono text-[10px]">{item.type.replace(/_/g, " ")}</span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-ink-2">
        {item.requiredWhen?.length ? (
          <>
            <span>Required when</span>
            {item.requiredWhen.map((condition, index) => (
              <span key={index} className="pill pill-neutral font-mono">
                {conditionText(condition)}
              </span>
            ))}
          </>
        ) : (
          <span>Always required</span>
        )}
        {item.requiresExpiry && <span className="pill pill-warn">Expiry checked</span>}
      </div>
    </li>
  );
}

export default function RulePackDetail() {
  const { packId = "" } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { me } = useAuth();
  const compareParam = searchParams.get("compare");

  const packQuery = useQuery({
    queryKey: qk.pack(packId),
    queryFn: () => api<RulePackDetailType>(`/rule-packs/${packId}`),
    enabled: Boolean(packId),
  });

  const packs = useQuery({
    queryKey: qk.packs,
    queryFn: () => api<{ items: RulePackListItem[] }>("/rule-packs"),
    staleTime: 120_000,
  });

  const data = packQuery.data;
  const pack = data?.pack;

  const versions = useMemo(() => {
    const items = packs.data?.items ?? [];
    if (!pack) return [];
    return items
      .filter((item) => item.jurisdiction === pack.jurisdiction && item.applicationType === pack.applicationType)
      .sort((a, b) => b.version - a.version);
  }, [packs.data, pack]);

  const previousVersions = versions.filter((item) => item.version < (pack?.version ?? 0));

  const [compareId, setCompareId] = useState("");
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    if (compareParam && previousVersions.some((version) => version.id === compareParam)) {
      setCompareId(compareParam);
      setCompareOpen(true);
    }
  }, [compareParam, previousVersions]);

  const diff = useQuery({
    queryKey: ["rule-pack-diff", packId, compareId],
    queryFn: () => api<RulePackDiffResponse>(`/rule-packs/${packId}/diff?from=${encodeURIComponent(compareId)}`),
    enabled: compareOpen && Boolean(compareId),
  });

  const categories = useMemo(() => {
    const map = new Map<string, RuleRecord[]>();
    for (const rule of data?.rules ?? []) {
      map.set(rule.category, [...(map.get(rule.category) ?? []), rule]);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [data]);

  if (packQuery.isLoading) {
    return (
      <div className="space-y-4">
        <LoadingBlock rows={2} />
        <LoadingBlock rows={8} />
      </div>
    );
  }

  if (packQuery.error || !data || !pack) {
    return (
      <div className="space-y-4">
        <ErrorState error={packQuery.error ?? new Error("Rule pack not found.")} onRetry={() => void packQuery.refetch()} />
        <Button variant="outline" asChild>
          <Link to="/app/rule-packs">Back to rule packs</Link>
        </Button>
      </div>
    );
  }

  const totalTests = data.rules.reduce((sum, rule) => sum + (rule.tests?.length ?? 0), 0);

  return (
    <div>
      <header className="mb-5 border-b border-line pb-5">
        <Link to="/app/rule-packs" className="text-xs text-ink-2 hover:text-ink">
          ← All rule packs
        </Link>
        <div className="mt-2 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="label-mono text-[11px] uppercase tracking-[0.14em] text-ink-2">
              {pack.jurisdiction} · {pack.authority}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">{pack.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-2">
              <PackStatusPill status={pack.status} />
              <span className="font-mono">v{pack.version}</span>
              <span className="pill pill-info">{applicationTypeLabel(pack.applicationType)}</span>
              <span>Effective {formatDate(pack.effectiveFrom)}</span>
              <span>· tolerance {formatTolerance(pack.tolerancePct)}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <Select value={pack.id} onValueChange={(value) => navigate(`/app/rule-packs/${value}`)}>
                <SelectTrigger className="h-9" aria-label="Switch rule pack version">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {versions.map((version) => (
                    <SelectItem key={version.id} value={version.id}>
                      Version {version.version} · {version.status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCompareOpen(true)}
              disabled={previousVersions.length === 0}
              title={previousVersions.length === 0 ? "No earlier version of this pack exists" : "Compare against an earlier version"}
            >
              <GitCompare className="size-3.5" aria-hidden="true" /> Compare
            </Button>
            {me?.isPlatformAdmin && (
              <Button variant="outline" size="sm" asChild>
                <Link to="/admin/rule-packs">
                  <ShieldCheck className="size-3.5" aria-hidden="true" /> Manage
                </Link>
              </Button>
            )}
          </div>
        </div>
        {pack.status === "sample" && (
          <div className="mt-3">
            <SampleBanner>{SAMPLE_BANNER}</SampleBanner>
          </div>
        )}
      </header>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Rules", value: data.rules.length },
          { label: "Categories", value: categories.length },
          { label: "Sources", value: data.sources.length },
          { label: "Rule tests", value: totalTests },
        ].map((tile) => (
          <div key={tile.label} className="rounded-lg border border-line bg-surface p-3">
            <div className="text-[10px] uppercase tracking-wider text-ink-2">{tile.label}</div>
            <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-ink">{tile.value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="rules-heading">
            <div className="mb-2 flex items-baseline justify-between">
              <h2 id="rules-heading" className="text-sm font-semibold uppercase tracking-wider text-ink-2">
                Rules by category
              </h2>
              <span className="font-mono text-[11px] text-ink-2">{data.rules.length} rules</span>
            </div>
            <div className="space-y-3">
              {categories.map(([category, rules]) => (
                <div key={category} className="overflow-hidden rounded-lg border border-line bg-surface">
                  <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-2/60 px-3 py-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-2">{category}</h3>
                    <span className="font-mono text-[10px] text-ink-2">{rules.length}</span>
                  </div>
                  {rules.map((rule) => (
                    <RuleRow key={rule.id} rule={rule} tolerancePct={pack.tolerancePct} />
                  ))}
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="tables-heading">
            <div className="mb-2 flex items-baseline justify-between">
              <h2 id="tables-heading" className="text-sm font-semibold uppercase tracking-wider text-ink-2">
                Lookup tables
              </h2>
              <span className="font-mono text-[11px] text-ink-2">{data.tables.length}</span>
            </div>
            {data.tables.length === 0 ? (
              <p className="rounded-md border border-dashed border-line p-4 text-sm text-ink-2">This pack does not use lookup tables.</p>
            ) : (
              <div className="grid gap-3 xl:grid-cols-2">
                {data.tables.map((table) => (
                  <LookupTableCard key={table.id} table={table} />
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-lg border border-line bg-surface p-4" aria-labelledby="pack-summary-heading">
            <h2 id="pack-summary-heading" className="text-sm font-semibold text-ink">
              Pack summary
            </h2>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Jurisdiction</dt>
                <dd className="text-right text-ink">{pack.jurisdiction}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Authority</dt>
                <dd className="text-right text-ink">{pack.authority}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Application</dt>
                <dd className="text-right text-ink">{applicationTypeLabel(pack.applicationType)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Version</dt>
                <dd className="text-right font-mono text-[11px] text-ink">v{pack.version}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Effective from</dt>
                <dd className="text-right font-mono text-[11px] text-ink">{formatDate(pack.effectiveFrom)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Published</dt>
                <dd className="text-right font-mono text-[11px] text-ink">{pack.publishedAt ? formatDate(pack.publishedAt) : "—"}</dd>
              </div>
            </dl>
            <div className="mt-3 border-t border-line pt-3">
              <h3 className="text-[10px] uppercase tracking-wider text-ink-2">Pack notes</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink">{pack.notes || "No notes are recorded for this version."}</p>
            </div>
            {!me?.isPlatformAdmin && (
              <p className="mt-3 border-t border-line pt-2 text-[11px] text-ink-2">
                Read-only. Only platform admins can edit drafts or publish versions.
              </p>
            )}
          </section>

          <section className="rounded-lg border border-line bg-surface p-4" aria-labelledby="sources-heading">
            <h2 id="sources-heading" className="text-sm font-semibold text-ink">
              Sources
            </h2>
            {data.sources.length === 0 ? (
              <p className="mt-2 text-xs text-ink-2">No sources recorded.</p>
            ) : (
              <ul className="mt-2 space-y-2.5">
                {data.sources.map((source) => (
                  <li key={source.id} className="flex gap-2 text-xs">
                    <FileText className="mt-0.5 size-3.5 shrink-0 text-ink-2" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-ink">{source.title}</div>
                      <div className="mt-0.5 font-mono text-[10px] text-ink-2">{source.documentRef}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="overflow-hidden rounded-lg border border-line bg-surface" aria-labelledby="checklist-heading">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 id="checklist-heading" className="text-sm font-semibold text-ink">
                Checklist template
              </h2>
              <span className="font-mono text-[11px] text-ink-2">{data.checklist.length}</span>
            </div>
            {data.checklist.length === 0 ? (
              <p className="p-4 text-xs text-ink-2">This pack has no checklist template.</p>
            ) : (
              <ul>
                {data.checklist.map((item, index) => (
                  <ChecklistRow key={`${item.type}-${index}`} item={item} />
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Compare versions</DialogTitle>
            <DialogDescription>Rule-level changes between this pack and an earlier version of the same jurisdiction and application type.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="compare-from" className="text-xs font-medium text-ink">
                Compare against
              </label>
              <Select value={compareId} onValueChange={setCompareId}>
                <SelectTrigger id="compare-from" className="w-full" aria-label="Earlier version">
                  <SelectValue placeholder="Choose an earlier version" />
                </SelectTrigger>
                <SelectContent>
                  {previousVersions.map((version) => (
                    <SelectItem key={version.id} value={version.id}>
                      Version {version.version} · {version.status} · {formatDate(version.effectiveFrom)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {!compareId ? (
              <p className="text-sm text-ink-2">Choose an earlier version to compare.</p>
            ) : diff.isLoading ? (
              <LoadingBlock rows={3} />
            ) : diff.error ? (
              <ErrorState error={diff.error} onRetry={() => void diff.refetch()} />
            ) : diff.data ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-surface-2/50 p-3 text-xs text-ink-2">
                  <span className="font-mono">
                    v{diff.data.previous.version} → v{diff.data.current.version}
                  </span>
                  <span>
                    {diff.data.changes.length} rule change{diff.data.changes.length === 1 ? "" : "s"} · {diff.data.affectedProjects} project
                    {diff.data.affectedProjects === 1 ? "" : "s"} pinned to the earlier version
                  </span>
                </div>
                {diff.data.changes.length === 0 ? (
                  <p className="rounded-md border border-dashed border-line p-4 text-sm text-ink-2">
                    No rule-level changes were detected between these versions. Clause references and rule expressions are identical.
                  </p>
                ) : (
                  <div className="overflow-hidden rounded-md border border-line">
                    <table className="w-full text-sm">
                      <caption className="sr-only">Changed rules between versions</caption>
                      <thead className="bg-surface-2 text-left text-[10px] uppercase tracking-wider text-ink-2">
                        <tr>
                          <th scope="col" className="px-3 py-2 font-medium">Rule</th>
                          <th scope="col" className="px-3 py-2 font-medium">Change</th>
                          <th scope="col" className="px-3 py-2 font-medium">Clause before → after</th>
                        </tr>
                      </thead>
                      <tbody>
                        {diff.data.changes.map((change) => (
                          <tr key={`${change.code}-${change.change}`} className="border-t border-line">
                            <td className="px-3 py-2">
                              <div className="font-mono text-xs text-ink">{change.code}</div>
                              <div className="text-xs text-ink-2">{change.title}</div>
                            </td>
                            <td className="px-3 py-2">
                              <span className={cn("pill", change.change === "added" ? "pill-info" : change.change === "removed" ? "pill-fail" : "pill-warn")}>
                                {change.change}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-mono text-xs text-ink">
                              {change.before ?? "—"} → {change.after ?? "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="text-[11px] text-ink-2">
                  The API reports clause references for changed rules. Review the full requirement text in each version before repinning projects.
                </p>
              </>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
