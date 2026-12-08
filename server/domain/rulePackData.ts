import type { Condition, Expr, LookupTable, RuleDefinition } from "./rules";

/** Millimetre / square-millimetre constants keep the seed readable. */
const M = 1000;
const M2 = 1_000_000;

export type ChecklistItemDef = {
  type: string;
  title: string;
  reason: string;
  requiredWhen?: Condition[];
  requiresExpiry?: boolean;
};

export type PackSeed = {
  key: string;
  name: string;
  jurisdiction: { name: string; state: string; authority: string };
  applicationType: string;
  version: number;
  status: "sample" | "draft" | "notified";
  effectiveFromDaysAgo: number;
  tolerancePct: number;
  notes: string;
  sources: { title: string; documentRef: string }[];
  tables: LookupTable[];
  rules: RuleDefinition[];
  checklist: ChecklistItemDef[];
};

const by = (key: string): Expr => ({ op: "var", key });
const n = (value: number): Expr => ({ op: "const", value });
const lookup = (table: string, key: string, column: string): Expr => ({ op: "lookup", table, by: key, column });
const mul = (a: number, key: string): Expr => ({ op: "arith", fn: "mul", args: [n(a), by(key)] });
const div = (key: string, a: number): Expr => ({ op: "arith", fn: "div", args: [by(key), n(a)] });

const setbackTable: LookupTable = {
  key: "setbacks_by_plot_area",
  label: "Minimum setbacks by plot area",
  columns: ["plot_area_mm2_max", "front_mm", "rear_mm", "left_mm", "right_mm"],
  rows: [
    { plot_area_mm2_max: 120 * M2, front_mm: 1.2 * M, rear_mm: 1.0 * M, left_mm: 0, right_mm: 0 },
    { plot_area_mm2_max: 240 * M2, front_mm: 1.5 * M, rear_mm: 1.2 * M, left_mm: 1.0 * M, right_mm: 1.0 * M },
    { plot_area_mm2_max: 600 * M2, front_mm: 2.0 * M, rear_mm: 1.5 * M, left_mm: 1.5 * M, right_mm: 1.5 * M },
    { plot_area_mm2_max: 2000 * M2, front_mm: 3.0 * M, rear_mm: 2.0 * M, left_mm: 2.0 * M, right_mm: 2.0 * M },
    { plot_area_mm2_max: 9e12, front_mm: 4.0 * M, rear_mm: 3.0 * M, left_mm: 3.0 * M, right_mm: 3.0 * M },
  ],
};

const farTable: LookupTable = {
  key: "far_by_road_width",
  label: "Permissible FAR by abutting road width",
  columns: ["road_width_mm_max", "far"],
  rows: [
    { road_width_mm_max: 6 * M, far: 1.5 },
    { road_width_mm_max: 9 * M, far: 1.75 },
    { road_width_mm_max: 12 * M, far: 2.25 },
    { road_width_mm_max: 18 * M, far: 2.75 },
    { road_width_mm_max: 9e9, far: 3.25 },
  ],
};

const coverageTable: LookupTable = {
  key: "coverage_by_road_width",
  label: "Maximum ground coverage by abutting road width",
  columns: ["road_width_mm_max", "coverage_pct"],
  rows: [
    { road_width_mm_max: 6 * M, coverage_pct: 55 },
    { road_width_mm_max: 9 * M, coverage_pct: 60 },
    { road_width_mm_max: 12 * M, coverage_pct: 65 },
    { road_width_mm_max: 18 * M, coverage_pct: 70 },
    { road_width_mm_max: 9e9, coverage_pct: 75 },
  ],
};

const heightTable: LookupTable = {
  key: "height_by_road_width",
  label: "Maximum building height by abutting road width",
  columns: ["road_width_mm_max", "height_mm"],
  rows: [
    { road_width_mm_max: 6 * M, height_mm: 9 * M },
    { road_width_mm_max: 9 * M, height_mm: 11 * M },
    { road_width_mm_max: 12 * M, height_mm: 15 * M },
    { road_width_mm_max: 18 * M, height_mm: 18 * M },
    { road_width_mm_max: 9e9, height_mm: 24 * M },
  ],
};

type RuleInput = Omit<RuleDefinition, "tests" | "page"> & { page?: number; testInputs?: Record<string, number | boolean>[] };

