import { Link } from "react-router-dom";
import { APP_NAME } from "@shared/constants";
import { cn } from "@/lib/utils";

/** Square drafting-mark used across the public pages. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true" className={cn("size-[26px] shrink-0", className)}>
      <rect x="1.5" y="1.5" width="23" height="23" rx="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M6 19V9l7-4 7 4v10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M13 19v-5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function Logo({
  to = "/",
  className,
  tone = "ink",
  label = "Anumati home",
}: {
  to?: string;
  className?: string;
  tone?: "ink" | "light";
  label?: string;
}) {
  return (
    <Link
      to={to}
      aria-label={label}
      className={cn(
        "inline-flex items-center gap-2 rounded-sm text-[15px] font-semibold tracking-tight",
        tone === "light" ? "text-white" : "text-ink",
        "hover:opacity-80",
        className,
      )}
    >
      <BrandMark />
      <span>{APP_NAME}</span>
      <span
        className={cn(
          "label-mono ml-1 hidden rounded-sm border px-1 py-px text-[9px] font-normal uppercase tracking-[0.14em] sm:inline",
          tone === "light" ? "border-white/25 text-white/60" : "border-line text-ink-2",
        )}
      >
        Karnataka
      </span>
    </Link>
  );
}
