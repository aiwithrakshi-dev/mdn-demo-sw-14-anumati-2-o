import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Eye, EyeOff, Info, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const inputBase =
  "h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink shadow-xs outline-none transition-colors placeholder:text-ink-2/60 hover:border-ink-2/40 focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/20 aria-[invalid=true]:border-fail aria-[invalid=true]:ring-fail/15";

type FieldProps = ComponentProps<"input"> & {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  trailing?: ReactNode;
  containerClassName?: string;
};

export function TextField({ id, label, hint, error, trailing, containerClassName, className, required, ...props }: FieldProps) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("space-y-1.5", containerClassName)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-medium leading-5 text-ink">
          {label}
          {required && (
            <span className="ml-1 text-fail" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {trailing}
      </div>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        aria-required={required || undefined}
        className={cn(inputBase, className)}
        {...props}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs leading-5 text-ink-2">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-xs leading-5 text-fail">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function PasswordField({ id, hint, ...props }: FieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <TextField
        {...props}
        id={id}
        hint={hint}
        type={visible ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className="pr-12"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        aria-controls={id}
        className="absolute right-1 top-[30px] inline-flex size-8 items-center justify-center rounded text-ink-2 hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
      </button>
    </div>
  );
}

export function CheckboxField({
  id,
  error,
  children,
  ...props
}: {
  id: string;
  error?: string;
  children: ReactNode;
} & Omit<ComponentProps<"input">, "id" | "type" | "children">) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-start gap-2.5">
        <input
          id={id}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-0.5 size-4 shrink-0 rounded-sm border-line accent-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          {...props}
        />
        <label htmlFor={id} className="text-[13px] leading-5 text-ink-2">
          {children}
        </label>
      </div>
      {error && (
        <p id={`${id}-error`} className="flex items-start gap-1.5 pl-6 text-xs leading-5 text-fail">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function SubmitButton({
  pending,
  pendingLabel,
  children,
  className,
  ...props
}: ComponentProps<typeof Button> & { pending?: boolean; pendingLabel?: string }) {
  return (
    <Button type="submit" size="lg" className={cn("h-10 w-full text-sm font-medium", className)} disabled={pending} {...props}>
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {pending ? pendingLabel ?? "Working…" : children}
    </Button>
  );
}

const NOTICE_TONE = {
  error: { box: "border-fail/30 bg-fail-wash", icon: AlertTriangle, iconCls: "text-fail" },
  warning: { box: "border-warn/30 bg-warn-wash", icon: AlertTriangle, iconCls: "text-warn" },
  info: { box: "border-primary/25 bg-primary-wash", icon: Info, iconCls: "text-primary" },
  success: { box: "border-pass/30 bg-pass-wash", icon: CheckCircle2, iconCls: "text-pass" },
} as const;

export function Notice({
  tone = "error",
  title,
  children,
  className,
  live = true,
}: {
  tone?: keyof typeof NOTICE_TONE;
  title?: string;
  children: ReactNode;
  className?: string;
  live?: boolean;
}) {
  const { box, icon: Icon, iconCls } = NOTICE_TONE[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      aria-live={live ? (tone === "error" ? "assertive" : "polite") : undefined}
      className={cn("flex items-start gap-2.5 rounded-md border px-3.5 py-3 text-[13px] leading-5 text-ink", box, className)}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", iconCls)} aria-hidden="true" />
      <div className="min-w-0 space-y-0.5">
        {title && <div className="font-medium">{title}</div>}
        <div className="text-ink-2">{children}</div>
      </div>
    </div>
  );
}

/** Tiny inline spinner for inline states (e.g. token validation). */
export function InlineSpinner({ label = "Loading" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-ink-2">
      <Loader2 className="size-4 animate-spin" aria-hidden="true" /> {label}
    </span>
  );
}

/** Stable id helper for non-RHF forms. */
export function useFieldId(prefix: string): string {
  const reactId = useId();
  return `${prefix}-${reactId.replace(/:/g, "")}`;
}
