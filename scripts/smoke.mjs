#!/usr/bin/env node
/**
 * End-to-end API smoke test against a running Anumati server.
 * Usage: BASE=http://localhost:3000 node scripts/smoke.mjs
 */
const BASE = process.env.BASE ?? "http://localhost:3000";
const results = [];
let cookies = "";

function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function call(path, options = {}) {
  const res = await fetch(`${BASE}/api/v1${path}`, {
    ...options,
    headers: {
      "X-Requested-With": "XMLHttpRequest",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(cookies ? { Cookie: cookies } : {}),
      ...(options.headers ?? {}),
    },
  });
  const setCookie = res.headers.getSetCookie?.() ?? [];
  for (const c of setCookie) {
    const pair = c.split(";")[0];
    if (pair.startsWith("an_session=")) cookies = pair;
  }
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: res.status, body };
}

const health = await fetch(`${BASE}/api/health`);
record("health endpoint", health.ok);

const packs = await call("/rule-packs");
record("public rule packs", packs.status === 200 && packs.body.items.length >= 4, `${packs.body?.items?.length ?? 0} packs`);

const badLogin = await call("/auth/login", { method: "POST", body: JSON.stringify({ email: "owner@rangoli.demo", password: "wrong-password" }) });
record("rejects wrong password", badLogin.status === 401);

const login = await call("/auth/login", { method: "POST", body: JSON.stringify({ email: "owner@rangoli.demo", password: "Demo@12345" }) });
record("demo login", login.status === 200 && login.body.user?.email === "owner@rangoli.demo", login.body?.org?.name);

const me = await call("/auth/me");
record("session me", me.status === 200 && Boolean(me.body.org), me.body?.role);

const dash = await call("/dashboard");
record("dashboard KPIs", dash.status === 200 && dash.body.kpis.totalProjects > 0, JSON.stringify(dash.body?.kpis));

const projects = await call("/projects");
record("project list", projects.status === 200 && projects.body.items.length > 0, `${projects.body?.items?.length ?? 0} items`);
const projectId = projects.body.items[0].id;

const project = await call(`/projects/${projectId}`);
record("project detail", project.status === 200 && project.body.name, project.body?.name);

const checks = await call(`/projects/${projectId}/checks`);
record("check history", checks.status === 200, `${(checks.body?.items ?? checks.body ?? []).length} runs`);

const checkId = (checks.body.items ?? checks.body)[0]?.id;
const detail = await call(`/checks/${checkId}`);
record("check detail findings", detail.status === 200 && detail.body.findings.length > 0, `${detail.body?.findings?.length ?? 0} findings`);

const diff = await call(`/checks/${checkId}/diff`);
record("check diff", diff.status === 200);

const envelope = await call(`/projects/${projectId}/envelope`);
record("3D envelope data", envelope.status === 200 && envelope.body.plot?.length >= 3, `${envelope.body?.floors?.length ?? 0} floors`);

const checklist = await call(`/projects/${projectId}/checklist`);
record("document checklist", checklist.status === 200);

const reports = await call("/reports");
record("report list", reports.status === 200 && reports.body.items.length > 0, `${reports.body?.items?.length ?? 0} reports`);
const reportId = reports.body.items[0].id;

const pdf = await fetch(`${BASE}/api/v1/reports/${reportId}/pdf`, { headers: { Cookie: cookies } });
record("report PDF", pdf.ok && (await pdf.arrayBuffer()).byteLength > 2000);

const activity = await call("/activity");
record("organisation activity", activity.status === 200);

const team = await call("/team");
record("team list", team.status === 200);

const packsAuth = await call("/rule-packs");
const packId = packsAuth.body.items[0].id;
const pack = await call(`/rule-packs/${packId}`);
record("rule pack detail", pack.status === 200 && pack.body.rules?.length > 0, `${pack.body?.rules?.length ?? 0} rules`);

// Cross-tenant isolation: Kalasa user must not see Rangoli's project.
cookies = "";
await call("/auth/login", { method: "POST", body: JSON.stringify({ email: "owner@kalasa.demo", password: "Demo@12345" }) });
const foreign = await call(`/projects/${projectId}`);
record("tenant isolation returns 404", foreign.status === 404);

cookies = "";
await call("/auth/login", { method: "POST", body: JSON.stringify({ email: "admin@anumati.demo", password: "Demo@12345" }) });
const admin = await call("/admin/system");
record("platform admin system", admin.status === 200);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
