import DxfParser from "dxf-parser";
import type { Point } from "../../shared/constants";
import { bbox, computeSetbacks, isValidPolygon, polygonArea } from "./geometry";

export type ParsedDrawing = {
  units: "mm" | "m" | "unknown";
  layers: Record<string, Point[][]>;
  warnings: string[];
};

const LAYER_PATTERNS: { layer: string; test: RegExp }[] = [
  { layer: "plot", test: /^(plot|boundary|site|plot_boundary)$/i },
  { layer: "building", test: /^(building|bldg|gf|ground_floor|footprint)$/i },
  { layer: "floor_1", test: /^(floor_1|floor1|ff|first_floor)$/i },
  { layer: "floor_2", test: /^(floor_2|floor2|sf|second_floor)$/i },
  { layer: "floor_3", test: /^(floor_3|floor3|tf|third_floor)$/i },
  { layer: "floor_4", test: /^(floor_4|floor4|fourth_floor)$/i },
  { layer: "parking", test: /^(parking|park|car_park)$/i },
  { layer: "section", test: /^(section|sec|elevation)$/i },
];

export function mapLayerName(name: string): string | null {
  const clean = name.trim().replace(/\s+/g, "_");
  return LAYER_PATTERNS.find((p) => p.test.test(clean))?.layer ?? null;
}

function entityPoints(entity: Record<string, unknown>): Point[] | null {
  const vertices = entity.vertices as { x: number; y: number }[] | undefined;
  if (!Array.isArray(vertices) || vertices.length < 3) return null;
  const closed = entity.closed === true || entity.shape === true;
  const pts = vertices.map((v) => ({ x: Math.round(v.x), y: Math.round(v.y) }));
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (!closed && (first.x !== last.x || first.y !== last.y)) return null;
  if (first.x === last.x && first.y === last.y) pts.pop();
  return pts.length >= 3 ? pts : null;
}

export function parseDxf(content: string): ParsedDrawing {
  const parser = new DxfParser();
  const dxf = parser.parseSync(content);
  if (!dxf) throw new Error("The DXF file could not be read.");
  const warnings: string[] = [];
  const layers: Record<string, Point[][]> = {};
  const seenLayers = new Set<string>();
  let units: ParsedDrawing["units"] = "mm";
  const header = dxf.header as Record<string, unknown> | undefined;
  const insUnits = header?.$INSUNITS as number | undefined;
  if (insUnits === 4) units = "mm";
  else if (insUnits === 6) units = "m";
  else if (insUnits === undefined) units = "unknown";

  for (const entity of dxf.entities ?? []) {
    const e = entity as unknown as Record<string, unknown>;
    const type = String(e.type ?? "");
    if (!/^(LWPOLYLINE|POLYLINE|LINE)$/.test(type)) continue;
    const layerName = String(e.layer ?? "0");
    seenLayers.add(layerName);
    const mapped = mapLayerName(layerName);
    if (!mapped) continue;
    if (mapped === "section" && type === "LINE") continue;
    const pts = entityPoints(e);
    if (!pts) {
      warnings.push(`Layer ${layerName} has an open or invalid shape and was skipped.`);
      continue;
    }
    const check = isValidPolygon(pts);
    if (!check.ok) {
      warnings.push(`Layer ${layerName}: ${check.reason}`);
      continue;
    }
    layers[mapped] = layers[mapped] ?? [];
    layers[mapped].push(pts);
  }
  if (!layers.plot?.length) throw new Error("No closed plot outline found. Name the plot layer PLOT or BOUNDARY, or map it manually.");
  if (!layers.building?.length) throw new Error("No closed building footprint found. Name the footprint layer BUILDING or GF.");
  return { units, layers, warnings };
}

export function largest(polys: Point[][] | undefined): Point[] | null {
  if (!polys?.length) return null;
  return polys.reduce((best, p) => (polygonArea(p) > polygonArea(best) ? p : best), polys[0]);
}

export type ComputedPlan = {
  plot_area_mm2: number;
  plot_width_mm: number;
  plot_depth_mm: number;
  ground_footprint_mm2: number;
  total_counted_area_mm2: number;
  floors: number;
  setback_front_mm: number;
  setback_rear_mm: number;
  setback_left_mm: number;
  setback_right_mm: number;
  building_height_mm: number;
  floor_areas: { layer: string; area: number }[];
};

export function computePlan(layers: Record<string, Point[][]>, heightMm?: number): ComputedPlan {
  const plot = largest(layers.plot);
  const building = largest(layers.building);
  if (!plot || !building) throw new Error("The plot and building outlines are required to compute the plan.");
  const floors = ["floor_1", "floor_2", "floor_3", "floor_4"].filter((l) => largest(layers[l]));
  const floorAreas = floors.map((l) => ({ layer: l, area: polygonArea(largest(layers[l])!) }));
  const footprint = polygonArea(building);
  const total = footprint + floorAreas.reduce((sum, f) => sum + f.area, 0);
  const s = computeSetbacks(plot, building);
  const b = bbox(plot);
  const floorCount = 1 + floors.length;
  return {
    plot_area_mm2: polygonArea(plot),
    plot_width_mm: b.width,
    plot_depth_mm: b.height,
    ground_footprint_mm2: footprint,
    total_counted_area_mm2: total,
    floors: floorCount,
    setback_front_mm: s.front,
    setback_rear_mm: s.rear,
    setback_left_mm: s.left,
    setback_right_mm: s.right,
    building_height_mm: heightMm ?? floorCount * 3200 + 600,
    floor_areas: [{ layer: "building", area: footprint }, ...floorAreas],
  };
}
