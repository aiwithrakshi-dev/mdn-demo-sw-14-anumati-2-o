import type { Point } from "../../shared/constants";

/** All coordinates are integer millimetres. */
export type BBox = { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };

export function polygonArea(points: Point[]): number {
  if (points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(Math.round(sum / 2));
}

export function bbox(points: Point[]): BBox {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

export function centroid(points: Point[]): Point {
  const b = bbox(points);
  return { x: Math.round((b.minX + b.maxX) / 2), y: Math.round((b.minY + b.maxY) / 2) };
}

export type Setbacks = { front: number; rear: number; left: number; right: number };

/**
 * Setbacks are the shortest distance from the building outline to the plot
 * boundary on each side. Sides are named from the road-facing (front) edge,
 * which is the bottom edge of the plot in drawing coordinates.
 */
export function computeSetbacks(plot: Point[], building: Point[]): Setbacks {
  const p = bbox(plot);
  const b = bbox(building);
  return {
    front: Math.max(0, Math.round(b.minY - p.minY)),
    rear: Math.max(0, Math.round(p.maxY - b.maxY)),
    left: Math.max(0, Math.round(b.minX - p.minX)),
    right: Math.max(0, Math.round(p.maxX - b.maxX)),
  };
}

export function rect(width: number, depth: number, offsetX = 0, offsetY = 0): Point[] {
  return [
    { x: offsetX, y: offsetY },
    { x: offsetX + width, y: offsetY },
    { x: offsetX + width, y: offsetY + depth },
    { x: offsetX, y: offsetY + depth },
  ];
}

export function scalePolygon(points: Point[], factor: number): Point[] {
  return points.map((p) => ({ x: Math.round(p.x * factor), y: Math.round(p.y * factor) }));
}

/** Move one side of an axis-aligned footprint inward by delta mm. */
export function insetSide(points: Point[], side: "front" | "rear" | "left" | "right", delta: number): Point[] {
  const b = bbox(points);
  return points.map((p) => {
    switch (side) {
      case "front":
        return { x: p.x, y: Math.round(p.y + delta) };
      case "rear":
        return { x: p.x, y: Math.round(p.y - delta) };
      case "left":
        return { x: Math.round(p.x + delta), y: p.y };
      case "right":
        return { x: Math.round(p.x - delta), y: p.y };
      default:
        return p;
    }
  });
}

export function isValidPolygon(points: Point[]): { ok: boolean; reason?: string } {
  if (!Array.isArray(points) || points.length < 3) return { ok: false, reason: "A polygon needs at least three points." };
  if (points.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
    return { ok: false, reason: "A vertex has an invalid coordinate." };
  }
  if (polygonArea(points) < 1000) return { ok: false, reason: "The shape encloses almost no area." };
  return { ok: true };
}
