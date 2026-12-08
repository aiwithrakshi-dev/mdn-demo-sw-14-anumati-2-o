import { polygonArea, polygonBounds } from "@/components/drawings/geometry";
import type { EnvelopeData } from "@/components/drawings/types";

export type EnvelopeMetrics = {
  plotAreaMm2: number;
  footprintMm2: number;
  coveragePct: number | null;
  far: number | null;
  floors: number;
  heightMm: number;
  heightAllowedMm: number;
  roadWidthMm: number;
  actualSetbacks: { front: number; rear: number; left: number; right: number } | null;
};

export type ComplianceHint = {
  key: string;
  label: string;
  status: "pass" | "fail" | "info";
  detail: string;
};

export function computeEnvelopeMetrics(data: EnvelopeData, roadWidthMm: number): EnvelopeMetrics {
  const plotAreaMm2 = data.plot ? polygonArea(data.plot) : data.plotArea || 0;
  const footprintMm2 = data.building ? polygonArea(data.building) : (data.floors[0] ? polygonArea(data.floors[0].polygon) : 0);
  const floorAreaMm2 = data.floors.reduce((sum, floor) => sum + polygonArea(floor.polygon), 0);
  const coveragePct = plotAreaMm2 > 0 && footprintMm2 > 0 ? (footprintMm2 / plotAreaMm2) * 100 : null;
  const far = plotAreaMm2 > 0 && floorAreaMm2 > 0 ? floorAreaMm2 / plotAreaMm2 : null;

  let actualSetbacks: EnvelopeMetrics["actualSetbacks"] = null;
  if (data.plot && data.building) {
    const p = polygonBounds(data.plot);
    const b = polygonBounds(data.building);
    actualSetbacks = {
      front: b.minY - p.minY,
      rear: p.maxY - b.maxY,
      left: b.minX - p.minX,
      right: p.maxX - b.maxX,
    };
  }

  return {
    plotAreaMm2,
    footprintMm2,
    coveragePct,
    far,
    floors: data.floors.length,
    heightMm: data.height,
    heightAllowedMm: data.heightAllowed,
    roadWidthMm,
    actualSetbacks,
  };
}

/**
 * Compliance hints derived only from the envelope payload. Limits that the API does
 * not return (coverage and FAR caps) are reported as information, not as pass/fail.
 */
export function complianceHints(data: EnvelopeData, metrics: EnvelopeMetrics): ComplianceHint[] {
  const hints: ComplianceHint[] = [];
  const tolerance = 10; // mm

  if (data.heightAllowed > 0) {
    const ok = data.height <= data.heightAllowed + tolerance;
    hints.push({
      key: "height",
      label: "Building height",
      status: ok ? "pass" : "fail",
      detail: `${(data.height / 1000).toFixed(2)} m against a ${(data.heightAllowed / 1000).toFixed(2)} m limit for this road width`,
    });
  } else {
    hints.push({
      key: "height",
      label: "Building height",
      status: "info",
      detail: "The rule pack does not return a height limit for this plot.",
    });
  }

  const s = data.setbacks;
  if (s && metrics.actualSetbacks) {
    const checks: { key: keyof typeof s; label: string; actual: number }[] = [
      { key: "front", label: "Front setback", actual: metrics.actualSetbacks.front },
      { key: "rear", label: "Rear setback", actual: metrics.actualSetbacks.rear },
      { key: "left", label: "Left setback", actual: metrics.actualSetbacks.left },
      { key: "right", label: "Right setback", actual: metrics.actualSetbacks.right },
    ];
    const failing = checks.filter((c) => c.actual + tolerance < s[c.key]);
    hints.push({
      key: "setbacks",
      label: "Setbacks",
      status: failing.length === 0 ? "pass" : "fail",
      detail:
        failing.length === 0
          ? "Measured setbacks meet the required front, rear and side distances."
          : failing.map((c) => `${c.label.toLowerCase()} ${(c.actual / 1000).toFixed(2)} m of ${(s[c.key] / 1000).toFixed(2)} m`).join("; "),
    });
  }

  hints.push({
    key: "coverage",
    label: "Coverage and FAR limits",
    status: "info",
    detail: "Coverage and FAR caps are checked in the compliance checks, not in this envelope view.",
  });

  return hints;
}
