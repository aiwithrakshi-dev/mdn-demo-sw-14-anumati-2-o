import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { PRECHECK_DISCLAIMER } from "@shared/constants";
import { DeveloperCredit } from "@/components/DeveloperCredit";
import { Logo } from "./Brand";
import { DrawingSheet } from "./AuthIllustration";

/**
 * Public auth shell: form on paper (left), dark drawing sheet on the right.
 * Collapses to a single column below lg; the illustration is hidden on phones.
 */
export function AuthLayout({
  eyebrow,
  title,
  subtitle,
  children,
  aside,
  footer,
}: {
  eyebrow: string;
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  aside?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-paper">
      <div className="mx-auto grid min-h-dvh w-full max-w-[1680px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,620px)_minmax(0,1fr)]">
        <div className="relative flex min-h-dvh flex-col px-5 pb-6 pt-6 sm:px-8 lg:px-12 lg:pb-8 xl:px-16">
          <header className="flex items-center justify-between gap-4">
            <Logo />
            <Link
              to="/rule-packs"
              className="rounded-sm text-xs font-medium text-ink-2 underline-offset-4 hover:text-ink hover:underline"
            >
              Rule packs
            </Link>
          </header>

          <main id="main" className="flex flex-1 flex-col justify-center py-10">
            <div className="w-full max-w-[440px]">
              <div className="mb-3 flex items-center gap-2.5">
                <span className="h-px w-7 bg-ink/30" aria-hidden="true" />
                <span className="label-mono text-[11px] uppercase tracking-[0.16em] text-ink-2">{eyebrow}</span>
              </div>
              <h1 className="text-[28px] font-semibold leading-[1.15] tracking-tight text-ink sm:text-[32px]">{title}</h1>
              {subtitle && <div className="mt-2.5 max-w-[42ch] text-sm leading-6 text-ink-2">{subtitle}</div>}

              <div className="mt-7">{children}</div>
              {aside && <div className="mt-8">{aside}</div>}
              {footer && <div className="mt-7 border-t border-line pt-5 text-sm text-ink-2">{footer}</div>}
            </div>
          </main>

          <footer className="flex flex-col gap-2 border-t border-line pt-4 text-[11px] leading-5 text-ink-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="label-mono uppercase tracking-[0.12em]">Pre-check, not approval</span>
            <span className="flex items-center gap-3">
              <Link to="/privacy" className="underline-offset-4 hover:text-ink hover:underline">Privacy</Link>
              <Link to="/terms" className="underline-offset-4 hover:text-ink hover:underline">Terms</Link>
              <Link to="/rule-packs" className="underline-offset-4 hover:text-ink hover:underline">Public rule packs</Link>
            </span>
          </footer>
          <DeveloperCredit className="mt-2" />
        </div>

        <aside className="relative hidden overflow-hidden bg-[#12151b] lg:block" aria-hidden="false">
          <div className="grid-paper pointer-events-none absolute inset-0 opacity-[0.12]" aria-hidden="true" />
          <div className="sticky top-0 h-dvh">
            <DrawingSheet />
          </div>
        </aside>
      </div>
      <p className="sr-only">{PRECHECK_DISCLAIMER}</p>
    </div>
  );
}
