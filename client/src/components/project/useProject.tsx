import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, qk } from "@/lib/api";
import type { ProjectDetail } from "./types";

type ProjectContextValue = {
  project: ProjectDetail | undefined;
  isLoading: boolean;
  error: unknown;
  refetch: () => void;
};

const ProjectContext = createContext<ProjectContextValue | null>(null);

export function ProjectProvider({ projectId, children }: { projectId: string; children: ReactNode }) {
  const query = useQuery({
    queryKey: qk.project(projectId),
    queryFn: () => api<ProjectDetail>(`/projects/${projectId}`),
  });

  const value = useMemo<ProjectContextValue>(
    () => ({
      project: query.data,
      isLoading: query.isLoading,
      error: query.error,
      refetch: () => void query.refetch(),
    }),
    [query.data, query.isLoading, query.error, query.refetch],
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject(): ProjectContextValue {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error("useProject must be used inside ProjectProvider");
  return ctx;
}

export function useProjectId(): string {
  const { projectId } = useParams<{ projectId: string }>();
  return projectId ?? "";
}

export function useRunCheck(projectId: string) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (revisionId: string) =>
      api<{ id: string; durationMs: number; summary: Record<string, number>; projectStatus: string }>(`/projects/${projectId}/checks`, {
        method: "POST",
        body: { revisionId },
      }),
    onSuccess: (result) => {
      const fail = result.summary?.fail ?? 0;
      const warn = result.summary?.warning ?? 0;
      const needs = result.summary?.needs_info ?? 0;
      const message = `${fail} failing · ${warn} warnings · ${needs} needs info`;
      if (fail > 0) toast.warning("Check complete", { description: message });
      else toast.success("Check complete", { description: message });
      void queryClient.invalidateQueries({ queryKey: qk.project(projectId) });
      void queryClient.invalidateQueries({ queryKey: qk.projectTab(projectId, "checks") });
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
      navigate(`/app/checks/${result.id}`);
    },
    onError: (error: Error) => {
      toast.error("The check could not run", { description: error.message });
    },
  });
}

export type TeamMember = { id: string; userId: string; name: string; email: string; role: string };

export function useTeamMap(): Map<string, TeamMember> {
  const query = useQuery({
    queryKey: qk.team,
    queryFn: () => api<{ items: TeamMember[] }>("/team"),
    staleTime: 60_000,
  });
  return useMemo(() => new Map((query.data?.items ?? []).map((m) => [m.userId, m])), [query.data]);
}
