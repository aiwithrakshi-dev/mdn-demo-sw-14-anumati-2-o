import { Link, NavLink, Navigate, useParams } from "react-router-dom";
import {
  Building2, LayoutDashboard, ScrollText, ServerCog, ShieldCheck, ShieldX, Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/product/common";
import { OverviewSection } from "@/components/admin/OverviewSection";
import { RulePacksSection } from "@/components/admin/RulePacksSection";
import { OrganisationsSection } from "@/components/admin/OrganisationsSection";
import { UsersSection } from "@/components/admin/UsersSection";
import { SystemSection } from "@/components/admin/SystemSection";

type SectionId = "overview" | "rule-packs" | "organizations" | "users" | "system";

const SECTIONS: { id: SectionId; label: string; short: string; description: string; icon: typeof LayoutDashboard }[] = [
  {
    id: "overview",
    label: "Overview",
    short: "Overview",
    description: "Platform counts, recent job runs and environment health.",
    icon: LayoutDashboard,
  },
  {
    id: "rule-packs",
    label: "Rule packs",
    short: "Rule packs",
    description: "Clone, test, edit, compare and publish compliance rule packs.",
    icon: ScrollText,
  },
  {
    id: "organizations",
    label: "Organisations",
    short: "Orgs",
    description: "Firms on the platform, their slugs and project counts.",
    icon: Building2,
  },
  {
    id: "users",
    label: "Users",
    short: "Users",
    description: "Accounts, demo logins and platform administrator roles.",
    icon: Users,
  },
  {
    id: "system",
    label: "System",
    short: "System",
    description: "Scheduled jobs, runtime environment and the message outbox.",
    icon: ServerCog,
  },
];

const VALID = new Set<string>(SECTIONS.map((s) => s.id));

function Forbidden() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-full border border-fail/30 bg-fail-wash text-fail">
        <ShieldX className="size-7" />
      </span>
      <div className="label-mono mt-5 text-[11px] uppercase tracking-[0.14em] text-ink-2">Error 403</div>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Platform administrators only</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-2">
        This console manages rule packs, organisations and platform users. Your account does not have the platform
        administrator role, so no admin data was loaded.
      </p>
      <p className="mt-3 rounded-md border border-line bg-surface-2/60 px-3 py-2 text-xs text-ink-2">
        Ask an Anumati platform administrator to grant access if you need it. Firm owners can still manage their workspace
        from Settings.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link to="/app">Back to dashboard</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/app/settings">Open workspace settings</Link>
        </Button>
      </div>
    </div>
  );
}

export default function AdminConsole() {
  const { section } = useParams<{ section?: string }>();
  const { me } = useAuth();

  if (!me?.isPlatformAdmin) return <Forbidden />;
  if (section && !VALID.has(section)) return <Navigate to="/admin/overview" replace />;

  const activeId = (section as SectionId | undefined) ?? "overview";
  const activeIndex = SECTIONS.findIndex((s) => s.id === activeId);
  const active = SECTIONS[activeIndex] ?? SECTIONS[0];

  return (
    <div className="mx-auto w-full max-w-[1400px]">
      <PageHeader
        eyebrow="Anumati operations"
        title="Platform admin"
        description="Manage notified rule packs, inspect organisations and monitor the scheduled jobs that keep documents and share links current."
        actions={
          <span className="pill pill-pass">
            <ShieldCheck className="size-3.5" /> Platform admin
          </span>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-8">
        <nav aria-label="Admin sections" className="-mx-3 overflow-x-auto px-3 pb-1 lg:mx-0 lg:overflow-visible lg:px-0 lg:pb-0">
          <ul className="flex gap-1 lg:sticky lg:top-20 lg:flex-col lg:gap-0.5">
            {SECTIONS.map((item, index) => (
              <li key={item.id} className="shrink-0">
                <NavLink
                  to={`/admin/${item.id}`}
                  aria-current={activeId === item.id ? "page" : undefined}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 whitespace-nowrap rounded-md border border-transparent px-2.5 py-2 text-sm transition-colors",
                      isActive
                        ? "border-line bg-surface font-medium text-ink shadow-[0_1px_0_var(--line)]"
                        : "text-ink-2 hover:bg-surface-2 hover:text-ink",
                    )
                  }
                >
                  <item.icon className="size-4 shrink-0" />
                  <span className="lg:hidden">{item.short}</span>
                  <span className="hidden lg:inline">{item.label}</span>
                  <span className="label-mono ml-auto hidden text-[10px] text-ink-2 lg:inline">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0">
          <div className="mb-4 border-b border-line pb-3">
            <div className="label-mono text-[11px] uppercase tracking-[0.14em] text-ink-2">
              {String(activeIndex + 1).padStart(2, "0")} / {String(SECTIONS.length).padStart(2, "0")} — {active.label}
            </div>
            <p className="mt-1 text-sm text-ink-2">{active.description}</p>
            <div className="dim-line mt-3" aria-hidden="true" />
          </div>

          {activeId === "overview" && <OverviewSection />}
          {activeId === "rule-packs" && <RulePacksSection />}
          {activeId === "organizations" && <OrganisationsSection />}
          {activeId === "users" && <UsersSection />}
          {activeId === "system" && <SystemSection />}
        </div>
      </div>
    </div>
  );
}
