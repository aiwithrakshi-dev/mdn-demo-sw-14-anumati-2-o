import type { CheckRecord, Finding, PackRef, ProjectRef } from "@/components/checks/types";

export type ReportStatus = "draft" | "approved" | "shared";

export type ReportListItem = {
  id: string;
  projectId: string;
  projectName: string;
  projectStatus: string;
  checkId: string;
  status: string;
  pdfPath: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
};

export type ShareLink = {
  id: string;
  expiresAt: string;
  views: number;
  revokedAt: string | null;
  createdAt: string;
};

export type CreatedShareLink = { id: string; token: string; url: string; expiresAt: string };

export type ChecklistEntry = {
  key: string;
  type: string;
  title: string;
  reason: string;
  required: boolean;
  status: string;
  expiresOn: string | null;
  daysToExpiry: number | null;
};

export type ReportDetail = {
  report: ReportListItem;
  project: ProjectRef;
  firm: { name: string; logoUrl: string | null };
  check: CheckRecord;
  pack: PackRef;
  findings: Finding[];
  checklist: ChecklistEntry[];
  checklistSummary: { total: number; present: number; expiring: number; expired: number; missing: number; complete: boolean };
  values: Record<string, number>;
  shareLinks: ShareLink[];
  sampleBanner: string | null;
  disclaimer: string;
};

export function activeShareLinks(links: ShareLink[] | undefined): ShareLink[] {
  if (!links) return [];
  const now = Date.now();
  return links.filter((link) => !link.revokedAt && new Date(link.expiresAt).getTime() > now);
}