const base: Record<string, number | boolean> = {
  plot_area_mm2: 1200 * M2,
  plot_width_mm: 30 * M,
  plot_depth_mm: 40 * M,
  ground_footprint_mm2: 660 * M2,
  total_counted_area_mm2: 1900 * M2,
  floors: 3,
  setback_front_mm: 4 * M,
  setback_rear_mm: 2.5 * M,
  setback_left_mm: 2.5 * M,
  setback_right_mm: 2.5 * M,
  building_height_mm: 9.5 * M,
  parking_spaces: 4,
  parking_aisle_mm: 4 * M,
  two_wheeler_spaces: 3,
  rwh_capacity_l: 15000,
  stair_width_mm: 1.2 * M,
  open_space_mm2: 300 * M2,
  units_count: 2,
  road_width_mm: 9 * M,
  basement_area_mm2: 300 * M2,
  balcony_projection_mm: 600,
  compound_wall_height_mm: 1500,
  sump_distance_mm: 2 * M,
  septic_distance_mm: 3 * M,
  water_sump_l: 5000,
  floor_height_mm: 3200,
  canopy_projection_mm: 500,
  fire_noc_attached: 1,
  solar_heating: 1,
  ev_charging: 1,
  ramp_provided: 1,
  lift_provided: 1,
  fire_access_width_mm: 5 * M,
  rear_open_space_mm: 2.5 * M,
  sewage_treatment: 1,
};

export const BASE_INPUTS = base;

function rule(r: RuleInput): RuleDefinition {
  return {
    page: 12,
    tolerancePct: 5,
    tests: [],
    ...r,
  };
}

