import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";
import { APP_NAME } from "@shared/constants";
import { api, ApiRequestError } from "@/lib/api";
import { useAuth, type Me } from "@/lib/auth";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { CheckboxField, Notice, PasswordField, SubmitButton, TextField } from "@/components/auth/Fields";
import { Skeleton } from "@/components/ui/skeleton";

const schema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name."),
    firmName: z.string().trim().min(2, "Enter your firm or workspace name."),
    email: z.string().trim().min(1, "Enter your work email.").email("Enter a valid email address."),
    password: z
      .string()
      .min(8, "Use at least 8 characters.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirm: z.string().min(1, "Re-enter your password."),
    acceptTerms: z.boolean().refine((v) => v === true, "Accept the terms and privacy policy to continue."),
  })
  .superRefine((values, ctx) => {
    if (values.confirm && values.password !== values.confirm) {
      ctx.addIssue({ code: "custom", path: ["confirm"], message: "Passwords do not match." });
    }
  });

type SignupValues = z.infer<typeof schema>;

export default function Signup() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { me, loading } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", firmName: "", email: "", password: "", confirm: "", acceptTerms: false },
  });

  if (me?.user) return <Navigate to="/app" replace />;

  async function onSubmit(values: SignupValues) {
    setFormError(null);
    try {
      const session = await api<Me>("/auth/signup", {
        method: "POST",
        body: { name: values.name, firmName: values.firmName, email: values.email, password: values.password },
      });
      await queryClient.invalidateQueries({ queryKey: ["auth"] });
      toast.success(`Workspace created for ${values.firmName}`);
      void session;
      navigate("/app/onboarding", { replace: true });
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.fields) {
          for (const [field, message] of Object.entries(error.fields)) {
            if (field === "name" || field === "email" || field === "password" || field === "firmName") {
              setError(field, { message });
            }
          }
        }
        if (error.code === "EMAIL_TAKEN") setError("email", { message: error.message });
        setFormError(error.message);
      } else {
        setFormError("Could not reach the server. Check your connection and try again.");
      }
    }
  }

  return (
    <AuthLayout
      eyebrow="Start free"
      title="Set up your firm's workspace."
      subtitle={
        <>
          Create the workspace your team drafts in. You become the owner and can invite architects, drafters and
          reviewers.
        </>
      }
      footer={
        <p>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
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
          {formError && <Notice tone="error">{formError}</Notice>}

          <TextField
            id="name"
            label="Your name"
            autoComplete="name"
            placeholder="Veda Rao"
            required
            error={errors.name?.message}
            {...register("name")}
          />

          <TextField
            id="firmName"
            label="Firm or workspace name"
            autoComplete="organization"
            placeholder="Rangoli Architects"
            required
            hint="Shown on reports shared with clients and the authority."
            error={errors.firmName?.message}
            {...register("firmName")}
          />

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

          <PasswordField
            id="password"
            label="Password"
            autoComplete="new-password"
            required
            hint="At least 8 characters, with uppercase, lowercase and a number."
            error={errors.password?.message}
            {...register("password")}
          />

          <PasswordField
            id="confirm"
            label="Confirm password"
            autoComplete="new-password"
            required
            error={errors.confirm?.message}
            {...register("confirm")}
          />

          <CheckboxField id="acceptTerms" error={errors.acceptTerms?.message} {...register("acceptTerms")}>
            I accept the{" "}
            <Link to="/terms" className="font-medium text-primary underline-offset-4 hover:underline">
              terms of use
            </Link>{" "}
            and{" "}
            <Link to="/privacy" className="font-medium text-primary underline-offset-4 hover:underline">
              privacy policy
            </Link>
            . I understand that {APP_NAME} is a pre-check and not an approval.
          </CheckboxField>

          <SubmitButton pending={isSubmitting} pendingLabel="Creating workspace…" className="mt-1">
            Create workspace <ArrowRight className="size-4" aria-hidden="true" />
          </SubmitButton>

          <p className="text-[11px] leading-5 text-ink-2">
            No card needed. Your first check runs on a sample project so you can see the report before uploading drawings.
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
