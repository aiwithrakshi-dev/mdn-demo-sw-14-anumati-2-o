import {
  Component,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Edges, Line } from "@react-three/drei";
import type * as THREE from "three";
import { Axonometric } from "./Axonometric";

type Tokens = {
  paper: string;
  surface: string;
  surface2: string;
  line: string;
  ink: string;
  ink2: string;
  primary: string;
  fail: string;
};

/** Read the live design tokens so the scene follows the theme. */
function readTokens(): Tokens {
  if (typeof window === "undefined") {
    return {
      paper: "#f6f4ee",
      surface: "#ffffff",
      surface2: "#eeebe3",
      line: "#dedad0",
      ink: "#1a1a17",
      ink2: "#5c5a53",
      primary: "#2442a8",
      fail: "#b4321f",
    };
  }
  const style = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    paper: read("--paper", "#f6f4ee"),
    surface: read("--surface", "#ffffff"),
    surface2: read("--surface-2", "#eeebe3"),
    line: read("--line", "#dedad0"),
    ink: read("--ink", "#1a1a17"),
    ink2: read("--ink-2", "#5c5a53"),
    primary: read("--primary", "#2442a8"),
    fail: read("--fail", "#b4321f"),
  };
}

function detectWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
}

function shouldUse3D(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return false;
  return detectWebGL();
}

/* ------------------------------------------------------------------ geometry */

const PLOT = { w: 30, d: 18 };
const ENVELOPE = { w: 26, d: 12, h: 10 };

const FLOORS = [
  { w: 24, h: 3.2, d: 10, y: 0, z: 0.5, violation: false },
  { w: 24, h: 3.0, d: 10.8, y: 3.2, z: 1.2, violation: true },
  { w: 20, h: 3.0, d: 8, y: 6.2, z: 0.5, violation: false },
];

function PlotOutline({ color }: { color: string }) {
  const halfW = PLOT.w / 2;
  const halfD = PLOT.d / 2;
  return (
    <Line
      points={[
        [-halfW, 0.02, -halfD],
        [halfW, 0.02, -halfD],
        [halfW, 0.02, halfD],
        [-halfW, 0.02, halfD],
        [-halfW, 0.02, -halfD],
      ]}
      color={color}
      lineWidth={1.6}
      transparent
      opacity={0.75}
    />
  );
}

function Envelope({ color }: { color: string }) {
  const halfW = ENVELOPE.w / 2;
  const halfD = ENVELOPE.d / 2;
  const h = ENVELOPE.h;
  const corners: Array<[number, number]> = [
    [-halfW, -halfD],
    [halfW, -halfD],
    [halfW, halfD],
    [-halfW, halfD],
  ];
  return (
    <group>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[ENVELOPE.w, h, ENVELOPE.d]} />
        <meshStandardMaterial color={color} transparent opacity={0.045} depthWrite={false} />
      </mesh>
      <Line
        points={[
          [-halfW, h, -halfD],
          [halfW, h, -halfD],
          [halfW, h, halfD],
          [-halfW, h, halfD],
          [-halfW, h, -halfD],
        ]}
        color={color}
        lineWidth={1.3}
        dashed
        dashSize={0.6}
        gapSize={0.35}
      />
      {corners.map(([x, z]) => (
        <Line
          key={`${x}-${z}`}
          points={[
            [x, 0, z],
            [x, h, z],
          ]}
          color={color}
          lineWidth={1}
          transparent
          opacity={0.6}
        />
      ))}
      <Line
        points={[
          [-halfW, 0.02, -halfD],
          [halfW, 0.02, -halfD],
          [halfW, 0.02, halfD],
          [-halfW, 0.02, halfD],
          [-halfW, 0.02, -halfD],
        ]}
        color={color}
        lineWidth={1}
        transparent
        opacity={0.45}
      />
    </group>
  );
}

function Rig({ tokens }: { tokens: Tokens }) {
  const group = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    group.current.rotation.y = Math.sin(t * 0.16) * 0.42 + state.pointer.x * 0.14;
  });

  return (
    <group ref={group}>
      {/* ground */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[PLOT.w, PLOT.d]} />
        <meshStandardMaterial color={tokens.surface} roughness={1} />
      </mesh>
      <gridHelper args={[84, 42, tokens.line, tokens.line]} position={[0, -0.05, 0]} />
      <PlotOutline color={tokens.ink2} />
      <Envelope color={tokens.primary} />

      {FLOORS.map((floor, index) => (
        <mesh key={index} position={[0, floor.y + floor.h / 2, floor.z]} castShadow receiveShadow>
          <boxGeometry args={[floor.w, floor.h, floor.d]} />
          <meshStandardMaterial
            color={floor.violation ? tokens.surface2 : tokens.surface}
            roughness={0.95}
            metalness={0}
          />
          <Edges
            color={floor.violation ? tokens.fail : tokens.ink2}
            lineWidth={floor.violation ? 2 : 1}
          />
        </mesh>
      ))}
    </group>
  );
}

function PlotScene() {
  const [tokens] = useState<Tokens>(readTokens);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const node = wrapRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      setVisible(Boolean(entries[0]?.isIntersecting));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={wrapRef} className="relative h-full w-full">
      <Canvas
        dpr={[1, 1.5]}
        frameloop={visible ? "always" : "demand"}
        camera={{ position: [42, 32, 48], fov: 32, near: 1, far: 220 }}
        gl={{ antialias: true, alpha: true }}
        onCreated={({ camera }) => camera.lookAt(0, 4, 0)}
        style={{ touchAction: "pan-y" }}
      >
        <ambientLight intensity={1.1} />
        <directionalLight position={[18, 26, 14]} intensity={1.7} />
        <directionalLight position={[-16, 10, -12]} intensity={0.35} />
        <Rig tokens={tokens} />
      </Canvas>
    </div>
  );
}

class SceneBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn("[landing] 3D scene unavailable, using drawing fallback", error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * Lazy entry point for the hero scene. Chooses between the live 3D view and a
 * static axonometric drawing before any three.js work happens.
 */
export default function Scene({ className }: { className?: string }) {
  const [mode, setMode] = useState<"checking" | "3d" | "fallback">("checking");

  useEffect(() => {
    setMode(shouldUse3D() ? "3d" : "fallback");
  }, []);

  if (mode !== "3d") {
    return <Axonometric className={className} />;
  }

  return (
    <SceneBoundary fallback={<Axonometric className={className} />}>
      <div className={className}>
        <PlotScene />
      </div>
    </SceneBoundary>
  );
}
