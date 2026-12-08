import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useTheme } from "@/contexts/ThemeContext";

function cssToken(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const handler = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener("change", handler);
    return () => query.removeEventListener("change", handler);
  }, []);
  return reduced;
}

function useWebGL(): boolean | null {
  const [supported, setSupported] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      setSupported(Boolean(gl));
    } catch {
      setSupported(false);
    }
  }, []);
  return supported;
}

function House({ colors, still }: { colors: { primary: string; wash: string; line: string; pass: string }; still: boolean }) {
  const group = useRef<Group>(null);
  useFrame((_state, delta) => {
    if (group.current && !still) group.current.rotation.y += delta * 0.35;
  });

  return (
    <group ref={group} position={[0, -0.6, 0]}>
      {/* site grid */}
      <gridHelper args={[4.6, 12, colors.line, colors.line]} position={[0, 0, 0]} />

      {/* road strip */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 2.45]}>
        <planeGeometry args={[4.6, 0.7]} />
        <meshStandardMaterial color={colors.line} />
      </mesh>

      {/* floors */}
      {[0, 1, 2].map((floor) => (
        <mesh key={floor} position={[0, 0.3 + floor * 0.62, 0]} castShadow>
          <boxGeometry args={[1.8, 0.56, 1.5]} />
          <meshStandardMaterial color={colors.primary} roughness={0.5} metalness={0.05} />
        </mesh>
      ))}

      {/* roof */}
      <mesh position={[0, 2.15, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[1.5, 0.5, 4]} />
        <meshStandardMaterial color={colors.pass} roughness={0.6} />
      </mesh>

      {/* plot corner markers */}
      {[
        [-2.2, 0, -2.2],
        [2.2, 0, -2.2],
        [-2.2, 0, 2.2],
        [2.2, 0, 2.2],
      ].map(([x, y, z]) => (
        <mesh key={`${x}-${z}`} position={[x, y + 0.12, z]}>
          <boxGeometry args={[0.06, 0.24, 0.06]} />
          <meshStandardMaterial color={colors.line} />
        </mesh>
      ))}
    </group>
  );
}

function StaticFallback() {
  return (
    <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="Illustration of a checked building on a plot">
      <defs>
        <pattern id="onb-grid" width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M14 0H0V14" fill="none" stroke="var(--line)" strokeWidth="0.6" />
        </pattern>
      </defs>
      <rect width="320" height="200" fill="url(#onb-grid)" opacity="0.6" />
      <rect x="90" y="116" width="140" height="6" fill="var(--line)" />
      <rect x="118" y="86" width="84" height="30" fill="var(--primary-wash)" stroke="var(--primary)" />
      <rect x="126" y="60" width="68" height="26" fill="var(--primary-wash)" stroke="var(--primary)" />
      <path d="M118 60 L160 36 L202 60 Z" fill="var(--pass)" opacity="0.85" />
      <circle cx="222" cy="74" r="12" fill="var(--pass)" />
      <path d="M216 74 L220 78 L228 69" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Small celebratory 3D scene. Falls back to a static illustration when WebGL is unavailable. */
export function CelebrationScene() {
  const { theme } = useTheme();
  const webgl = useWebGL();
  const still = usePrefersReducedMotion();

  const colors = useMemo(
    () => ({
      primary: cssToken("--primary", "#2442a8"),
      wash: cssToken("--primary-wash", "#e6ebf8"),
      line: cssToken("--line", "#dedad0"),
      pass: cssToken("--pass", "#2f7a3e"),
    }),
    // Re-read tokens when the theme changes.
    [theme],
  );

  return (
    <div className="grid-paper h-52 w-full overflow-hidden rounded-md border border-line bg-surface sm:h-60" aria-hidden={webgl === false ? undefined : true}>
      {webgl === false ? (
        <StaticFallback />
      ) : webgl === null ? (
        <div className="flex h-full items-center justify-center text-xs text-ink-2">Preparing preview…</div>
      ) : (
        <SceneBoundary fallback={<StaticFallback />}>
          <Canvas
            dpr={[1, 1.75]}
            camera={{ position: [4.6, 3.4, 5.6], fov: 38 }}
            gl={{ antialias: true, alpha: true }}
          >
            <ambientLight intensity={0.9} />
            <directionalLight position={[5, 8, 4]} intensity={1.1} />
            <directionalLight position={[-4, 2, -3]} intensity={0.35} />
            <House colors={colors} still={still} />
          </Canvas>
        </SceneBoundary>
      )}
    </div>
  );
}
