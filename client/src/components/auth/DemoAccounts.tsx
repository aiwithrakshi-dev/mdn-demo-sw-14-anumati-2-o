import { KeyRound } from "lucide-react";
import { DEMO_PASSWORD } from "@shared/constants";
import { cn } from "@/lib/utils";

export type DemoAccount = { email: string; firm: string; role: string; note?: string };

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { email: "owner@rangoli.demo", firm: "Rangoli Architects", role: "Owner" },
  { email: "architect@rangoli.demo", firm: "Rangoli Architects", role: "Architect" },
  { email: "drafter@rangoli.demo", firm: "Rangoli Architects", role: "Drafter" },
  { email: "reviewer@rangoli.demo", firm: "Rangoli Architects", role: "Reviewer" },
  { email: "owner@kalasa.demo", firm: "Kalasa Consultants", role: "Owner" },
  { email: "owner@nirmaan.demo", firm: "Nirmaan Builders", role: "Owner" },
  { email: "admin@anumati.demo", firm: "Anumati platform", role: "Admin" },
];

export function DemoAccounts({
  activeEmail,
  onPick,
}: {
  activeEmail?: string;
  onPick: (email: string) => void;
}) {
  return (
    <section
      aria-labelledby="demo-accounts-heading"
      className="rounded-lg border border-line bg-surface-2/40 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id="demo-accounts-heading" className="label-mono text-[11px] uppercase tracking-[0.14em] text-ink-2">
          Demo accounts
        </h2>
        <span className="flex items-center gap-1.5 text-[11px] text-ink-2">
          <KeyRound className="size-3" aria-hidden="true" />
          Password for all: <code className="label-mono rounded-sm border border-line bg-surface px-1.5 py-0.5 text-[11px] text-ink">{DEMO_PASSWORD}</code>
        </span>
      </div>
      <p className="mt-1.5 text-xs leading-5 text-ink-2">Pick an account to fill the form. You still press Sign in yourself.</p>

      <ul className="mt-3 grid gap-1.5" role="list">
        {DEMO_ACCOUNTS.map((account) => {
          const active = activeEmail?.trim().toLowerCase() === account.email;
          return (
            <li key={account.email}>
              <button
                type="button"
                onClick={() => onPick(account.email)}
                aria-label={`Fill the form with the ${account.role.toLowerCase()} account ${account.email} at ${account.firm}`}
                aria-pressed={active}
                className={cn(
                  "group flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left transition-colors",
                  active
                    ? "border-primary/40 bg-primary-wash"
                    : "border-line bg-surface hover:border-ink-2/40 hover:bg-surface-2/60",
                )}
              >
                <span className="min-w-0">
                  <span className="label-mono block truncate text-[11.5px] text-ink">{account.email}</span>
                  <span className="block truncate text-[11px] text-ink-2">
                    {account.firm} · {account.role}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "label-mono shrink-0 text-[10px] uppercase tracking-[0.1em]",
                    active ? "text-primary" : "text-ink-2/70 group-hover:text-ink-2",
                  )}
                >
                  {active ? "Filled" : "Use"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
