import type { Calibration } from "./types";

const CAL_PREFIX = "anumati.scale.";
const ACTIVE_PREFIX = "anumati.activeDrawing.";

function key(prefix: string, projectId: string, drawingId?: string): string {
  return `${prefix}${projectId}${drawingId ? `.${drawingId}` : ""}`;
}

export function loadCalibration(projectId: string, drawingId: string): Calibration | null {
  try {
    const raw = localStorage.getItem(key(CAL_PREFIX, projectId, drawingId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Calibration;
    if (!Array.isArray(parsed.points) || parsed.points.length !== 2 || !(parsed.mmPerUnit > 0)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCalibration(projectId: string, drawingId: string, calibration: Calibration | null): void {
  try {
    if (!calibration) localStorage.removeItem(key(CAL_PREFIX, projectId, drawingId));
    else localStorage.setItem(key(CAL_PREFIX, projectId, drawingId), JSON.stringify(calibration));
  } catch {
    /* storage unavailable */
  }
}

export function loadActiveDrawing(projectId: string): string | null {
  try {
    return localStorage.getItem(key(ACTIVE_PREFIX, projectId));
  } catch {
    return null;
  }
}

export function saveActiveDrawing(projectId: string, drawingId: string | null): void {
  try {
    if (!drawingId) localStorage.removeItem(key(ACTIVE_PREFIX, projectId));
    else localStorage.setItem(key(ACTIVE_PREFIX, projectId), drawingId);
  } catch {
    /* storage unavailable */
  }
}

/** Parse a server scale-calibration payload into the local shape, when it is usable. */
export function calibrationFromDrawing(projectId: string, drawingId: string, raw: unknown): Calibration | null {
  const stored = loadCalibration(projectId, drawingId);
  if (stored) return stored;
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as { points?: { x: number; y: number }[]; realMm?: number };
  if (!Array.isArray(obj.points) || obj.points.length !== 2 || !(Number(obj.realMm) > 0)) return null;
  const [a, b] = obj.points;
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  if (!(dist > 0)) return null;
  return {
    points: [{ x: a.x, y: a.y }, { x: b.x, y: b.y }],
    realMm: Number(obj.realMm),
    mmPerUnit: Number(obj.realMm) / dist,
    savedAt: new Date().toISOString(),
  };
}
