import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowRight, Building2, LogOut, MailCheck } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Notice, PasswordField, SubmitButton, TextField } from "@/components/auth/Fields";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

type InviteInfo = { email: string; role: string; orgName: string; hasAccount: boolean };

const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  architect: "Architect",
  drafter: "Drafter",
  reviewer: "Reviewer",
};

const ROLE_ACCESS: Record<string, string> = {
  owner: "Full workspace control: projects, checks, reports, team and settings.",
  architect: "Create projects, run checks, resolve findings, approve and share reports.",
  drafter: "Create projects and run checks. Findings are resolved by architects or reviewers.",
  reviewer: "Resolve findings and approve reports, without editing the project plan data.",
};

const schema = z
  .object({
    name: z.string(),
    password: z.string().min(1, "Enter your password."),
    confirm: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.confirm && values.password !== values.confirm) {
      ctx.addIssue({ code: "custom", path: ["confirm"], message: "Passwords do not match." });
    }
  });

type InviteValues = z.infer<typeof schema>;

export default function Invite() {
  const { token = "" } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { me, loading: authLoading } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);

  const invite = useQuery({
    queryKey: ["auth", "invite", token],
    queryFn: () => api<InviteInfo>(`/auth/invite/${encodeURIComponent(token)}`),
    retry: false,
    staleTime: Infinity,
  });

  const data = invite.data;
  const needsName = Boolean(data && !data.hasAccount);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<InviteValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", password: "", confirm: "" },
  });

  const signedInEmail = me?.user?.email?.toLowerCase();
  const invitedEmail = data?.email?.toLowerCase();
  const wrongAccount = Boolean(signedInEmail && invitedEmail && signedInEmail !== invitedEmail);

  async function onSubmit(values: InviteValues) {
    if (!data) return;
    setFormError(null);
    if (!data.hasAccount) {
      if (values.name.trim().length < 2) {
        setError("name", { message: "Enter your full name." });
        return;
      }
      if (values.password.length < 8 || !/[A-Z]/.test(values.password) || !/[a-z]/.test(values.password) || !/[0-9]/.test(values.password)) {
        setError("password", { message: "Use at least 8 characters with uppercase, lowercase and a number." });
        return;
      }
    }
    try {
      await api(`/auth/invite/${encodeURIComponent(token)}`, {
        method: "POST",
        body: data.hasAccount ? { password: values.password } : { name: values.name.trim(), password: values.password },
      });
      await queryClient.invalidateQueries({ queryKey: ["auth"] });
      toast.success(`You have joined ${data.orgName}`);
      navigate("/app", { replace: true });
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.fields) {
          for (const [field, message] of Object.entries(error.fields)) {
            if (field === "name" || field === "password") setError(field, { message });
          }
        }
        if (error.code === "INVALID_CREDENTIALS") setError("password", { message: "That password does not match this account." });
        if (error.code === "TOKEN_INVALID") void invite.refetch();
        setFormError(error.message);
      } else {
        setFormError("Could not reach the server. Check your connection and try again.");
      }
    }
  }

  async function switchAccount() {
    setSwitching(true);
    try {
      await api("/auth/logout", { method: "POST" });
      await queryClient.invalidateQueries({ queryKey: ["auth"] });
      toast.success("Signed out. Sign in with the invited email to join.");
    } catch {
      toast.error("Could not sign out. Try again.");
    } finally {
      setSwitching(false);
    }
  }

  if (invite.isLoading || authLoading) {
    return (
      <AuthLayout eyebrow="Invitation" title="Opening your invitation." subtitle="Checking that the link is still valid.">
        <div className="space-y-3" aria-busy="true" aria-label="Loading invitation">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </AuthLayout>
    );
  }

  if (invite.isError || !data) {
    const error = invite.error;
    const expired = error instanceof ApiRequestError && (error.status === 410 || error.code === "TOKEN_INVALID");
    const message =
      error instanceof ApiRequestError ? error.message : "We could not load this invitation. Check your connection and try again.";
    return (
      <AuthLayout
        eyebrow="Invitation"
        title={expired ? "This invitation has expired." : "This invitation can't be opened."}
        subtitle="Invitations work once and expire a few days after they are sent."
      >
        <div className="space-y-5">
          <Notice tone={expired ? "warning" : "error"} title={expired ? "Used or expired" : "Invitation problem"}>
            {message}
          </Notice>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild size="lg" className="h-10 flex-1">
              <Link to="/signup">Start a new workspace</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-10 flex-1"
              onClick={() => void invite.refetch()}
              disabled={invite.isFetching}
            >
              {invite.isFetching ? "Checking…" : "Try again"}
            </Button>
          </div>
          <p className="text-xs text-ink-2">
            Ask the firm owner to send a new invitation from Settings → Team, or{" "}
            <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
              sign in
            </Link>{" "}
            if you already belong to a firm.
          </p>
        </div>
      </AuthLayout>
    );
  }

  const roleLabel = ROLE_LABEL[data.role] ?? data.role;

  return (
    <AuthLayout
      eyebrow="Invitation"
      title={`Join ${data.orgName}.`}
      subtitle="You have been invited to a firm workspace on Anumati. Every project, check and report in the workspace is shared with the team."
      footer={
        <p>
          Invited to the wrong address?{" "}
          <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>{" "}
          with the email that received the invitation.
        </p>
      }
    >
      <div className="space-y-5">
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-2">
              <Building2 className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="label-mono text-[10px] uppercase tracking-[0.14em] text-ink-2">Firm workspace</div>
              <div className="truncate text-base font-semibold text-ink">{data.orgName}</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-2">
                <span className="pill pill-info">{roleLabel}</span>
                <span className="label-mono truncate">{data.email}</span>
              </div>
            </div>
          </div>
          <p className="mt-3 border-t border-line pt-3 text-xs leading-5 text-ink-2">
            <span className="font-medium text-ink">As {roleLabel.toLowerCase()}:</span>{" "}
            {ROLE_ACCESS[data.role] ?? "Access to the firm's projects and checks."}
          </p>
        </div>

        {wrongAccount && (
          <Notice tone="warning" title="Signed in with a different account">
            <p>
              You are signed in as <span className="font-medium text-ink">{me?.user?.email}</span>, but this invitation is
              for <span className="font-medium text-ink">{data.email}</span>.
            </p>
            <button
              type="button"
              onClick={() => void switchAccount()}
              disabled={switching}
              className="mt-2 inline-flex items-center gap-1.5 rounded-sm font-medium text-primary underline-offset-4 hover:underline disabled:opacity-60"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              {switching ? "Signing out…" : "Sign out and continue with the invited email"}
            </button>
          </Notice>
        )}

        {formError && <Notice tone="error">{formError}</Notice>}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {needsName && (
            <TextField
              id="name"
              label="Your name"
              autoComplete="name"
              placeholder="Asha Iyer"
              required
              error={errors.name?.message}
              {...register("name")}
            />
          )}

          <PasswordField
            id="password"
            label={data.hasAccount ? "Your password" : "Create a password"}
            autoComplete={data.hasAccount ? "current-password" : "new-password"}
            required
            hint={
              data.hasAccount
                ? `Confirm the existing password for ${data.email}.`
                : "At least 8 characters, with uppercase, lowercase and a number."
            }
            error={errors.password?.message}
            {...register("password")}
          />

          {!data.hasAccount && (
            <PasswordField
              id="confirm"
              label="Confirm password"
              autoComplete="new-password"
              required
              error={errors.confirm?.message}
              {...register("confirm")}
            />
          )}

          <SubmitButton pending={isSubmitting} pendingLabel="Joining…">
            {data.hasAccount ? `Join ${data.orgName}` : "Create account and join"}
            <ArrowRight className="size-4" aria-hidden="true" />
          </SubmitButton>
        </form>

        {!me?.user && (
          <p className="flex items-start gap-1.5 text-xs leading-5 text-ink-2">
            <MailCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>
              Prefer the usual sign-in page?{" "}
              <Link
                to={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Sign in to accept
              </Link>{" "}
              and come back here. Your invitation stays valid.
            </span>
          </p>
        )}
      </div>
    </AuthLayout>
  );
}
