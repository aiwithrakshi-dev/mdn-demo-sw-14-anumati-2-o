import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Controller, useForm, useWatch, type Control, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Loader2, Ruler } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatAreaBoth } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { PageHeader, PackBadge, SampleBanner } from "@/components/product/common";
import { PlotSketch, StepRail } from "@/components/projects/parts";
import { PRECHECK_DISCLAIMER } from "@shared/constants";

const STEPS = ["Project & client", "Plot & building", "Pack & review"];

const USE_TYPES = [
  { value: "residential", label: "Residential", hint: "Homes, apartments, villas" },
  { value: "commercial", label: "Commercial", hint: "Offices, shops, hotels" },
  { value: "mixed", label: "Mixed use", hint: "Homes with shops or offices" },
  { value: "institutional", label: "Institutional", hint: "Schools, hospitals, hostels" },
] as const;

const APPLICATION_TYPES = [
  { value: "new_building", label: "New building" },
  { value: "alteration", label: "Alteration" },
  { value: "deviation", label: "Deviation" },
] as const;

const ZONES = ["Residential", "Commercial", "Industrial", "Mixed use", "Institutional"];

const schema = z.object({
  name: z.string().trim().min(2, "Give the project a name."),
  clientName: z.string().trim().min(2, "Enter the client's name."),
  clientPhone: z.string().trim().max(40, "Phone numbers can be up to 40 characters."),
  surveyNo: z.string().trim().max(80, "Survey numbers can be up to 80 characters."),
  address: z.string().trim(),
  zone: z.string().min(1, "Choose a zone."),
  useType: z.enum(["residential", "commercial", "mixed", "institutional"]),
  applicationType: z.enum(["new_building", "alteration", "deviation"]),
  unitsCount: z.number().int("Use a whole number of units.").min(1, "At least one unit.").max(200, "Up to 200 units."),
  plotWidthMm: z.number().min(3000, "Plot width must be at least 3 m.").max(200000, "Plot width can be up to 200 m."),
  plotDepthMm: z.number().min(3000, "Plot depth must be at least 3 m.").max(200000, "Plot depth can be up to 200 m."),
  roadWidthMm: z.number().min(3000, "Road width must be at least 3 m.").max(60000, "Road width can be up to 60 m."),
  jurisdictionId: z.string().min(1, "Choose a jurisdiction."),
});

type FormValues = z.infer<typeof schema>;

const STEP_FIELDS: FieldPath<FormValues>[][] = [
  ["name", "clientName", "clientPhone", "surveyNo", "address", "zone"],
  ["useType", "applicationType", "unitsCount", "plotWidthMm", "plotDepthMm", "roadWidthMm"],
  ["jurisdictionId"],
];

type OrgCurrent = {
  org: { id: string; name: string; defaultJurisdictionId: string | null; timezone: string | null };
  role: string;
  jurisdictions: { id: string; name: string; state: string; authority: string }[];
};

type PackItem = {
  id: string;
  name: string;
  version: number;
  status: string;
  effectiveFrom: string;
  applicationType: string;
  jurisdiction: string;
  authority: string;
};

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 flex items-start gap-1 text-xs text-fail">
      <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden="true" /> {message}
    </p>
  );
}

function fieldId(name: string) {
  return `field-${name}`;
}

