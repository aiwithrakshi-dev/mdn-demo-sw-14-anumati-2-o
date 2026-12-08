import { AlertTriangle, CheckCircle2, Clock, FileText, Eye, Trash2, Upload, XCircle } from "lucide-react";
import { documentTypeLabel } from "@shared/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { formatDate, relativeDate } from "@/lib/format";
import type { ChecklistEntry, DocumentRecord } from "./types";

const STATUS_META: Record<ChecklistEntry["status"], { label: string; tone: string; icon: typeof CheckCircle2 }> = {
  present: { label: "On file", tone: "pill-pass", icon: CheckCircle2 },
  expiring: { label: "Expiring soon", tone: "pill-warn", icon: Clock },
  expired: { label: "Expired", tone: "pill-fail", icon: AlertTriangle },
  missing: { label: "Missing", tone: "pill-fail", icon: XCircle },
};

export function ChecklistStatusPill({ status }: { status: ChecklistEntry["status"] }) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;
  return (
    <span className={cn("pill", meta.tone)}>
      <Icon className="size-3" aria-hidden="true" /> {meta.label}
    </span>
  );
}

export function ChecklistItem({
  entry,
  document,
  canEdit,
  onUpload,
  onDelete,
  onDetails,
}: {
  entry: ChecklistEntry;
  document?: DocumentRecord;
  canEdit: boolean;
  onUpload: (entry: ChecklistEntry, document?: DocumentRecord) => void;
  onDelete: (entry: ChecklistEntry, document: DocumentRecord) => void;
  onDetails: (entry: ChecklistEntry, document: DocumentRecord) => void;
}) {
  const meta = STATUS_META[entry.status];
  const Icon = meta.icon;
  const expiryTone =
    entry.daysToExpiry === null ? "" : entry.daysToExpiry < 0 ? "text-fail" : entry.daysToExpiry <= 30 ? "text-warn" : "text-ink-2";

  return (
    <li className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-start">
      <span
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border",
          entry.status === "present" && "border-pass/30 bg-pass-wash text-pass",
          entry.status === "expiring" && "border-warn/30 bg-warn-wash text-warn",
          (entry.status === "expired" || entry.status === "missing") && "border-fail/30 bg-fail-wash text-fail",
        )}
        aria-hidden="true"
      >
        <Icon className="size-4" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="text-sm font-medium text-ink">{entry.title}</h3>
          <span className="label-mono rounded border border-line px-1.5 py-0.5 text-[10px] text-ink-2">{documentTypeLabel(entry.type)}</span>
          <ChecklistStatusPill status={entry.status} />
        </div>
        <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-ink-2">{entry.reason}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-2">
          {document?.fileName && (
            <span className="inline-flex items-center gap-1 truncate">
              <FileText className="size-3" aria-hidden="true" /> {document.fileName}
            </span>
          )}
          {entry.expiresOn ? (
            <span className={expiryTone}>
              Expires {formatDate(entry.expiresOn)}
              {entry.daysToExpiry !== null && ` · ${relativeDate(entry.expiresOn)}`}
            </span>
          ) : entry.requiresExpiry ? (
            <span className="text-warn">No expiry date recorded</span>
          ) : (
            <span>No expiry required</span>
          )}
          {document && <span>Uploaded {formatDate(document.createdAt)}</span>}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
        {document && (
          <Button variant="ghost" size="sm" onClick={() => onDetails(entry, document)} title="View document details">
            <Eye className="size-3.5" /> Details
          </Button>
        )}
        {canEdit ? (
          <Button variant={entry.status === "missing" ? "default" : "outline"} size="sm" onClick={() => onUpload(entry, document)}>
            <Upload className="size-3.5" /> {document ? "Replace" : "Upload"}
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled title="You need the projects.write permission to upload documents.">
            <Upload className="size-3.5" /> Upload
          </Button>
        )}
        {document && canEdit && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => onDelete(entry, document)}
            aria-label={`Delete ${document.title}`}
            title="Delete this document"
            className="text-ink-2 hover:text-fail"
          >
            <Trash2 className="size-4" />
          </Button>
        )}
      </div>
    </li>
  );
}
