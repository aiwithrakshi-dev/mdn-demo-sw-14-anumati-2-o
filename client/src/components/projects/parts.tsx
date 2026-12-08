import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Numbered step rail with hairline dimension rules between steps. */
export function StepRail({ steps, current, className }: { steps: string[]; current: number; className?: string }) {
  return (
    <ol className={cn("flex items-center gap-2 sm:gap-3", className)} aria-label="Progress">
      {steps.map((label, index) => {
        const step = index + 1;
        const done = step < current;
        const active = step === current;
        return (
          <li
            key={label}
            className="flex min-w-0 flex-1 items-center gap-2"
            aria-current={active ? "step" : undefined}
          >
            <span
              aria-hidden="true"
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs tabular-nums",
                done && "border-pass bg-pass text-white",
                active && "border-primary bg-primary text-white",
                !done && !active && "border-line bg-surface text-ink-2",
              )}
            >
              {done ? <Check className="size-3.5" /> : step}
            </span>
            <span
              className={cn(
                "hidden truncate text-xs sm:block",
                active ? "font-medium text-ink" : "text-ink-2",
              )}
            >
              {label}
              <span className="sr-only">{done ? " (completed)" : active ? " (current step)" : ""}</span>
            </span>
            {step < steps.length && <span className="dim-line hidden min-w-6 flex-1 sm:block" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Schematic plot sketch with dimension lines — drafting-table motif. */
export function PlotSketch({
  widthM,
  depthM,
  roadM,
  className,
}: {
  widthM: number;
  depthM: number;
  roadM: number;
  className?: string;
}) {
  const width = clamp(Number.isFinite(widthM) && widthM > 0 ? widthM : 12, 1, 400);
  const depth = clamp(Number.isFinite(depthM) && depthM > 0 ? depthM : 18, 1, 400);
  const road = clamp(Number.isFinite(roadM) && roadM > 0 ? roadM : 9, 0, 100);

  const maxW = 200;
  const maxH = 120;
  const scale = Math.min(maxW / width, maxH / depth);
  const pw = Math.max(16, width * scale);
  const ph = Math.max(16, depth * scale);
  const x = 70 + (maxW - pw) / 2;
  const y = 26;
  const right = x + pw;
  const bottom = y + ph;
  const roadBand = Math.max(10, Math.min(26, road * scale));

  const fmt = (n: number) => `${Number(n.toFixed(2))}`;

  return (
    <svg
      viewBox="0 0 340 240"
      role="img"
      aria-label={`Plot sketch: ${fmt(width)} metres wide by ${fmt(depth)} metres deep, beside a ${fmt(road)} metre road.`}
      className={cn("w-full", className)}
    >
      <defs>
        <pattern id="anumati-plot-grid" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M10 0H0V10" fill="none" stroke="var(--line)" strokeWidth="0.5" />
        </pattern>
        <pattern id="anumati-road-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--line)" strokeWidth="1" />
        </pattern>
      </defs>

      {/* north arrow */}
      <g aria-hidden="true" transform="translate(312 22)">
        <circle r="11" fill="none" stroke="var(--line)" />
        <path d="M0 -7 L4 5 L0 2 L-4 5 Z" fill="var(--ink-2)" />
        <text y="-15" textAnchor="middle" fontSize="8" fill="var(--ink-2)" fontFamily="var(--font-mono)">N</text>
      </g>

      {/* plot */}
      <rect x={x} y={y} width={pw} height={ph} fill="url(#anumati-plot-grid)" stroke="var(--ink)" strokeWidth="1.25" />
      {/* rear setback guide */}
      <line x1={x} y1={y + 12} x2={right} y2={y + 12} stroke="var(--ink-2)" strokeDasharray="4 4" strokeWidth="0.75" />
      <text x={x + 4} y={y + 9} fontSize="8" fill="var(--ink-2)" fontFamily="var(--font-mono)">REAR</text>

      {/* road */}
      <rect x={x - 14} y={bottom + 8} width={pw + 28} height={roadBand} fill="url(#anumati-road-hatch)" stroke="var(--line)" />
      <text x={x + pw / 2} y={bottom + 8 + roadBand / 2 + 3} textAnchor="middle" fontSize="9" fill="var(--ink-2)" fontFamily="var(--font-mono)">
        ROAD {fmt(road)} m
      </text>

      {/* width dimension */}
      <g stroke="var(--ink-2)" strokeWidth="0.75">
        <line x1={x} y1={bottom + 4} x2={x} y2={bottom + 6} />
        <line x1={right} y1={bottom + 4} x2={right} y2={bottom + 6} />
        <line x1={x} y1={bottom + 5} x2={right} y2={bottom + 5} strokeDasharray="2 2" />
      </g>
      <text x={x + pw / 2} y={bottom + 1} textAnchor="middle" fontSize="9" fill="var(--ink)" fontFamily="var(--font-mono)">
        {fmt(width)} m
      </text>

      {/* depth dimension */}
      <g stroke="var(--ink-2)" strokeWidth="0.75">
        <line x1={right + 4} y1={y} x2={right + 6} y2={y} />
        <line x1={right + 4} y1={bottom} x2={right + 6} y2={bottom} />
        <line x1={right + 5} y1={y} x2={right + 5} y2={bottom} strokeDasharray="2 2" />
      </g>
      <text
        x={right + 12}
        y={y + ph / 2}
        textAnchor="middle"
        fontSize="9"
        fill="var(--ink)"
        fontFamily="var(--font-mono)"
        transform={`rotate(90 ${right + 12} ${y + ph / 2})`}
      >
        {fmt(depth)} m
      </text>

      {/* area label */}
      <text x={x + pw / 2} y={y + ph / 2} textAnchor="middle" fontSize="11" fill="var(--ink-2)" fontFamily="var(--font-mono)">
        {fmt(width * depth)} m²
      </text>

      <text x={12} y={232} fontSize="8" fill="var(--ink-2)" fontFamily="var(--font-mono)" letterSpacing="0.08em">
        SKETCH · NOT TO SCALE
      </text>
    </svg>
  );
}
