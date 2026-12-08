import { Check, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import type { Submission } from "./types";

const DECISION_LABEL: Record<Submission["outcome"], string> = {
  pending: "Awaiting decision",
  query: "Query raised",
  approved: "Approved",
  rejected: "Rejected",
};

export function SubmissionTimeline({ submission }: { submission: Submission }) {
  const decided = Boolean(submission.decidedAt);
  const steps = [
    {
      label: "Drafted",
      detail: "Recorded in Anumati",
      date: submission.createdAt,
      done: true,
      tone: "primary",
    },
    {
      label: "Submitted",
      detail: submission.simulated ? "Simulated authority portal" : "Authority portal",
      date: submission.submittedAt,
      done: Boolean(submission.submittedAt),
      tone: "primary",
    },
    {
      label: DECISION_LABEL[submission.outcome],
      detail: decided ? "Outcome recorded" : "No decision recorded yet",
      date: submission.decidedAt,
      done: decided,
      tone: submission.outcome === "rejected" ? "fail" : submission.outcome === "query" ? "warn" : submission.outcome === "approved" ? "pass" : "muted",
    },
  ] as const;

  return (
    <ol className="flex flex-col gap-3 sm:flex-row sm:gap-0" aria-label="Submission progress">
      {steps.map((step, index) => (
        <li key={step.label} className="relative flex flex-1 gap-3 sm:flex-col sm:gap-2">
          {index < steps.length - 1 && (
            <span
              aria-hidden="true"
              className={cn(
                "absolute left-[7px] top-4 h-[calc(100%-4px)] w-px sm:left-4 sm:top-[7px] sm:h-px sm:w-[calc(100%-16px)]",
                steps[index + 1].done ? "bg-primary/50" : "bg-line",
              )}
            />
          )}
          <span
            className={cn(
              "relative z-10 mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-full border-2",
              step.done && step.tone === "pass" && "border-pass bg-pass",
              step.done && step.tone === "fail" && "border-fail bg-fail",
              step.done && step.tone === "warn" && "border-warn bg-warn",
              step.done && step.tone === "primary" && "border-primary bg-primary",
              !step.done && "border-line bg-surface",
            )}
            aria-hidden="true"
          >
            {step.done ? <Check className="size-2 text-white" strokeWidth={3} /> : <Clock className="size-2 text-ink-2" />}
          </span>
          <div className="min-w-0 pb-2 sm:pl-0">
            <div className={cn("text-xs font-medium", step.done ? "text-ink" : "text-ink-2")}>{step.label}</div>
            <div className="mt-0.5 text-[11px] text-ink-2">{step.detail}</div>
            <div className="label-mono mt-0.5 text-[11px] tabular-nums text-ink-2">{step.date ? formatDateTime(step.date) : "—"}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