const bengaluruRules: RuleInput[] = [
  rule({
    code: "SB-F", title: "Front setback", category: "Setbacks", clauseRef: "4.2.1", page: 14,
    clauseText: "No building shall be erected within the front setback measured from the road boundary. The front setback shall be the greater of the value in Table 4.2 and 10 % of the plot depth.",
    kind: "limit", measured: by("setback_front_mm"), allowed: lookup("setbacks_by_plot_area", "plot_area_mm2", "front_mm"), cmp: "gte", unit: "mm",
    location: { layer: "building", edge: "front" },
    fixTemplate: "Move the front wall {{diff_m}} m back from the road boundary.",
    explanationTemplate: "The front setback is {{measured}}; clause 4.2.1 requires {{allowed}} for this plot area. The plan {{verb}} this requirement.",
  }),
  rule({
    code: "SB-R", title: "Rear setback", category: "Setbacks", clauseRef: "4.2.2", page: 14,
    clauseText: "The rear setback shall not be less than the value in Table 4.2 for the plot area, and in no case less than 1.0 m.",
    kind: "limit", measured: by("setback_rear_mm"), allowed: lookup("setbacks_by_plot_area", "plot_area_mm2", "rear_mm"), cmp: "gte", unit: "mm",
    location: { layer: "building", edge: "rear" },
    fixTemplate: "Move the rear wall {{diff_m}} m inward.",
    explanationTemplate: "The rear setback is {{measured}}; clause 4.2.2 requires {{allowed}} for this plot area. The plan {{verb}} this requirement.",
  }),
  rule({
    code: "SB-L", title: "Left setback", category: "Setbacks", clauseRef: "4.2.3", page: 15,
    clauseText: "The left setback shall be the value in Table 4.2 for the plot area. Detached plots shall maintain the full setback on both sides.",
    kind: "limit", measured: by("setback_left_mm"), allowed: lookup("setbacks_by_plot_area", "plot_area_mm2", "left_mm"), cmp: "gte", unit: "mm",
    location: { layer: "building", edge: "left" },
    fixTemplate: "Move the left wall {{diff_m}} m inward.",
  }),
  rule({
    code: "SB-RT", title: "Right setback", category: "Setbacks", clauseRef: "4.2.3", page: 15,
    clauseText: "The right setback shall be the value in Table 4.2 for the plot area. Detached plots shall maintain the full setback on both sides.",
    kind: "limit", measured: by("setback_right_mm"), allowed: lookup("setbacks_by_plot_area", "plot_area_mm2", "right_mm"), cmp: "gte", unit: "mm",
    location: { layer: "building", edge: "right" },
    fixTemplate: "Move the right wall {{diff_m}} m inward.",
  }),
  rule({
    code: "FAR", title: "Floor area ratio", category: "Density", clauseRef: "5.1", page: 21,
    clauseText: "The FAR shall not exceed the value in Table 5.1 for the width of the abutting road. Parking and stair headroom are excluded from the counted floor area.",
    kind: "limit", measured: div("total_counted_area_mm2", 1), allowed: { op: "arith", fn: "mul", args: [by("plot_area_mm2"), lookup("far_by_road_width", "road_width_mm", "far")] }, cmp: "lte", unit: "m2",
    location: { layer: "building" },
    fixTemplate: "Reduce total counted floor area by {{diff_m2}} m², or remove that area from the top floor.",
    explanationTemplate: "The counted floor area is {{measured}} (FAR {{measured_ratio}}); clause 5.1 permits {{allowed}} on this road width. The plan {{verb}} this requirement.",
  }),
  rule({
    code: "COV", title: "Ground coverage", category: "Density", clauseRef: "5.2", page: 21,
    clauseText: "Ground coverage shall not exceed the percentage in Table 5.2 for the abutting road width. Coverage is the ground-floor footprint divided by plot area.",
    kind: "limit", measured: by("ground_footprint_mm2"), allowed: { op: "arith", fn: "div", args: [{ op: "arith", fn: "mul", args: [by("plot_area_mm2"), lookup("coverage_by_road_width", "road_width_mm", "coverage_pct")] }, n(100)] }, cmp: "lte", unit: "m2",
    location: { layer: "building" },
    fixTemplate: "Reduce the ground-floor footprint by {{diff_m2}} m² or trim the projection.",
  }),
  rule({
    code: "HGT", title: "Building height", category: "Height", clauseRef: "6.1", page: 26,
    clauseText: "Building height, measured from the average ground level to the top of the parapet, shall not exceed Table 6.1 for the abutting road width.",
    kind: "limit", measured: by("building_height_mm"), allowed: lookup("height_by_road_width", "road_width_mm", "height_mm"), cmp: "lte", unit: "mm",
    location: { layer: "building" },
    fixTemplate: "Reduce the building height by {{diff_m}} m; remove or lower the top floor.",
  }),
  rule({
    code: "PLOT-MIN", title: "Minimum plot size", category: "Plot", clauseRef: "3.1", page: 8,
    clauseText: "No new residential building shall be permitted on a plot smaller than 60 m².",
    kind: "limit", measured: by("plot_area_mm2"), allowed: n(60 * M2), cmp: "gte", unit: "m2",
    fixTemplate: "The plot is below the minimum size; a building permit cannot be issued for this subdivision.",
  }),
  rule({
    code: "PLOT-W", title: "Minimum plot width", category: "Plot", clauseRef: "3.2", page: 8,
    clauseText: "The minimum width of a residential plot shall be 6.0 m at the road frontage.",
    kind: "limit", measured: by("plot_width_mm"), allowed: n(6 * M), cmp: "gte", unit: "mm",
    fixTemplate: "The frontage is {{diff_m}} m short of the minimum; merge with the adjoining plot or apply for a variation.",
  }),
  rule({
    code: "ROAD-MIN", title: "Minimum approach road", category: "Plot", clauseRef: "3.4", page: 9,
    clauseText: "Every building plot shall abut a road of at least 6.0 m width, or a approved private road of the same width.",
    kind: "limit", measured: by("road_width_mm"), allowed: n(6 * M), cmp: "gte", unit: "mm",
    fixTemplate: "Record the road width certificate for the approach road; the recorded width is {{diff_m}} m short.",
  }),
  rule({
    code: "UNITS", title: "Dwelling units on small plots", category: "Density", clauseRef: "5.4", page: 23,
    clauseText: "A plot of less than 600 m² shall not carry more than four dwelling units.",
    appliesWhen: [{ key: "plot_area_mm2", op: "lt", value: 600 * M2 }],
    kind: "limit", measured: by("units_count"), allowed: n(4), cmp: "lte", unit: "count",
    fixTemplate: "Reduce the number of units by {{diff}}.",
  }),
  rule({
    code: "PARK", title: "Car parking provision", category: "Parking", clauseRef: "7.1", page: 31,
    clauseText: "One car parking space shall be provided for each dwelling unit, plus one visitor space for every four units.",
    kind: "limit", measured: by("parking_spaces"), allowed: { op: "arith", fn: "add", args: [by("units_count"), n(1)] }, cmp: "gte", unit: "count",
    location: { layer: "parking" },
    fixTemplate: "Add {{diff}} parking space(s) within the plot or stilt floor.",
  }),
  rule({
    code: "PARK-2W", title: "Two-wheeler parking", category: "Parking", clauseRef: "7.2", page: 31,
    clauseText: "One two-wheeler parking space shall be provided for each dwelling unit.",
    kind: "limit", measured: by("two_wheeler_spaces"), allowed: by("units_count"), cmp: "gte", unit: "count",
    location: { layer: "parking" },
    fixTemplate: "Add {{diff}} two-wheeler parking space(s).",
  }),
  rule({
    code: "PARK-AISLE", title: "Parking aisle width", category: "Parking", clauseRef: "7.4", page: 32,
    clauseText: "The minimum clear width of a parking aisle shall be 3.0 m for 90-degree parking.",
    kind: "limit", measured: by("parking_aisle_mm"), allowed: n(3 * M), cmp: "gte", unit: "mm",
    fixTemplate: "Widen the parking aisle by {{diff_m}} m.",
  }),
  rule({
    code: "EV", title: "EV charging point", category: "Parking", clauseRef: "7.6", page: 33,
    clauseText: "Buildings with ten or more car parking spaces shall provide at least one electric vehicle charging point.",
    appliesWhen: [{ key: "parking_spaces", op: "gte", value: 10 }],
    kind: "condition", measured: by("ev_charging"), unit: "bool",
    fixTemplate: "Provide one EV charging point in the parking area and record it on the plan.",
  }),
  rule({
    code: "RWH", title: "Rainwater harvesting capacity", category: "Rainwater", clauseRef: "9.1", page: 41,
    clauseText: "Every new building shall provide rainwater harvesting with a storage or recharge capacity of at least 20 litres per square metre of roof area, and never less than 6,000 litres.",
    kind: "limit", measured: by("rwh_capacity_l"), allowed: { op: "max", args: [{ op: "arith", fn: "div", args: [{ op: "arith", fn: "mul", args: [by("ground_footprint_mm2"), n(20)] }, n(1_000_000)] }, n(6000)] }, cmp: "gte", unit: "litre",
    fixTemplate: "Provide a rainwater harvesting sump of at least {{allowed_l}} litres; it is {{diff_l}} litres short.",
  }),
  rule({
    code: "RWH-SUMP", title: "RWH sump distance from boundary", category: "Rainwater", clauseRef: "9.3", page: 42,
    clauseText: "A rainwater harvesting sump shall be set back at least 1.0 m from the plot boundary.",
    kind: "limit", measured: by("sump_distance_mm"), allowed: n(1 * M), cmp: "gte", unit: "mm",
    fixTemplate: "Move the sump {{diff_m}} m away from the boundary.",
  }),
  rule({
    code: "SOLAR", title: "Solar water heating", category: "Energy", clauseRef: "10.1", page: 45,
    clauseText: "Residential buildings with three or more dwelling units shall install solar water heating systems with a minimum collector area of 1 m² per unit.",
    appliesWhen: [{ key: "units_count", op: "gte", value: 3 }],
    kind: "condition", measured: by("solar_heating"), unit: "bool",
    fixTemplate: "Provide solar water heating for the building and mark the collectors on the roof plan.",
  }),
  rule({
    code: "FIRE-NOC", title: "Fire NOC", category: "Fire", clauseRef: "11.1", page: 49,
    clauseText: "A No Objection Certificate from the Karnataka State Fire and Emergency Services is required for buildings above 15 m in height.",
    appliesWhen: [{ key: "building_height_mm", op: "gt", value: 15 * M }],
    kind: "condition", measured: by("fire_noc_attached"), unit: "bool",
    fixTemplate: "Obtain the Fire NOC and attach it to the document checklist before submission.",
  }),
  rule({
    code: "FIRE-ACCESS", title: "Fire tender access", category: "Fire", clauseRef: "11.3", page: 50,
    clauseText: "Buildings above 15 m in height shall have a clear fire tender access of at least 4.5 m width around the building.",
    appliesWhen: [{ key: "building_height_mm", op: "gt", value: 15 * M }],
    kind: "limit", measured: by("fire_access_width_mm"), allowed: n(4.5 * M), cmp: "gte", unit: "mm",
    fixTemplate: "Provide a fire tender access {{diff_m}} m wider along the building.",
  }),
  rule({
    code: "STAIR", title: "Staircase width", category: "Access", clauseRef: "12.2", page: 55,
    clauseText: "The minimum clear width of a staircase in a residential building shall be 1.0 m.",
    kind: "limit", measured: by("stair_width_mm"), allowed: n(1 * M), cmp: "gte", unit: "mm",
    fixTemplate: "Widen the staircase by {{diff_m}} m to meet the minimum clear width.",
  }),
  rule({
    code: "OPEN", title: "Open space", category: "Setbacks", clauseRef: "4.5", page: 17,
    clauseText: "At least 15 % of the plot area shall remain as unpaved open space, including the mandatory setbacks.",
    kind: "limit", measured: by("open_space_mm2"), allowed: { op: "arith", fn: "div", args: [{ op: "arith", fn: "mul", args: [by("plot_area_mm2"), n(15)] }, n(100)] }, cmp: "gte", unit: "m2",
    fixTemplate: "Keep at least {{allowed_m2}} m² unpaved; {{diff_m2}} m² more is needed.",
  }),
  rule({
    code: "OPEN-REAR", title: "Rear open space", category: "Setbacks", clauseRef: "4.6", page: 17,
    clauseText: "The rear open space shall be at least 1.0 m and shall not be roofed over.",
    kind: "limit", measured: by("rear_open_space_mm"), allowed: n(1 * M), cmp: "gte", unit: "mm",
    fixTemplate: "Clear the rear open space; {{diff_m}} m is covered or built over.",
  }),
  rule({
    code: "BASE", title: "Basement extent", category: "Density", clauseRef: "5.6", page: 24,
    clauseText: "A basement shall not extend beyond the ground-floor footprint and shall be used only for parking, storage or services.",
    kind: "limit", measured: by("basement_area_mm2"), allowed: by("ground_footprint_mm2"), cmp: "lte", unit: "m2",
    fixTemplate: "Reduce the basement by {{diff_m2}} m² so that it stays under the footprint.",
  }),
  rule({
    code: "BALCONY", title: "Balcony projection", category: "Projections", clauseRef: "4.8", page: 19,
    clauseText: "Balconies may project into the setback by up to 0.75 m, and the projection shall not reduce the setback below the minimum.",
    kind: "limit", measured: by("balcony_projection_mm"), allowed: n(750), cmp: "lte", unit: "mm",
    location: { layer: "building" },
    fixTemplate: "Reduce the balcony projection by {{diff_m}} m.",
  }),
  rule({
    code: "CANOPY", title: "Canopy projection", category: "Projections", clauseRef: "4.9", page: 19,
    clauseText: "A porch or canopy may project up to 0.60 m into the front setback at a clear height of 2.4 m.",
    kind: "limit", measured: by("canopy_projection_mm"), allowed: n(600), cmp: "lte", unit: "mm",
    fixTemplate: "Trim the canopy projection by {{diff_m}} m.",
  }),
  rule({
    code: "COMPOUND", title: "Compound wall height", category: "Projections", clauseRef: "4.10", page: 20,
    clauseText: "A compound wall shall not exceed 1.8 m in height above the road level.",
    kind: "limit", measured: by("compound_wall_height_mm"), allowed: n(1800), cmp: "lte", unit: "mm",
    fixTemplate: "Lower the compound wall by {{diff_m}} m.",
  }),
  rule({
    code: "FLOOR-H", title: "Floor-to-floor height", category: "Height", clauseRef: "6.3", page: 27,
    clauseText: "The floor-to-floor height of residential floors shall not exceed 3.6 m, except for the ground floor which may be 4.2 m.",
    kind: "limit", measured: by("floor_height_mm"), allowed: n(3600), cmp: "lte", unit: "mm",
    fixTemplate: "Reduce the floor-to-floor height by {{diff_m}} m.",
  }),
  rule({
    code: "SEPTIC", title: "Septic tank distance", category: "Sanitation", clauseRef: "13.4", page: 61,
    clauseText: "A septic tank shall be at least 2.0 m from the plot boundary and 3.0 m from a drinking water source.",
    kind: "limit", measured: by("septic_distance_mm"), allowed: n(2 * M), cmp: "gte", unit: "mm",
    fixTemplate: "Move the septic tank {{diff_m}} m away from the boundary.",
  }),
  rule({
    code: "WATER-SUMP", title: "Water storage", category: "Sanitation", clauseRef: "13.6", page: 62,
    clauseText: "Residential buildings shall provide overhead and sump storage of at least 1,500 litres per dwelling unit.",
    kind: "limit", measured: by("water_sump_l"), allowed: { op: "arith", fn: "mul", args: [by("units_count"), n(1500)] }, cmp: "gte", unit: "litre",
    fixTemplate: "Increase water storage by {{diff_l}} litres.",
  }),
  rule({
    code: "LIFT", title: "Passenger lift", category: "Access", clauseRef: "12.6", page: 57,
    clauseText: "A passenger lift is required in residential buildings with more than four floors.",
    appliesWhen: [{ key: "floors", op: "gt", value: 4 }],
    kind: "condition", measured: by("lift_provided"), unit: "bool",
    fixTemplate: "Provide a passenger lift serving every floor and show the shaft on the plans.",
  }),
  rule({
    code: "RAMP", title: "Accessible ramp", category: "Access", clauseRef: "12.9", page: 58,
    clauseText: "An accessible ramp with a gradient no steeper than 1:12 shall be provided at the main entrance of a commercial building.",
    appliesWhen: [{ key: "use_type", op: "eq", value: "commercial" }],
    kind: "condition", measured: by("ramp_provided"), unit: "bool",
    fixTemplate: "Provide an accessible ramp at the main entrance and dimension it on the plan.",
  }),
  rule({
    code: "COMM-SB", title: "Commercial front setback", category: "Setbacks", clauseRef: "4.12", page: 20,
    clauseText: "A commercial building shall maintain a front setback of at least 4.0 m for parking and pedestrian movement.",
    appliesWhen: [{ key: "use_type", op: "eq", value: "commercial" }],
    kind: "limit", measured: by("setback_front_mm"), allowed: n(4 * M), cmp: "gte", unit: "mm",
    location: { layer: "building", edge: "front" },
    fixTemplate: "Move the commercial frontage {{diff_m}} m back.",
  }),
  rule({
    code: "STP", title: "Sewage treatment", category: "Sanitation", clauseRef: "13.8", page: 63,
    clauseText: "Buildings generating more than 20,000 litres per day of sewage shall provide an on-site sewage treatment plant.",
    appliesWhen: [{ key: "units_count", op: "gte", value: 20 }],
    kind: "condition", measured: by("sewage_treatment"), unit: "bool",
    fixTemplate: "Provide an on-site STP and attach the BWSSB approval.",
  }),
  rule({
    code: "TOILET-OK", title: "Sanitary provision", category: "Sanitation", clauseRef: "13.2", page: 60,
    clauseText: "Every dwelling unit shall have at least one water closet and one bathing area.",
    kind: "condition", measured: by("units_count"), unit: "bool",
    fixTemplate: "Show a water closet and bathing area in every unit.",
  }),
  rule({
    code: "SETBACK-CORNER", title: "Corner plot setback", category: "Setbacks", clauseRef: "4.3", page: 15,
    clauseText: "On a corner plot the front setback shall be maintained on both road frontages.",
    appliesWhen: [{ key: "corner_plot", op: "eq", value: 1 }],
    kind: "limit", measured: by("setback_right_mm"), allowed: lookup("setbacks_by_plot_area", "plot_area_mm2", "front_mm"), cmp: "gte", unit: "mm",
    location: { layer: "building", edge: "right" },
    fixTemplate: "Maintain the full front setback on the side road: move the right wall {{diff_m}} m inward.",
  }),
  rule({
    code: "PARKING-HEIGHT", title: "Parking floor clear height", category: "Parking", clauseRef: "7.5", page: 32,
    clauseText: "A covered parking floor shall have a clear height of at least 2.4 m.",
    kind: "limit", measured: by("parking_clear_height_mm"), allowed: n(2400), cmp: "gte", unit: "mm",
    fixTemplate: "Raise the parking floor clear height by {{diff_m}} m.",
  }),
  rule({
    code: "FAR-SLOPE", title: "FAR on sloping sites", category: "Density", clauseRef: "5.7", page: 25,
    clauseText: "On a plot with a slope steeper than 1 in 10, the FAR shall be reduced by 10 % unless the basement is fully retained.",
    appliesWhen: [{ key: "slope_pct", op: "gt", value: 10 }],
    kind: "limit", measured: by("total_counted_area_mm2"), allowed: { op: "arith", fn: "mul", args: [{ op: "arith", fn: "mul", args: [by("plot_area_mm2"), lookup("far_by_road_width", "road_width_mm", "far")] }, n(0.9)] }, cmp: "lte", unit: "m2",
    fixTemplate: "Reduce counted floor area by {{diff_m2}} m² on this sloping site.",
  }),
  rule({
    code: "GREEN", title: "Tree planting", category: "Open space", clauseRef: "4.14", page: 21,
    clauseText: "One tree shall be planted for every 100 m² of plot area, within the open space.",
    kind: "limit", measured: by("trees_planted"), allowed: { op: "max", args: [n(1), { op: "round", value: { op: "arith", fn: "div", args: [by("plot_area_mm2"), n(100 * M2)] } }] }, cmp: "gte", unit: "count",
    fixTemplate: "Plant {{diff}} more tree(s) in the open space and show them on the landscape plan.",
  }),
];

