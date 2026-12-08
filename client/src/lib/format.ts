export type Units = "metric" | "imperial";

const MM_PER_INCH = 25.4;
const SQFT_PER_M2 = 10.7639;

/** Mirrored from the signed-in user's saved preference by AuthProvider. */
export function preferredUnits(): Units {
  if (typeof window === "undefined") return "metric";
  return window.localStorage.getItem("anumati.units") === "imperial" ? "imperial" : "metric";
}

export function formatLength(mm: number | null | undefined, units: Units = preferredUnits()): string {
  if (mm === null || mm === undefined || Number.isNaN(mm)) return "—";
  if (units === "metric") return `${(mm / 1000).toFixed(2)} m`;
  const totalInches = Math.round(mm / MM_PER_INCH);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}′ ${inches}″`;
}

export function formatLengthShort(mm: number | null | undefined, units: Units = preferredUnits()): string {
  if (mm === null || mm === undefined) return "—";
  return units === "metric" ? `${(mm / 1000).toFixed(2)} m` : `${(mm / 304.8).toFixed(1)} ft`;
}

export function formatArea(mm2: number | null | undefined, units: Units = preferredUnits()): string {
  if (mm2 === null || mm2 === undefined || Number.isNaN(mm2)) return "—";
  const m2 = mm2 / 1_000_000;
  if (units === "metric") return `${m2.toFixed(1)} m²`;
  return `${(m2 * SQFT_PER_M2).toLocaleString("en-IN", { maximumFractionDigits: 0 })} sq ft`;
}

export function formatAreaBoth(mm2: number | null | undefined): string {
  if (mm2 === null || mm2 === undefined) return "—";
  const m2 = mm2 / 1_000_000;
  return `${m2.toFixed(1)} m² (${(m2 * SQFT_PER_M2).toLocaleString("en-IN", { maximumFractionDigits: 0 })} sq ft)`;
}

export function formatRatio(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return value.toFixed(2);
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${value.toFixed(1)} %`;
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return Math.round(value).toLocaleString("en-IN");
}

export function formatLitres(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${Math.round(value).toLocaleString("en-IN")} L`;
}

export function formatValue(value: number | null | undefined, unit: string | null | undefined, units: Units = preferredUnits()): string {
  if (value === null || value === undefined) return "—";
  switch (unit) {
    case "mm": return formatLength(value, units);
    case "m2": return formatArea(value, units);
    case "ratio": return formatRatio(value);
    case "pct": return formatPercent(value);
    case "litre": return formatLitres(value);
    case "bool": return value ? "Yes" : "No";
    default: return formatNumber(value);
  }
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export function relativeDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  const diff = date.getTime() - Date.now();
  const days = Math.round(diff / 86_400_000);
  if (Math.abs(days) < 1) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  if (days < 0) return `${Math.abs(days)} days ago`;
  if (days < 30) return `in ${days} days`;
  return formatDate(date);
}

export function daysUntil(value: string | Date | null | undefined): number | null {
  if (!value) return null;
  const date = typeof value === "string" ? new Date(value) : value;
  return Math.ceil((date.getTime() - Date.now()) / 86_400_000);
}
