import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Loader2, MoreHorizontal, Pencil, Play, Trash2 } from "lucide-react";
import { PRECHECK_DISCLAIMER, SAMPLE_BANNER } from "@shared/constants";
import { api, qk } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, PackBadge, SampleBanner, StatusPill } from "@/components/product/common";
import { ProjectProvider, useProject, useRunCheck } from "@/components/project/useProject";
import type { ProjectDetail } from "@/components/project/types";

const TABS = [
  { to: "", label: "Overview", end: true },
  { to: "drawings", label: "Drawings" },
  { to: "plan-data", label: "Plan data" },
  { to: "checks", label: "Checks" },
  { to: "envelope", label: "Envelope" },
  { to: "documents", label: "Documents" },
  { to: "revisions", label: "Revisions" },
  { to: "submission", label: "Submission" },
  { to: "deviation", label: "Deviation" },
  { to: "activity", label: "Activity" },
];

export default function ProjectLayout() {
  const { projectId } = useParams<{ projectId: string }>();
  if (!projectId) return null;
  return (
    <ProjectProvider projectId={projectId}>
      <ProjectWorkspace projectId={projectId} />
    </ProjectProvider>
  );
}

function ProjectWorkspace({ projectId }: { projectId: string }) {
  const { project, isLoading, error, refetch } = useProject();
  const { can } = useAuth();
  const runCheck = useRunCheck(projectId);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (isLoading && !project) return <WorkspaceSkeleton />;

  if (error && !project) {
    return (
      <div className="space-y-4">
        <Link to="/app/projects" className="inline-flex items-center gap-1 text-xs text-ink-2 hover:text-ink">
          <ArrowLeft className="size-3.5" /> Projects
        </Link>
        <ErrorState error={error} onRetry={refetch} />
      </div>
    );
  }

  if (!project) return <WorkspaceSkeleton />;

  const latestRevision = project.latestRevision;
  const canRun = can("checks.run");
  const runTitle = !canRun
    ? "You need the checks.run permission to run a check."
    : !latestRevision
      ? "Upload a drawing to create a revision before running a check."
      : `Run the pre-check on revision R${latestRevision.number}`;

  return (
    <div>
      <div className="sticky top-14 z-10 -mx-3 border-b border-line bg-paper/95 px-3 backdrop-blur sm:-mx-5 sm:px-5 lg:-mx-8 lg:px-8">
        <div className="flex flex-col gap-3 pb-3 pt-2 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <Link to="/app/projects" className="inline-flex items-center gap-1 text-xs text-ink-2 hover:text-ink">
              <ArrowLeft className="size-3.5" /> All projects
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <h1 className="min-w-0 break-words text-xl font-semibold tracking-tight text-ink sm:text-2xl">{project.name}</h1>
              <StatusPill status={project.status} />
              <PackBadge status={project.pack.status} version={project.pack.version} />
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-ink-2">
              <span className="font-medium text-ink">{project.clientName}</span>
              {project.clientPhone && <span className="label-mono text-xs">{project.clientPhone}</span>}
              {project.surveyNo && <span>· Sy. No. {project.surveyNo}</span>}
            </p>
            {project.address && <p className="mt-0.5 max-w-2xl truncate text-xs text-ink-2">{project.address}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => latestRevision && runCheck.mutate(latestRevision.id)}
              disabled={!latestRevision || !canRun || runCheck.isPending}
              title={runTitle}
            >
              {runCheck.isPending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
              {runCheck.isPending ? "Running check" : "Run check"}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Project actions">
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel className="label-mono text-[10px] uppercase tracking-wider text-ink-2">Project</DropdownMenuLabel>
                <DropdownMenuItem disabled={!can("projects.write")} onClick={() => setEditOpen(true)}>
                  <Pencil className="size-4" /> Edit project
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={!can("projects.write")}
                  className="text-fail focus:text-fail"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="size-4" /> Delete project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <nav className="-mb-px flex gap-0.5 overflow-x-auto scroll-thin" aria-label="Project sections">
          {TABS.map((tab) => {
            const target = tab.to ? `/app/projects/${projectId}/${tab.to}` : `/app/projects/${projectId}`;
            return (
              <NavLink
                key={tab.label}
                to={target}
                end={tab.end}
                className={({ isActive }) =>
                  cn(
                    "shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition-colors",
                    isActive
                      ? "border-primary font-medium text-ink"
                      : "border-transparent text-ink-2 hover:border-line hover:text-ink",
                  )
                }
              >
                {tab.label}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="py-5">
        <Outlet />
      </div>

      <footer className="mt-6 space-y-3 border-t border-line pt-4">
        {project.pack.status === "sample" && <SampleBanner>{SAMPLE_BANNER}</SampleBanner>}
        <p className="max-w-4xl text-[11px] leading-relaxed text-ink-2">{PRECHECK_DISCLAIMER}</p>
      </footer>

      <EditProjectDialog project={project} open={editOpen} onOpenChange={setEditOpen} />
      <DeleteProjectDialog project={project} open={deleteOpen} onOpenChange={setDeleteOpen} />
    </div>
  );
}

function WorkspaceSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading project">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-8 w-80 max-w-full" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <div className="flex gap-2 pt-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-20" />
        ))}
      </div>
      <div className="grid gap-3 pt-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    </div>
  );
}

