import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRightLeft, Building2 } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { LoadingBlock, ErrorState, SampleBanner } from "@/components/product/common";
import { ROLE_LABEL, type CurrentOrgResponse } from "./types";
import { DefinitionList, InitialsAvatar, PermissionNote, SettingRow, SettingsCard } from "./ui";

const TIMEZONES = [
  { value: "Asia/Kolkata", label: "Asia/Kolkata (IST, UTC+05:30)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GST, UTC+04:00)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (SGT, UTC+08:00)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST)" },
  { value: "America/New_York", label: "America/New_York (ET)" },
  { value: "UTC", label: "UTC" },
];

export function WorkspaceSection() {
  const { me, can, setOrg } = useAuth();
  const queryClient = useQueryClient();
  const canManage = can("settings.manage");
  const query = useQuery({
    queryKey: ["settings", "org"],
    queryFn: () => api<CurrentOrgResponse>("/orgs/current"),
  });

  const [form, setForm] = useState({ name: "", timezone: "Asia/Kolkata", jurisdiction: "", architect: "", builder: "" });
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    const org = query.data?.org;
    if (!org) return;
    setForm({
      name: org.name,
      timezone: org.timezone ?? "Asia/Kolkata",
      jurisdiction: org.defaultJurisdictionId ?? "",
      architect: org.licenseNos?.architect ?? "",
      builder: org.licenseNos?.builder ?? "",
    });
  }, [query.data]);

  const save = useMutation({
    mutationFn: () =>
      api("/orgs/current", {
        method: "PATCH",
        body: {
          name: form.name.trim(),
          timezone: form.timezone,
          ...(form.jurisdiction ? { defaultJurisdictionId: form.jurisdiction } : {}),
          licenceNos: { architect: form.architect.trim(), builder: form.builder.trim() },
        },
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["settings", "org"] }),
        queryClient.invalidateQueries({ queryKey: ["auth"] }),
      ]);
      toast.success("Workspace settings saved");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save workspace settings."),
  });

  if (query.isLoading) return <LoadingBlock rows={5} />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const data = query.data!;
  const org = data.org;
  const dirty =
    form.name !== org.name ||
    form.timezone !== org.timezone ||
    form.jurisdiction !== (org.defaultJurisdictionId ?? "") ||
    form.architect !== (org.licenseNos?.architect ?? "") ||
    form.builder !== (org.licenseNos?.builder ?? "");

  return (
    <div className="space-y-5">
      <SettingsCard
        title="Workspace profile"
        description="Firm identity used on reports, check covers and submissions."
        actions={
          <div className="flex items-center gap-2">
            {org.isDemo && <span className="pill pill-info">Demo workspace</span>}
            <span className="pill pill-neutral">Plan · Demo workspace</span>
          </div>
        }
      >
        <div className="mb-5 flex items-center gap-3 rounded-md border border-line bg-surface-2/50 p-3">
          <InitialsAvatar name={org.name} />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-ink">{org.name}</div>
            <div className="label-mono truncate text-[11px] text-ink-2">
              /{org.slug} · {data.memberCount} member{data.memberCount === 1 ? "" : "s"} · {ROLE_LABEL[data.role]}
            </div>
          </div>
        </div>

        {!canManage && (
          <div className="mb-4">
            <PermissionNote>
              Your role ({ROLE_LABEL[data.role]}) cannot edit workspace settings. Only an owner can change the firm name,
              jurisdiction and licence numbers.
            </PermissionNote>
          </div>
        )}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (form.name.trim().length < 2) {
              setNameError("Enter the firm name (at least 2 characters).");
              return;
            }
            setNameError(null);
            save.mutate();
          }}
        >
          <fieldset disabled={!canManage || save.isPending} className="min-w-0">
            <SettingRow label="Firm name" htmlFor="org-name" hint="Shown on every report and check cover.">
              <Input
                id="org-name"
                value={form.name}
                onChange={(event) => setForm((f) => ({ ...f, name: event.target.value }))}
                className="max-w-md"
                aria-invalid={Boolean(nameError)}
              />
              {nameError && (
                <p role="alert" className="mt-1 text-xs text-fail">
                  {nameError}
                </p>
              )}
            </SettingRow>
            <SettingRow label="Workspace slug" htmlFor="org-slug" hint="Fixed at creation. Used in shared report links.">
              <div className="flex max-w-md items-center gap-2">
                <span className="text-sm text-ink-2">anumati.app/</span>
                <Input id="org-slug" value={org.slug} readOnly className="font-mono text-[13px]" />
              </div>
            </SettingRow>
            <SettingRow label="Time zone" hint="Deadlines and 'last active' timestamps use this zone.">
              <Select value={form.timezone} onValueChange={(value) => setForm((f) => ({ ...f, timezone: value }))}>
                <SelectTrigger className="max-w-md" aria-label="Time zone">
                  <SelectValue placeholder="Choose a time zone" />
                </SelectTrigger>
                <SelectContent>
                  {TIMEZONES.map((tz) => (
                    <SelectItem key={tz.value} value={tz.value}>
                      {tz.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </SettingRow>
            <SettingRow label="Default jurisdiction" hint="New projects pin the latest pack for this jurisdiction.">
              <Select
                value={form.jurisdiction || "none"}
                onValueChange={(value) => setForm((f) => ({ ...f, jurisdiction: value === "none" ? "" : value }))}
              >
                <SelectTrigger className="max-w-md" aria-label="Default jurisdiction">
                  <SelectValue placeholder="Choose a jurisdiction" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No default jurisdiction</SelectItem>
                  {data.jurisdictions.map((j) => (
                    <SelectItem key={j.id} value={j.id}>
                      {j.name} — {j.authority}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </SettingRow>
            <SettingRow label="Architect licence" htmlFor="org-licence" hint="Council of Architecture registration number.">
              <Input
                id="org-licence"
                value={form.architect}
                onChange={(event) => setForm((f) => ({ ...f, architect: event.target.value }))}
                placeholder="e.g. CA/10/A/1557"
                className="max-w-md font-mono text-[13px]"
              />
            </SettingRow>
            <SettingRow label="Builder licence" htmlFor="org-builder" hint="Optional. Printed when a builder is the applicant.">
              <Input
                id="org-builder"
                value={form.builder}
                onChange={(event) => setForm((f) => ({ ...f, builder: event.target.value }))}
                placeholder="Optional"
                className="max-w-md font-mono text-[13px]"
              />
            </SettingRow>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={!canManage || !dirty}>
                {save.isPending ? "Saving…" : "Save workspace"}
              </Button>
              {!canManage && (
                <span className="text-xs text-ink-2" title="Only owners can edit workspace settings">
                  Editing requires the settings.manage permission.
                </span>
              )}
            </div>
          </fieldset>
        </form>
        <div className="mt-4">
          <SampleBanner>Address and phone are not stored by this API build; they are printed from project addresses instead.</SampleBanner>
        </div>
      </SettingsCard>

      <SettingsCard title="Plan and usage" description="This is a demonstration workspace; there is no billing or payment step.">
        <DefinitionList
          items={[
            { label: "Plan", value: "Demo workspace — unlimited projects, no billing" },
            { label: "Members", value: <span className="font-mono">{data.memberCount}</span> },
            { label: "Your role", value: ROLE_LABEL[data.role] },
            { label: "Created", value: formatDate(org.createdAt) },
          ]}
        />
      </SettingsCard>

      <SettingsCard
        title="Switch organisation"
        description="You belong to more than one firm. Switching changes the workspace for every page until you switch back."
      >
        <ul className="divide-y divide-line">
          {(me?.orgs ?? []).map((item) => {
            const current = item.id === me?.org?.id;
            return (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-8 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-2">
                    <Building2 className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-ink">{item.name}</span>
                      <span className={cn("pill", current ? "pill-info" : "pill-neutral")}>{ROLE_LABEL[item.role]}</span>
                    </div>
                    <div className="label-mono truncate text-[11px] text-ink-2">{item.slug ? `/${item.slug}` : item.id}</div>
                  </div>
                </div>
                {current ? (
                  <span className="text-xs text-ink-2">Current workspace</span>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setOrg(item.id);
                      toast.success(`Switched to ${item.name}`);
                    }}
                  >
                    <ArrowRightLeft className="size-3.5" /> Switch
                  </Button>
                )}
              </li>
            );
          })}
          {(me?.orgs ?? []).length === 0 && <li className="py-2 text-sm text-ink-2">You belong to one workspace.</li>}
        </ul>
      </SettingsCard>
    </div>
  );
}
