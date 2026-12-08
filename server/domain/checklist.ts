import type { ChecklistItemDef } from "./rulePackData";
import type { Condition } from "./rules";

export type DocumentRecord = {
  id: string;
  type: string;
  title: string;
  fileName: string | null;
  issuedOn: Date | null;
  expiresOn: Date | null;
  status: string;
  createdAt: Date;
};

export type ChecklistEntry = {
  key: string;
  type: string;
  title: string;
  reason: string;
  requiresExpiry: boolean;
  required: boolean;
  status: "present" | "expiring" | "expired" | "missing";
  documentId: string | null;
  expiresOn: string | null;
  daysToExpiry: number | null;
};

function matches(conditions: Condition[] | undefined, facts: Record<string, number | boolean | string>): boolean {
  if (!conditions?.length) return true;
  return conditions.every((c) => {
    const v = facts[c.key];
    if (v === undefined) return false;
    switch (c.op) {
      case "eq": return String(v) === String(c.value);
      case "gt": return Number(v) > Number(c.value);
      case "gte": return Number(v) >= Number(c.value);
      case "lt": return Number(v) < Number(c.value);
      case "lte": return Number(v) <= Number(c.value);
      case "in": return Array.isArray(c.value) && c.value.map(String).includes(String(v));
    }
  });
}

export function buildChecklist(
  template: ChecklistItemDef[],
  facts: Record<string, number | boolean | string>,
  documents: DocumentRecord[],
): ChecklistEntry[] {
  const used = new Set<string>();
  const entries: ChecklistEntry[] = [];
  template.forEach((item, index) => {
    const required = matches(item.requiredWhen, facts);
    if (!required) return;
    const doc = documents.find((d) => d.type === item.type && !used.has(d.id)) ?? documents.find((d) => d.type === item.type);
    if (doc) used.add(doc.id);
    let status: ChecklistEntry["status"] = "missing";
    let daysToExpiry: number | null = null;
    if (doc) {
      if (doc.expiresOn) {
        daysToExpiry = Math.ceil((doc.expiresOn.getTime() - Date.now()) / 86_400_000);
        status = daysToExpiry < 0 ? "expired" : daysToExpiry <= 30 ? "expiring" : "present";
      } else status = "present";
    }
    entries.push({
      key: `${item.type}-${index}`,
      type: item.type,
      title: item.title,
      reason: item.reason,
      requiresExpiry: Boolean(item.requiresExpiry),
      required,
      status,
      documentId: doc?.id ?? null,
      expiresOn: doc?.expiresOn ? doc.expiresOn.toISOString() : null,
      daysToExpiry,
    });
  });
  return entries;
}

export function checklistSummary(entries: ChecklistEntry[]) {
  const required = entries.filter((e) => e.required);
  const present = required.filter((e) => e.status === "present").length;
  const expiring = required.filter((e) => e.status === "expiring").length;
  const expired = required.filter((e) => e.status === "expired").length;
  const missing = required.filter((e) => e.status === "missing").length;
  return { total: required.length, present, expiring, expired, missing, complete: required.length > 0 && present === required.length };
}
