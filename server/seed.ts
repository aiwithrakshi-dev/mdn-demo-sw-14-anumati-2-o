import crypto from "node:crypto";
import { and, desc, eq, inArray, like } from "drizzle-orm";
import { getDb } from "./db";
import {
  auditLog, authorityQueries, checks, checklistTemplates, comments, deviationChecks, documents, drawings,
  findingDiffs, findings, geometry, integrations, invites, jobRuns, jurisdictions, lookupTables, memberships,
  notifications, organizations, outbox, passwordResets, planValues, projects, reports, revisions, rulePacks,
  rules as rulesTable, ruleSources, ruleTests, sessions, shareLinks, submissions, users,
} from "../drizzle/schema";
import { BENGALURU_PACK, BENGALURU_PACK_V1, HASSAN_PACK, MYSURU_PACK, type PackSeed } from "./domain/rulePackData";
import { evaluateRule, summarise, type LookupTable, type RuleDefinition } from "./domain/rules";
import { computePlan, type ComputedPlan } from "./domain/dxf";
import { rect, insetSide, polygonArea } from "./domain/geometry";
import { hashPassword, hashToken, randomToken } from "./auth";
import { DEMO_PASSWORD } from "../shared/constants";

/* deterministic PRNG (faker.seed equivalent) */
let seedState = 7;
function rnd(): number {
  seedState |= 0;
  seedState = (seedState + 0x6d2b79f5) | 0;
  let t = Math.imul(seedState ^ (seedState >>> 15), 1 | seedState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (min: number, max: number) => Math.floor(rnd() * (max - min + 1)) + min;
const pick = <T>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
const chance = (p: number) => rnd() < p;
const uid = () => crypto.randomUUID();
const daysAgo = (d: number) => new Date(Date.now() - d * 24 * 60 * 60 * 1000);
const daysAhead = (d: number) => new Date(Date.now() + d * 24 * 60 * 60 * 1000);

const pending: { table: any; rows: Record<string, unknown>[] }[] = [];
function q(table: any, rows: Record<string, unknown> | Record<string, unknown>[]) {
  pending.push({ table, rows: Array.isArray(rows) ? rows : [rows] });
}
async function flushAll() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const byTable = new Map<any, Record<string, unknown>[]>();
  for (const p of pending) {
    const list = byTable.get(p.table) ?? [];
    list.push(...p.rows);
    byTable.set(p.table, list);
  }
  pending.length = 0;
  for (const [table, rows] of byTable) {
    for (let i = 0; i < rows.length; i += 400) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await db.insert(table as any).values(rows.slice(i, i + 400) as any);
    }
  }
}

async function chunkedInsert(table: any, rows: Record<string, unknown>[]) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  for (let i = 0; i < rows.length; i += 200) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await db.insert(table as any).values(rows.slice(i, i + 200) as any);
  }
}

type Plan = ComputedPlan & Record<string, number | boolean>;

function planFrom(layers: Record<string, ReturnType<typeof rect>[]>, extra: Record<string, number | string>): Plan {
  const computed = computePlan(layers, extra.building_height_mm ? Number(extra.building_height_mm) : undefined);
  return { ...computed, ...extra } as Plan;
}

type OrgSpec = {
  slug: string;
  name: string;
  jurisdiction: string;
  packKey: string;
  count: number;
  drawingKind: "dxf" | "pdf" | "mixed";
};

const CLIENT_FIRST = ["Ananya", "Ravi", "Meera", "Kiran", "Sunita", "Arjun", "Lakshmi", "Naveen", "Divya", "Manoj", "Shruti", "Girish", "Asha", "Vinod", "Priya", "Deepak", "Rekha", "Suresh", "Kavya", "Rahul"];
const CLIENT_LAST = ["Rao", "Shetty", "Iyer", "Hegde", "Kulkarni", "Nair", "Reddy", "Gowda", "Menon", "Bhat", "Patil", "Prabhu", "Achar", "Kamat", "Naik"];
const LOCALITIES: Record<string, string[]> = {
  blr: ["Jayanagar", "Malleshwaram", "Indiranagar", "Whitefield", "Basavanagudi", "Hebbal", "Koramangala", "Rajajinagar", "Banashankari", "Yelahanka"],
  mys: ["Vijayanagar", "Kuvempunagar", "Saraswathipuram", "Gokulam", "Hebbal", "Bogadi"],
  hsn: ["Vidyanagar", "K.R. Puram", "Hemavathi Nagar", "Salagame Road", "Kuvempu Nagar"],
};
const PROJECT_KINDS = ["Residence", "Duplex house", "Apartment block", "Row houses", "Home office", "Farmhouse", "Commercial complex", "Rental apartments"];
const PLOTS: [number, number][] = [[9, 12], [12, 18], [15, 24], [18, 24], [20, 30], [24, 30], [30, 40], [40, 60], [50, 80]];

