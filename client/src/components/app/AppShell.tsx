import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity, Bell, Building2, ChevronDown, FileStack, FolderKanban, LayoutDashboard, LogOut, Menu, Moon,
  Ruler, ScrollText, Search, ShieldCheck, Sun, X,
} from "lucide-react";
import { APP_NAME, SAMPLE_BANNER } from "@shared/constants";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { DeveloperCredit } from "@/components/DeveloperCredit";
import { useTheme } from "@/contexts/ThemeContext";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator, CommandShortcut,
} from "@/components/ui/command";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const NAV = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/projects", label: "Projects", icon: FolderKanban },
  { to: "/app/reports", label: "Reports", icon: FileStack },
  { to: "/app/rule-packs", label: "Rule packs", icon: ScrollText },
  { to: "/app/activity", label: "Activity", icon: Activity },
];

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <rect x="1.5" y="1.5" width="23" height="23" rx="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M6 19V9l7-4 7 4v10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M13 19v-5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <span className="text-[15px] font-semibold tracking-tight">{APP_NAME}</span>
    </Link>
  );
}

function OrgSwitcher() {
  const { me, setOrg } = useAuth();
  if (!me?.org) return null;
  const current = me.org;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex max-w-[150px] items-center gap-2 rounded-md border border-line bg-surface px-2 py-1.5 text-left text-sm hover:bg-surface-2 sm:max-w-[220px] sm:px-2.5"
          aria-label="Switch organisation"
        >
          <Building2 className="size-4 shrink-0 text-ink-2" />
          <span className="truncate">{current.name}</span>
          <ChevronDown className="size-3.5 shrink-0 text-ink-2" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel className="label-mono text-[10px] uppercase tracking-wider text-ink-2">Organisations</DropdownMenuLabel>
        {me.orgs.map((org) => (
          <DropdownMenuItem
            key={org.id}
            onClick={() => setOrg(org.id)}
            className={cn("flex items-center justify-between", org.id === current.id && "bg-surface-2")}
          >
            <span className="truncate">{org.name}</span>
            <span className="text-[11px] capitalize text-ink-2">{org.role}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api<{ items: { id: string; title: string; body: string; href: string | null; readAt: string | null }[]; unread: number }>("/notifications"),
    refetchInterval: 60_000,
  });
  const items = query.data?.items ?? [];
  const unread = query.data?.unread ?? 0;
  return (
    <div className="relative">
      <Button variant="ghost" size="icon" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} onClick={() => setOpen((v) => !v)}>
        <Bell className="size-4" />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-fail" />}
      </Button>
      {open && (
        <>
          <button className="fixed inset-0 z-30 cursor-default" aria-label="Close notifications" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-2 w-80 rounded-lg border border-line bg-surface p-2 shadow-lg">
            <div className="flex items-center justify-between px-2 py-1">
              <span className="text-sm font-medium">Notifications</span>
              <button
                className="text-xs text-primary hover:underline"
                onClick={async () => {
                  await api("/notifications/read-all", { method: "POST" });
                  void query.refetch();
                }}
              >
                Mark all read
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {items.length === 0 && <p className="px-2 py-6 text-center text-sm text-ink-2">You are all caught up.</p>}
              {items.slice(0, 8).map((n) => (
                <Link
                  key={n.id}
                  to={n.href ?? "/app"}
                  onClick={() => setOpen(false)}
                  className={cn("block rounded-md px-2 py-2 text-sm hover:bg-surface-2", !n.readAt && "font-medium")}
                >
                  <div className="text-ink">{n.title}</div>
                  <div className="mt-0.5 text-xs text-ink-2">{n.body}</div>
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function CommandMenu() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { me } = useAuth();
  const projects = useQuery({
    queryKey: ["command-projects"],
    queryFn: () => api<{ items: { id: string; name: string; clientName: string }[] }>("/projects?limit=8"),
    enabled: open,
    staleTime: 30_000,
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (path: string) => {
    setOpen(false);
    navigate(path);
  };

  return (
    <>
      <Button variant="ghost" size="icon" aria-label="Open command menu" onClick={() => setOpen(true)} className="hidden sm:inline-flex">
        <Search className="size-4" />
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Command menu" description="Jump to a page or project">
        <CommandInput placeholder="Search pages and projects…" />
        <CommandList>
          <CommandEmpty>No matches. Try a project name or page.</CommandEmpty>
          <CommandGroup heading="Pages">
            {NAV.map((item) => (
              <CommandItem key={item.to} value={`${item.label} ${item.to}`} onSelect={() => go(item.to)}>
                <item.icon className="mr-2 size-4" /> {item.label}
              </CommandItem>
            ))}
            <CommandItem value="New project" onSelect={() => go("/app/projects/new")}>
              <FolderKanban className="mr-2 size-4" /> New project
            </CommandItem>
            <CommandItem value="Design system" onSelect={() => go("/app/design-system")}>
              <ScrollText className="mr-2 size-4" /> Design system
            </CommandItem>
            {me?.isPlatformAdmin && (
              <CommandItem value="Platform admin" onSelect={() => go("/admin")}>
                <ShieldCheck className="mr-2 size-4" /> Platform admin
              </CommandItem>
            )}
          </CommandGroup>
          {(projects.data?.items.length ?? 0) > 0 && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Projects">
                {projects.data!.items.map((project) => (
                  <CommandItem key={project.id} value={`${project.name} ${project.clientName}`} onSelect={() => go(`/app/projects/${project.id}`)}>
                    <FolderKanban className="mr-2 size-4" />
                    <span className="truncate">{project.name}</span>
                    <span className="ml-2 truncate text-xs text-ink-2">{project.clientName}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
          <CommandSeparator />
          <CommandGroup heading="Shortcuts">
            <CommandItem disabled onSelect={() => undefined}>
              Open command menu <CommandShortcut>⌘K</CommandShortcut>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}

function UnitToggle() {
  const { me, refetch } = useAuth();
  const [saving, setSaving] = useState(false);
  const units = me?.user?.unitPref === "imperial" ? "imperial" : "metric";
  if (!me?.user) return null;
  const next = units === "metric" ? "imperial" : "metric";
  return (
    <Button
      variant="ghost"
      size="sm"
      className="gap-1.5 px-2"
      disabled={saving}
      aria-label={`Units: ${units === "metric" ? "metres" : "feet"}. Switch to ${next === "metric" ? "metres" : "feet"}.`}
      onClick={async () => {
        setSaving(true);
        try {
          await api("/auth/preferences", { method: "PATCH", body: { unitPref: next } });
          window.localStorage.setItem("anumati.units", next);
          await refetch();
          window.location.reload();
        } finally {
          setSaving(false);
        }
      }}
    >
      <Ruler className="size-4" />
      <span className="font-mono text-[11px] uppercase">{units === "metric" ? "m" : "ft"}</span>
    </Button>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { me, can } = useAuth();
  const location = useLocation();
  return (
    <nav className="flex h-full flex-col gap-1 p-3" aria-label="Main">
      <div className="mb-3 flex items-center justify-between px-2 pt-1">
        <Logo />
        {onNavigate && (
          <Button variant="ghost" size="icon-sm" onClick={onNavigate} aria-label="Close menu">
            <X className="size-4" />
          </Button>
        )}
      </div>
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink",
              (isActive || (item.to !== "/app" && location.pathname.startsWith(item.to))) && "bg-surface-2 font-medium text-ink",
            )
          }
        >
          <item.icon className="size-4" />
          {item.label}
        </NavLink>
      ))}
      <div className="mt-auto space-y-1 border-t border-line pt-2">
        {me?.isPlatformAdmin && (
          <NavLink
            to="/admin"
            onClick={onNavigate}
            className={({ isActive }) =>
              cn("flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink-2 hover:bg-surface-2 hover:text-ink", isActive && "bg-surface-2 text-ink")
            }
          >
            <ShieldCheck className="size-4" /> Admin console
          </NavLink>
        )}
        <NavLink
          to="/app/settings"
          onClick={onNavigate}
          className={({ isActive }) =>
            cn("flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink-2 hover:bg-surface-2 hover:text-ink", isActive && "bg-surface-2 text-ink")
          }
        >
          <Building2 className="size-4" /> Settings
        </NavLink>
        {can("reports.approve") && (
          <div className="rounded-md bg-surface-2 px-2.5 py-2 text-[11px] leading-snug text-ink-2">
            {SAMPLE_BANNER}
          </div>
        )}
      </div>
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { me } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [navigate]);

  if (!me) return null;

  return (
    <div className="flex min-h-dvh bg-paper text-ink">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r border-line bg-surface lg:block">
        <Sidebar />
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-black/30" aria-label="Close menu" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-line bg-surface shadow-xl">
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-1.5 border-b border-line bg-paper/90 px-2 backdrop-blur sm:gap-2 sm:px-5">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
            <Menu className="size-5" />
          </Button>
          <OrgSwitcher />
          <div className="ml-auto flex items-center gap-1">
            <CommandMenu />
            <UnitToggle />
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}>
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
            <NotificationsBell />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="ml-1 flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-2.5 text-sm hover:bg-surface-2" aria-label="Account menu">
                  <span className="flex size-6 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-white">
                    {me.user?.name?.slice(0, 1).toUpperCase() ?? "U"}
                  </span>
                  <span className="hidden max-w-[120px] truncate sm:inline">{me.user?.name}</span>
                  <ChevronDown className="hidden size-3 text-ink-2 sm:block" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="text-sm">{me.user?.name}</div>
                  <div className="text-xs font-normal text-ink-2">{me.user?.email}</div>
                  <div className="mt-1 text-[11px] capitalize text-ink-2">{me.role} · {me.org?.name}</div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/app/settings")}>Profile and workspace</DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate("/app/design-system")}>Design system</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    await api("/auth/logout", { method: "POST" });
                    window.location.href = "/";
                  }}
                >
                  <LogOut className="size-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-3 py-5 sm:px-5 lg:px-8 lg:py-7">{children}</main>
        <footer className="mx-auto w-full max-w-[1400px] border-t border-line px-3 py-4 sm:px-5 lg:px-8">
          <DeveloperCredit />
        </footer>
      </div>
    </div>
  );
}
