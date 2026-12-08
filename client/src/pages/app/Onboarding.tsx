import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, ArrowRight, Building2, CheckCircle2, FolderPlus, Loader2, Ruler, Sparkles, UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { api, ApiRequestError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/product/common";
import { StepRail } from "@/components/projects/parts";
import { CelebrationScene } from "@/components/projects/CelebrationScene";
import { APP_NAME, APP_TAGLINE } from "@shared/constants";

const STEPS = ["Welcome", "Workspace", "First project", "Finish"];

type OrgCurrent = {
  org: { id: string; name: string; defaultJurisdictionId: string | null; timezone: string | null };
  role: string;
  jurisdictions: { id: string; name: string; state: string; authority: string }[];
  memberCount: number;
};

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 text-ink">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <rect x="1.5" y="1.5" width="23" height="23" rx="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M6 19V9l7-4 7 4v10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M13 19v-5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <span className="text-[15px] font-semibold tracking-tight">{APP_NAME}</span>
    </Link>
  );
}

function Feature({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-paper text-primary">
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-sm font-medium text-ink">{title}</div>
        <p className="mt-0.5 text-xs leading-snug text-ink-2">{children}</p>
      </div>
    </div>
  );
}

export default function Onboarding() {
  const { me, can, refetch } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [jurisdictionId, setJurisdictionId] = useState("");
  const [units, setUnits] = useState<"metric" | "imperial">("metric");

  const orgQuery = useQuery({
    queryKey: ["orgs", "current"],
    queryFn: () => api<OrgCurrent>("/orgs/current"),
    enabled: Boolean(me?.org),
    staleTime: 30_000,
  });

  const projectsQuery = useQuery({
    queryKey: ["projects", "onboarding"],
    queryFn: () => api<{ items: { id: string }[]; nextCursor: string | null }>("/projects?limit=1"),
    enabled: Boolean(me?.org),
  });

  const hasProjects = (projectsQuery.data?.items.length ?? 0) > 0;

  useEffect(() => {
    if (orgQuery.data && !name) setName(orgQuery.data.org.name);
    if (orgQuery.data?.org.defaultJurisdictionId && !jurisdictionId) {
      setJurisdictionId(orgQuery.data.org.defaultJurisdictionId);
    }
  }, [orgQuery.data, name, jurisdictionId]);

  useEffect(() => {
    if (me?.user?.unitPref) setUnits(me.user.unitPref);
  }, [me?.user?.unitPref]);

  const canManage = can("settings.manage");

  const saveWorkspace = useMutation({
    mutationFn: async () => {
      const calls: Promise<unknown>[] = [];
      if (canManage) {
        calls.push(
          api("/orgs/current", {
            method: "PATCH",
            body: {
              name: name.trim(),
              ...(jurisdictionId ? { defaultJurisdictionId: jurisdictionId } : {}),
            },
          }),
        );
      }
      if (me?.user?.unitPref !== units) {
        calls.push(api("/auth/preferences", { method: "PATCH", body: { unitPref: units } }));
      }
      await Promise.all(calls);
    },
    onSuccess: () => {
      toast.success("Workspace updated");
      refetch();
      void queryClient.invalidateQueries({ queryKey: ["orgs"] });
      setStep(3);
    },
    onError: (error) => {
      toast.error(error instanceof ApiRequestError ? error.message : "The workspace could not be updated.");
    },
  });

  const demoReset = useMutation({
    mutationFn: () => api("/orgs/current/reset-demo", { method: "POST" }),
    onSuccess: () => {
      toast.success("Demo data loaded");
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["orgs"] });
      setStep(4);
    },
    onError: (error) => {
      toast.error(error instanceof ApiRequestError ? error.message : "Demo data could not be loaded.");
    },
  });

  const orgIsDemo = Boolean((me?.org as { isDemo?: boolean } | null)?.isDemo);
  const demoAllowed = Boolean(me?.demoMode) && orgIsDemo && can("data.reset");
  const demoTitle = !me?.demoMode
    ? "Demo mode is disabled for this installation."
    : !orgIsDemo
      ? "Demo data is only available in demo workspaces."
      : !can("data.reset")
        ? "Only a firm owner can load demo data."
        : "Loads sample projects, checks and documents into this demo workspace.";

  const firstName = me?.user?.name?.split(" ")[0] ?? "there";
  const orgName = orgQuery.data?.org.name ?? me?.org?.name ?? "your workspace";

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-4">
          <Logo />
          <Link to="/app" className="text-xs text-ink-2 hover:text-ink hover:underline">
            Skip for now
          </Link>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-10">
        <div className="mb-6">
          <div className="label-mono mb-1 text-[11px] uppercase tracking-[0.14em] text-ink-2">
            {APP_TAGLINE}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">
            {step === 1
              ? `Welcome, ${firstName}`
              : step === 2
                ? "Set up your workspace"
                : step === 3
                  ? "Add your first project"
                  : "You are ready to pre-check"}
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            {step === 1
              ? "Four short steps and your firm can start checking building plans against Karnataka's notified bye-laws."
              : step === 2
                ? "Confirm the firm details we will use on every report."
                : step === 3
                  ? "Bring in a project of your own, or look around with sample data."
                  : "Open the dashboard or jump straight into a new project."}
          </p>
        </div>

        <StepRail steps={STEPS} current={step} className="mb-6" />

        {hasProjects && step < 4 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-surface px-3 py-2 text-xs">
            <span className="text-ink-2">This workspace already has projects.</span>
            <Button size="sm" variant="outline" onClick={() => navigate("/app")}>
              Skip to dashboard
            </Button>
          </div>
        )}

        {!me?.org ? (
          <section className="rounded-lg border border-line bg-surface p-6 text-center">
            <Building2 className="mx-auto size-8 text-ink-2" aria-hidden="true" />
            <h2 className="mt-3 text-base font-medium">No workspace linked yet</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-ink-2">
              Your account is not a member of a firm yet. Ask an owner for an invitation, then come back here.
            </p>
            <Button asChild className="mt-4">
              <Link to="/app">Continue to the app</Link>
            </Button>
          </section>
        ) : (
          <section className="rounded-lg border border-line bg-surface p-4 sm:p-6">
            {step === 1 && (
              <div className="space-y-5">
                <div className="space-y-4">
                  <Feature icon={<Ruler className="size-4" />} title="Pre-check against the notified pack">
                    Setbacks, coverage, height, parking and rainwater rules are evaluated against the pinned rule
                    pack version, with the clause reference for every finding.
                  </Feature>
                  <Feature icon={<UploadCloud className="size-4" />} title="Read your DXF drawings">
                    Upload a DXF or enter plan values by hand. Extracted geometry is kept per revision so you can
                    compare issues.
                  </Feature>
                  <Feature icon={<CheckCircle2 className="size-4" />} title="Share a clear report">
                    Generate a report for the client and the authority that shows exactly what passed and what still
                    needs fixing.
                  </Feature>
                </div>
                <div className="rounded-md border border-dashed border-line bg-paper px-3 py-2 text-xs text-ink-2">
                  Anumati is a pre-check, not an approval. The authority's decision is always final.
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-4">
                  <Button variant="ghost" onClick={() => navigate("/app")}>
                    Skip for now
                  </Button>
                  <Button onClick={() => setStep(2)}>
                    Get started <ArrowRight className="size-4" />
                  </Button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                {orgQuery.isLoading ? (
                  <div className="space-y-3" aria-busy="true" aria-label="Loading workspace">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-10 w-40" />
                  </div>
                ) : orgQuery.isError ? (
                  <ErrorState error={orgQuery.error} onRetry={() => void orgQuery.refetch()} />
                ) : (
                  <>
                    {!canManage && (
                      <p className="rounded-md border border-line bg-paper px-3 py-2 text-xs text-ink-2">
                        Only a firm owner can change these details. You can review them and continue.
                      </p>
                    )}
                    <div>
                      <Label htmlFor="org-name">Firm name</Label>
                      <Input
                        id="org-name"
                        className="mt-1.5"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        disabled={!canManage}
                        autoComplete="organization"
                      />
                      <p className="mt-1 text-xs text-ink-2">Shown on reports and shared links.</p>
                    </div>
                    <div>
                      <Label htmlFor="org-jurisdiction">Default jurisdiction</Label>
                      <Select value={jurisdictionId} onValueChange={setJurisdictionId} disabled={!canManage}>
                        <SelectTrigger id="org-jurisdiction" className="mt-1.5 w-full" aria-label="Default jurisdiction">
                          <SelectValue placeholder="Choose a jurisdiction" />
                        </SelectTrigger>
                        <SelectContent>
                          {(orgQuery.data?.jurisdictions ?? []).map((j) => (
                            <SelectItem key={j.id} value={j.id}>
                              {j.name} · {j.authority}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="mt-1 text-xs text-ink-2">New projects start with this authority's rule pack.</p>
                    </div>
                    <fieldset>
                      <legend className="text-sm font-medium">Units</legend>
                      <div className="mt-1.5 inline-flex rounded-md border border-line p-0.5" role="group" aria-label="Preferred units">
                        {(["metric", "imperial"] as const).map((unit) => (
                          <button
                            key={unit}
                            type="button"
                            aria-pressed={units === unit}
                            onClick={() => setUnits(unit)}
                            className={cn(
                              "rounded px-3 py-1.5 text-xs font-medium transition-colors",
                              units === unit ? "bg-primary text-white" : "text-ink-2 hover:text-ink",
                            )}
                          >
                            {unit === "metric" ? "Metric (m, m²)" : "Imperial (ft, sq ft)"}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1 text-xs text-ink-2">
                        {orgQuery.data ? `${orgQuery.data.memberCount} member${orgQuery.data.memberCount === 1 ? "" : "s"} · ${orgQuery.data.org.timezone ?? "Asia/Kolkata"}` : ""}
                      </p>
                    </fieldset>
                  </>
                )}
                <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-4">
                  <Button variant="outline" onClick={() => setStep(1)}>
                    <ArrowLeft className="size-4" /> Back
                  </Button>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="ghost" onClick={() => setStep(3)}>
                      Skip for now
                    </Button>
                    <Button
                      onClick={() => (canManage || me?.user?.unitPref !== units ? saveWorkspace.mutate() : setStep(3))}
                      disabled={saveWorkspace.isPending || (canManage && name.trim().length < 2)}
                      title={canManage && name.trim().length < 2 ? "Enter your firm's name to continue." : undefined}
                    >
                      {saveWorkspace.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                      Save &amp; continue <ArrowRight className="size-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col rounded-md border border-line p-4">
                    <FolderPlus className="size-5 text-primary" aria-hidden="true" />
                    <h2 className="mt-2 text-sm font-medium">Add your first project</h2>
                    <p className="mt-1 flex-1 text-xs leading-snug text-ink-2">
                      Enter the plot and road dimensions, choose the rule pack, and run the first pre-check.
                    </p>
                    <Button asChild className="mt-3 w-full">
                      <Link to="/app/projects/new">Create a project</Link>
                    </Button>
                  </div>
                  <div className="flex flex-col rounded-md border border-line p-4">
                    <Sparkles className="size-5 text-warn" aria-hidden="true" />
                    <h2 className="mt-2 text-sm font-medium">Explore demo data</h2>
                    <p className="mt-1 flex-1 text-xs leading-snug text-ink-2">
                      Load sample projects with drawings, checks and reports to see how a pre-check reads end to end.
                    </p>
                    <Button
                      variant="outline"
                      className="mt-3 w-full"
                      onClick={() => demoReset.mutate()}
                      disabled={!demoAllowed || demoReset.isPending}
                      title={demoTitle}
                    >
                      {demoReset.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                      Load demo data
                    </Button>
                  </div>
                </div>
                {hasProjects && (
                  <p className="text-xs text-ink-2">
                    {projectsQuery.data?.nextCursor
                      ? "This workspace already has projects."
                      : `This workspace already has ${projectsQuery.data?.items.length ?? 0} project${(projectsQuery.data?.items.length ?? 0) === 1 ? "" : "s"}.`}
                  </p>
                )}
                <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-4">
                  <Button variant="outline" onClick={() => setStep(2)}>
                    <ArrowLeft className="size-4" /> Back
                  </Button>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="ghost" onClick={() => navigate("/app")}>
                      Skip for now
                    </Button>
                    <Button onClick={() => setStep(4)}>
                      Continue <ArrowRight className="size-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <CelebrationScene />
                <div className="text-center">
                  <h2 className="text-base font-medium">Welcome aboard, {orgName}</h2>
                  <p className="mx-auto mt-1 max-w-md text-sm text-ink-2">
                    Your workspace is set up. Every project you add can be pre-checked against the pinned rule pack
                    before it goes to the authority.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 border-t border-line pt-4">
                  <Button asChild>
                    <Link to="/app">Go to dashboard</Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link to="/app/projects/new">Create a project</Link>
                  </Button>
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
