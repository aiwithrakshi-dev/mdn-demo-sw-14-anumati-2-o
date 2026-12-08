import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BookOpen, Copy, FlaskConical, GitCompare, Pencil, Search, Upload } from "lucide-react";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { LoadingBlock, ErrorState, EmptyState, SampleBanner } from "@/components/product/common";
import { AdminCard, DataGapNote, Mono } from "./ui";
import {
  PACK_STATUS_TONE, describeExpression, type AdminPack, type AdminRule, type DiffResponse,
  type PackDetail, type TestResponse,
} from "./types";

const STATUS_FILTERS = ["all", "sample", "draft", "notified"] as const;

function StatusPill({ status }: { status: AdminPack["status"] }) {
  return <span className={cn("pill capitalize", PACK_STATUS_TONE[status])}>{status}</span>;
}

/* ------------------------------------------------------------------ clone */

function CloneDialog({ pack, siblings, onClose }: { pack: AdminPack; siblings: AdminPack[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const nextVersion = Math.max(pack.version, ...siblings.map((s) => s.version)) + 1;
  const clone = useMutation({
    mutationFn: () => api<{ id: string }>(`/admin/rule-packs/${pack.id}/clone`, { method: "POST" }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "rule-packs"] }),
        queryClient.invalidateQueries({ queryKey: ["rule-packs"] }),
      ]);
      toast.success(`Draft version ${nextVersion} created`);
      onClose();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not clone the pack."),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Clone rule pack</DialogTitle>
          <DialogDescription>
            Creates an editable draft from version {pack.version}. Rules, tests, lookup tables and the checklist are copied.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="rounded-md border border-line bg-surface-2/40 p-3">
            <div className="font-medium text-ink">{pack.name}</div>
            <div className="label-mono mt-1 text-[11px] text-ink-2">
              {pack.jurisdiction} · {pack.ruleCount} rules
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <dt className="text-xs text-ink-2">Current version</dt>
              <dd className="font-mono">v{pack.version}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-2">New draft version</dt>
              <dd className="font-mono text-primary">v{nextVersion}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-2">Status</dt>
              <dd>Draft</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-2">Effective from</dt>
              <dd>Today</dd>
            </div>
          </dl>
          <DataGapNote>
            This API build derives the version number and name automatically; the draft keeps the pack's name and copies
            every rule and test. Edit the draft before publishing.
          </DataGapNote>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => clone.mutate()} disabled={clone.isPending}>
            <Copy className="size-4" /> {clone.isPending ? "Cloning…" : `Create draft v${nextVersion}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------- test */

function TestDialog({ pack, onClose }: { pack: AdminPack; onClose: () => void }) {
  const run = useMutation({
    mutationFn: () => api<TestResponse>(`/admin/rule-packs/${pack.id}/test`, { method: "POST" }),
  });

  useEffect(() => {
    run.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pack.id]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Test results — v{pack.version}</DialogTitle>
          <DialogDescription>
            Each stored test input is evaluated against the pack's rules and compared with the expected status.
          </DialogDescription>
        </DialogHeader>
        {run.isPending && <LoadingBlock rows={4} />}
        {run.error && <ErrorState error={run.error} onRetry={() => run.mutate()} />}
        {run.data && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="pill pill-pass">{run.data.passed} passed</span>
              <span className={cn("pill", run.data.failed ? "pill-fail" : "pill-neutral")}>{run.data.failed} failed</span>
              <span className="text-xs text-ink-2">
                {run.data.results.length} test{run.data.results.length === 1 ? "" : "s"} across the pack
              </span>
            </div>
            {run.data.results.length === 0 ? (
              <EmptyState title="No tests in this pack" description="Add tests before publishing this version." />
            ) : (
              <div className="max-h-[50vh] overflow-auto rounded-md border border-line">
                <table className="w-full border-collapse text-sm">
                  <thead className="sticky top-0 bg-surface-2">
                    <tr className="text-left">
                      <th className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Rule</th>
                      <th className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Test</th>
                      <th className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Expected</th>
                      <th className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Actual</th>
                      <th className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {run.data.results.map((result) => (
                      <tr key={result.id} className="border-t border-line/70">
                        <td className="whitespace-nowrap px-3 py-2 font-mono text-[12px]">{result.ruleCode}</td>
                        <td className="px-3 py-2 text-xs text-ink-2">{result.name}</td>
                        <td className="px-3 py-2 text-xs capitalize text-ink-2">{result.expected.replace(/_/g, " ")}</td>
                        <td className="px-3 py-2 text-xs capitalize text-ink-2">{result.actual.replace(/_/g, " ")}</td>
                        <td className="px-3 py-2">
                          <span className={cn("pill", result.pass ? "pill-pass" : "pill-fail")}>{result.pass ? "Pass" : "Fail"}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => run.mutate()} disabled={run.isPending}>
            <FlaskConical className="size-4" /> Run again
          </Button>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------------------------------------------------------- publish */

function PublishDialog({ pack, onClose }: { pack: AdminPack; onClose: () => void }) {
  const queryClient = useQueryClient();
  const publish = useMutation({
    mutationFn: () => api<{ ok: boolean; version: number }>(`/admin/rule-packs/${pack.id}/publish`, { method: "POST" }),
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "rule-packs"] }),
        queryClient.invalidateQueries({ queryKey: ["rule-packs"] }),
      ]);
      toast.success(`Version ${result.version} published and notified`);
      onClose();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not publish the pack."),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Publish version {pack.version}?</DialogTitle>
          <DialogDescription>
            The pack is marked <span className="font-medium">notified</span> and becomes effective today. Publishing is
            recorded in the audit log.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm text-ink-2">
          <li>· Projects pinned to this version will check against it on their next run.</li>
          <li>· Projects pinned to earlier versions keep their pinned pack; users see the new version when creating projects.</li>
          <li>· The pack becomes immutable — later edits need a new cloned draft.</li>
          <li>· Every stored test must pass; the API rejects packs without tests.</li>
        </ul>
        {pack.ruleCount === 0 && <DataGapNote>This pack has no rules. Publishing an empty pack is not useful.</DataGapNote>}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => publish.mutate()} disabled={publish.isPending}>
            <Upload className="size-4" /> {publish.isPending ? "Publishing…" : "Publish and notify"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------- diff */

function DiffDialog({ pack, siblings, onClose }: { pack: AdminPack; siblings: AdminPack[]; onClose: () => void }) {
  const previous = useMemo(
    () =>
      siblings
        .filter((s) => s.id !== pack.id && s.version < pack.version && s.jurisdictionId === pack.jurisdictionId)
        .sort((a, b) => b.version - a.version),
    [pack, siblings],
  );
  const [fromId, setFromId] = useState(previous[0]?.id ?? "");
  const diff = useQuery({
    queryKey: ["admin", "diff", pack.id, fromId],
    queryFn: () => api<DiffResponse>(`/rule-packs/${pack.id}/diff?from=${encodeURIComponent(fromId)}`),
    enabled: Boolean(fromId),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Compare versions</DialogTitle>
          <DialogDescription>
            Rule-level differences between this version and an earlier one in the same jurisdiction.
          </DialogDescription>
        </DialogHeader>
        {previous.length === 0 ? (
          <EmptyState
            title="No earlier version to compare"
            description="This is the first version of the pack in its jurisdiction, so there is nothing to diff."
          />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[200px]">
                <Label htmlFor="diff-from" className="text-xs text-ink-2">
                  Compare v{pack.version} with
                </Label>
                <Select value={fromId} onValueChange={setFromId}>
                  <SelectTrigger id="diff-from" className="mt-1">
                    <SelectValue placeholder="Choose a version" />
                  </SelectTrigger>
                  <SelectContent>
                    {previous.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        v{p.version} · {formatDate(p.effectiveFrom)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {diff.data && (
                <span className="text-xs text-ink-2">
                  {diff.data.changes.length} changed rule{diff.data.changes.length === 1 ? "" : "s"} ·{" "}
                  <span className="font-mono">{diff.data.affectedProjects}</span> projects pinned to the older pack
                </span>
              )}
            </div>
            {diff.isLoading && <LoadingBlock rows={4} />}
            {diff.error && <ErrorState error={diff.error} onRetry={() => void diff.refetch()} />}
            {diff.data && diff.data.changes.length === 0 && (
              <EmptyState title="No rule differences" description="Both versions have identical rules and clause references." />
            )}
            {diff.data && diff.data.changes.length > 0 && (
              <div className="max-h-[50vh] overflow-auto rounded-md border border-line">
                <table className="w-full border-collapse text-sm">
                  <thead className="sticky top-0 bg-surface-2">
                    <tr className="text-left">
                      <th className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Code</th>
                      <th className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Rule</th>
                      <th className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Change</th>
                      <th className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Before</th>
                      <th className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-ink-2">After</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diff.data.changes.map((change) => (
                      <tr key={change.code} className="border-t border-line/70">
                        <td className="whitespace-nowrap px-3 py-2 font-mono text-[12px]">{change.code}</td>
                        <td className="px-3 py-2 text-ink">{change.title}</td>
                        <td className="px-3 py-2">
                          <span className={cn("pill capitalize", change.change === "added" ? "pill-info" : "pill-warn")}>
                            {change.change}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-xs text-ink-2">{change.before ?? "—"}</td>
                        <td className="px-3 py-2 text-xs text-ink-2">{change.after ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-xs text-ink-2">
              The diff compares clause references and expressions by rule code; identical rules are omitted.
            </p>
          </div>
        )}
        <DialogFooter>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------- rule editor */

const KIND_OPTIONS = ["limit", "condition"] as const;
const CMP_OPTIONS = ["gte", "lte", "eq"] as const;
const UNIT_OPTIONS = ["mm", "m2", "ratio", "count", "litre", "pct", "bool"] as const;

function RuleEditorDialog({ rule, pack, onClose }: { rule: AdminRule; pack: AdminPack; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(rule.title);
  const [clauseRef, setClauseRef] = useState(rule.clauseRef);
  const [clauseText, setClauseText] = useState(rule.clauseText);
  const [fixTemplate, setFixTemplate] = useState(rule.fixTemplate ?? "");
  const [tolerance, setTolerance] = useState(String(rule.expression.tolerancePct ?? pack.tolerancePct ?? 5));
  const [expressionText, setExpressionText] = useState(JSON.stringify(rule.expression, null, 2));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const parsed = useMemo(() => {
    try {
      const value = JSON.parse(expressionText);
      return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }, [expressionText]);

  const save = useMutation({
    mutationFn: (expression: Record<string, unknown>) =>
      api(`/admin/rules/${rule.id}`, {
        method: "PUT",
        body: {
          title: title.trim(),
          clauseRef: clauseRef.trim(),
          clauseText: clauseText.trim(),
          fixTemplate,
          expression,
        },
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "pack", pack.id] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "rule-packs"] }),
      ]);
      toast.success(`${rule.code} updated — an audit entry was recorded`);
      onClose();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save the rule."),
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (title.trim().length < 3) nextErrors.title = "Enter a title of at least 3 characters.";
    if (!clauseRef.trim()) nextErrors.clauseRef = "Enter the clause reference.";
    if (clauseText.trim().length < 10) nextErrors.clauseText = "Enter the requirement text (at least 10 characters).";
    const tol = Number(tolerance);
    if (!Number.isFinite(tol) || tol < 0 || tol > 25) nextErrors.tolerance = "Tolerance must be between 0 and 25%.";
    if (!parsed) {
      nextErrors.expression = "The expression must be valid JSON.";
    } else {
      if (!KIND_OPTIONS.includes(parsed.kind as (typeof KIND_OPTIONS)[number])) nextErrors.expression = "Expression kind must be 'limit' or 'condition'.";
      else if (!CMP_OPTIONS.includes(parsed.cmp as (typeof CMP_OPTIONS)[number])) nextErrors.expression = "Comparison must be gte, lte or eq.";
      else if (!UNIT_OPTIONS.includes(parsed.unit as (typeof UNIT_OPTIONS)[number])) nextErrors.expression = "Choose a valid unit in the expression.";
      else if (parsed.measured === undefined) nextErrors.expression = "The expression needs a 'measured' field.";
      else if (!("allowed" in parsed)) nextErrors.expression = "The expression needs an 'allowed' field (use null when not applicable).";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    save.mutate({ ...(parsed as Record<string, unknown>), tolerancePct: tol });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit rule {rule.code}</DialogTitle>
          <DialogDescription>
            Changes apply to the draft pack only. Saving writes an audit entry; published packs cannot be edited.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="rule-title">Title</Label>
              <Input id="rule-title" className="mt-1" value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={Boolean(errors.title)} />
              {errors.title && <p className="mt-1 text-xs text-fail">{errors.title}</p>}
            </div>
            <div>
              <Label htmlFor="rule-category">Category</Label>
              <Input id="rule-category" className="mt-1" value={rule.category} readOnly disabled />
              <p className="mt-1 text-[11px] text-ink-2">Category is fixed in this API build.</p>
            </div>
            <div>
              <Label htmlFor="rule-severity">Severity</Label>
              <Input id="rule-severity" className="mt-1" value="Blocking (derived)" readOnly disabled />
              <p className="mt-1 text-[11px] text-ink-2">Severity is derived from the rule outcome, not stored.</p>
            </div>
            <div>
              <Label htmlFor="rule-clause">Source clause</Label>
              <Input id="rule-clause" className="mt-1 font-mono" value={clauseRef} onChange={(e) => setClauseRef(e.target.value)} aria-invalid={Boolean(errors.clauseRef)} />
              {errors.clauseRef && <p className="mt-1 text-xs text-fail">{errors.clauseRef}</p>}
            </div>
            <div>
              <Label htmlFor="rule-tolerance">Tolerance (%)</Label>
              <Input id="rule-tolerance" className="mt-1" type="number" min={0} max={25} step={0.5} value={tolerance} onChange={(e) => setTolerance(e.target.value)} aria-invalid={Boolean(errors.tolerance)} />
              {errors.tolerance && <p className="mt-1 text-xs text-fail">{errors.tolerance}</p>}
            </div>
          </div>
          <div>
            <Label htmlFor="rule-requirement">Requirement</Label>
            <Textarea id="rule-requirement" className="mt-1 min-h-[90px]" value={clauseText} onChange={(e) => setClauseText(e.target.value)} aria-invalid={Boolean(errors.clauseText)} />
            {errors.clauseText && <p className="mt-1 text-xs text-fail">{errors.clauseText}</p>}
          </div>
          <div>
            <Label htmlFor="rule-fix">Fix suggestion</Label>
            <Textarea id="rule-fix" className="mt-1 min-h-[60px]" value={fixTemplate} onChange={(e) => setFixTemplate(e.target.value)} placeholder="Shown to users when the rule fails" />
          </div>
          <div>
            <Label htmlFor="rule-expression">Expression (JSON)</Label>
            <Textarea
              id="rule-expression"
              className="mt-1 min-h-[180px] font-mono text-[12px]"
              value={expressionText}
              onChange={(e) => setExpressionText(e.target.value)}
              aria-invalid={Boolean(errors.expression)}
              spellCheck={false}
            />
            {errors.expression && <p className="mt-1 text-xs text-fail">{errors.expression}</p>}
            <div className="mt-2 rounded-md border border-line bg-surface-2/50 p-2">
              <div className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">Parsed preview</div>
              <div className="mt-1 text-xs text-ink">
                {parsed ? describeExpression(parsed) : "Invalid JSON — fix the expression before saving."}
              </div>
            </div>
          </div>
          <DataGapNote>
            Editing a rule in a published pack is rejected by the API. Clone the pack to a draft first. Field-level schema
            validation (category, severity) is not available in this build.
          </DataGapNote>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              <Pencil className="size-4" /> {save.isPending ? "Saving…" : "Save rule"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------ detail sheet */

function PackDetailSheet({
  pack,
  onClose,
  onDiff,
  onEdit,
}: {
  pack: AdminPack;
  onClose: () => void;
  onDiff: () => void;
  onEdit: (rule: AdminRule) => void;
}) {
  const detail = useQuery({
    queryKey: ["admin", "pack", pack.id],
    queryFn: () => api<PackDetail>(`/rule-packs/${pack.id}`),
  });
  const immutable = Boolean(pack.publishedAt);

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle className="pr-8 text-left">{pack.name}</SheetTitle>
          <SheetDescription className="text-left">
            {pack.jurisdiction} · version {pack.version} · {pack.ruleCount} rules
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-4 pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={pack.status} />
            <span className="pill pill-neutral">Effective {formatDate(pack.effectiveFrom)}</span>
            <span className="pill pill-neutral">Tolerance {pack.tolerancePct}%</span>
            <Button size="sm" variant="outline" className="ml-auto" onClick={onDiff}>
              <GitCompare className="size-3.5" /> Compare
            </Button>
          </div>
          {pack.notes && <p className="text-sm leading-relaxed text-ink-2">{pack.notes}</p>}
          {immutable && (
            <DataGapNote>
              This version is published and immutable. Rule editing is disabled; clone it to a draft to make changes.
            </DataGapNote>
          )}
          {detail.isLoading && <LoadingBlock rows={6} />}
          {detail.error && <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />}
          {detail.data && (
            <>
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <thead className="bg-surface-2">
                    <tr className="text-left">
                      <th className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Code</th>
                      <th className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Rule</th>
                      <th className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Expression</th>
                      <th className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Clause</th>
                      <th className="px-3 py-2 text-right text-xs font-medium uppercase tracking-wider text-ink-2">Edit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.data.rules.map((rule) => (
                      <tr key={rule.id} className="border-t border-line/70">
                        <td className="whitespace-nowrap px-3 py-2 font-mono text-[12px]">{rule.code}</td>
                        <td className="px-3 py-2">
                          <div className="text-ink">{rule.title}</div>
                          <div className="text-[11px] text-ink-2">{rule.category} · {rule.tests.length} test{rule.tests.length === 1 ? "" : "s"}</div>
                        </td>
                        <td className="px-3 py-2 text-xs text-ink-2">{describeExpression(rule.expression)}</td>
                        <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-ink-2">{rule.clauseRef}</td>
                        <td className="px-3 py-2 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={immutable}
                            title={immutable ? "Published packs are immutable — clone to a draft" : `Edit ${rule.code}`}
                            onClick={() => onEdit(rule)}
                          >
                            <Pencil className="size-3.5" /> Edit
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-line p-3">
                  <div className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">Sources</div>
                  <ul className="mt-1 space-y-1 text-xs text-ink-2">
                    {detail.data.sources.map((source) => (
                      <li key={source.id}>
                        {source.title} — <span className="font-mono">{source.documentRef}</span>
                      </li>
                    ))}
                    {detail.data.sources.length === 0 && <li>No sources recorded.</li>}
                  </ul>
                </div>
                <div className="rounded-md border border-line p-3">
                  <div className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">Lookup tables</div>
                  <ul className="mt-1 space-y-1 text-xs text-ink-2">
                    {detail.data.tables.map((table) => (
                      <li key={table.id}>{table.label}</li>
                    ))}
                    {detail.data.tables.length === 0 && <li>No lookup tables.</li>}
                  </ul>
                </div>
              </div>
              <SampleBanner>Rule text and clause references are illustrative demo data. Verify against the notified bylaws.</SampleBanner>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/* --------------------------------------------------------------- section */

export function RulePacksSection() {
  const query = useQuery({ queryKey: ["admin", "rule-packs"], queryFn: () => api<{ items: AdminPack[] }>("/admin/rule-packs") });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<(typeof STATUS_FILTERS)[number]>("all");
  const [cloneTarget, setCloneTarget] = useState<AdminPack | null>(null);
  const [testTarget, setTestTarget] = useState<AdminPack | null>(null);
  const [publishTarget, setPublishTarget] = useState<AdminPack | null>(null);
  const [diffTarget, setDiffTarget] = useState<AdminPack | null>(null);
  const [detailTarget, setDetailTarget] = useState<AdminPack | null>(null);
  const [editTarget, setEditTarget] = useState<{ rule: AdminRule; pack: AdminPack } | null>(null);

  if (query.isLoading) return <LoadingBlock rows={6} />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const items = query.data!.items;

  const filtered = items.filter((pack) => {
    if (status !== "all" && pack.status !== status) return false;
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return pack.name.toLowerCase().includes(term) || pack.jurisdiction.toLowerCase().includes(term);
  });

  const siblingsFor = (pack: AdminPack) =>
    items.filter((p) => p.jurisdictionId === pack.jurisdictionId && p.applicationType === pack.applicationType);

  return (
    <div className="space-y-4">
      <AdminCard
        title="Rule packs"
        description="Sample, draft and notified packs across jurisdictions. Published packs are immutable."
      >
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-2" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search pack or jurisdiction"
              aria-label="Search rule packs"
              className="pl-8"
            />
          </div>
          <Select value={status} onValueChange={(value) => setStatus(value as typeof status)}>
            <SelectTrigger className="sm:w-[170px]" aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map((option) => (
                <SelectItem key={option} value={option}>
                  {option === "all" ? "All statuses" : option[0].toUpperCase() + option.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-xs text-ink-2 sm:ml-auto">
            {filtered.length} of {items.length} packs
          </span>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching rule packs"
            description="Try a different search term or status filter."
            icon={<BookOpen className="size-5" />}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Jurisdiction / pack</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Version</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Status</th>
                  <th className="py-2 pr-3 text-right text-xs font-medium uppercase tracking-wider text-ink-2">Rules</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Effective</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Published</th>
                  <th className="py-2 text-right text-xs font-medium uppercase tracking-wider text-ink-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((pack) => (
                  <tr key={pack.id} className="border-b border-line/70 last:border-b-0">
                    <td className="max-w-[280px] py-2.5 pr-3">
                      <div className="truncate font-medium text-ink" title={pack.name}>{pack.name}</div>
                      <div className="label-mono truncate text-[11px] text-ink-2">
                        {pack.jurisdiction} · {pack.applicationType.replace(/_/g, " ")}
                      </div>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3">
                      <Mono>v{pack.version}</Mono>
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusPill status={pack.status} />
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-right">
                      <Mono>{pack.ruleCount}</Mono>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-xs text-ink-2">{formatDate(pack.effectiveFrom)}</td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-xs text-ink-2">
                      {pack.publishedAt ? formatDate(pack.publishedAt) : "Not published"}
                    </td>
                    <td className="py-2.5">
                      <div className="flex items-center justify-end gap-0.5">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Open ${pack.name} version ${pack.version}`}
                          title="Open pack detail"
                          onClick={() => setDetailTarget(pack)}
                        >
                          <BookOpen className="size-3.5" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Clone ${pack.name} version ${pack.version}`}
                          title="Clone as a new draft"
                          onClick={() => setCloneTarget(pack)}
                        >
                          <Copy className="size-3.5" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Test ${pack.name} version ${pack.version}`}
                          title="Run stored tests"
                          onClick={() => setTestTarget(pack)}
                        >
                          <FlaskConical className="size-3.5" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Compare ${pack.name} version ${pack.version}`}
                          title="Compare with an earlier version"
                          onClick={() => setDiffTarget(pack)}
                        >
                          <GitCompare className="size-3.5" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Publish ${pack.name} version ${pack.version}`}
                          title={pack.publishedAt ? "This version is already published" : "Publish and notify"}
                          disabled={Boolean(pack.publishedAt)}
                          onClick={() => setPublishTarget(pack)}
                        >
                          <Upload className="size-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-ink-2">
          Seeded packs are marked <span className="font-medium">sample</span> even though they carry a published date, so the
          publish action is disabled for them. Clone a pack to get an editable draft.
        </p>
      </AdminCard>

      {cloneTarget && <CloneDialog pack={cloneTarget} siblings={siblingsFor(cloneTarget)} onClose={() => setCloneTarget(null)} />}
      {testTarget && <TestDialog pack={testTarget} onClose={() => setTestTarget(null)} />}
      {publishTarget && <PublishDialog pack={publishTarget} onClose={() => setPublishTarget(null)} />}
      {diffTarget && <DiffDialog pack={diffTarget} siblings={items} onClose={() => setDiffTarget(null)} />}
      {detailTarget && (
        <PackDetailSheet
          pack={detailTarget}
          onClose={() => setDetailTarget(null)}
          onDiff={() => {
            setDiffTarget(detailTarget);
            setDetailTarget(null);
          }}
          onEdit={(rule) => setEditTarget({ rule, pack: detailTarget })}
        />
      )}
      {editTarget && <RuleEditorDialog rule={editTarget.rule} pack={editTarget.pack} onClose={() => setEditTarget(null)} />}
    </div>
  );
}