const EXTRA_BASE = (units: number, floors: number) => ({
  parking_spaces: units + 1,
  parking_aisle_mm: 3500,
  two_wheeler_spaces: units,
  rwh_capacity_l: 15000,
  stair_width_mm: 1200,
  water_sump_l: 1500 * units,
  basement_area_mm2: 0,
  balcony_projection_mm: 600,
  compound_wall_height_mm: 1500,
  sump_distance_mm: 2000,
  septic_distance_mm: 3000,
  floor_height_mm: 3200,
  canopy_projection_mm: 500,
  fire_noc_attached: 1,
  solar_heating: 1,
  ev_charging: 1,
  ramp_provided: 1,
  lift_provided: floors > 4 ? 1 : 0,
  fire_access_width_mm: 5000,
  sewage_treatment: 1,
  parking_clear_height_mm: 2600,
  corner_plot: 0,
  slope_pct: 2,
  trees_planted: 8,
  units_count: units,
});

export type SeedResult = {
  shareLinks: { project: string; token: string; url: string }[];
  counts: { orgs: number; projects: number; checks: number; findings: number; documents: number; reports: number; submissions: number };
};

async function seedPacks() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  await db.delete(ruleTests);
  await db.delete(rulesTable);
  await db.delete(lookupTables);
  await db.delete(checklistTemplates);
  await db.delete(ruleSources);
  await db.delete(rulePacks);
  await db.delete(jurisdictions);

  const packs: PackSeed[] = [BENGALURU_PACK_V1, BENGALURU_PACK, MYSURU_PACK, HASSAN_PACK];
  const map: Record<string, { packId: string; jurisdictionId: string }> = {};
  const jurisdictionCache: Record<string, string> = {};

  for (const pack of packs) {
    let jid = jurisdictionCache[pack.jurisdiction.name];
    if (!jid) {
      jid = uid();
      jurisdictionCache[pack.jurisdiction.name] = jid;
      q(jurisdictions, { id: jid, ...pack.jurisdiction });
    }
    const jurisdiction = { id: jid };
    const packId = uid();
    q(rulePacks, {
      id: packId,
      jurisdictionId: jurisdiction.id,
      name: pack.name,
      applicationType: pack.applicationType,
      version: pack.version,
      status: pack.status,
      effectiveFrom: daysAgo(pack.effectiveFromDaysAgo),
      tolerancePct: pack.tolerancePct,
      notes: pack.notes,
      publishedAt: daysAgo(pack.effectiveFromDaysAgo),
    });
    map[pack.key] = { packId, jurisdictionId: jurisdiction.id };

    const sources = pack.sources.map((s) => ({ id: uid(), packId, ...s }));
    await chunkedInsert(ruleSources, sources);

    for (const t of pack.tables) {
      q(lookupTables, { id: uid(), packId, key: t.key, label: t.label, columns: t.columns, rows: t.rows });
    }
    q(checklistTemplates, { id: uid(), packId, items: pack.checklist });

    const testRows: Record<string, unknown>[] = [];
    for (const [i, r] of pack.rules.entries()) {
      const ruleId = uid();
      q(rulesTable, {
        id: ruleId,
        packId,
        code: r.code,
        title: r.title,
        category: r.category,
        clauseRef: r.clauseRef,
        clauseText: r.clauseText,
        sourceId: sources[i % sources.length].id,
        page: r.page,
        appliesWhen: r.appliesWhen ?? null,
        expression: { kind: r.kind, measured: r.measured, allowed: r.allowed ?? null, cmp: r.cmp ?? "gte", unit: r.unit, tolerancePct: r.tolerancePct ?? 5, location: r.location ?? null },
        messages: { explanation: r.explanationTemplate ?? null, fix: r.fixTemplate ?? null },
        fixTemplate: r.fixTemplate ?? null,
        sortOrder: i,
      });
      const tables = Object.fromEntries(pack.tables.map((t) => [t.key, t])) as Record<string, LookupTable>;
      const baseInputs = { ...BASIC_INPUTS };
      const passing = [0, 1].map((n) => ({ ...baseInputs, ...(n === 0 ? {} : { setback_front_mm: 6000, rwh_capacity_l: 30000, parking_spaces: 6 }) }));
      for (const [n, inputs] of passing.entries()) {
        const ev = evaluateRule(r, inputs, tables);
        testRows.push({ id: uid(), ruleId, name: n === 0 ? "Base passing case" : "Comfortable margins", inputs, expected: { status: ev.status, measured: ev.measured, allowed: ev.allowed } });
      }
    }
    await chunkedInsert(ruleTests, testRows);
  }
  return map;
}

const BASIC_INPUTS: Record<string, number | boolean | string> = {
  plot_area_mm2: 1_200_000_000, plot_width_mm: 30_000, plot_depth_mm: 40_000,
  ground_footprint_mm2: 660_000_000, total_counted_area_mm2: 1_900_000_000, floors: 3,
  setback_front_mm: 4000, setback_rear_mm: 2500, setback_left_mm: 2500, setback_right_mm: 2500,
  building_height_mm: 9500, parking_spaces: 4, parking_aisle_mm: 4000, two_wheeler_spaces: 3,
  rwh_capacity_l: 15000, stair_width_mm: 1200, open_space_mm2: 300_000_000, units_count: 2,
  road_width_mm: 9000, basement_area_mm2: 300_000_000, balcony_projection_mm: 600,
  compound_wall_height_mm: 1500, sump_distance_mm: 2000, septic_distance_mm: 3000,
  water_sump_l: 5000, floor_height_mm: 3200, canopy_projection_mm: 500, fire_noc_attached: 1,
  solar_heating: 1, ev_charging: 1, ramp_provided: 1, lift_provided: 1, fire_access_width_mm: 5000,
  rear_open_space_mm: 2500, sewage_treatment: 1, parking_clear_height_mm: 2600,
  corner_plot: 0, slope_pct: 2, trees_planted: 8, use_type: "residential", application_type: "new_building",
};

