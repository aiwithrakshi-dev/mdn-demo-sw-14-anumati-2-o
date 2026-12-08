/**
 * Static axonometric drawing of the same plot, envelope and massing as the 3D
 * scene. Used when WebGL is unavailable, when the visitor prefers reduced
 * motion, or while the 3D chunk loads.
 */

const S = 8; // px per metre
const K = Math.cos(Math.PI / 6);
const OX = 280;
const OY = 216;

function px(x: number, y: number, z: number): [number, number] {
  return [OX + (x - z) * K * S, OY + ((x + z) * 0.5 - y) * S];
}

function poly(points: Array<[number, number, number]>): string {
  return points
    .map(([x, y, z]) => {
      const [sx, sy] = px(x, y, z);
      return `${sx.toFixed(1)},${sy.toFixed(1)}`;
    })
    .join(" ");
}

function box(cx: number, cz: number, w: number, d: number, y0: number, y1: number) {
  const x1 = cx - w / 2;
  const x2 = cx + w / 2;
  const z1 = cz - d / 2;
  const z2 = cz + d / 2;
  return {
    top: poly([[x1, y1, z2], [x2, y1, z2], [x2, y1, z1], [x1, y1, z1]]),
    right: poly([[x2, y0, z2], [x2, y1, z2], [x2, y1, z1], [x2, y0, z1]]),
    front: poly([[x1, y0, z2], [x2, y0, z2], [x2, y1, z2], [x1, y1, z2]]),
  };
}

const PLOT: Array<[number, number, number]> = [
  [-15, 0, -9],
  [15, 0, -9],
  [15, 0, 9],
  [-15, 0, 9],
];

const ENVELOPE = { x: 13, z: 6, h: 10 };

const FLOORS = [
  { cx: 0, cz: 0.5, w: 24, d: 10, y0: 0, y1: 3.2, violation: false },
  { cx: 0, cz: 1.2, w: 24, d: 10.8, y0: 3.2, y1: 6.2, violation: true },
  { cx: 0, cz: 0.5, w: 20, d: 8, y0: 6.2, y1: 9.2, violation: false },
];

export function Axonometric({ className }: { className?: string }) {
  // Dimension line offset outside the plot, spanning the front setback.
  const dimA = px(17, 0, 9);
  const dimB = px(17, 0, 6);

  return (
    <svg
      viewBox="0 0 560 400"
      role="img"
      aria-labelledby="axono-title axono-desc"
      className={className}
      preserveAspectRatio="xMidYMid meet"
    >
      <title id="axono-title">Plot, allowed envelope and building massing</title>
      <desc id="axono-desc">
        A 30 by 18 metre plot with a 3 metre front setback envelope. The ground floor sits inside the
        envelope; the second floor projects 0.6 metres into the front setback.
      </desc>

      <defs>
        <pattern id="axono-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" fill="none" stroke="var(--line)" strokeWidth="1" opacity="0.5" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="560" height="400" fill="url(#axono-grid)" opacity="0.45" />

      {/* plot ground */}
      <polygon points={poly(PLOT)} fill="var(--surface)" stroke="var(--line)" strokeWidth="1" />
      <polygon points={poly(PLOT)} fill="none" stroke="var(--ink-2)" strokeWidth="1.4" />

      {/* allowed envelope */}
      <g stroke="var(--primary)" fill="none">
        <polygon
          points={poly([
            [-ENVELOPE.x, ENVELOPE.h, ENVELOPE.z],
            [ENVELOPE.x, ENVELOPE.h, ENVELOPE.z],
            [ENVELOPE.x, ENVELOPE.h, -ENVELOPE.z],
            [-ENVELOPE.x, ENVELOPE.h, -ENVELOPE.z],
          ])}
          strokeWidth="1.3"
          strokeDasharray="5 3"
        />
        {[
          [-ENVELOPE.x, -ENVELOPE.z],
          [ENVELOPE.x, -ENVELOPE.z],
          [ENVELOPE.x, ENVELOPE.z],
          [-ENVELOPE.x, ENVELOPE.z],
        ].map(([x, z]) => {
          const a = px(x, 0, z);
          const b = px(x, ENVELOPE.h, z);
          return <line key={`${x}-${z}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} strokeWidth="1" opacity="0.55" />;
        })}
      </g>

      {/* massing, back to front */}
      {FLOORS.map((floor, index) => {
        const faces = box(floor.cx, floor.cz, floor.w, floor.d, floor.y0, floor.y1);
        const stroke = floor.violation ? "var(--fail)" : "var(--line)";
        const top = floor.violation ? "var(--fail-wash)" : "var(--surface)";
        return (
          <g key={index} stroke={stroke} strokeWidth={floor.violation ? 1.6 : 1} strokeLinejoin="round">
            <polygon points={faces.right} fill="var(--surface-2)" />
            <polygon points={faces.front} fill="var(--surface)" />
            <polygon points={faces.top} fill={top} />
          </g>
        );
      })}

      {/* front setback dimension */}
      <g stroke="var(--ink-2)" strokeWidth="1" fill="none">
        <line x1={dimA[0]} y1={dimA[1]} x2={dimB[0]} y2={dimB[1]} />
        <line x1={dimA[0] - 4} y1={dimA[1] - 4} x2={dimA[0] + 4} y2={dimA[1] + 4} />
        <line x1={dimB[0] - 4} y1={dimB[1] - 4} x2={dimB[0] + 4} y2={dimB[1] + 4} />
        <line x1={dimB[0]} y1={dimB[1]} x2={dimB[0] + 16} y2={dimB[1] - 8} strokeDasharray="2 2" opacity="0.6" />
      </g>
      <text
        x={dimB[0] + 18}
        y={dimB[1] - 8}
        className="label-mono"
        fontSize="10"
        fill="var(--ink-2)"
      >
        3.0 m front
      </text>

      <text x={96} y={344} className="label-mono" fontSize="10" fill="var(--ink-2)">
        PLOT 30.0 × 18.0 m
      </text>
    </svg>
  );
}
