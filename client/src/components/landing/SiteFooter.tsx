import { Link } from "react-router-dom";
import { SAMPLE_BANNER } from "@shared/constants";
import { Logo } from "./Logo";
import { MessageCircle, Phone } from "lucide-react";
import {
  DEVELOPER_PHONE_DISPLAY,
  DEVELOPER_PHONE_TEL,
  DEVELOPER_WHATSAPP,
  DeveloperCredit,
} from "@/components/DeveloperCredit";

const PRODUCT_LINKS = [
  { label: "How it works", to: "/#how-it-works" },
  { label: "Rule packs", to: "/rule-packs" },
  { label: "Envelope", to: "/#envelope" },
  { label: "Sign in", to: "/login" },
  { label: "Start a pre-check", to: "/signup" },
];

const LEGAL_LINKS = [
  { label: "Privacy policy", to: "/privacy" },
  { label: "Terms of use", to: "/terms" },
];

export function SiteFooter({ className }: { className?: string }) {
  return (
    <footer className={className}>
      <div className="border-t border-line bg-paper">
        <div className="container grid gap-10 py-12 md:grid-cols-[1.5fr_1fr_1fr_1.2fr]">
          <div>
            <Logo />
            <p className="mt-3 max-w-xs text-sm text-ink-2">
              Measure drawings against versioned jurisdiction rule packs before the plan reaches the
              authority.
            </p>
            <p className="label-mono mt-4 text-[11px] uppercase tracking-[0.12em] text-ink-2">
              Bengaluru, Karnataka
            </p>
          </div>

          <nav aria-label="Product">
            <h2 className="label-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2">
              Product
            </h2>
            <ul className="mt-3 space-y-1">
              {PRODUCT_LINKS.map((link) => (
                <li key={link.label}>
                  {link.to.startsWith("/#") ? (
                    <a
                      href={link.to}
                      className="flex min-h-9 items-center text-sm text-ink transition-colors hover:text-primary"
                    >
                      {link.label}
                    </a>
                  ) : (
                    <Link
                      to={link.to}
                      className="flex min-h-9 items-center text-sm text-ink transition-colors hover:text-primary"
                    >
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Legal">
            <h2 className="label-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2">
              Legal
            </h2>
            <ul className="mt-3 space-y-1">
              {LEGAL_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    className="flex min-h-9 items-center text-sm text-ink transition-colors hover:text-primary"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href="mailto:hello@anumati.example"
                  className="flex min-h-9 items-center text-sm text-ink transition-colors hover:text-primary"
                >
                  hello@anumati.example
                </a>
              </li>
              <li>
                <a
                  href={DEVELOPER_WHATSAPP}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-9 items-center gap-2 text-sm text-ink transition-colors hover:text-primary"
                >
                  <MessageCircle className="size-3.5 text-[#25D366]" aria-hidden="true" />
                  WhatsApp {DEVELOPER_PHONE_DISPLAY}
                </a>
              </li>
              <li>
                <a
                  href={DEVELOPER_PHONE_TEL}
                  className="flex min-h-9 items-center gap-2 text-sm text-ink transition-colors hover:text-primary"
                >
                  <Phone className="size-3.5" aria-hidden="true" />
                  Call {DEVELOPER_PHONE_DISPLAY}
                </a>
              </li>
            </ul>
          </nav>

          <div className="rounded-lg border border-line bg-surface p-4">
            <p className="text-sm font-medium text-ink">
              Anumati is a pre-check tool, not a government approval.
            </p>
            <p className="mt-2 text-xs leading-5 text-ink-2">
              Results depend on the rule pack version shown and on the measurements you enter. The
              authority&rsquo;s decision is final.
            </p>
          </div>
        </div>

        <div className="border-t border-line">
          <div className="container flex flex-col gap-3 py-5 text-xs text-ink-2 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <p>© 2026 Anumati. All rights reserved.</p>
              <DeveloperCredit />
            </div>
            <p className="max-w-xl leading-5">{SAMPLE_BANNER}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
