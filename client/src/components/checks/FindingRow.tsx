import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, ClipboardCopy, Info, Link2, Loader2, Wrench } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { StatusPill } from "@/components/product/common";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDelta, formatMeasure, formatTolerance, RESOLUTION_LABEL } from "./format";
import type { Finding, Resolution } from "./types";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function FindingRow({
  finding,
  checkId,
  projectId,
  tolerancePct,
  canResolve,
  open,
  onToggle,
}: {
  finding: Finding;
  checkId: string;
  projectId: string;
  tolerancePct: number;
  canResolve: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const queryClient = useQueryClient();
  const [resolution, setResolution] = useState<Resolution>(finding.resolution);
  const [note, setNote] = useState(finding.note ?? "");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setResolution(finding.resolution);
    setNote(finding.note ?? "");
    setFormError(null);
  }, [finding.resolution, finding.note]);

  const save = useMutation({
    mutationFn: () =>
      api<{ ok: true }>(`/findings/${finding.id}`, {
        method: "PATCH",
        body: { resolution, note: note.trim() ? note.trim() : undefined },
      }),
    onSuccess: () => {
      toast.success(`Resolution saved for ${finding.ruleCode}.`);
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ["check", checkId] });
      void queryClient.invalidateQueries({ queryKey: ["project", projectId] });
    },
    onError: (error: Error) => {
      setFormError(error.message);
      toast.error(error.message);
    },
  });

  const noteRequired = resolution === "accepted_with_note";
  const noteTooShort = noteRequired && note.trim().length < 3;
  const dirty = resolution !== finding.resolution || (finding.note ?? "") !== note.trim();
  const needsInfo = finding.status === "needs_info";
  const statusTone = finding.status === "fail" ? "text-fail" : finding.status === "warning" ? "text-warn" : finding.status === "pass" ? "text-pass" : "text-ink-2";
  const panelId = `finding-panel-${finding.id}`;
  const measuredText = formatMeasure(finding.measured, finding.unit);
  const allowedText = formatMeasure(finding.allowed, finding.unit);

  return (
    <div
      id={`finding-${finding.id}`}
      className={cn("scroll-mt-24 border-b border-line last:border-b-0", open && "bg-surface", finding.status === "fail" && "border-l-2 border-l-fail")}
    >
      <div className="flex items-stretch">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex min-w-0 flex-1 items-start gap-3 px-3 py-3 text-left hover:bg-surface-2/60 sm:items-center"
        >
          <ChevronRight className={cn("mt-0.5 size-4 shrink-0 text-ink-2 transition-transform sm:mt-0", open && "rotate-90")} aria-hidden="true" />
          <span className="w-[6.5rem] shrink-0 truncate font-mono text-[11px] font-medium text-ink" title={finding.ruleCode}>
            {finding.ruleCode}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-ink">{finding.title}</span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-ink-2">
              <span>{finding.category}</span>
              {finding.resolution !== "open" && (
                <span className="rounded-sm bg-primary-wash px-1 text-primary">{RESOLUTION_LABEL[finding.resolution]}</span>
              )}
            </span>
          </span>
          <span className="hidden shrink-0 items-center gap-2 font-mono text-xs tabular-nums text-ink-2 md:flex">
            <span className="w-20 text-right">{measuredText}</span>
            <span aria-hidden="true">/</span>
            <span className="w-20 text-right">{allowedText}</span>
            <span className={cn("w-20 text-right font-medium", statusTone)}>{formatDelta(finding.difference, finding.unit)}</span>
          </span>
          <StatusPill status={finding.status} className="shrink-0" />
        </button>
        <a
          href={`#finding-${finding.id}`}
          className="flex w-10 shrink-0 items-center justify-center text-ink-2 hover:bg-surface-2 hover:text-ink"
          aria-label={`Permalink to finding ${finding.ruleCode}`}
          title={`Permalink: #finding-${finding.ruleCode}`}
        >
          <Link2 className="size-3.5" aria-hidden="true" />
        </a>
      </div>

      {open && (
        <div id={panelId} className="border-t border-line bg-paper/50 px-3 py-4 sm:px-4">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-4">
              <section className="rounded-md border border-line bg-surface p-4" aria-label="Clause">
                <div className="label-mono flex flex-wrap items-center gap-x-2 text-[10px] uppercase tracking-[0.12em] text-ink-2">
                  <span>Clause {finding.clauseRef}</span>
                  {finding.page !== null && <span>· page {finding.page}</span>}
                  {finding.location?.edge && <span>· {finding.location.edge} edge</span>}
                </div>
                <h3 className="mt-1 text-sm font-semibold text-ink">{finding.title}</h3>
                <p className="clause-text mt-2 text-sm leading-relaxed text-ink-2">{finding.clauseText || "No clause text is recorded for this rule."}</p>
                <p className="mt-3 text-xs text-ink-2">
                  <span className="font-medium text-ink">Source:</span> {finding.sourceTitle} · clause {finding.clauseRef}
                  {finding.page !== null ? ` · page ${finding.page}` : ""}
                </p>
              </section>

              <section aria-label="Measurements">
                <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-4">
                  <div className="bg-surface p-3">
                    <div className="text-[10px] uppercase tracking-wider text-ink-2">Measured</div>
                    <div className="mt-1 whitespace-nowrap font-mono text-xs font-medium tabular-nums text-ink">{measuredText}</div>
                  </div>
                  <div className="bg-surface p-3">
                    <div className="text-[10px] uppercase tracking-wider text-ink-2">Allowed</div>
                    <div className="mt-1 whitespace-nowrap font-mono text-xs font-medium tabular-nums text-ink">{allowedText}</div>
                  </div>
                  <div className="bg-surface p-3">
                    <div className="text-[10px] uppercase tracking-wider text-ink-2">Tolerance</div>
                    <div className="mt-1 whitespace-nowrap font-mono text-xs font-medium tabular-nums text-ink">{formatTolerance(tolerancePct)}</div>
                  </div>
                  <div className="bg-surface p-3">
                    <div className="text-[10px] uppercase tracking-wider text-ink-2">Difference</div>
                    <div className={cn("mt-1 whitespace-nowrap font-mono text-xs font-medium tabular-nums", statusTone)}>{formatDelta(finding.difference, finding.unit)}</div>
                  </div>
                </div>
                <p className="mt-2 text-xs text-ink-2">{finding.explanation}</p>
              </section>

              {needsInfo && (
                <section className="rounded-md border border-needs/30 bg-needs-wash p-4" aria-label="Missing information">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-needs">
                    <Info className="size-3.5" aria-hidden="true" /> Needs info
                  </div>
                  <p className="mt-2 text-sm text-ink">
                    {finding.explanation ?? "This rule needs a plan value that is not recorded on the current revision."}
                  </p>
                  <p className="mt-2 text-xs text-ink-2">Fill the missing value on the plan data sheet, then run the check again.</p>
                </section>
              )}

              {finding.fix && (
                <section className="rounded-md border border-line bg-surface p-4" aria-label="Suggested fix">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-2">
                      <Wrench className="size-3.5" aria-hidden="true" /> Computed fix
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Copy fix suggestion"
                      title="Copy fix suggestion"
                      onClick={async () => {
                        const ok = await copyText(finding.fix ?? "");
                        if (ok) toast.success("Fix copied to clipboard.");
                        else toast.error("Copy failed. Select the text and copy it manually.");
                      }}
                    >
                      <ClipboardCopy className="size-3.5" />
                    </Button>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink">{finding.fix}</p>
                </section>
              )}
            </div>

            <section className="rounded-md border border-line bg-surface p-4" aria-label="Resolution">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-2">Resolution</h3>
              {!canResolve ? (
                <div className="mt-3 space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-ink-2">Status</span>
                    <span className="pill pill-neutral">{RESOLUTION_LABEL[finding.resolution]}</span>
                  </div>
                  {finding.note && <p className="rounded-sm bg-surface-2 p-2 text-xs text-ink-2">{finding.note}</p>}
                  <p className="text-xs text-ink-2">
                    Read-only. Resolving findings needs the <span className="font-mono">findings.resolve</span> permission.
                  </p>
                </div>
              ) : (
                <form
                  className="mt-3 space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (save.isPending || noteTooShort) return;
                    save.mutate();
                  }}
                >
                  <div>
                    <label htmlFor={`resolution-${finding.id}`} className="mb-1 block text-xs font-medium text-ink">
                      Resolution
                    </label>
                    <Select value={resolution} onValueChange={(value) => setResolution(value as Resolution)}>
                      <SelectTrigger id={`resolution-${finding.id}`} className="h-9 w-full" aria-label={`Resolution for ${finding.ruleCode}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="fixed">Fixed</SelectItem>
                        <SelectItem value="accepted_with_note" disabled={finding.status !== "warning"}>
                          Accepted with note{finding.status !== "warning" ? " (warnings only)" : ""}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    {finding.status === "fail" && (
                      <p className="mt-1 text-[11px] text-ink-2">Failures must be fixed on the drawing and confirmed by a new check.</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor={`note-${finding.id}`} className="mb-1 block text-xs font-medium text-ink">
                      Note {noteRequired ? <span className="text-fail">(required)</span> : <span className="text-ink-2">(optional)</span>}
                    </label>
                    <Textarea
                      id={`note-${finding.id}`}
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      rows={3}
                      placeholder={noteRequired ? "Explain why this warning is accepted." : "Add context for your team."}
                      aria-invalid={noteTooShort || undefined}
                      className="min-h-16 text-sm"
                    />
                    {noteTooShort && <p className="mt-1 text-[11px] text-fail">A note of at least 3 characters is required.</p>}
                  </div>
                  {formError && <p className="text-[11px] text-fail" role="alert">{formError}</p>}
                  <Button type="submit" size="sm" className="w-full" disabled={!dirty || save.isPending || noteTooShort} title={!dirty ? "Change the resolution or note to save" : noteTooShort ? "Add a note first" : undefined}>
                    {save.isPending ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
                    {save.isPending ? "Saving" : "Save resolution"}
                  </Button>
                  {finding.resolution !== "open" && (
                    <p className="text-[11px] text-ink-2">Currently {RESOLUTION_LABEL[finding.resolution].toLowerCase()}.</p>
                  )}
                </form>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
