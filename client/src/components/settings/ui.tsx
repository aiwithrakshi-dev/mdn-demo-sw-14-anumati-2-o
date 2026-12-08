import type { ReactNode } from "react";
import { toast } from "sonner";
import { Info, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { initialsOf } from "./types";

export function SettingsCard({
  title,
  description,
  actions,
  children,
  className,
  tone = "default",
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  tone?: "default" | "danger";
}) {
  return (
    <section
      className={cn(
        "rounded-lg border bg-surface",
        tone === "danger" ? "border-fail/40" : "border-line",
        className,
      )}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="min-w-0">
            {title && (
              <h2 className={cn("text-sm font-semibold", tone === "danger" ? "text-fail" : "text-ink")}>{title}</h2>
            )}
            {description && <div className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-2">{description}</div>}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className="px-4 py-4 sm:px-5">{children}</div>
    </section>
  );
}

export function SettingRow({
  label,
  htmlFor,
  hint,
  children,
  align = "center",
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  children: ReactNode;
  align?: "start" | "center";
}) {
  return (
    <div
      className={cn(
        "grid gap-1.5 border-b border-line py-3.5 last:border-b-0 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4",
        align === "center" ? "sm:items-center" : "sm:items-start",
      )}
    >
      <div>
        <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
          {label}
        </label>
        {hint && <div className="mt-0.5 text-xs leading-relaxed text-ink-2">{hint}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function InitialsAvatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-white",
        size === "sm" && "size-8 text-xs",
        size === "md" && "size-10 text-sm",
        size === "lg" && "size-16 text-xl",
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

export function PermissionNote({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-line bg-surface-2/60 px-3 py-2 text-xs leading-relaxed text-ink-2">
      <span className="mt-0.5 shrink-0 text-ink-2">{icon ?? <Lock className="size-3.5" />}</span>
      <span>{children}</span>
    </div>
  );
}

export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-primary/25 bg-primary-wash px-3 py-2 text-xs leading-relaxed text-ink">
      <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
      <span>{children}</span>
    </div>
  );
}

export function DefinitionList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-0.5 border-b border-line pb-2">
          <dt className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">{item.label}</dt>
          <dd className="text-sm text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export async function copyText(text: string, label = "Link"): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
    return true;
  } catch {
    toast.error("Could not copy to the clipboard. Select the text and copy it manually.");
    return false;
  }
}

export function SegmentedChoice<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  disabled,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; icon?: ReactNode }[];
  ariaLabel: string;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className="inline-flex rounded-md border border-line bg-surface p-0.5">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60",
              active ? "bg-primary text-white" : "text-ink-2 hover:bg-surface-2 hover:text-ink",
            )}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