export async function runSeed(): Promise<SeedResult> {
  seedState = 7;
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const demoOrgs = await db.select().from(organizations).where(eq(organizations.isDemo, true));
  for (const org of demoOrgs) await deleteOrgData(org.id);
  await db.delete(users).where(like(users.email, "%.demo"));

  const packMap = await seedPacks();
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  const demoUsers = [
    { email: "owner@rangoli.demo", name: "Veda Rao", role: "owner" as const, org: "rangoli" },
    { email: "architect@rangoli.demo", name: "Nikhil Kamath", role: "architect" as const, org: "rangoli" },
    { email: "drafter@rangoli.demo", name: "Pooja Shetty", role: "drafter" as const, org: "rangoli" },
    { email: "reviewer@rangoli.demo", name: "Anand Iyer", role: "reviewer" as const, org: "rangoli" },
    { email: "owner@kalasa.demo", name: "Latha Gowda", role: "owner" as const, org: "kalasa" },
    { email: "owner@nirmaan.demo", name: "Mohan Bhat", role: "owner" as const, org: "nirmaan" },
  ];

  const orgSpecs: OrgSpec[] = [
    { slug: "rangoli", name: "Rangoli Architects", jurisdiction: "Bengaluru", packKey: "blr-res-v2", count: 34, drawingKind: "mixed" },
    { slug: "kalasa", name: "Kalasa Consultants", jurisdiction: "Mysuru", packKey: "mys-res-v1", count: 18, drawingKind: "mixed" },
    { slug: "nirmaan", name: "Nirmaan Builders", jurisdiction: "Hassan", packKey: "hsn-res-v1", count: 9, drawingKind: "pdf" },
  ];

  const userRows: Record<string, unknown>[] = [];
  const orgRows: Record<string, unknown>[] = [];
  const membershipRows: Record<string, unknown>[] = [];
  const orgIds: Record<string, string> = {};
  const userIds: Record<string, string> = {};

  for (const spec of orgSpecs) {
    const orgId = uid();
    orgIds[spec.slug] = orgId;
    const jurisdictionName = spec.jurisdiction === "Bengaluru" ? "Bengaluru, Greater Bengaluru area" : spec.jurisdiction;
    const pack = packMap[spec.packKey];
    orgRows.push({
      id: orgId, name: spec.name, slug: spec.slug,
      licenseNos: { architect: `CA/${int(10, 29)}/A/${int(1000, 9999)}` },
      defaultJurisdictionId: pack.jurisdictionId, timezone: "Asia/Kolkata", isDemo: true,
      createdAt: daysAgo(700),
    });
    void jurisdictionName;
    for (const u of demoUsers.filter((d) => d.org === spec.slug)) {
      if (!userIds[u.email]) {
        const id = uid();
        userIds[u.email] = id;
        userRows.push({ id, email: u.email, name: u.name, passwordHash, platformRole: "none", createdAt: daysAgo(600) });
      }
      membershipRows.push({ id: uid(), orgId, userId: userIds[u.email], role: u.role, status: "active", createdAt: daysAgo(500) });
    }
    // extra team members per firm
    const extra = spec.slug === "rangoli" ? 3 : spec.slug === "kalasa" ? 2 : 1;
    for (let i = 0; i < extra; i++) {
      const email = `${["kavya", "ravi", "meera", "arun", "divya", "suresh"][i]}@${spec.slug}.demo`;
      if (!userIds[email]) {
        const id = uid();
        userIds[email] = id;
        userRows.push({ id, email, name: `${pick(CLIENT_FIRST)} ${pick(CLIENT_LAST)}`, passwordHash, platformRole: "none", createdAt: daysAgo(300) });
      }
      membershipRows.push({ id: uid(), orgId, userId: userIds[email], role: (["architect", "drafter", "reviewer"] as const)[i % 3], status: "active", createdAt: daysAgo(250) });
    }
    q(integrations, [
      { id: uid(), orgId, kind: "authority_portal", status: "connected", simulated: true, settings: { label: "Simulated BBMP portal" } },
      { id: uid(), orgId, kind: "ekhata", status: "connected", simulated: true, settings: { label: "Simulated e-Khata lookup" } },
      { id: uid(), orgId, kind: "email", status: "connected", simulated: true, settings: {} },
      { id: uid(), orgId, kind: "whatsapp", status: "connected", simulated: true, settings: {} },
    ]);
  }

  const adminId = uid();
  userRows.push({ id: adminId, email: "admin@anumati.demo", name: "Ishaan Varma", passwordHash, platformRole: "admin", createdAt: daysAgo(900) });
  userIds["admin@anumati.demo"] = adminId;

  await chunkedInsert(users, userRows);
  await chunkedInsert(organizations, orgRows);
  await chunkedInsert(memberships, membershipRows);

  // Demo invites (live links shown in Settings → Team)
  q(invites, orgSpecs.map((s) => ({
    id: uid(), orgId: orgIds[s.slug], email: `new.architect@${s.slug}.demo`, role: "architect" as const,
    tokenHash: hashToken(`demo-invite-${s.slug}`), expiresAt: daysAhead(6), invitedBy: null,
  })));

  let totalChecks = 0;
  let totalFindings = 0;
  let totalDocs = 0;
  let totalReports = 0;
  let totalSubmissions = 0;
  const shareResult: SeedResult["shareLinks"] = [];
  const auditRows: Record<string, unknown>[] = [];
  const notificationRows: Record<string, unknown>[] = [];

  for (const spec of orgSpecs) {
    const orgId = orgIds[spec.slug];
    const pack = spec.packKey === "blr-res-v2" ? BENGALURU_PACK : spec.packKey === "mys-res-v1" ? MYSURU_PACK : HASSAN_PACK;
    const packId = packMap[spec.packKey].packId;
    const lead = userIds[`owner@${spec.slug}.demo`] ?? adminId;
    const tables = Object.fromEntries(pack.tables.map((t) => [t.key, t])) as Record<string, LookupTable>;
    const useType = spec.slug === "rangoli" ? "residential" : "residential";

    for (let p = 0; p < spec.count; p++) {
      const projectId = uid();
      const locality = pick(LOCALITIES[spec.slug === "rangoli" ? "blr" : spec.slug === "kalasa" ? "mys" : "hsn"]);
      const client = `${pick(CLIENT_FIRST)} ${pick(CLIENT_LAST)}`;
      const isShowcase = spec.slug === "rangoli" && p === 0;
      const isFarProject = spec.slug === "rangoli" && p === 1;
      const isEkhataMissing = spec.slug === "rangoli" && p === 2;
      const plot = isShowcase ? ([30, 40] as [number, number]) : isFarProject ? ([40, 60] as [number, number]) : isEkhataMissing ? ([50, 80] as [number, number]) : PLOTS[p % PLOTS.length];
      const [w, d] = [plot[0] * 1000, plot[1] * 1000];
      const roadWidth = isFarProject ? 9000 : pick([6000, 9000, 9000, 12000, 12000, 18000]);
      const units = isFarProject ? 4 : w * d > 1000_000_000 ? 4 : pick([1, 1, 2, 2, 3]);
      const floors = Math.min(4, Math.max(1, Math.round(units === 1 ? 2 : units + 1)));
      const statuses: string[] = [];
      if (spec.slug === "rangoli") {
        const dist = ["draft", "draft", "checking", "checking", "needs_fixes", "needs_fixes", "needs_fixes", "needs_fixes", "needs_fixes", "needs_fixes", "needs_fixes", "needs_fixes", "needs_fixes", "needs_fixes", "ready", "ready", "ready", "ready", "ready", "ready", "submitted", "submitted", "submitted", "submitted", "query", "query", "query", "approved", "approved", "approved", "rejected"];
        statuses.push(...dist);
      } else if (spec.slug === "kalasa") {
        statuses.push(...["draft", "checking", "needs_fixes", "needs_fixes", "needs_fixes", "ready", "ready", "ready", "submitted", "submitted", "query", "query", "approved", "approved", "approved", "approved", "rejected", "needs_fixes"]);
      } else {
        statuses.push(...["draft", "checking", "needs_fixes", "needs_fixes", "ready", "ready", "submitted", "approved", "needs_fixes"]);
      }
      const status = isShowcase ? "ready" : isFarProject ? "needs_fixes" : isEkhataMissing ? "needs_fixes" : statuses[p % statuses.length];

      const appType = chance(0.12) ? "alteration" : "new_building";
      q(projects, {
        id: projectId, orgId,
        name: `${isShowcase ? "30 × 40 corner house" : `${locality} ${pick(PROJECT_KINDS)}`}`,
        clientName: client,
        clientPhone: `+91 90000 0${String(1000 + p).slice(-4)}`,
        surveyNo: `Sy. No. ${int(10, 480)}/${int(1, 9)}${chance(0.3) ? "A" : ""}`,
        address: `${int(1, 120)}, ${int(1, 40)}th Main, ${locality}, ${spec.jurisdiction === "Bengaluru" ? "Bengaluru" : spec.jurisdiction} 560${String(int(1, 99)).padStart(3, "0")}`,
        zone: pick(["Residential", "Residential", "Mixed residential", "Commercial"]),
        roadWidthMm: roadWidth,
        plotShape: { width_mm: w, depth_mm: d },
        useType, applicationType: appType, unitsCount: units,
        jurisdictionId: packMap[spec.packKey].jurisdictionId,
        pinnedPackId: packId, status: status as typeof projects.$inferInsert.status,
        leadArchitectId: lead, createdAt: daysAgo(int(5, 300)), updatedAt: daysAgo(int(0, 5)),
      });

      const revisionCount = 3;
      const revisionIds: string[] = [];
      let lastPlan: Plan | null = null;
      const checkIds: string[] = [];
      for (let r = 1; r <= revisionCount; r++) {
        const revisionId = uid();
        revisionIds.push(revisionId);
        q(revisions, {
          id: revisionId, orgId, projectId, number: r,
          note: r === 1 ? "First issue for checking." : r === 2 ? "Setbacks and parking revised after the first check." : "Final issue; documents updated.",
          sanctioned: status === "approved" || status === "submitted" || status === "query" ? r <= 2 : false,
          createdBy: lead, createdAt: daysAgo(300 - p * 4 - r * 12),
        });

        const allowed = { front: lookup(tables, "setbacks_by_plot_area", "front_mm", w * d), rear: lookup(tables, "setbacks_by_plot_area", "rear_mm", w * d), left: lookup(tables, "setbacks_by_plot_area", "left_mm", w * d), right: lookup(tables, "setbacks_by_plot_area", "right_mm", w * d) };
        let rear = allowed.rear + 500;
        let front = allowed.front + 500;
        let left = allowed.left + 300;
        let right = allowed.right + 300;
        if (isShowcase) {
          rear = r === 1 ? 1650 : 2000; // fails by 0.35 m on revision 1
          front = 4000; left = 2500; right = 2500;
        } else if (r === 1) {
          if (chance(0.45)) rear = Math.round(allowed.rear * 0.82);
          if (chance(0.2)) left = Math.round(allowed.left * 0.7);
        } else if (r === 2) {
          if (chance(0.15)) rear = Math.round(allowed.rear * 0.9);
        } else if (chance(0.08)) {
          front = Math.round(allowed.front * 0.85);
        }
        const plotPoly = rect(w, d);
        const bw = Math.max(2000, w - left - right);
        const bd = Math.max(2000, d - front - rear);
        const building = rect(bw, bd, left, front);
        const layers: Record<string, ReturnType<typeof rect>[]> = { plot: [plotPoly], building: [building] };
        for (let f = 1; f < floors; f++) layers[`floor_${f}`] = [f === 1 ? insetSide(building, "front", 600) : insetSide(building, "rear", 400 * f)];
        const extra = {
          ...EXTRA_BASE(units, floors),
          corner_plot: isShowcase ? 1 : chance(0.2) ? 1 : 0,
          trees_planted: Math.max(1, Math.floor((w * d) / 100_000_000) + 1),
          use_type: useType,
          application_type: appType,
          rwh_capacity_l: r === 1 && chance(0.25) ? 4000 : 15000,
          parking_spaces: isFarProject ? 4 : units + 1,
          total_counted_area_mm2: 0,
        };
        const plan = planFrom(layers, extra);
        lastPlan = plan;
        if (isFarProject) {
          // near the FAR limit on a 9 m road
          const allowedArea = w * d * 1.75;
          plan.total_counted_area_mm2 = Math.round(allowedArea * (r === 1 ? 1.02 : 0.985));
        }
        if (chance(0.06)) delete (plan as Record<string, unknown>).trees_planted;
        if (spec.slug === "nirmaan" && chance(0.4)) delete (plan as Record<string, unknown>).parking_aisle_mm;

        // drawing
        const kind = spec.drawingKind === "pdf" ? "pdf" : spec.drawingKind === "dxf" ? "dxf" : chance(0.6) ? "dxf" : "pdf";
        q(drawings, {
          id: uid(), orgId, projectId, revisionId,
          kind, fileName: kind === "dxf" ? `${locality.replace(/\s/g, "_")}_rev${r}.dxf` : `${locality.replace(/\s/g, "_")}_rev${r}.pdf`,
          filePath: "seed", page: 1,
          scaleCalibration: kind === "pdf" ? { points: [{ x: 0, y: 0 }, { x: 100, y: 0 }], realMm: 1000, verified: true } : null,
          layerMap: kind === "dxf" ? { PLOT: "plot", BUILDING: "building", FLOOR_1: "floor_1", PARKING: "parking" } : null,
          status: "ready", createdAt: daysAgo(300 - p * 4 - r * 12),
        });
        const geoRows: Record<string, unknown>[] = [];
        for (const [layerName, polys] of Object.entries(layers)) {
          geoRows.push({ id: uid(), orgId, revisionId, layer: layerName, polygon: polys[0], source: kind === "dxf" ? "dxf" : "traced" });
        }
        if (units > 1) geoRows.push({ id: uid(), orgId, revisionId, layer: "parking", polygon: rect(Math.min(bw, 3000 * units), 5000, left, Math.max(0, front - 5500)), source: kind === "dxf" ? "dxf" : "traced" });
        q(geometry, geoRows);

        const valueRows: Record<string, unknown>[] = Object.entries(plan)
          .filter(([k, v]) => k !== "floor_areas" && typeof v === "number")
          .map(([key, value]) => ({
            id: uid(), orgId, revisionId, key,
            value: typeof value === "boolean" ? (value ? 1 : 0) : Number(value),
            unit: key.endsWith("_mm2") ? "mm2" : key.endsWith("_mm") ? "mm" : key.endsWith("_l") ? "l" : "count",
            source: kind === "dxf" ? "dxf" : "traced",
          }));
        q(planValues, valueRows);

        // checks on revision 1 and the latest revision
        if (r === 1 || r === revisionCount) {
          const inputs: Record<string, number | boolean> = {};
          for (const [k, v] of Object.entries(plan)) {
            if (k === "floor_areas") continue;
            inputs[k] = typeof v === "boolean" ? v : Number(v);
          }
          inputs.road_width_mm = roadWidth;
          inputs.plot_area_mm2 = w * d;
          inputs.open_space_mm2 = Math.round(w * d - bw * bd);
          inputs.rear_open_space_mm = rear;
          const started = Date.now();
          const results = pack.rules.map((rule) => ({ rule, evaluation: evaluateRule(rule, inputs, tables) }));
          const duration = Math.max(12, Date.now() - started);
          const checkId = uid();
          const summary = summarise(results);
          const ranAt = daysAgo(r === 1 ? 200 - p * 3 : 30 - Math.min(25, p));
          q(checks, { id: checkId, orgId, projectId, revisionId, packId, ranBy: lead, ranAt, durationMs: duration, summary });
          totalChecks++;
          checkIds.push(checkId);
          const findingRows = results.map(({ rule, evaluation }) => {
            let status = evaluation.status;
            if (isEkhataMissing && r === revisionCount && rule.code === "OPEN") status = "fail";
            totalFindings++;
            return {
              id: uid(), orgId, checkId, ruleId: rule.code, ruleCode: rule.code, category: rule.category,
              status: status as "pass" | "fail" | "warning" | "needs_info" | "not_applicable",
              measured: evaluation.measured, allowed: evaluation.allowed, unit: evaluation.unit,
              difference: evaluation.difference, location: rule.location ?? null,
              explanation: evaluation.explanation, fix: evaluation.fix,
              resolution: (status === "fail" ? "open" : status === "warning" && chance(0.3) ? "accepted_with_note" : "open") as "open" | "accepted_with_note",
              note: status === "warning" && chance(0.3) ? "Discussed with the client; accepted with a margin note." : null,
              createdAt: ranAt,
            };
          });
          q(findings, findingRows);
        }
      }

      // documents
      const docPlan: { type: string; present: boolean; expiry?: number }[] = [
        { type: "title_deed", present: true },
        { type: "ekhata", present: !isEkhataMissing },
        { type: "tax_receipt", present: true, expiry: chance(0.3) ? int(5, 25) : int(120, 400) },
        { type: "survey_sketch", present: true },
        { type: "encumbrance", present: chance(0.85), expiry: int(10, 200) },
        { type: "road_width", present: chance(0.8) },
        { type: "architect_licence", present: true, expiry: int(20, 300) },
        { type: "structural", present: chance(0.9), expiry: int(30, 365) },
        { type: "noc_bwssb", present: chance(0.6) },
      ];
      if (floors > 4) docPlan.push({ type: "noc_fire", present: true, expiry: int(10, 300) });
      for (const doc of docPlan.filter((x) => x.present)) {
        const expires = doc.expiry ? (doc.expiry < 30 ? daysAhead(doc.expiry) : daysAhead(doc.expiry)) : null;
        const expired = expires ? expires.getTime() < Date.now() : false;
        q(documents, {
          id: uid(), orgId, projectId, type: doc.type,
          title: doc.type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          fileName: `${doc.type}_${projectId.slice(0, 6)}.pdf`, filePath: "seed",
          issuedOn: daysAgo(int(200, 900)), expiresOn: expires,
          status: expired ? "expired" : expires && expires.getTime() - Date.now() < 30 * 86400000 ? "expiring" : "present",
          uploadedBy: lead, createdAt: daysAgo(int(30, 200)),
        });
        totalDocs++;
      }

      // reports and share links
      if (["ready", "submitted", "query", "approved", "rejected"].includes(status) && (p % 3 === 0 || isShowcase)) {
        const checkRow = checkIds.length ? { id: checkIds[0] } : null;
        if (checkRow) {
          const reportId = uid();
          const approved = status !== "ready" || chance(0.6);
          const reportAge = int(3, 40);
          q(reports, {
            id: reportId, orgId, projectId, checkId: checkRow.id,
            status: approved ? "approved" : "draft", approvedBy: approved ? lead : null,
            approvedAt: approved ? daysAgo(int(0, Math.max(0, reportAge - 1))) : null, createdAt: daysAgo(reportAge),
          });
          totalReports++;
          if (approved) {
            // The first approved showcase report gets a stable token so the delivered demo link keeps working.
            const token = shareResult.length === 0 ? "anumati-showcase-2026" : `demo-${spec.slug}-${p}-${randomToken(6)}`;
            q(shareLinks, {
              id: uid(), orgId, reportId, tokenHash: hashToken(token), expiresAt: daysAhead(30),
              views: int(0, 12), createdBy: lead, createdAt: daysAgo(int(1, 25)),
            });
            shareResult.push({ project: projectId, token, url: `/r/${token}` });
          }
        }
      }

      // submissions and queries
      if (["submitted", "query", "approved", "rejected"].includes(status)) {
        const submissionId = uid();
        const outcome = status === "approved" ? "approved" : status === "rejected" ? "rejected" : status === "query" ? "query" : "pending";
        q(submissions, {
          id: submissionId, orgId, projectId, revisionId: revisionIds[2],
          referenceNo: `SIM/${spec.slug.slice(0, 2).toUpperCase()}/${new Date().getFullYear()}/${String(int(1000, 9999))}`,
          submittedAt: daysAgo(int(10, 90)), outcome,
          decidedAt: outcome === "pending" ? null : daysAgo(int(1, 9)), simulated: true,
        });
        totalSubmissions++;
        if (status === "query") {
          q(authorityQueries, [
            { id: uid(), orgId, projectId, submissionId, text: "Please submit the latest property tax receipt and a fresh survey sketch showing the road width.", dueOn: daysAhead(int(2, 10)), status: "open" },
            { id: uid(), orgId, projectId, submissionId, text: "Confirm the rear setback in the section drawing.", dueOn: daysAhead(int(-5, -1)), status: "answered", response: "Revised section issued with revision 3." },
          ]);
        }
      }

      // deviation checks
      if ((status === "approved" || status === "rejected") && chance(0.6)) {
        const sanctioned = revisionIds[2];
        const sanctionedRear = Math.round(Number(lastPlan?.setback_rear_mm ?? 2000));
        const sanctionedFront = Math.round(Number(lastPlan?.setback_front_mm ?? 3000));
        const asBuilt = { setback_rear_mm: Math.round(sanctionedRear * (chance(0.5) ? 1.02 : 0.88)), setback_front_mm: sanctionedFront, building_height_mm: floors * 3200 + 600 };
        const sanctionedValues = { setback_rear_mm: sanctionedRear, setback_front_mm: sanctionedFront, building_height_mm: floors * 3200 + 600 };
        const tolerance = pack.tolerancePct;
        const results = Object.entries(asBuilt).map(([key, value]) => {
          const base = sanctionedValues[key as keyof typeof sanctionedValues];
          const deviationPct = Math.round(((value - base) / base) * 1000) / 10;
          return { key, sanctioned: base, asBuilt: value, deviationPct, withinTolerance: Math.abs(deviationPct) <= tolerance };
        });
        q(deviationChecks, {
          id: uid(), orgId, projectId, sanctionedRevisionId: sanctioned,
          asBuilt, results, tolerancePct: tolerance, createdBy: lead, createdAt: daysAgo(int(1, 60)),
        });
      }

      // comments on showcase project
      if (isShowcase) {
        q(comments, [
          { id: uid(), orgId, entity: "project", entityId: projectId, body: "Client asked whether the rear setback can be reduced. Confirmed the bylaw requires 2.00 m; wall moved 0.35 m inward on revision 2.", userId: lead, createdAt: daysAgo(12) },
          { id: uid(), orgId, entity: "project", entityId: projectId, body: "Checked the staircase width against clause 12.2; 1.20 m clear is fine.", userId: userIds["reviewer@rangoli.demo"], createdAt: daysAgo(6) },
        ]);
      }

      auditRows.push({
        id: uid(), orgId, actorId: lead, action: status === "approved" ? "project.approved" : status === "ready" ? "check.completed" : "project.updated",
        entity: "project", entityId: projectId,
        summary: `${status === "approved" ? "Approval recorded for" : "Check run on"} ${isShowcase ? "30 × 40 corner house" : `${locality} project`}`,
        createdAt: daysAgo(int(1, 84)),
      });
    }

    notificationRows.push(
      { id: uid(), orgId, userId: lead, title: "3 authority queries are due this week", body: "Open submissions with approaching due dates need a response.", href: "/app/projects", createdAt: daysAgo(1) },
      { id: uid(), orgId, userId: lead, title: "New rules available: Bengaluru pack version 2", body: "Two setbacks changed. Preview the effect on affected projects.", href: "/app/rule-packs", createdAt: daysAgo(3) },
      { id: uid(), orgId, userId: lead, title: "Two documents expire within 30 days", body: "Tax receipts and encumbrance certificates need renewal.", href: "/app/projects", createdAt: daysAgo(5), readAt: daysAgo(4) },
      { id: uid(), orgId, userId: lead, title: "Report approved and ready to share", body: "A pre-submission report has been approved by the reviewer.", href: "/app/reports", createdAt: daysAgo(8) },
    );
  }

  // A few audit entries from the admin console
  auditRows.push({ id: uid(), orgId: null, actorId: adminId, action: "rulepack.published", entity: "rule_pack", summary: "Published Bengaluru residential pack version 2", createdAt: daysAgo(31) });
  await chunkedInsert(auditLog, auditRows);
  await chunkedInsert(notifications, notificationRows);

  await flushAll();
  q(outbox, [
    { id: uid(), orgId: orgIds.rangoli, channel: "email", recipient: "new.architect@rangoli.demo", subject: "You are invited to Rangoli Architects", body: "Demo mode: this link would be emailed.", simulated: true, createdAt: daysAgo(1) },
    { id: uid(), orgId: orgIds.rangoli, channel: "whatsapp", recipient: "+91 90000 01001", subject: "Report shared", body: "Demo mode: a WhatsApp message would be sent with the report link.", simulated: true, createdAt: daysAgo(2) },
  ]);
  q(jobRuns, [
    { id: uid(), name: "document-expiry", status: "success", startedAt: daysAgo(0.2), finishedAt: daysAgo(0.2), detail: "6 documents expiring, 2 expired" },
    { id: uid(), name: "authority-query-due", status: "success", startedAt: daysAgo(0.2), finishedAt: daysAgo(0.2), detail: "3 queries due within 7 days" },
    { id: uid(), name: "share-link-expiry", status: "success", startedAt: daysAgo(1.1), finishedAt: daysAgo(1.1), detail: "0 links expired" },
  ]);

  await flushAll();

  // Keep the register honest: a project with failing latest-check findings is not "ready".
  const seedDb = await getDb();
  if (seedDb) {
    const latest = await seedDb
      .select({ projectId: checks.projectId, summary: checks.summary, ranAt: checks.ranAt })
      .from(checks)
      .orderBy(desc(checks.ranAt));
    const seen = new Set<string>();
    for (const row of latest) {
      if (seen.has(row.projectId)) continue;
      seen.add(row.projectId);
      const summary = row.summary as Record<string, number>;
      const fail = Number(summary?.fail ?? 0);
      const needs = Number(summary?.needs_info ?? 0);
      if (fail > 0) {
        await seedDb
          .update(projects)
          .set({ status: "needs_fixes" })
          .where(and(eq(projects.id, row.projectId), inArray(projects.status, ["draft", "checking", "ready"])));
      } else if (needs === 0) {
        await seedDb
          .update(projects)
          .set({ status: "ready" })
          .where(and(eq(projects.id, row.projectId), inArray(projects.status, ["draft", "checking", "needs_fixes"])));
      }
    }
  }

  const counts = {
    orgs: orgRows.length, projects: orgSpecs.reduce((s, o) => s + o.count, 0),
    checks: totalChecks, findings: totalFindings, documents: totalDocs, reports: totalReports, submissions: totalSubmissions,
  };
  console.log("[seed]", counts);
  return { shareLinks: shareResult, counts };
}

