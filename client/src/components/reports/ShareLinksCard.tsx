import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, Link2, Loader2, Mail, Plus, Ban } from "lucide-react";
import { toast } from "sonner";
import { api, qk } from "@/lib/api";
import { formatDate, relativeDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { CreatedShareLink, ShareLink } from "./types";

const EXPIRY_OPTIONS = [7, 30, 90, 180, 365];

function linkState(link: ShareLink): { label: string; tone: string } {
  if (link.revokedAt) return { label: "Revoked", tone: "pill-neutral" };
  if (new Date(link.expiresAt).getTime() <= Date.now()) return { label: "Expired", tone: "pill-warn" };
  return { label: "Active", tone: "pill-pass" };
}

async function copy(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Link copied to clipboard.");
  } catch {
    toast.error("Copy failed. Select the link and copy it manually.");
  }
}

export function ShareLinksCard({
  reportId,
  links,
  status,
  canManage,
}: {
  reportId: string;
  links: ShareLink[];
  status: string;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const [expiresInDays, setExpiresInDays] = useState("30");
  const [sendEmail, setSendEmail] = useState(false);
  const [created, setCreated] = useState<CreatedShareLink | null>(null);
  const approved = status === "approved";

  const create = useMutation({
    mutationFn: () =>
      api<CreatedShareLink>(`/reports/${reportId}/share-links`, {
        method: "POST",
        body: { expiresInDays: Number(expiresInDays), sendEmail },
      }),
    onSuccess: (link) => {
      setCreated(link);
      setSendEmail(false);
      toast.success("Share link created.");
      void queryClient.invalidateQueries({ queryKey: qk.report(reportId) });
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const revoke = useMutation({
    mutationFn: (id: string) => api<{ ok: true }>(`/share-links/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Share link revoked.");
      void queryClient.invalidateQueries({ queryKey: qk.report(reportId) });
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const createdUrl = created ? `${window.location.origin}${created.url}` : "";

  return (
    <section className="rounded-lg border border-line bg-surface p-4" aria-labelledby="share-heading">
      <div className="flex items-center justify-between gap-2">
        <h2 id="share-heading" className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Link2 className="size-4 text-ink-2" aria-hidden="true" /> Share links
        </h2>
        <span className="font-mono text-xs tabular-nums text-ink-2">{links.length}</span>
      </div>
      <p className="mt-1 text-xs text-ink-2">Anyone with an active link can read the report for its lifetime. Links show the pre-check disclaimer.</p>

      <div className="mt-3 space-y-2">
        <div className="flex flex-col gap-2">
          <Select value={expiresInDays} onValueChange={setExpiresInDays}>
            <SelectTrigger className="h-9 w-full" aria-label="Link lifetime">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EXPIRY_OPTIONS.map((days) => (
                <SelectItem key={days} value={String(days)}>
                  Expires in {days} days
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2">
            <Checkbox id="send-email" checked={sendEmail} onCheckedChange={(value) => setSendEmail(value === true)} />
            <Label htmlFor="send-email" className="flex items-center gap-1 whitespace-nowrap text-xs font-normal text-ink-2">
              <Mail className="size-3" aria-hidden="true" /> Email the client (simulated)
            </Label>
          </div>
          <Button
            size="sm"
            className="w-full"
            onClick={() => create.mutate()}
            disabled={!canManage || !approved || create.isPending}
            title={
              !canManage
                ? "Needs the reports.approve permission"
                : !approved
                  ? "Approve the report before creating share links"
                  : "Create a share link"
            }
          >
            {create.isPending ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Plus className="size-3.5" aria-hidden="true" />}
            Create link
          </Button>
        </div>
        {!approved && <p className="text-[11px] text-ink-2">Share links can be created once the report is approved.</p>}
      </div>

      {created && (
        <div className="mt-3 rounded-md border border-primary/30 bg-primary-wash p-3">
          <div className="text-[10px] uppercase tracking-wider text-primary">New link · expires {formatDate(created.expiresAt)}</div>
          <div className="mt-1.5 flex gap-1.5">
            <Input readOnly value={createdUrl} className="h-8 flex-1 font-mono text-[11px]" aria-label="New share link" onFocus={(event) => event.currentTarget.select()} />
            <Button variant="outline" size="sm" onClick={() => void copy(createdUrl)} aria-label="Copy share link" title="Copy link">
              <Copy className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {links.length === 0 ? (
        <p className="mt-3 border-t border-line pt-3 text-xs text-ink-2">No share links yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {links.map((link) => {
            const state = linkState(link);
            return (
              <li key={link.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("pill", state.tone)}>{state.label}</span>
                    <span className="font-mono text-[11px] text-ink">…{link.id.slice(-6)}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-ink-2">
                    Created {formatDate(link.createdAt)} · expires {formatDate(link.expiresAt)} ({relativeDate(link.expiresAt)}) · {link.views} view{link.views === 1 ? "" : "s"}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-fail"
                  onClick={() => revoke.mutate(link.id)}
                  disabled={!canManage || Boolean(link.revokedAt) || revoke.isPending}
                  title={!canManage ? "Needs the reports.approve permission" : link.revokedAt ? "This link is already revoked" : "Revoke this link"}
                >
                  <Ban className="size-3.5" aria-hidden="true" /> Revoke
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
