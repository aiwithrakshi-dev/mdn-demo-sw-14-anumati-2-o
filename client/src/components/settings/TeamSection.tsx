import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, Link2, Mail, Trash2, UserPlus } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, daysUntil } from "@/lib/format";
import { PERMISSION_MATRIX, type Role } from "@shared/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { LoadingBlock, ErrorState, EmptyState } from "@/components/product/common";
import { PERMISSION_LABEL, ROLE_LABEL, type TeamMember, type TeamResponse } from "./types";
import { InitialsAvatar, InfoNote, PermissionNote, SettingsCard, copyText } from "./ui";

const ROLES: Role[] = ["owner", "architect", "drafter", "reviewer"];
const INVITE_ROLES: Role[] = ["architect", "drafter", "reviewer"];

function RolePermissions({ role }: { role: Role }) {
  return (
    <div>
      <div className="text-sm font-medium text-ink">{ROLE_LABEL[role]}</div>
      <ul className="mt-1 space-y-0.5">
        {PERMISSION_MATRIX[role].map((permission) => (
          <li key={permission} className="text-xs text-ink-2">
            · {PERMISSION_LABEL[permission] ?? permission}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TeamSection() {
  const { me, can } = useAuth();
  const queryClient = useQueryClient();
  const canManage = can("team.manage");
  const query = useQuery({ queryKey: ["team"], queryFn: () => api<TeamResponse>("/team") });

  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("architect");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [createdLink, setCreatedLink] = useState<{ email: string; url: string } | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [removeTarget, setRemoveTarget] = useState<TeamMember | null>(null);

  const demoInviteLink = useMemo(() => {
    const slug = me?.org?.slug;
    if (!slug) return null;
    return `${window.location.origin}/invite/demo-invite-${slug}`;
  }, [me?.org?.slug]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["team"] });

  const changeRole = useMutation({
    mutationFn: ({ id, nextRole }: { id: string; nextRole: Role }) =>
      api(`/team/${id}`, { method: "PATCH", body: { role: nextRole } }),
    onSuccess: async () => {
      await invalidate();
      toast.success("Role updated");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not change the role."),
  });

  const removeMember = useMutation({
    mutationFn: (id: string) => api(`/team/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setRemoveTarget(null);
      await invalidate();
      toast.success("Member removed from the workspace");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not remove this member."),
  });

  const sendInvite = useMutation({
    mutationFn: () =>
      api<{ id: string; inviteUrl: string; demo: boolean }>("/team/invites", {
        method: "POST",
        body: { email: email.trim(), role },
      }),
    onSuccess: async (result) => {
      const absolute = `${window.location.origin}${result.inviteUrl}`;
      setCreatedLink({ email: email.trim(), url: absolute });
      setLinks((current) => ({ ...current, [email.trim().toLowerCase()]: absolute }));
      setEmail("");
      setEmailError(null);
      await invalidate();
      toast.success("Invitation created");
    },
    onError: (error) => {
      if (error instanceof ApiRequestError && error.fields?.email) setEmailError(error.fields.email);
      toast.error(error instanceof Error ? error.message : "Could not create the invitation.");
    },
  });

  if (query.isLoading) return <LoadingBlock rows={5} />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const data = query.data!;
  const manage = canManage && data.canManage;

  return (
    <div className="space-y-5">
      <SettingsCard
        title="Members"
        description="Everyone who can open this workspace. Owners manage roles; architects and drafters work on projects."
        actions={
          <Button size="sm" disabled={!manage} title={manage ? undefined : "Only owners can invite members"} onClick={() => setInviteOpen(true)}>
            <UserPlus className="size-3.5" /> Invite member
          </Button>
        }
      >
        {!manage && (
          <div className="mb-4">
            <PermissionNote>
              You can view the team but not change it. Inviting, editing roles and removing members require the
              team.manage permission (owner only).
            </PermissionNote>
          </div>
        )}
        {data.items.length === 0 ? (
          <EmptyState title="No members yet" description="Invite an architect or drafter to collaborate on checks." />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Member</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead>Last active</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <InitialsAvatar name={member.name} size="sm" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-medium text-ink">
                              <span className="truncate">{member.name}</span>
                              {member.userId === me?.user?.id && <span className="pill pill-info">You</span>}
                            </div>
                            <div className="truncate font-mono text-[11px] text-ink-2">{member.email}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={member.role}
                          disabled={!manage || changeRole.isPending}
                          onValueChange={(value) => changeRole.mutate({ id: member.id, nextRole: value as Role })}
                        >
                          <SelectTrigger className="h-8 w-[130px]" aria-label={`Role for ${member.name}`} title={manage ? undefined : "Only owners can change roles"}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ROLES.map((r) => (
                              <SelectItem key={r} value={r}>
                                {ROLE_LABEL[r]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-ink-2">{formatDate(member.createdAt)}</TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-ink-2" title="Last activity is not recorded by this API build">
                        Not tracked
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={!manage || member.userId === me?.user?.id}
                          title={
                            member.userId === me?.user?.id
                              ? "You cannot remove yourself"
                              : manage
                                ? "Remove this member"
                                : "Only owners can remove members"
                          }
                          onClick={() => setRemoveTarget(member)}
                        >
                          <Trash2 className="size-3.5" /> Remove
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="divide-y divide-line md:hidden">
              {data.items.map((member) => (
                <li key={member.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-2.5">
                    <InitialsAvatar name={member.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-sm font-medium text-ink">
                        <span className="truncate">{member.name}</span>
                        {member.userId === me?.user?.id && <span className="pill pill-info">You</span>}
                      </div>
                      <div className="truncate font-mono text-[11px] text-ink-2">{member.email}</div>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Select
                      value={member.role}
                      disabled={!manage || changeRole.isPending}
                      onValueChange={(value) => changeRole.mutate({ id: member.id, nextRole: value as Role })}
                    >
                      <SelectTrigger className="h-8 w-[130px]" aria-label={`Role for ${member.name}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLES.map((r) => (
                          <SelectItem key={r} value={r}>
                            {ROLE_LABEL[r]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <span className="text-xs text-ink-2">Joined {formatDate(member.createdAt)}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-auto"
                      disabled={!manage || member.userId === me?.user?.id}
                      title={member.userId === me?.user?.id ? "You cannot remove yourself" : undefined}
                      onClick={() => setRemoveTarget(member)}
                    >
                      <Trash2 className="size-3.5" /> Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </SettingsCard>

      <SettingsCard
        title="Pending invitations"
        description="Invitations expire after 7 days. Emails are simulated in demo mode and appear in the email outbox."
      >
        {data.invites.length === 0 ? (
          <EmptyState
            title="No pending invitations"
            description="Invite an architect, drafter or reviewer to join this workspace."
            icon={<Mail className="size-5" />}
          />
        ) : (
          <ul className="divide-y divide-line">
            {data.invites.map((invite) => {
              const isSeeded = invite.email === `new.architect@${me?.org?.slug}.demo`;
              const url = links[invite.email.toLowerCase()] ?? (isSeeded ? demoInviteLink : null);
              const days = daysUntil(invite.expiresAt);
              return (
                <li key={invite.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-ink">{invite.email}</span>
                      <span className="pill pill-neutral">{ROLE_LABEL[invite.role]}</span>
                      {days !== null && days <= 2 && <span className="pill pill-warn">Expires in {Math.max(days, 0)} d</span>}
                    </div>
                    <div className="label-mono mt-0.5 text-[11px] text-ink-2">
                      Sent {formatDate(invite.createdAt)} · expires {formatDate(invite.expiresAt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!url}
                      title={url ? "Copy the demo invitation link" : "The invitation link is only shown once, when it is created"}
                      onClick={() => url && void copyText(url, "Invite link")}
                    >
                      <Copy className="size-3.5" /> Copy link
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled
                      title="Revoking invitations is not supported by this API build"
                    >
                      Revoke
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-4 space-y-2">
          <InfoNote>
            Demo invitations are not emailed. The link opens <span className="font-mono text-[11px]">/invite/&lt;token&gt;</span> and
            signs the invitee in with the demo password. Seeded invitations use the token shown in their link.
          </InfoNote>
        </div>
      </SettingsCard>

      <SettingsCard title="What each role can do" description="Permissions are fixed per role; editing one person's role changes every permission listed.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ROLES.map((r) => (
            <div key={r} className="rounded-md border border-line bg-surface-2/40 p-3">
              <RolePermissions role={r} />
            </div>
          ))}
        </div>
      </SettingsCard>

      <Dialog
        open={inviteOpen}
        onOpenChange={(open) => {
          setInviteOpen(open);
          if (!open) {
            setCreatedLink(null);
            setEmailError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Invite a team member</DialogTitle>
            <DialogDescription>
              The invitation is simulated: it is written to the email outbox and a copyable link is shown after creation.
            </DialogDescription>
          </DialogHeader>
          {createdLink ? (
            <div className="space-y-4">
              <InfoNote>
                Invitation for <span className="font-medium">{createdLink.email}</span> created. Share this link; it expires in
                7 days.
              </InfoNote>
              <div className="flex items-center gap-2">
                <Input readOnly value={createdLink.url} className="font-mono text-[12px]" aria-label="Invitation link" />
                <Button variant="outline" onClick={() => void copyText(createdLink.url, "Invite link")}>
                  <Copy className="size-3.5" /> Copy
                </Button>
              </div>
              <DialogFooter>
                <Button onClick={() => setCreatedLink(null)}>Invite another</Button>
                <Button variant="ghost" onClick={() => setInviteOpen(false)}>
                  Done
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
                  setEmailError("Enter a valid email address.");
                  return;
                }
                sendInvite.mutate();
              }}
            >
              <div>
                <label htmlFor="invite-email" className="text-sm font-medium text-ink">
                  Email address
                </label>
                <Input
                  id="invite-email"
                  type="email"
                  autoComplete="email"
                  className="mt-1"
                  placeholder="name@firm.in"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-invalid={Boolean(emailError)}
                />
                {emailError && (
                  <p role="alert" className="mt-1 text-xs text-fail">
                    {emailError}
                  </p>
                )}
              </div>
              <div>
                <span className="text-sm font-medium text-ink">Role</span>
                <Select value={role} onValueChange={(value) => setRole(value as Role)}>
                  <SelectTrigger className="mt-1 w-full" aria-label="Invitation role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {INVITE_ROLES.map((r) => (
                      <SelectItem key={r} value={r}>
                        {ROLE_LABEL[r]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="mt-2 rounded-md border border-line bg-surface-2/50 p-3">
                  <RolePermissions role={role} />
                </div>
                <p className="mt-2 text-xs text-ink-2">Owners cannot be invited; promote an existing member instead.</p>
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setInviteOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={sendInvite.isPending}>
                  {sendInvite.isPending ? "Creating…" : "Create invitation"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(removeTarget)} onOpenChange={(open) => !open && setRemoveTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removeTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              They lose access to this workspace immediately. Projects they created stay, but their name remains in the
              activity history. This cannot be undone from the app.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-fail text-white hover:bg-fail/90"
              onClick={(event) => {
                event.preventDefault();
                if (removeTarget) removeMember.mutate(removeTarget.id);
              }}
              disabled={removeMember.isPending}
            >
              {removeMember.isPending ? "Removing…" : "Remove member"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
