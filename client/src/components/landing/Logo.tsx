import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

/** Plot outline with the allowed envelope inset — the product in one mark. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      fill="none"
      className={className}
    >
      <rect x="3.75" y="4.75" width="24.5" height="20.5" stroke="currentColor" strokeWidth="1.6" />
      <rect
        x="8.25"
        y="9.25"
        width="15.5"
        height="11.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeDasharray="2.6 2.2"
        opacity="0.6"
      />
      <path d="M12.25 28.5v-2.4M12.25 26.9h7.5" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
      <rect x="15" y="14.2" width="2.4" height="2.4" fill="currentColor" />
    </svg>
  );
}

export function Logo({
  to = "/",
  className,
  showWordmark = true,
}: {
  to?: string;
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <Link
      to={to}
      aria-label="Anumati home"
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-md text-ink outline-offset-4",
        className,
      )}
    >
      <LogoMark className="size-7 text-primary" />
      {showWordmark && (
        <span className="text-[19px] font-semibold leading-none tracking-[-0.01em]">Anumati</span>
      )}
    </Link>
  );
}
