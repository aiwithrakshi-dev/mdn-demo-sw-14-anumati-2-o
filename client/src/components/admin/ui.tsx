import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Clock, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { JOB_STATUS_TONE, type JobRun } from "./types";

export function AdminCard({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-lg border border-line bg-surface", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-ink">{title}</h2>}
            {description && <div className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-2">{description}</div>}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className="px-4 py-4 sm:px-5">{children}</div>
    </section>
  );
}

export function JobStatusPill({ status }: { status: JobRun["status"] }) {
  const Icon = status === "success" ? CheckCircle2 : status === "failed" ? XCircle : Clock;
  return (
    <span className={cn("pill capitalize", JOB_STATUS_TONE[status])}>
      <Icon className="size-3" /> {status}
    </span>
  );
}

export function DataGapNote({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-warn/30 bg-warn-wash px-3 py-2 text-xs leading-relaxed text-ink">
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warn" />
      <span>{children}</span>
    </div>
  );
}

export function Mono({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[12px] tabular-nums">{children}</span>;
}
