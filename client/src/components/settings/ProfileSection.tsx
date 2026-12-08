import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Moon, Ruler, Sun } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/contexts/ThemeContext";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingBlock, ErrorState, SampleBanner } from "@/components/product/common";
import type { ProfileResponse } from "./types";
import { DefinitionList, InitialsAvatar, InfoNote, SegmentedChoice, SettingRow, SettingsCard } from "./ui";

type Form = { name: string; theme: "light" | "dark"; unitPref: "metric" | "imperial" };

export function ProfileSection() {
  const { me, refetch } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["settings", "profile"],
    queryFn: () => api<ProfileResponse>("/settings/profile"),
  });

  const [form, setForm] = useState<Form>({ name: "", theme: "light", unitPref: "metric" });
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    const user = query.data?.user;
    if (!user) return;
    setForm({ name: user.name, theme: user.theme, unitPref: user.unitPref });
  }, [query.data]);

  const dirty =
    Boolean(query.data?.user) &&
    (form.name.trim() !== query.data!.user.name ||
      form.theme !== query.data!.user.theme ||
      form.unitPref !== query.data!.user.unitPref);

  const save = useMutation({
    mutationFn: async () => {
      if (form.name.trim().length < 2) {
        throw new ApiRequestError(400, "VALIDATION", "Enter your name.", { name: "Name must be at least 2 characters." });
      }
      await api("/settings/profile", { method: "PATCH", body: { name: form.name.trim() } });
      await api("/auth/preferences", { method: "PATCH", body: { theme: form.theme, unitPref: form.unitPref } });
    },
    onSuccess: async () => {
      if (theme !== form.theme) toggleTheme?.();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["settings", "profile"] }),
        queryClient.invalidateQueries({ queryKey: ["auth"] }),
      ]);
      refetch();
      toast.success("Profile and preferences saved");
    },
    onError: (error) => {
      if (error instanceof ApiRequestError && error.fields?.name) setNameError(error.fields.name);
      toast.error(error instanceof Error ? error.message : "Could not save your profile.");
    },
  });

  if (query.isLoading) return <LoadingBlock rows={5} />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const user = query.data?.user;

  return (
    <div className="space-y-5">
      <SettingsCard>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <InitialsAvatar name={user?.name ?? "User"} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-semibold text-ink">{user?.name}</h2>
                {me?.demoMode && <span className="pill pill-info">Demo account</span>}
                {user?.platformRole === "admin" && <span className="pill pill-neutral">Platform admin</span>}
              </div>
              <p className="mt-0.5 truncate text-sm text-ink-2">{user?.email}</p>
              <p className="label-mono mt-1 text-[11px] text-ink-2">
                {me?.role ? `${me.role} · ${me.org?.name ?? "No workspace"}` : "No workspace"} · joined {formatDate(user?.createdAt)}
              </p>
            </div>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        title="Personal details"
        description="Your name is shown on reports, checks and team lists. Email and phone are managed by your workspace owner."
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setNameError(null);
            save.mutate();
          }}
        >
          <SettingRow label="Full name" htmlFor="profile-name" hint="At least 2 characters.">
            <Input
              id="profile-name"
              value={form.name}
              autoComplete="name"
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? "profile-name-error" : undefined}
              onChange={(event) => setForm((f) => ({ ...f, name: event.target.value }))}
              className="max-w-md"
            />
            {nameError && (
              <p id="profile-name-error" role="alert" className="mt-1 text-xs text-fail">
                {nameError}
              </p>
            )}
          </SettingRow>
          <SettingRow
            label="Email"
            htmlFor="profile-email"
            hint="Read-only in this build. Email changes need support verification."
          >
            <Input id="profile-email" value={user?.email ?? ""} readOnly disabled className="max-w-md font-mono text-[13px]" />
          </SettingRow>
          <SettingRow
            label="Phone"
            htmlFor="profile-phone"
            hint="Phone numbers are not stored by this API build, so no number is on file."
          >
            <Input id="profile-phone" value="" placeholder="Not on file" readOnly disabled className="max-w-md" />
          </SettingRow>
          <SettingRow label="Theme" hint="Saved to your account and applied immediately.">
            <SegmentedChoice
              ariaLabel="Theme preference"
              value={form.theme}
              onChange={(value) => setForm((f) => ({ ...f, theme: value }))}
              options={[
                { value: "light", label: "Light", icon: <Sun className="size-3.5" /> },
                { value: "dark", label: "Dark", icon: <Moon className="size-3.5" /> },
              ]}
            />
          </SettingRow>
          <SettingRow label="Measurement units" hint="Used for lengths and areas across checks and reports.">
            <SegmentedChoice
              ariaLabel="Measurement units"
              value={form.unitPref}
              onChange={(value) => setForm((f) => ({ ...f, unitPref: value }))}
              options={[
                { value: "metric", label: "Metric (m, m²)", icon: <Ruler className="size-3.5" /> },
                { value: "imperial", label: "Imperial (ft, sq ft)", icon: <Ruler className="size-3.5" /> },
              ]}
            />
          </SettingRow>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={save.isPending || !dirty}>
              {save.isPending ? "Saving…" : "Save changes"}
            </Button>
            {dirty && !save.isPending && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  if (!query.data?.user) return;
                  setForm({ name: query.data.user.name, theme: query.data.user.theme, unitPref: query.data.user.unitPref });
                  setNameError(null);
                }}
              >
                Discard
              </Button>
            )}
            {!dirty && !save.isPending && (
              <span className="inline-flex items-center gap-1 text-xs text-ink-2">
                <Check className="size-3.5 text-pass" /> Saved to your account
              </span>
            )}
          </div>
        </form>
      </SettingsCard>

      <SettingsCard title="Account" description="Identifiers and defaults recorded on this account.">
        <DefinitionList
          items={[
            { label: "Account ID", value: <span className="font-mono text-[12px]">{user?.id}</span> },
            { label: "Locale", value: <span className="font-mono text-[12px]">{user?.locale ?? "en-IN"}</span> },
            { label: "Workspace", value: query.data?.org?.name ?? "No workspace" },
            { label: "Last profile update", value: formatDate(user?.updatedAt) },
          ]}
        />
        <div className="mt-4 space-y-2">
          <InfoNote>
            Theme and units are stored on your account, but this demo keeps the theme preference in this browser too. Both
            are kept in sync when you save.
          </InfoNote>
          <SampleBanner>Illustrative account details for the demo. No real personal data is stored.</SampleBanner>
        </div>
      </SettingsCard>
    </div>
  );
}
