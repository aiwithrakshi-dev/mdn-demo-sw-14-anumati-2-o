import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, setSelectedOrgId, getSelectedOrgId } from "./api";

export type Role = "owner" | "architect" | "drafter" | "reviewer";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  theme: "light" | "dark";
  unitPref: "metric" | "imperial";
  platformRole: "none" | "admin";
};

export type OrgSummary = { id: string; name: string; slug?: string; role: Role };

export type Me = {
  user: SessionUser | null;
  org: OrgSummary | null;
  orgs: OrgSummary[];
  role: Role | null;
  permissions: string[];
  isPlatformAdmin: boolean;
  demoMode: boolean;
};

type AuthState = {
  me: Me | undefined;
  loading: boolean;
  refetch: () => void;
  setOrg: (id: string) => void;
  can: (permission: string) => boolean;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [orgVersion, setOrgVersion] = useState(0);
  const query = useQuery({
    queryKey: ["auth", "me", orgVersion],
    queryFn: () => api<Me>("/auth/me"),
    staleTime: 30_000,
    retry: false,
  });

  useEffect(() => {
    const handler = () => {
      queryClient.invalidateQueries({ queryKey: ["auth"] });
    };
    window.addEventListener("anumati:unauthorized", handler);
    return () => window.removeEventListener("anumati:unauthorized", handler);
  }, [queryClient]);

  // Keep localStorage in sync with the server's chosen org.
  useEffect(() => {
    const me = query.data;
    if (me?.org && getSelectedOrgId() !== me.org.id) setSelectedOrgId(me.org.id);
    if (me?.user?.unitPref) window.localStorage.setItem("anumati.units", me.user.unitPref);
  }, [query.data]);

  const value = useMemo<AuthState>(
    () => ({
      me: query.data,
      loading: query.isLoading,
      refetch: () => void query.refetch(),
      setOrg: (id: string) => {
        setSelectedOrgId(id);
        setOrgVersion((v) => v + 1);
        queryClient.clear();
      },
      can: (permission: string) => Boolean(query.data?.permissions.includes(permission)),
    }),
    [query.data, query.isLoading, query.refetch, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function useMe(): Me | undefined {
  return useAuth().me;
}