export const BENGALURU_PACK: PackSeed = {
  key: "blr-res-v2",
  name: "Bengaluru, Greater Bengaluru area: residential new building",
  jurisdiction: { name: "Bengaluru, Greater Bengaluru area", state: "Karnataka", authority: "BBMP / BDA" },
  applicationType: "new_building",
  version: 2,
  status: "sample",
  effectiveFromDaysAgo: 31,
  tolerancePct: 5,
  notes: "Version 2 relaxes the rear and left setbacks by 0.25 m for plots up to 600 m². Published after the July council revision.",
  sources: [
    { title: "Karnataka Municipalities Model Building Bye-laws", documentRef: "G.O. No. UDD 78 BMR 2017, 15 March 2017" },
    { title: "BBMP Building Bye-laws (consolidated)", documentRef: "BBMP/Bye-laws/2003/Rev-4" },
    { title: "Revised Master Plan 2015, Zoning Regulations", documentRef: "BDA/RMP-2015/ZR" },
  ],
  tables: [setbackTable, farTable, coverageTable, heightTable],
  rules: bengaluruRules.map((r) => rule(r)),
  checklist: [
    { type: "title_deed", title: "Title deed", reason: "Establishes ownership of the plot for the application." },
    { type: "ekhata", title: "e-Khata certificate", reason: "Required for every building licence application since 2023." },
    { type: "tax_receipt", title: "Property tax receipt", reason: "Shows that property tax is paid up to the current year.", requiresExpiry: true },
    { type: "survey_sketch", title: "Survey sketch", reason: "Confirms the plot dimensions and boundaries used on the plan." },
    { type: "encumbrance", title: "Encumbrance certificate", reason: "Shows 30 years of clear title.", requiresExpiry: true },
    { type: "road_width", title: "Road width certificate", reason: "FAR and coverage depend on the abutting road width." },
    { type: "architect_licence", title: "Architect licence", reason: "The plan must be signed by a registered architect.", requiresExpiry: true },
    { type: "structural", title: "Structural stability certificate", reason: "Required for buildings with more than two floors.", requiredWhen: [{ key: "floors", op: "gt", value: 2 }], requiresExpiry: true },
    { type: "noc_fire", title: "Fire NOC", reason: "Required for buildings above 15 m in height.", requiredWhen: [{ key: "building_height_mm", op: "gt", value: 15000 }], requiresExpiry: true },
    { type: "noc_bwssb", title: "BWSSB water and sewerage NOC", reason: "Confirms water supply and sewerage connections." },
    { type: "ekhata", title: "Khata extract for the adjoining road", reason: "Confirms the road is a public road maintained by the authority." },
    { type: "title_deed", title: "Partition deed or sale deed", reason: "Required when the plot was created by subdivision after 2005." },
    { type: "survey_sketch", title: "Land conversion certificate", reason: "Required when the land use was converted from agricultural." },
    { type: "tax_receipt", title: "Latest tax paid receipt for the building", reason: "Required for additions and alterations.", requiredWhen: [{ key: "application_type", op: "eq", value: "alteration" }] },
    { type: "structural", title: "Structural audit report", reason: "Required for buildings older than 30 years.", requiredWhen: [{ key: "application_type", op: "eq", value: "alteration" }] },
    { type: "architect_licence", title: "Engineer's supervision certificate", reason: "Required for all new buildings above 500 m²." },
    { type: "title_deed", title: "Power of attorney", reason: "Required when the application is signed by a representative." },
    { type: "road_width", title: "Traffic circulation plan", reason: "Required for buildings with more than 20 parking spaces.", requiredWhen: [{ key: "parking_spaces", op: "gte", value: 20 }] },
    { type: "noc_fire", title: "Fire safety plan", reason: "Required for commercial buildings.", requiredWhen: [{ key: "use_type", op: "eq", value: "commercial" }] },
    { type: "encumbrance", title: "Bank NOC", reason: "Required when the plot is mortgaged." },
    { type: "noc_bwssb", title: "Rainwater harvesting certificate", reason: "Confirms the RWH sump has been built as designed." },
    { type: "survey_sketch", title: "Site photographs", reason: "Shows the existing site condition and access road." },
  ],
};

