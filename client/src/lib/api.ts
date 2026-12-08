export class ApiRequestError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;
  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function getSelectedOrgId(): string | null {
  try {
    return localStorage.getItem("anumati.org");
  } catch {
    return null;
  }
}

export function setSelectedOrgId(id: string): void {
  try {
    localStorage.setItem("anumati.org", id);
  } catch {
    /* storage unavailable */
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
};

export async function api<T = unknown>(path: string, options: Options = {}): Promise<T> {
  const headers: Record<string, string> = { "X-Requested-With": "XMLHttpRequest" };
  const orgId = getSelectedOrgId();
  if (orgId) headers["X-Org-Id"] = orgId;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`/api/v1${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    credentials: "include",
    signal: options.signal,
  });
  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const err = (payload as { error?: { code?: string; message?: string; fields?: Record<string, string> } } | null)?.error;
    if (response.status === 401) window.dispatchEvent(new Event("anumati:unauthorized"));
    throw new ApiRequestError(response.status, err?.code ?? "ERROR", err?.message ?? "The request failed. Try again.", err?.fields);
  }
  return payload as T;
}

export const qk = {
  me: ["me"] as const,
  dashboard: ["dashboard"] as const,
  projects: (q: string, status: string) => ["projects", q, status] as const,
  project: (id: string) => ["project", id] as const,
  projectTab: (id: string, tab: string) => ["project", id, tab] as const,
  drawing: (projectId: string, drawingId: string) => ["drawing", projectId, drawingId] as const,
  check: (id: string) => ["check", id] as const,
  report: (id: string) => ["report", id] as const,
  packs: ["rule-packs"] as const,
  pack: (id: string) => ["rule-pack", id] as const,
  team: ["team"] as const,
  activity: ["activity"] as const,
  notifications: ["notifications"] as const,
  adminPacks: ["admin", "rule-packs"] as const,
};
