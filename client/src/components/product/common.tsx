import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Loader2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PROJECT_STATUS_LABEL, FINDING_STATUS_LABEL, type ProjectStatus, type FindingStatus } from "@shared/constants";

const PROJECT_TONE: Record<string, string> = {
  draft: "pill-neutral",
  checking: "pill-warn",
  needs_fixes: "pill-fail",
  ready: "pill-pass",
  submitted: "pill-info",
  query: "pill-warn",
  approved: "pill-pass",
  rejected: "pill-fail",
};

const FINDING_TONE: Record<string, string> = {
  pass: "pill-pass",
  fail: "pill-fail",
  warning: "pill-warn",
  needs_info: "pill-needs",
  not_applicable: "pill-neutral",
};

export function StatusPill({ status, className }: { status: string; className?: string }) {
  const label =
    PROJECT_STATUS_LABEL[status as ProjectStatus] ?? FINDING_STATUS_LABEL[status as FindingStatus] ?? status.replace(/_/g, " ");
  const tone = PROJECT_TONE[status] ?? FINDING_TONE[status] ?? "pill-neutral";
  return <span className={cn("pill", tone, className)}>{label}</span>;
}

export function PackBadge({ status, version }: { status?: string; version?: string | number }) {
  return (
    <span className="pill pill-neutral font-mono text-[11px]">
      {status === "sample" ? "Sample pack" : status === "draft" ? "Draft pack" : "Notified pack"}
      {version ? ` · v${version}` : ""}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  back,
  eyebrow,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  back?: string;
  eyebrow?: string;
}) {
  return (
    <header className="mb-6 flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link to={back} className="mb-2 inline-flex items-center gap-1 text-xs text-ink-2 hover:text-ink">
            <ArrowLeft className="size-3.5" /> Back
          </Link>
        )}
        {eyebrow && <div className="label-mono mb-1 text-[11px] uppercase tracking-[0.14em] text-ink-2">{eyebrow}</div>}
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">{title}</h1>
        {description && <div className="mt-1 max-w-2xl text-sm text-ink-2">{description}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function KPI({
  label,
  value,
  hint,
  tone = "default",
  icon,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "default" | "pass" | "fail" | "warn";
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-ink-2">{label}</span>
        {icon && <span className="text-ink-2">{icon}</span>}
      </div>
      <div
        className={cn(
          "mt-2 font-mono text-3xl font-medium tabular-nums tracking-tight",
          tone === "pass" && "text-pass",
          tone === "fail" && "text-fail",
          tone === "warn" && "text-warn",
          tone === "default" && "text-ink",
        )}
      >
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-ink-2">{hint}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line bg-surface/50 px-6 py-14 text-center">
      {icon && <div className="mb-3 text-ink-2">{icon}</div>}
      <h3 className="text-base font-medium text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-ink-2">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-fail/30 bg-fail-wash p-4 text-sm">
      <div className="flex items-center gap-2 font-medium text-fail">
        <AlertTriangle className="size-4" /> {message}
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function LoadingBlock({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-ink-2">
      <Loader2 className="size-4 animate-spin" /> {label ?? "Loading"}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-ink-2">{children}</h2>
      {action}
    </div>
  );
}

export function NewProjectButton() {
  return (
    <Button asChild>
      <Link to="/app/projects/new">
        <Plus className="size-4" /> New project
      </Link>
    </Button>
  );
}

export function SampleBanner({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-warn/30 bg-warn-wash px-3 py-2 text-xs text-ink">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warn" />
      <span>{children}</span>
    </div>
  );
}