function subsetTables(overrides: { rear?: number; left?: number; far?: number } = {}): LookupTable[] {
  const setbacks = JSON.parse(JSON.stringify(setbackTable)) as LookupTable;
  for (const row of setbacks.rows) {
    if (overrides.rear) row.rear_mm = Math.max(0, Number(row.rear_mm) - overrides.rear);
    if (overrides.left) row.left_mm = Math.max(0, Number(row.left_mm) - overrides.left);
  }
  const far = JSON.parse(JSON.stringify(farTable)) as LookupTable;
  if (overrides.far) for (const row of far.rows) row.far = Number(row.far) - overrides.far;
  return [setbacks, far, coverageTable, heightTable];
}

export const MYSURU_PACK: PackSeed = {
  key: "mys-res-v1",
  name: "Mysuru: residential new building",
  jurisdiction: { name: "Mysuru", state: "Karnataka", authority: "Mysuru City Corporation / MUDA" },
  applicationType: "new_building",
  version: 1,
  status: "sample",
  effectiveFromDaysAgo: 210,
  tolerancePct: 5,
  notes: "First sample version for Mysuru; setbacks follow the old city bye-laws.",
  sources: [{ title: "Mysuru City Corporation Building Bye-laws", documentRef: "MCC/Bye-laws/2019" }],
  tables: subsetTables({ rear: 250, far: 0.25 }),
  rules: bengaluruRules.slice(0, 32).map((r) => rule({ ...r })),
  checklist: BENGALURU_PACK.checklist.slice(0, 12),
};

