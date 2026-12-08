import { Building2, MonitorSmartphone, Plug, ShieldAlert, UserRound, Users } from "lucide-react";
import { NavLink, Navigate, useParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/product/common";
import { ProfileSection } from "@/components/settings/ProfileSection";
import { WorkspaceSection } from "@/components/settings/WorkspaceSection";
import { TeamSection } from "@/components/settings/TeamSection";
import { IntegrationsSection } from "@/components/settings/IntegrationsSection";
import { SessionsSection } from "@/components/settings/SessionsSection";
import { DataSection } from "@/components/settings/DataSection";

type SectionId = "profile" | "workspace" | "team" | "integrations" | "sessions" | "data";

const SECTIONS: {
  id: SectionId;
  label: string;
  short: string;
  description: string;
  icon: typeof UserRound;
  danger?: boolean;
}[] = [
  {
    id: "profile",
    label: "Profile",
    short: "Profile",
    description: "Your name, account identity, theme and measurement units.",
    icon: UserRound,
  },
  {
    id: "workspace",
    label: "Workspace",
    short: "Workspace",
    description: "Firm identity, default jurisdiction, licences and plan.",
    icon: Building2,
  },
  {
    id: "team",
    label: "Team",
    short: "Team",
    description: "Members, roles and pending invitations for this firm.",
    icon: Users,
  },
  {
    id: "integrations",
    label: "Integrations",
    short: "Integrations",
    description: "Simulated authority, e-Khata, email and WhatsApp connections.",
    icon: Plug,
  },
  {
    id: "sessions",
    label: "Sessions",
    short: "Sessions",
    description: "Devices signed in to your account and how to revoke them.",
    icon: MonitorSmartphone,
  },
  {
    id: "data",
    label: "Data & danger zone",
    short: "Data",
    description: "Exports, demo resets and permanent workspace deletion.",
    icon: ShieldAlert,
    danger: true,
  },
];

const VALID = new Set<string>(SECTIONS.map((s) => s.id));

export default function Settings() {
  const { section } = useParams<{ section?: string }>();
  const { me } = useAuth();

  if (section && !VALID.has(section)) {
    return <Navigate to="/app/settings/profile" replace />;
  }
  const activeId = (section as SectionId | undefined) ?? "profile";
  const activeIndex = SECTIONS.findIndex((s) => s.id === activeId);
  const active = SECTIONS[activeIndex] ?? SECTIONS[0];

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        eyebrow="Workspace settings"
        title="Settings"
        description={
          <>
            Manage your account, <span className="font-medium text-ink">{me?.org?.name ?? "your workspace"}</span>, team access
            and demo data. Changes are saved to the demo database.
          </>
        }
        actions={me?.demoMode ? <span className="pill pill-info">Demo mode</span> : undefined}
      />

      <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
        <nav aria-label="Settings sections" className="scroll-thin -mx-3 overflow-x-auto px-3 pb-1 lg:mx-0 lg:overflow-visible lg:px-0 lg:pb-0">
          <ul className="flex gap-1 lg:sticky lg:top-20 lg:flex-col lg:gap-0.5">
            {SECTIONS.map((item, index) => (
              <li key={item.id} className="shrink-0">
                <NavLink
                  to={`/app/settings/${item.id}`}
                  aria-current={activeId === item.id ? "page" : undefined}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 whitespace-nowrap rounded-md px-2.5 py-2 text-sm transition-colors",
                      "border border-transparent",
                      isActive
                        ? item.danger
                          ? "border-fail/30 bg-fail-wash font-medium text-fail"
                          : "border-line bg-surface font-medium text-ink shadow-[0_1px_0_var(--line)]"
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

          {activeId === "profile" && <ProfileSection />}
          {activeId === "workspace" && <WorkspaceSection />}
          {activeId === "team" && <TeamSection />}
          {activeId === "integrations" && <IntegrationsSection />}
          {activeId === "sessions" && <SessionsSection />}
          {activeId === "data" && <DataSection />}
        </div>
      </div>
    </div>
  );
}
