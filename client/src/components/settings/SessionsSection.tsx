import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { LogOut, MonitorSmartphone } from "lucide-react";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { LoadingBlock, ErrorState, EmptyState } from "@/components/product/common";
import { describeUserAgent, type SessionRow } from "./types";
import { InfoNote, SettingsCard } from "./ui";

export function SessionsSection() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["settings", "sessions"], queryFn: () => api<{ items: SessionRow[] }>("/auth/sessions") });
  const [confirmOpen, setConfirmOpen] = useState(false);

  const revokeOthers = useMutation({
    mutationFn: () => api("/auth/sessions/revoke-others", { method: "POST" }),
    onSuccess: async () => {
      setConfirmOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["settings", "sessions"] });
      toast.success("Other sessions signed out");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not revoke other sessions."),
  });

  if (query.isLoading) return <LoadingBlock rows={4} />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const items = query.data!.items;
  const others = items.filter((s) => !s.current).length;

  return (
    <div className="space-y-5">
      <SettingsCard
        title="Signed-in sessions"
        description="Every browser or device with an active session. Revoking others signs them out immediately."
        actions={
          <Button size="sm" variant="outline" disabled={others === 0} title={others === 0 ? "No other sessions to revoke" : undefined} onClick={() => setConfirmOpen(true)}>
            <LogOut className="size-3.5" /> Revoke other sessions
          </Button>
        }
      >
        {items.length === 0 ? (
          <EmptyState title="No active sessions" description="Sign in again to see your sessions here." />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((session) => (
              <li key={session.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-2">
                    <MonitorSmartphone className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-ink">{describeUserAgent(session.userAgent)}</span>
                      {session.current && <span className="pill pill-pass">This session</span>}
                    </div>
                    <div className="label-mono mt-0.5 truncate text-[11px] text-ink-2">
                      IP {session.ip ?? "unknown"} · started {formatDateTime(session.createdAt)}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-ink-2 sm:text-right">
                  {session.current ? "Active now" : "Signed in"}
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 space-y-2">
          <InfoNote>
            Signing out everywhere is not available in this build. Revoking other sessions leaves this browser signed in.
          </InfoNote>
          <p className="text-xs text-ink-2">Last seen times and device locations are not recorded by this API build.</p>
        </div>
      </SettingsCard>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke {others} other session{others === 1 ? "" : "s"}?</AlertDialogTitle>
            <AlertDialogDescription>
              Other browsers and devices will need to sign in again with their password. This browser stays signed in.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                revokeOthers.mutate();
              }}
              disabled={revokeOthers.isPending}
            >
              {revokeOthers.isPending ? "Revoking…" : "Revoke others"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