export const HASSAN_PACK: PackSeed = {
  key: "hsn-res-v1",
  name: "Hassan: residential new building",
  jurisdiction: { name: "Hassan", state: "Karnataka", authority: "Hassan City Municipal Council" },
  applicationType: "new_building",
  version: 1,
  status: "sample",
  effectiveFromDaysAgo: 400,
  tolerancePct: 8,
  notes: "Sample values for Hassan; verify with the municipal council before relying on them.",
  sources: [{ title: "Hassan City Municipal Council Building Bye-laws", documentRef: "HCMC/Bye-laws/2021" }],
  tables: subsetTables({ rear: 0, far: 0 }),
  rules: bengaluruRules.slice(0, 24).map((r) => rule({ ...r })),
  checklist: BENGALURU_PACK.checklist.slice(0, 9),
};

/** Version 1 of the Bengaluru pack, kept so seeded projects can stay pinned to it. */
export const BENGALURU_PACK_V1: PackSeed = {
  ...BENGALURU_PACK,
  key: "blr-res-v1",
  version: 1,
  status: "sample",
  effectiveFromDaysAgo: 420,
  notes: "Original sample pack. Version 2 relaxes the rear and left setbacks by 0.25 m for plots up to 600 m².",
  tables: subsetTables({ rear: -250, left: -250 }),
  rules: bengaluruRules.map((r) => rule({ ...r })),
};