function lookup(tables: Record<string, LookupTable>, key: string, column: string, area: number): number {
  const t = tables[key];
  for (const row of t.rows) {
    const max = row[`${key === "setbacks_by_plot_area" ? "plot_area_mm2" : "road_width_mm"}_max`];
    if (typeof max === "number" && area <= max) return Number(row[column]);
  }
  return Number(t.rows[t.rows.length - 1][column]);
}

export async function deleteOrgData(orgId: string) {
  const db = await getDb();
  if (!db) return;
  const projectRows = await db.select({ id: projects.id }).from(projects).where(eq(projects.orgId, orgId));
  const projectIds = projectRows.map((p) => p.id);
  if (projectIds.length) {
    const checkRows = await db.select({ id: checks.id }).from(checks).where(inArray(checks.projectId, projectIds));
    const checkIds = checkRows.map((c) => c.id);
    if (checkIds.length) {
      await db.delete(findings).where(inArray(findings.checkId, checkIds));
      await db.delete(findingDiffs).where(inArray(findingDiffs.toCheckId, checkIds));
    }
    const reportRows = await db.select({ id: reports.id }).from(reports).where(inArray(reports.projectId, projectIds));
    if (reportRows.length) await db.delete(shareLinks).where(inArray(shareLinks.reportId, reportRows.map((r) => r.id)));
    await db.delete(reports).where(inArray(reports.projectId, projectIds));
    await db.delete(checks).where(inArray(checks.projectId, projectIds));
    await db.delete(revisions).where(inArray(revisions.projectId, projectIds));
    await db.delete(drawings).where(inArray(drawings.projectId, projectIds));
    await db.delete(documents).where(inArray(documents.projectId, projectIds));
    await db.delete(authorityQueries).where(inArray(authorityQueries.projectId, projectIds));
    await db.delete(submissions).where(inArray(submissions.projectId, projectIds));
    await db.delete(deviationChecks).where(inArray(deviationChecks.projectId, projectIds));
    await db.delete(projects).where(inArray(projects.id, projectIds));
  }
  await db.delete(planValues).where(eq(planValues.orgId, orgId));
  await db.delete(geometry).where(eq(geometry.orgId, orgId));
  await db.delete(notifications).where(eq(notifications.orgId, orgId));
  await db.delete(comments).where(eq(comments.orgId, orgId));
  await db.delete(auditLog).where(eq(auditLog.orgId, orgId));
  await db.delete(outbox).where(eq(outbox.orgId, orgId));
  await db.delete(integrations).where(eq(integrations.orgId, orgId));
  await db.delete(invites).where(eq(invites.orgId, orgId));
  const memberRows = await db.select({ userId: memberships.userId }).from(memberships).where(eq(memberships.orgId, orgId));
  await db.delete(memberships).where(eq(memberships.orgId, orgId));
  for (const m of memberRows) await db.delete(sessions).where(eq(sessions.userId, m.userId));
  await db.delete(organizations).where(eq(organizations.id, orgId));
}

/** Reseed only one demo organisation (Settings → Data). */
export async function resetDemoOrg(orgId: string): Promise<void> {
  await deleteOrgData(orgId);
  await runSeed();
}

if (process.argv[1] && process.argv[1].endsWith("seed.ts")) {
  runSeed()
    .then((r) => {
      console.log("Seeded", r.counts);
      process.exit(0);
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
