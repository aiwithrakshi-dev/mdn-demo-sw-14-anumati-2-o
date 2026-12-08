import type { Point } from "@shared/constants";

export type DrawingKind = "dxf" | "pdf";

export type DrawingRow = {
  id: string;
  orgId: string;
  projectId: string;
  revisionId: string;
  kind: DrawingKind;
  fileName: string;
  filePath: string | null;
  page: number;
  scaleCalibration: unknown;
  layerMap: Record<string, string> | null;
  thumbnailPath: string | null;
  status: "processing" | "ready" | "error";
  error: string | null;
  deletedAt: string | null;
  createdAt: string;
};

export type GeometryRow = {
  id: string;
  orgId?: string;
  revisionId: string;
  drawingId: string | null;
  layer: string;
  polygon: Point[];
  source: "dxf" | "traced";
  createdAt?: string;
};

export type RevisionLite = {
  id: string;
  number: number;
  sanctioned?: boolean;
  note?: string;
  createdAt?: string;
};

export type ProjectSummary = {
  id: string;
  name: string;
  clientName?: string;
  surveyNo?: string | null;
  address?: string | null;
  zone?: string;
  roadWidthMm: number;
  plotShape?: { width_mm: number; depth_mm: number } | null;
  latestRevision: RevisionLite | null;
  revisions?: RevisionLite[];
  nextAction?: string;
};

export type PlanValueRow = {
  id: string;
  revisionId: string;
  key: string;
  value: number;
  unit: string;
  source: string;
};

export type DrawingDetail = {
  drawing: DrawingRow;
  geometry: GeometryRow[];
  findings: { id: string; ruleCode?: string; title?: string; status: string; message?: string }[];
  check: { id: string; ranAt: string } | null;
};

export type DrawingFileSize = number | null;

export type Calibration = {
  points: [Point, Point];
  realMm: number;
  mmPerUnit: number;
  savedAt: string;
};

export type EnvelopeFloor = {
  layer: string;
  polygon: Point[];
  height: number;
  violations: string[];
};

export type EnvelopeData = {
  plot: Point[] | null;
  building: Point[] | null;
  floors: EnvelopeFloor[];
  setbacks: { front: number; rear: number; left: number; right: number };
  heightAllowed: number;
  height: number;
  plotArea: number;
  pack?: { id: string; name: string; version: number; status: string } | null;
};

export const DRAWING_KIND_LABEL: Record<DrawingKind, string> = {
  dxf: "DXF",
  pdf: "PDF",
};

export const LAYER_LABEL: Record<string, string> = {
  plot: "Plot boundary",
  building: "Ground floor",
  floor_1: "First floor",
  floor_2: "Second floor",
  floor_3: "Third floor",
  floor_4: "Fourth floor",
  parking: "Parking",
  open_space: "Open space",
  section: "Section",
};

export function layerLabel(layer: string): string {
  return LAYER_LABEL[layer] ?? layer;
}
