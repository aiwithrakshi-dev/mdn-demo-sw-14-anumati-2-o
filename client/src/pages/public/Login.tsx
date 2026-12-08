import { useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";
import { APP_NAME, DEMO_PASSWORD } from "@shared/constants";
import { api, ApiRequestError, setSelectedOrgId } from "@/lib/api";
import { useAuth, type Me } from "@/lib/auth";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { PasswordField, SubmitButton, TextField, Notice } from "@/components/auth/Fields";
import { DemoAccounts } from "@/components/auth/DemoAccounts";
import { Skeleton } from "@/components/ui/skeleton";

const schema = z.object({
  email: z.string().trim().min(1, "Enter your email address.").email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

type LoginValues = z.infer<typeof schema>;

function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/app";
  if (raw.startsWith("/login") || raw.startsWith("/signup")) return "/app";
  return raw;
}

export default function Login() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { me, loading } = useAuth();
  const [formError, setFormError] = useState<{ message: string; status: number } | null>(null);
  const submitRef = useRef<HTMLButtonElement>(null);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const email = watch("email");

  if (me?.user) return <Navigate to={next} replace />;

  async function onSubmit(values: LoginValues) {
    setFormError(null);
    try {
      const session = await api<Me>("/auth/login", { method: "POST", body: values });
      queryClient.setQueriesData({ queryKey: ["auth"] }, session);
      if (session.org) setSelectedOrgId(session.org.id);
      toast.success(`Signed in as ${session.user?.name ?? values.email}`);
      navigate(next, { replace: true });
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.fields) {
          for (const [field, message] of Object.entries(error.fields)) {
            if (field === "email" || field === "password") setError(field, { message });
          }
        }
        setFormError({ message: error.message, status: error.status });
      } else {
        setFormError({ message: "Could not reach the server. Check your connection and try again.", status: 0 });
      }
    }
  }

  function pickDemo(demoEmail: string) {
    setValue("email", demoEmail, { shouldValidate: true, shouldDirty: true });
    setValue("password", DEMO_PASSWORD, { shouldValidate: true, shouldDirty: true });
    setFormError(null);
    requestAnimationFrame(() => submitRef.current?.focus());
  }

  return (
    <AuthLayout
      eyebrow="Sign in"
      title="Back to the drafting table."
      subtitle={
        <>
          Sign in to continue checking plans against the {APP_NAME} rule packs for your jurisdiction.
        </>
      }
      aside={loading ? null : <DemoAccounts activeEmail={email} onPick={pickDemo} />}
      footer={
        <p>
          New to {APP_NAME}?{" "}
          <Link to="/signup" className="font-medium text-primary underline-offset-4 hover:underline">
            Start free
          </Link>{" "}
          — a firm workspace is created for you.
        </p>
      }
    >
      {loading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Checking your session">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {formError && (
            <Notice tone={formError.status === 423 ? "warning" : "error"} title={formError.status === 423 ? "Account locked" : undefined}>
              {formError.message}
            </Notice>
          )}

          <TextField
            id="email"
            label="Work email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@firm.in"
            required
            error={errors.email?.message}
            {...register("email")}
          />

          <PasswordField
            id="password"
            label="Password"
            autoComplete="current-password"
            placeholder="Your password"
            required
            error={errors.password?.message}
            trailing={
              <Link
                to="/forgot"
                className="rounded-sm text-xs font-medium text-primary underline-offset-4 hover:underline"
              >
                Forgot password?
              </Link>
            }
            {...register("password")}
          />

          <SubmitButton ref={submitRef} pending={isSubmitting} pendingLabel="Signing in…" className="mt-1">
            Sign in <ArrowRight className="size-4" aria-hidden="true" />
          </SubmitButton>
        </form>
      )}
    </AuthLayout>
  );
}