/** Millimetre-backed measurement input that renders in metres or feet. */
function MeasureField({
  control,
  name,
  label,
  hint,
  units,
}: {
  control: Control<FormValues>;
  name: "plotWidthMm" | "plotDepthMm" | "roadWidthMm";
  label: string;
  hint?: string;
  units: "metric" | "imperial";
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const id = fieldId(name);
        const errorId = `${id}-error`;
        return (
          <div>
            <Label htmlFor={id}>{label}</Label>
            <div className="relative mt-1.5">
              <Input
                id={id}
                inputMode="decimal"
                autoComplete="off"
                className="pr-12 font-mono tabular-nums"
                aria-invalid={fieldState.invalid}
                aria-describedby={cn(hint ? `${id}-hint` : "", fieldState.error ? errorId : "")}
                value={formatDisplay(field.value, units)}
                onChange={(event) => {
                  const raw = event.target.value.replace(/[^0-9.]/g, "");
                  const parsed = Number(raw);
                  field.onChange(raw.trim() === "" || !Number.isFinite(parsed) ? 0 : Math.round(units === "metric" ? parsed * 1000 : parsed * 304.8));
                }}
                onBlur={field.onBlur}
                name={field.name}
                ref={field.ref}
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-2">
                {units === "metric" ? "m" : "ft"}
              </span>
            </div>
            {hint && (
              <p id={`${id}-hint`} className="mt-1 text-xs text-ink-2">
                {hint}
              </p>
            )}
            <FieldError id={errorId} message={fieldState.error?.message} />
          </div>
        );
      }}
    />
  );
}

function formatDisplay(mm: number | undefined, units: "metric" | "imperial") {
  if (!mm) return "";
  return String(Number((units === "metric" ? mm / 1000 : mm / 304.8).toFixed(2)));
}

function ReviewRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line py-2 last:border-0">
      <dt className="text-sm text-ink-2">{label}</dt>
      <dd className="flex min-w-0 items-start gap-2 text-right text-sm text-ink">
        <span className="break-words">{value || "—"}</span>
        <button type="button" onClick={onEdit} className="text-xs text-primary hover:underline" aria-label={`Edit ${label}`}>
          Edit
        </button>
      </dd>
    </div>
  );
}

