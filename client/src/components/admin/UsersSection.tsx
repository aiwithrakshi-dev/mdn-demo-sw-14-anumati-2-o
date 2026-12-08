import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Users } from "lucide-react";
import { api } from "@/lib/api";
import { formatDate, formatNumber } from "@/lib/format";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { LoadingBlock, ErrorState, EmptyState, KPI } from "@/components/product/common";
import { AdminCard, DataGapNote } from "./ui";
import type { AdminUser } from "./types";

export function UsersSection() {
  const query = useQuery({ queryKey: ["admin", "users"], queryFn: () => api<{ items: AdminUser[] }>("/admin/users") });
  const [search, setSearch] = useState("");
  const [adminsOnly, setAdminsOnly] = useState(false);

  if (query.isLoading) return <LoadingBlock rows={6} />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const items = query.data!.items;
  const term = search.trim().toLowerCase();
  const filtered = items.filter((user) => {
    if (adminsOnly && user.platformRole !== "admin") return false;
    if (!term) return true;
    return user.name.toLowerCase().includes(term) || user.email.toLowerCase().includes(term);
  });
  const demoAccounts = items.filter((user) => user.email.endsWith(".demo")).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KPI label="Accounts" value={formatNumber(items.length)} hint="All users" icon={<Users className="size-4" />} />
        <KPI label="Platform admins" value={formatNumber(items.filter((u) => u.platformRole === "admin").length)} hint="Can open this console" />
        <KPI label="Demo accounts" value={formatNumber(demoAccounts)} hint="Seeded demo logins" />
        <KPI label="Single-firm" value={formatNumber(items.filter((u) => u.memberships === 1).length)} hint="One membership" />
      </div>

      <AdminCard title="Users" description="Accounts across all firms. Platform admins can access this console.">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-2" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name or email"
              aria-label="Search users"
              className="pl-8"
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch id="admins-only" checked={adminsOnly} onCheckedChange={setAdminsOnly} />
            <Label htmlFor="admins-only" className="text-sm text-ink-2">
              Platform admins only
            </Label>
          </div>
          <span className="text-xs text-ink-2 sm:ml-auto">
            {filtered.length} of {items.length}
          </span>
        </div>

        {filtered.length === 0 ? (
          <EmptyState title="No users match" description="Clear the search or turn off the admin filter." icon={<Users className="size-5" />} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Name</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Email</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Platform role</th>
                  <th className="py-2 pr-3 text-right text-xs font-medium uppercase tracking-wider text-ink-2">Orgs</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Created</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Status</th>
                  <th className="py-2 text-right text-xs font-medium uppercase tracking-wider text-ink-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((user) => (
                  <tr key={user.id} className="border-b border-line/70 last:border-b-0">
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-ink">{user.name}</span>
                        {user.email.endsWith(".demo") && <span className="pill pill-info">Demo</span>}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[12px] text-ink-2">{user.email}</td>
                    <td className="py-2.5 pr-3">
                      <span className={user.platformRole === "admin" ? "pill pill-pass" : "pill pill-neutral"}>
                        {user.platformRole === "admin" ? "Platform admin" : "Member"}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{user.memberships}</td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-xs text-ink-2">{formatDate(user.createdAt)}</td>
                    <td className="py-2.5 pr-3 text-xs text-ink-2" title="Account status and last login are not returned by this API build">
                      Active (assumed)
                    </td>
                    <td className="py-2.5 text-right text-xs text-ink-2" title="Platform role changes are not supported by this API build">
                      Read-only
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-4">
          <DataGapNote>
            Last login, account status and firm membership detail are not returned by <span className="font-mono">/admin/users</span> in
            this build. Platform role changes and account suspension are not exposed either, so this table is read-only.
          </DataGapNote>
        </div>
      </AdminCard>
    </div>
  );
}
