import { cn } from "@/lib/utils";
import { PACK_STATUS_LABEL, type PackStatus } from "@shared/constants";

const TONE: Record<string, string> = {
  sample: "pill-warn",
  draft: "pill-neutral",
  notified: "pill-pass",
};

export function PackStatusPill({ status, className }: { status: string; className?: string }) {
  const label = PACK_STATUS_LABEL[status as PackStatus] ?? status;
  return <span className={cn("pill", TONE[status] ?? "pill-neutral", className)}>{label}</span>;
}