type EditForm = {
  name: string;
  clientName: string;
  address: string;
  surveyNo: string;
  roadWidthM: string;
  plotWidthM: string;
  plotDepthM: string;
  useType: string;
  unitsCount: string;
};

function toForm(project: ProjectDetail): EditForm {
  return {
    name: project.name,
    clientName: project.clientName,
    address: project.address ?? "",
    surveyNo: project.surveyNo ?? "",
    roadWidthM: String(Number((project.roadWidthMm / 1000).toFixed(2))),
    plotWidthM: project.plotShape?.width_mm ? String(Number((project.plotShape.width_mm / 1000).toFixed(2))) : "",
    plotDepthM: project.plotShape?.depth_mm ? String(Number((project.plotShape.depth_mm / 1000).toFixed(2))) : "",
    useType: project.useType,
    unitsCount: String(project.unitsCount),
  };
}

function EditProjectDialog({ project, open, onOpenChange }: { project: ProjectDetail; open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<EditForm>(() => toForm(project));
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setForm(toForm(project));
      setErrors({});
    }
  }, [open, project]);

  const mutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => api(`/projects/${project.id}`, { method: "PATCH", body }),
    onSuccess: () => {
      toast.success("Project updated");
      void queryClient.invalidateQueries({ queryKey: qk.project(project.id) });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      onOpenChange(false);
    },
    onError: (error: Error) => toast.error("Could not update the project", { description: error.message }),
  });

  const set = (key: keyof EditForm, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const submit = () => {
    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next.name = "Give the project a name of at least 2 characters.";
    if (form.clientName.trim().length < 2) next.clientName = "Enter the client's name.";
    const road = Number(form.roadWidthM);
    if (!form.roadWidthM || Number.isNaN(road) || road < 3) next.roadWidthM = "Road width must be at least 3 m.";
    const width = Number(form.plotWidthM);
    const depth = Number(form.plotDepthM);
    if ((form.plotWidthM || form.plotDepthM) && (Number.isNaN(width) || Number.isNaN(depth) || width < 3 || depth < 3)) {
      next.plotWidthM = "Enter both plot dimensions, at least 3 m each.";
    }
    const units = Number(form.unitsCount);
    if (!Number.isInteger(units) || units < 1 || units > 200) next.unitsCount = "Units must be between 1 and 200.";
    setErrors(next);
    if (Object.keys(next).length) return;

    const body: Record<string, unknown> = {
      name: form.name.trim(),
      clientName: form.clientName.trim(),
      address: form.address.trim(),
      surveyNo: form.surveyNo.trim(),
      roadWidthMm: Math.round(road * 1000),
      useType: form.useType,
      unitsCount: units,
    };
    if (form.plotWidthM && form.plotDepthM) {
      body.plotWidthMm = Math.round(width * 1000);
      body.plotDepthMm = Math.round(depth * 1000);
    }
    mutation.mutate(body);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit project</DialogTitle>
          <DialogDescription>Changes are logged in the project activity. Client phone numbers are masked when displayed.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Field label="Project name" htmlFor="edit-name" error={errors.name}>
            <Input id="edit-name" value={form.name} onChange={(e) => set("name", e.target.value)} autoComplete="off" />
          </Field>
          <Field label="Client name" htmlFor="edit-client" error={errors.clientName}>
            <Input id="edit-client" value={form.clientName} onChange={(e) => set("clientName", e.target.value)} autoComplete="off" />
          </Field>
          <Field label="Address" htmlFor="edit-address">
            <Input id="edit-address" value={form.address} onChange={(e) => set("address", e.target.value)} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Survey number" htmlFor="edit-survey">
              <Input id="edit-survey" value={form.surveyNo} onChange={(e) => set("surveyNo", e.target.value)} />
            </Field>
            <Field label="Road width (m)" htmlFor="edit-road" error={errors.roadWidthM}>
              <Input id="edit-road" type="number" min={3} step="0.5" value={form.roadWidthM} onChange={(e) => set("roadWidthM", e.target.value)} />
            </Field>
            <Field label="Plot width (m)" htmlFor="edit-width" error={errors.plotWidthM}>
              <Input id="edit-width" type="number" min={3} step="0.5" value={form.plotWidthM} onChange={(e) => set("plotWidthM", e.target.value)} />
            </Field>
            <Field label="Plot depth (m)" htmlFor="edit-depth">
              <Input id="edit-depth" type="number" min={3} step="0.5" value={form.plotDepthM} onChange={(e) => set("plotDepthM", e.target.value)} />
            </Field>
            <Field label="Use" htmlFor="edit-use">
              <Select value={form.useType} onValueChange={(v) => set("useType", v)}>
                <SelectTrigger id="edit-use" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="residential">Residential</SelectItem>
                  <SelectItem value="commercial">Commercial</SelectItem>
                  <SelectItem value="mixed">Mixed use</SelectItem>
                  <SelectItem value="institutional">Institutional</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Dwelling units" htmlFor="edit-units" error={errors.unitsCount}>
              <Input id="edit-units" type="number" min={1} max={200} step={1} value={form.unitsCount} onChange={(e) => set("unitsCount", e.target.value)} />
            </Field>
          </div>
          <p className="text-xs text-ink-2">Changing the plot size does not recompute measured values. Re-upload the DXF on the drawings tab to refresh them.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="size-4 animate-spin" />} Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteProjectDialog({ project, open, onOpenChange }: { project: ProjectDetail; open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState("");

  useEffect(() => {
    if (open) setConfirm("");
  }, [open]);

  const mutation = useMutation({
    mutationFn: () => api(`/projects/${project.id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Project deleted");
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: qk.project(project.id) });
      navigate("/app/projects");
    },
    onError: (error: Error) => toast.error("Could not delete the project", { description: error.message }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete this project?</DialogTitle>
          <DialogDescription>
            This hides the project, its checks and documents from the workspace. Type the project name to confirm.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="delete-confirm">Project name</Label>
          <Input id="delete-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder={project.name} autoComplete="off" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            variant="destructive"
            disabled={confirm.trim() !== project.name || mutation.isPending}
            title={confirm.trim() !== project.name ? "Type the project name exactly to enable deletion." : "Delete this project"}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending && <Loader2 className="size-4 animate-spin" />} Delete project
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, htmlFor, error, children }: { label: string; htmlFor: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && <p className="text-xs text-fail">{error}</p>}
    </div>
  );
}
