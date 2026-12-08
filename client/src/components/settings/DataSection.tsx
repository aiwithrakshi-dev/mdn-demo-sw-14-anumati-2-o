import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Database, Download, RotateCcw, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { InfoNote, PermissionNote, SettingsCard } from "./ui";

export function DataSection() {
  const { me, can, refetch } = useAuth();
  const queryClient = useQueryClient();
  const canReset = can("data.reset");
  const canDelete = can("workspace.delete");
  const org = me?.org;
  const isDemoOrg = (org as ({ isDemo?: boolean } & typeof org) | null)?.isDemo;

  const [resetOpen, setResetOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmName, setConfirmName] = useState("");

  const reset = useMutation({
    mutationFn: () => api("/orgs/current/reset-demo", { method: "POST" }),
    onSuccess: async () => {
      setResetOpen(false);
      toast.success("Demo data reseeded. Reloading the workspace…");
      queryClient.clear();
      window.setTimeout(() => window.location.assign("/app"), 900);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not reset the demo data."),
  });

  const remove = useMutation({
    mutationFn: () => api("/orgs/current", { method: "DELETE", body: { confirmName } }),
    onSuccess: async () => {
      setDeleteOpen(false);
      toast.success("Workspace deleted");
      queryClient.clear();
      refetch();
      window.setTimeout(() => window.location.assign("/app/onboarding"), 600);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not delete the workspace."),
  });

  return (
    <div className="space-y-5">
      <SettingsCard
        title="Export your data"
        description="A portable copy of projects, checks, findings and reports would be downloaded as a ZIP of CSV and PDF files."
        actions={
          <Button size="sm" variant="outline" disabled title="Data export is not supported by this API build">
            <Download className="size-3.5" /> Download workspace data
          </Button>
        }
      >
        <InfoNote>
          There is no export endpoint in this build, so the download button is disabled. Individual reports can be printed
          or shared from the Reports page.
        </InfoNote>
      </SettingsCard>

      <SettingsCard
        title="Reset demo data"
        description="Restores the seeded projects, checks, findings, reports and activity for this demonstration workspace."
        tone="default"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-2 text-sm text-ink">
            <RotateCcw className="mt-0.5 size-4 shrink-0 text-warn" />
            <div>
              <div className="font-medium">Re-runs the demo seed</div>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-ink-2">
                The seed rebuilds all demo firms, reseeds 34 projects in Rangoli Architects and clears changes made in this
                demo. Only available for demo workspaces.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            disabled={!canReset || !org}
            title={
              !org
                ? "No workspace selected"
                : canReset
                  ? "Reset the demo data"
                  : "Your role cannot reset data (owner only)"
            }
            onClick={() => setResetOpen(true)}
          >
            <RotateCcw className="size-4" /> Reset demo data
          </Button>
        </div>
        {!canReset && (
          <div className="mt-4">
            <PermissionNote>Resetting demo data requires the data.reset permission, which only owners have.</PermissionNote>
          </div>
        )}
        {!isDemoOrg && org && (
          <div className="mt-4">
            <PermissionNote icon={<Database className="size-3.5" />}>
              This workspace is not a demo workspace, so resetting demo data is not allowed.
            </PermissionNote>
          </div>
        )}
      </SettingsCard>

      <SettingsCard
        title="Delete workspace"
        description="Permanently removes the firm, its memberships, projects, drawings, checks, reports and audit history."
        tone="danger"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-2 text-sm text-ink">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-fail" />
            <div>
              <div className="font-medium text-fail">This cannot be undone</div>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-ink-2">
                Deleting removes every project and report in <span className="font-medium">{org?.name ?? "this workspace"}</span>,
                revokes shared report links and removes all members' access. You will be signed out of the workspace and
                land on onboarding.
              </p>
            </div>
          </div>
          <Button
            variant="destructive"
            disabled={!canDelete || !org}
            title={!org ? "No workspace selected" : canDelete ? "Delete this workspace" : "Only owners can delete a workspace"}
            onClick={() => {
              setConfirmName("");
              setDeleteOpen(true);
            }}
          >
            <Trash2 className="size-4" /> Delete workspace
          </Button>
        </div>
        {!canDelete && (
          <div className="mt-4">
            <PermissionNote>Deleting a workspace requires the workspace.delete permission, which only owners have.</PermissionNote>
          </div>
        )}
      </SettingsCard>

      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset all demo data?</AlertDialogTitle>
            <AlertDialogDescription>
              All demo firms are rebuilt and 34 projects in Rangoli Architects are reseeded. Projects, drawings, checks,
              reports and activity created in this demo will be replaced. You will be returned to the dashboard.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant="default"
              disabled={reset.isPending}
              onClick={() => reset.mutate()}
            >
              {reset.isPending ? "Resetting…" : "Reset demo data"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {org?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the workspace, its members, projects, drawings, checks, findings, reports and audit
              history. Shared report links stop working immediately. Type the workspace name to confirm.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <label htmlFor="confirm-org-name" className="text-sm font-medium text-ink">
              Type <span className="font-mono text-[13px]">{org?.name}</span> to confirm
            </label>
            <Input
              id="confirm-org-name"
              value={confirmName}
              onChange={(event) => setConfirmName(event.target.value)}
              autoComplete="off"
              className="font-mono"
              aria-invalid={confirmName.length > 0 && confirmName !== org?.name}
            />
            {confirmName.length > 0 && confirmName !== org?.name && (
              <p className="text-xs text-fail">The name does not match yet.</p>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={confirmName.trim() !== org?.name || remove.isPending}
              onClick={() => remove.mutate()}
            >
              {remove.isPending ? "Deleting…" : "Delete workspace permanently"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
