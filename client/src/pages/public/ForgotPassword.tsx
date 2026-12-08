import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, ArrowRight, MailCheck } from "lucide-react";
import { APP_NAME } from "@shared/constants";
import { api, ApiRequestError } from "@/lib/api";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Notice, SubmitButton, TextField } from "@/components/auth/Fields";

const schema = z.object({
  email: z.string().trim().min(1, "Enter your email address.").email("Enter a valid email address."),
});

type ForgotValues = z.infer<typeof schema>;

type Sent = { email: string; demoResetUrl: string | null };

/** The API returns /reset-password/<token>; the router route is /reset/<token>. */
function toResetPath(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("/reset/")) return url;
  const marker = "/reset-password/";
  if (url.startsWith(marker)) return `/reset/${url.slice(marker.length)}`;
  return null;
}

export default function ForgotPassword() {
  const [sent, setSent] = useState<Sent | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotValues) {
    setFormError(null);
    try {
      const result = await api<{ ok: boolean; message?: string; demoResetUrl?: string }>("/auth/forgot", {
        method: "POST",
        body: { email: values.email },
      });
      setSent({ email: values.email, demoResetUrl: toResetPath(result.demoResetUrl) });
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 429) {
        setFormError("Too many reset requests from this network. Wait a few minutes and try again.");
      } else if (error instanceof ApiRequestError) {
        setFormError(error.message);
      } else {
        setFormError("Could not reach the server. Check your connection and try again.");
      }
    }
  }

  return (
    <AuthLayout
      eyebrow="Password reset"
      title="Reset your password."
      subtitle="Enter the email you sign in with. If it belongs to an account, we will send a reset link that expires in 30 minutes."
      footer={
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" /> Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-lg border border-pass/30 bg-pass-wash px-4 py-4">
            <MailCheck className="mt-0.5 size-5 shrink-0 text-pass" aria-hidden="true" />
            <div role="status" aria-live="polite" className="text-[13px] leading-6 text-ink">
              <p className="font-medium">If that email exists, a reset link was sent.</p>
              <p className="mt-0.5 text-ink-2">
                Check the inbox for <span className="font-medium text-ink">{sent.email}</span> and the spam folder. The link
                works once and expires in 30 minutes.
              </p>
            </div>
          </div>

          {sent.demoResetUrl && (
            <div className="rounded-lg border border-primary/25 bg-primary-wash/60 p-4">
              <div className="label-mono text-[10px] uppercase tracking-[0.14em] text-primary">Demo mode</div>
              <p className="mt-1 text-[13px] leading-5 text-ink-2">
                No email is actually delivered in this demo. Open the generated reset link directly:
              </p>
              <Link
                to={sent.demoResetUrl}
                className="mt-3 inline-flex h-9 items-center gap-2 rounded-md border border-primary/40 bg-surface px-3 text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                Demo link: open reset page <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setSent(null);
              reset({ email: getValues("email") });
            }}
            className="text-sm font-medium text-ink-2 underline-offset-4 hover:text-ink hover:underline"
          >
            Use a different email
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {formError && <Notice tone="error">{formError}</Notice>}

          <TextField
            id="email"
            label="Work email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@firm.in"
            required
            error={errors.email?.message}
            {...register("email")}
          />

          <SubmitButton pending={isSubmitting} pendingLabel="Sending link…">
            Send reset link <ArrowRight className="size-4" aria-hidden="true" />
          </SubmitButton>

          <p className="text-[11px] leading-5 text-ink-2">
            {APP_NAME} never says whether an email is registered. If nothing arrives in a few minutes, ask your firm owner
            to check your account.
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