export default function NewProject() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can, me } = useAuth();
  const [step, setStep] = useState(1);
  const [units, setUnits] = useState<"metric" | "imperial">(me?.user?.unitPref === "imperial" ? "imperial" : "metric");

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: {
      name: "",
      clientName: "",
      clientPhone: "",
      surveyNo: "",
      address: "",
      zone: "Residential",
      useType: "residential",
      applicationType: "new_building",
      unitsCount: 1,
      plotWidthMm: 12000,
      plotDepthMm: 18000,
      roadWidthMm: 9000,
      jurisdictionId: "",
    },
  });

  const {
    control, register, handleSubmit, formState: { errors }, setError, getValues, setValue, trigger, watch,
  } = form;

  const values = useWatch({ control });
  const plotArea = Math.max(0, (values.plotWidthMm ?? 0) * (values.plotDepthMm ?? 0));

  const orgQuery = useQuery({
    queryKey: ["orgs", "current"],
    queryFn: () => api<OrgCurrent>("/orgs/current"),
    staleTime: 60_000,
  });

  const packsQuery = useQuery({
    queryKey: ["rule-packs"],
    queryFn: () => api<{ items: PackItem[] }>("/rule-packs"),
    staleTime: 60_000,
  });

  // Prefill the firm's default jurisdiction once it loads.
  useEffect(() => {
    const fallback = orgQuery.data?.org.defaultJurisdictionId;
    if (fallback && !getValues("jurisdictionId")) setValue("jurisdictionId", fallback);
  }, [orgQuery.data, getValues, setValue]);

  const jurisdictionId = watch("jurisdictionId");
  const jurisdiction = orgQuery.data?.jurisdictions.find((j) => j.id === jurisdictionId);
  const jurisdictionPacks = (packsQuery.data?.items ?? [])
    .filter((pack) => (jurisdiction ? pack.jurisdiction === jurisdiction.name : false))
    .sort((a, b) => new Date(b.effectiveFrom).getTime() - new Date(a.effectiveFrom).getTime());
  const pinnedPack = jurisdictionPacks.find((p) => p.status === "notified") ?? jurisdictionPacks[0];

  const createProject = useMutation({
    mutationFn: (input: FormValues) =>
      api<{ id: string; name: string }>("/projects", {
        method: "POST",
        body: {
          name: input.name.trim(),
          clientName: input.clientName.trim(),
          clientPhone: input.clientPhone.trim(),
          surveyNo: input.surveyNo.trim(),
          address: input.address.trim(),
          zone: input.zone,
          useType: input.useType,
          applicationType: input.applicationType,
          unitsCount: input.unitsCount,
          plotWidthMm: Math.round(input.plotWidthMm),
          plotDepthMm: Math.round(input.plotDepthMm),
          roadWidthMm: Math.round(input.roadWidthMm),
          jurisdictionId: input.jurisdictionId,
        },
      }),
  });

  const runFirstCheck = useMutation({
    mutationFn: (projectId: string) =>
      api<{ id: string; summary: Record<string, number> }>(`/projects/${projectId}/checks`, {
        method: "POST",
        body: {},
      }),
  });

  const pending = createProject.isPending || runFirstCheck.isPending;
  const canWrite = can("projects.write");

  const applyServerErrors = (error: unknown) => {
    if (error instanceof ApiRequestError) {
      let matched = false;
      if (error.fields) {
        for (const [key, message] of Object.entries(error.fields)) {
          if (key in schema.shape) {
            setError(key as FieldPath<FormValues>, { type: "server", message });
            matched = true;
          }
        }
      }
      toast.error(error.message);
      if (matched) {
        const firstStep = STEP_FIELDS.findIndex((fields) => fields.some((field) => error.fields?.[field]));
        if (firstStep >= 0) setStep(firstStep + 1);
      }
      return;
    }
    toast.error("The project could not be created. Try again.");
  };

  const create = async (mode: "draft" | "check") => {
    const valid = await trigger();
    if (!valid) {
      const firstStep = STEP_FIELDS.findIndex((fields) => fields.some((field) => form.getFieldState(field).invalid));
      if (firstStep >= 0) setStep(firstStep + 1);
      toast.error("Check the highlighted fields before saving.");
      return;
    }
    try {
      const project = await createProject.mutateAsync(getValues());
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      if (mode === "check") {
        try {
          const check = await runFirstCheck.mutateAsync(project.id);
          toast.success("First check complete", {
            description: `${check.summary?.fail ?? 0} failing, ${check.summary?.warning ?? 0} warning findings.`,
          });
          void queryClient.invalidateQueries({ queryKey: ["projects"] });
          void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
          navigate(`/app/checks/${check.id}`);
          return;
        } catch (error) {
          toast.error(error instanceof ApiRequestError ? `Project saved, but the check failed: ${error.message}` : "Project saved, but the check could not run.");
          navigate(`/app/projects/${project.id}`);
          return;
        }
      }
      toast.success(`${project.name} saved as a draft`);
      navigate(`/app/projects/${project.id}`);
    } catch (error) {
      applyServerErrors(error);
    }
  };

  const next = async () => {
    const fields = STEP_FIELDS[step - 1];
    const valid = await trigger(fields);
    if (valid) setStep((current) => Math.min(STEPS.length, current + 1));
  };

  const back = () => setStep((current) => Math.max(1, current - 1));

  return (
    <div>
      <PageHeader
        back="/app/projects"
        eyebrow="New project"
        title="Set up a project"
        description="Capture the client and plot details, choose the jurisdiction, then run a pre-check against the pinned rule pack."
      />

      <StepRail steps={STEPS} current={step} className="mb-6" />

      {!canWrite && (
        <div role="alert" className="mb-4 rounded-md border border-warn/30 bg-warn-wash px-3 py-2 text-sm text-ink">
          Your role can view projects but not create them. Ask a firm owner or architect for access.
        </div>
      )}

      <form
        onSubmit={handleSubmit(() => void create("draft"))}
        noValidate
        className="rounded-lg border border-line bg-surface"
      >
        <div className="p-4 sm:p-6">
          {step === 1 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor={fieldId("name")}>Project name</Label>
                <Input
                  id={fieldId("name")}
                  className="mt-1.5"
                  placeholder="e.g. Jayanagar G+2 residence"
                  autoComplete="off"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? `${fieldId("name")}-error` : undefined}
                  {...register("name")}
                />
                <FieldError id={`${fieldId("name")}-error`} message={errors.name?.message} />
              </div>

              <div>
                <Label htmlFor={fieldId("clientName")}>Client name</Label>
                <Input
                  id={fieldId("clientName")}
                  className="mt-1.5"
                  autoComplete="off"
                  aria-invalid={Boolean(errors.clientName)}
                  {...register("clientName")}
                />
                <FieldError id={`${fieldId("clientName")}-error`} message={errors.clientName?.message} />
              </div>

              <div>
                <Label htmlFor={fieldId("clientPhone")}>Client phone</Label>
                <Input
                  id={fieldId("clientPhone")}
                  className="mt-1.5 font-mono"
                  inputMode="tel"
                  placeholder="+91 98450 12345"
                  aria-invalid={Boolean(errors.clientPhone)}
                  {...register("clientPhone")}
                />
                <FieldError id={`${fieldId("clientPhone")}-error`} message={errors.clientPhone?.message} />
                <p className="mt-1 text-xs text-ink-2">Masked everywhere except project settings.</p>
              </div>

              <div>
                <Label htmlFor={fieldId("surveyNo")}>Survey / khata number</Label>
                <Input
                  id={fieldId("surveyNo")}
                  className="mt-1.5 font-mono"
                  placeholder="Sy. No. 234/2"
                  aria-invalid={Boolean(errors.surveyNo)}
                  {...register("surveyNo")}
                />
                <FieldError id={`${fieldId("surveyNo")}-error`} message={errors.surveyNo?.message} />
              </div>

              <div>
                <Label htmlFor={fieldId("zone")}>Zone</Label>
                <Controller
                  control={control}
                  name="zone"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id={fieldId("zone")} className="mt-1.5 w-full" aria-label="Zone">
                        <SelectValue placeholder="Choose a zone" />
                      </SelectTrigger>
                      <SelectContent>
                        {ZONES.map((zone) => (
                          <SelectItem key={zone} value={zone}>
                            {zone}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError id={`${fieldId("zone")}-error`} message={errors.zone?.message} />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor={fieldId("address")}>Site address</Label>
                <Textarea
                  id={fieldId("address")}
                  className="mt-1.5 min-h-20"
                  placeholder="Door no., street, locality, city and PIN"
                  {...register("address")}
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="space-y-5">
                <fieldset>
                  <legend className="text-sm font-medium text-ink">Use type</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {USE_TYPES.map((option) => {
                      const selected = values.useType === option.value;
                      return (
                        <label
                          key={option.value}
                          className={cn(
                            "flex cursor-pointer items-start gap-2 rounded-md border p-2.5 text-sm transition-colors",
                            selected ? "border-primary bg-primary-wash text-ink" : "border-line bg-surface hover:bg-surface-2",
                          )}
                        >
                          <input type="radio" value={option.value} className="mt-1 accent-[var(--primary)]" {...register("useType")} />
                          <span className="min-w-0">
                            <span className="block font-medium">{option.label}</span>
                            <span className="block text-[11px] leading-snug text-ink-2">{option.hint}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor={fieldId("applicationType")}>Application type</Label>
                    <Controller
                      control={control}
                      name="applicationType"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger id={fieldId("applicationType")} className="mt-1.5 w-full" aria-label="Application type">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {APPLICATION_TYPES.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                  <div>
                    <Label htmlFor={fieldId("unitsCount")}>Dwelling units</Label>
                    <Input
                      id={fieldId("unitsCount")}
                      type="number"
                      min={1}
                      max={200}
                      step={1}
                      className="mt-1.5 font-mono"
                      aria-invalid={Boolean(errors.unitsCount)}
                      {...register("unitsCount", { valueAsNumber: true })}
                    />
                    <FieldError id={`${fieldId("unitsCount")}-error`} message={errors.unitsCount?.message} />
                  </div>
                </div>

                <div className="rounded-md border border-line p-3">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-ink-2">
                      <Ruler className="size-3.5" aria-hidden="true" /> Dimensions
                    </span>
                    <div className="inline-flex rounded-md border border-line p-0.5" role="group" aria-label="Measurement units">
                      {(["metric", "imperial"] as const).map((unit) => (
                        <button
                          key={unit}
                          type="button"
                          onClick={() => setUnits(unit)}
                          aria-pressed={units === unit}
                          className={cn(
                            "rounded px-2.5 py-1 text-xs font-medium transition-colors",
                            units === unit ? "bg-primary text-white" : "text-ink-2 hover:text-ink",
                          )}
                        >
                          {unit === "metric" ? "Metres" : "Feet"}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <MeasureField control={control} name="plotWidthMm" label="Plot width" units={units} />
                    <MeasureField control={control} name="plotDepthMm" label="Plot depth" units={units} />
                    <MeasureField
                      control={control}
                      name="roadWidthMm"
                      label="Road width"
                      units={units}
                      hint="Width of the abutting road."
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-t border-line pt-3">
                    <span className="text-xs text-ink-2">Computed plot area</span>
                    <span className="font-mono text-sm tabular-nums text-ink">{plotArea ? formatAreaBoth(plotArea) : "—"}</span>
                  </div>
                </div>
              </div>

              <aside className="rounded-md border border-line bg-paper p-3">
                <PlotSketch
                  widthM={(values.plotWidthMm ?? 0) / 1000}
                  depthM={(values.plotDepthMm ?? 0) / 1000}
                  roadM={(values.roadWidthMm ?? 0) / 1000}
                />
                <p className="mt-2 text-[11px] leading-snug text-ink-2">
                  Setbacks, coverage and height are checked by the rule pack once drawings or plan values are added.
                </p>
              </aside>
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div>
                <Label htmlFor={fieldId("jurisdictionId")}>Jurisdiction</Label>
                {orgQuery.isLoading ? (
                  <div className="mt-1.5 flex items-center gap-2 text-sm text-ink-2">
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading jurisdictions…
                  </div>
                ) : orgQuery.isError ? (
                  <div role="alert" className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-fail">
                    Jurisdictions could not be loaded.
                    <Button type="button" size="sm" variant="outline" onClick={() => void orgQuery.refetch()}>
                      Try again
                    </Button>
                  </div>
                ) : (
                  <Controller
                    control={control}
                    name="jurisdictionId"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id={fieldId("jurisdictionId")} className="mt-1.5 w-full" aria-label="Jurisdiction">
                          <SelectValue placeholder="Choose a jurisdiction" />
                        </SelectTrigger>
                        <SelectContent>
                          {(orgQuery.data?.jurisdictions ?? []).map((j) => (
                            <SelectItem key={j.id} value={j.id}>
                              {j.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                )}
                <FieldError id={`${fieldId("jurisdictionId")}-error`} message={errors.jurisdictionId?.message} />

                <div className="mt-5">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-medium text-ink">Rule pack</span>
                    <span className="text-[11px] text-ink-2">{jurisdiction ? jurisdiction.authority : "Choose a jurisdiction"}</span>
                  </div>
                  {packsQuery.isLoading ? (
                    <p className="text-sm text-ink-2">Loading rule packs…</p>
                  ) : packsQuery.isError ? (
                    <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-fail">
                      Rule packs could not be loaded.
                      <Button type="button" size="sm" variant="outline" onClick={() => void packsQuery.refetch()}>
                        Try again
                      </Button>
                    </div>
                  ) : jurisdictionPacks.length === 0 ? (
                    <p className="rounded-md border border-dashed border-line px-3 py-4 text-sm text-ink-2">
                      No rule pack is published for this jurisdiction yet. You can still save the project; a pack can be pinned later.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {jurisdictionPacks.map((pack) => {
                        const recommended = pinnedPack?.id === pack.id;
                        return (
                          <li
                            key={pack.id}
                            className={cn(
                              "flex items-start gap-2 rounded-md border p-2.5",
                              recommended ? "border-primary bg-primary-wash" : "border-line bg-surface",
                            )}
                          >
                            <CheckCircle2
                              className={cn("mt-0.5 size-4 shrink-0", recommended ? "text-primary" : "text-ink-2")}
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-medium text-ink">Version {pack.version}</span>
                                <PackBadge status={pack.status} version={pack.version} />
                                {recommended && <span className="pill pill-info text-[11px]">Will be pinned</span>}
                              </div>
                              <div className="mt-0.5 text-[11px] text-ink-2">
                                Effective {new Date(pack.effectiveFrom).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} ·{" "}
                                {pack.applicationType.replace(/_/g, " ")}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <p className="mt-2 text-[11px] leading-snug text-ink-2">
                    The latest pack for the chosen jurisdiction is pinned when the project is created. You can move to a newer version later.
                  </p>
                  {pinnedPack?.status === "sample" && (
                    <div className="mt-2">
                      <SampleBanner>This is a sample rule pack. Verify values against the notified bye-laws before relying on them.</SampleBanner>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h2 className="mb-1 text-sm font-semibold uppercase tracking-wider text-ink-2">Review</h2>
                <dl className="rounded-md border border-line px-3">
                  <ReviewRow label="Project" value={getValues("name")} onEdit={() => setStep(1)} />
                  <ReviewRow label="Client" value={getValues("clientName")} onEdit={() => setStep(1)} />
                  <ReviewRow label="Survey / khata" value={getValues("surveyNo")} onEdit={() => setStep(1)} />
                  <ReviewRow label="Zone" value={getValues("zone")} onEdit={() => setStep(1)} />
                  <ReviewRow
                    label="Use type"
                    value={USE_TYPES.find((u) => u.value === values.useType)?.label ?? ""}
                    onEdit={() => setStep(2)}
                  />
                  <ReviewRow
                    label="Application"
                    value={APPLICATION_TYPES.find((a) => a.value === values.applicationType)?.label ?? ""}
                    onEdit={() => setStep(2)}
                  />
                  <ReviewRow
                    label="Plot"
                    value={`${(values.plotWidthMm ?? 0) / 1000} × ${(values.plotDepthMm ?? 0) / 1000} m · ${plotArea ? formatAreaBoth(plotArea) : "—"}`}
                    onEdit={() => setStep(2)}
                  />
                  <ReviewRow label="Road width" value={`${(values.roadWidthMm ?? 0) / 1000} m`} onEdit={() => setStep(2)} />
                  <ReviewRow label="Dwelling units" value={String(values.unitsCount ?? "")} onEdit={() => setStep(2)} />
                  <ReviewRow label="Jurisdiction" value={jurisdiction?.name ?? ""} onEdit={() => setStep(3)} />
                </dl>
                <p className="mt-3 text-[11px] leading-snug text-ink-2">{PRECHECK_DISCLAIMER}</p>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-line p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={back} disabled={step === 1 || pending}>
              <ArrowLeft className="size-4" /> Back
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => void create("draft")}
              disabled={pending || !canWrite}
              title={!canWrite ? "Your role cannot create projects." : "Creates the project as a draft and opens it."}
            >
              {createProject.isPending && !runFirstCheck.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Save as draft
            </Button>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {step < STEPS.length ? (
              <Button type="button" onClick={() => void next()} disabled={pending}>
                Continue <ArrowRight className="size-4" />
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void create("draft")}
                  disabled={pending || !canWrite}
                  title={!canWrite ? "Your role cannot create projects." : undefined}
                >
                  Create without check
                </Button>
                <Button
                  type="button"
                  onClick={() => void create("check")}
                  disabled={pending || !canWrite}
                  title={!canWrite ? "Your role cannot create projects." : "Creates the project and runs the first pre-check."}
                >
                  {runFirstCheck.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                  Create &amp; run first check
                </Button>
              </>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
