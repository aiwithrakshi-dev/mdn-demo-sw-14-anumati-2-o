import type { Role } from "@/lib/auth";

export type ProfileUser = {
  id: string;
  name: string;
  email: string;
  theme: "light" | "dark";
  unitPref: "metric" | "imperial";
  locale: string;
  platformRole: "none" | "admin";
  createdAt: string;
  updatedAt: string;
};

export type OrgFull = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  licenseNos: { architect?: string; builder?: string } | null;
  defaultJurisdictionId: string | null;
  timezone: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProfileResponse = { user: ProfileUser; org: OrgFull | null };

export type Jurisdiction = { id: string; name: string; state: string; authority: string };

export type CurrentOrgResponse = {
  org: OrgFull;
  role: Role;
  jurisdictions: Jurisdiction[];
  memberCount: number;
};

export type TeamMember = {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: Role;
  status: "active" | "suspended";
  createdAt: string;
};

export type TeamInvite = {
  id: string;
  email: string;
  role: Role;
  expiresAt: string;
  createdAt: string;
};

export type TeamResponse = { items: TeamMember[]; invites: TeamInvite[]; canManage: boolean };

export type IntegrationKind = "authority_portal" | "ekhata" | "email" | "whatsapp";

export type Integration = {
  id: string;
  kind: IntegrationKind;
  status: "connected" | "disconnected";
  simulated: boolean;
  settings: { label?: string } | null;
};

export type OutboxMessage = {
  id: string;
  channel: "email" | "whatsapp" | "portal";
  recipient: string;
  subject: string | null;
  body: string | null;
  simulated: boolean;
  createdAt: string;
};

export type IntegrationsResponse = { items: Integration[]; outbox: OutboxMessage[] };

export type SessionRow = {
  id: string;
  createdAt: string;
  ip: string | null;
  userAgent: string | null;
  current: boolean;
};

export type EkhataResult = {
  khataNumber: string;
  owner: string;
  property: string;
  areaSqm: number;
  zone: string;
  taxStatus: string;
  simulated: boolean;
};

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  architect: "Architect",
  drafter: "Drafter",
  reviewer: "Reviewer",
};

export const PERMISSION_LABEL: Record<string, string> = {
  "projects.write": "Create and edit projects",
  "checks.run": "Run compliance checks",
  "findings.resolve": "Resolve findings and accept notes",
  "reports.approve": "Approve and issue reports",
  "submissions.write": "Record submissions and authority outcomes",
  "team.manage": "Invite and manage team members",
  "settings.manage": "Edit workspace settings",
  "data.reset": "Reset demo data",
  "workspace.delete": "Delete the workspace",
};

export function describeUserAgent(ua: string | null): string {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : /curl\//.test(ua)
              ? "curl"
              : "Browser";
  const os = /Windows/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad/.test(ua)
        ? "iOS"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return os ? `${browser} on ${os}` : browser;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "")).toUpperCase();
}
