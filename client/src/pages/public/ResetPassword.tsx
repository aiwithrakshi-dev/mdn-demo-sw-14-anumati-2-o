import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowRight, CheckCircle2, LinkIcon } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Notice, PasswordField, SubmitButton } from "@/components/auth/Fields";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

const schema = z
  .object({
    password: z
      .string()
      .min(8, "Use at least 8 characters.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirm: z.string().min(1, "Re-enter the new password."),
  })
  .superRefine((values, ctx) => {
    if (values.confirm && values.password !== values.confirm) {
      ctx.addIssue({ code: "custom", path: ["confirm"], message: "Passwords do not match." });
    }
  });

type ResetValues = z.infer<typeof schema>;

export default function ResetPassword() {
  const { token = "" } = useParams<{ token: string }>();
  const queryClient = useQueryClient();
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const validation = useQuery({
    queryKey: ["auth", "reset", token],
    queryFn: () => api<{ email: string; name: string }>(`/auth/reset/${encodeURIComponent(token)}`),
    retry: false,
    staleTime: Infinity,
  });

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirm: "" },
  });

  async function onSubmit(values: ResetValues) {
    setFormError(null);
    try {
      await api(`/auth/reset/${encodeURIComponent(token)}`, { method: "POST", body: { password: values.password } });
      await queryClient.invalidateQueries({ queryKey: ["auth"] });
      toast.success("Password updated. Sign in with your new password.");
      setDone(true);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.fields?.password) setError("password", { message: error.fields.password });
        setFormError(error.message);
        if (error.code === "TOKEN_INVALID") void validation.refetch();
      } else {
        setFormError("Could not reach the server. Check your connection and try again.");
      }
    }
  }

  if (done) {
    return (
      <AuthLayout eyebrow="Password reset" title="Password updated." subtitle="Your old sessions were signed out everywhere.">
        <div className="space-y-5">
          <div role="status" className="flex items-start gap-3 rounded-lg border border-pass/30 bg-pass-wash px-4 py-4">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-pass" aria-hidden="true" />
            <p className="text-[13px] leading-6 text-ink">
              Use your new password to sign in. Any device that was signed in with the old password has been signed out.
            </p>
          </div>
          <Button asChild size="lg" className="h-10 w-full">
            <Link to="/login">
              Go to sign in <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  if (validation.isLoading) {
    return (
      <AuthLayout eyebrow="Password reset" title="Checking your reset link.">
        <div className="space-y-3" aria-busy="true" aria-label="Validating reset link">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-2/3" />
        </div>
      </AuthLayout>
    );
  }

  if (validation.isError || !validation.data) {
    const error = validation.error;
    const message =
      error instanceof ApiRequestError
        ? error.message
        : "We could not check this reset link. Check your connection and try again.";
    const expired = error instanceof ApiRequestError && (error.status === 410 || error.code === "TOKEN_INVALID");
    return (
      <AuthLayout
        eyebrow="Password reset"
        title={expired ? "This reset link has expired." : "This reset link can't be opened."}
        subtitle="Reset links work once and expire 30 minutes after they are requested."
      >
        <div className="space-y-5">
          <Notice tone={expired ? "warning" : "error"} title={expired ? "Link expired or already used" : "Link problem"}>
            {message}
          </Notice>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild size="lg" className="h-10 flex-1">
              <Link to="/forgot">Request a new link</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-10 flex-1"
              onClick={() => void validation.refetch()}
              disabled={validation.isFetching}
            >
              {validation.isFetching ? "Checking…" : "Try again"}
            </Button>
          </div>
          <p className="flex items-center gap-1.5 text-xs text-ink-2">
            <LinkIcon className="size-3.5" aria-hidden="true" />
            Paste the full link from the email, including the token at the end.
          </p>
        </div>
      </AuthLayout>
    );
  }

  const account = validation.data;

  return (
    <AuthLayout
      eyebrow="Password reset"
      title="Choose a new password."
      subtitle={
        <>
          Resetting the password for <span className="font-medium text-ink">{account.email}</span>. You will be signed out
          on other devices.
        </>
      }
      footer={
        <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {formError && <Notice tone="error">{formError}</Notice>}

        <PasswordField
          id="password"
          label="New password"
          autoComplete="new-password"
          required
          hint="At least 8 characters, with uppercase, lowercase and a number."
          error={errors.password?.message}
          {...register("password")}
        />

        <PasswordField
          id="confirm"
          label="Confirm new password"
          autoComplete="new-password"
          required
          error={errors.confirm?.message}
          {...register("confirm")}
        />

        <SubmitButton pending={isSubmitting} pendingLabel="Updating password…">
          Update password <ArrowRight className="size-4" aria-hidden="true" />
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}
