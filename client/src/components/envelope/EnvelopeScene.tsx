import { useEffect, useMemo, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { Edges, Html, Line, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { Point } from "@shared/constants";
import { polygonBounds } from "@/components/drawings/geometry";
import { layerLabel, type EnvelopeData, type EnvelopeFloor } from "@/components/drawings/types";
import { useTheme } from "@/contexts/ThemeContext";

type XZ = [number, number];

export type EnvelopeSceneProps = {
  data: EnvelopeData;
  roadWidthMm: number;
  showSetbacks: boolean;
  showFloors: boolean;
  showLabels: boolean;
  /** Vertical gap between floors, in metres. */
  explode: number;
  exaggerate: boolean;
  resetSignal: number;
};

const PRIMARY = "#2442a8";
const FAIL = "#b4321f";
const WARN = "#9a6200";

function toXZ(p: Point, cx: number, cy: number): XZ {
  return [(p.x - cx) / 1000, (p.y - cy) / 1000];
}

function Label({ children, tone = "default" }: { children: React.ReactNode; tone?: "default" | "fail" | "muted" }) {
  return (
    <div
      className={
        "whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[10px] leading-tight shadow-1 " +
        (tone === "fail"
          ? "border-fail/40 bg-fail-wash text-fail"
          : tone === "muted"
            ? "border-line bg-surface/90 text-ink-2"
            : "border-line bg-surface/95 text-ink")
      }
    >
      {children}
    </div>
  );
}

function FlatShape({ points, y = 0, color, opacity = 1 }: { points: XZ[]; y?: number; color: string; opacity?: number }) {
  const geometry = useMemo(() => {
    if (points.length < 3) return null;
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geom = new THREE.ShapeGeometry(shape);
    geom.rotateX(-Math.PI / 2);
    return geom;
  }, [points]);
  if (!geometry) return null;
  return (
    <mesh geometry={geometry} position={[0, y, 0]} renderOrder={1}>
      <meshBasicMaterial color={color} transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  );
}

function FloorMass({
  points,
  base,
  height,
  violated,
  dimmed,
}: {
  points: XZ[];
  base: number;
  height: number;
  violated: boolean;
  dimmed: boolean;
}) {
  const geometry = useMemo(() => {
    if (points.length < 3) return null;
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geom = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.08, height), bevelEnabled: false });
    geom.rotateX(-Math.PI / 2);
    return geom;
  }, [points, height]);
  if (!geometry) return null;
  return (
    <mesh geometry={geometry} position={[0, base, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={PRIMARY} transparent opacity={dimmed ? 0.1 : 0.32} roughness={0.85} metalness={0} />
      <Edges threshold={20} color={violated ? FAIL : PRIMARY} lineWidth={1.2} />
    </mesh>
  );
}

function NorthArrow({ position, size, showLabel }: { position: [number, number, number]; size: number; showLabel: boolean }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[size * 0.55, size * 0.6, 32]} />
        <meshBasicMaterial color="#5c5a53" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.1, size * 0.18]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[size * 0.16, size * 0.55, 12]} />
        <meshBasicMaterial color="#1a1a17" />
      </mesh>
      {showLabel && (
        <Html position={[0, 0.1, size * 0.7]} center style={{ pointerEvents: "none" }}>
          <span className="font-mono text-[10px] font-semibold text-ink">N</span>
        </Html>
      )}
    </group>
  );
}

function SiteScene({
  data,
  roadWidthMm,
  showSetbacks,
  showFloors,
  showLabels,
  explode,
  exaggerate,
  resetSignal,
}: EnvelopeSceneProps) {
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const { theme } = useTheme();

  useEffect(() => {
    controls.current?.reset();
  }, [resetSignal]);

  const model = useMemo(() => {
    const rawPlot = data.plot && data.plot.length >= 3 ? data.plot : null;
    const rawBuilding = data.building && data.building.length >= 3 ? data.building : null;
    const reference = rawPlot ?? rawBuilding ?? [
      { x: 0, y: 0 },
      { x: 30000, y: 0 },
      { x: 30000, y: 40000 },
      { x: 0, y: 40000 },
    ];
    const b = polygonBounds(reference);
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    const plot = rawPlot ?? [
      { x: b.minX, y: b.minY },
      { x: b.maxX, y: b.minY },
      { x: b.maxX, y: b.maxY },
      { x: b.minX, y: b.maxY },
    ];
    const s = data.setbacks;
    const envRect = {
      minX: b.minX + (s?.left ?? 0),
      maxX: b.maxX - (s?.right ?? 0),
      minY: b.minY + (s?.front ?? 0),
      maxY: b.maxY - (s?.rear ?? 0),
    };
    const envelopePolygon: Point[] =
      envRect.maxX > envRect.minX && envRect.maxY > envRect.minY
        ? [
            { x: envRect.minX, y: envRect.minY },
            { x: envRect.maxX, y: envRect.minY },
            { x: envRect.maxX, y: envRect.maxY },
            { x: envRect.minX, y: envRect.maxY },
          ]
        : [];
    const floors: EnvelopeFloor[] =
      data.floors.length > 0
        ? data.floors
        : rawBuilding
          ? [{ layer: "building", polygon: rawBuilding, height: data.height, violations: [] }]
          : [];
    const totalHeightM = Math.max(0, data.height || floors.length * 3200) / 1000;
    const perFloorM = floors.length ? totalHeightM / floors.length : 0;
    const ex = exaggerate ? 1.6 : 1;
    const roadM = Math.max(3, (roadWidthMm || 9000) / 1000);
    const maxDim = Math.max(b.width / 1000, b.height / 1000, 8);

    const plotXZ = plot.map((p) => toXZ(p, cx, cy));
    const envelopeXZ = envelopePolygon.map((p) => toXZ(p, cx, cy));
    const floorXZ = floors.map((f) => ({ ...f, points: f.polygon.map((p) => toXZ(p, cx, cy)) }));

    const building = rawBuilding ?? (envelopePolygon.length ? envelopePolygon : plot);
    const bb = polygonBounds(building);
    const envXZ = {
      minX: (envRect.minX - cx) / 1000,
      maxX: (envRect.maxX - cx) / 1000,
      minZ: (envRect.minY - cy) / 1000,
      maxZ: (envRect.maxY - cy) / 1000,
    };

    return {
      plotXZ,
      envelopeXZ,
      floorXZ,
      plotBounds: {
        minX: (b.minX - cx) / 1000,
        maxX: (b.maxX - cx) / 1000,
        minZ: (b.minY - cy) / 1000,
        maxZ: (b.maxY - cy) / 1000,
      },
      envXZ,
      buildingCenter: { x: ((bb.minX + bb.maxX) / 2 - cx) / 1000, z: ((bb.minY + bb.maxY) / 2 - cy) / 1000 },
      totalHeightM,
      perFloorM,
      ex,
      roadM,
      maxDim,
    };
  }, [data, roadWidthMm, exaggerate]);

  const { plotXZ, envelopeXZ, floorXZ, plotBounds, envXZ, buildingCenter, totalHeightM, perFloorM, ex, roadM, maxDim } = model;
  const stackHeight = Math.max(0.1, totalHeightM * ex + Math.max(0, floorXZ.length - 1) * explode);
  const dark = theme === "dark";
  const inkColor = dark ? "#ecebe7" : "#1a1a17";
  const groundColor = dark ? "#18191c" : "#ffffff";
  const roadColor = dark ? "#2e3035" : "#cfcabd";

  return (
    <>
      <color attach="background" args={[groundColor]} />
      <ambientLight intensity={0.95} />
      <directionalLight position={[maxDim, maxDim * 1.6, -maxDim]} intensity={1.5} />
      <directionalLight position={[-maxDim, maxDim * 0.6, maxDim * 0.6]} intensity={0.45} />

      <gridHelper args={[maxDim * 6, 24, dark ? "#2e3035" : "#dedad0", dark ? "#202226" : "#eeebe3"]} position={[0, -0.02, 0]} />

      {/* Plot surface */}
      <FlatShape points={plotXZ} y={0.01} color={dark ? "#202226" : "#f6f4ee"} opacity={1} />
      <Line points={[...plotXZ.map(([x, z]): [number, number, number] => [x, 0.04, z]), [plotXZ[0][0], 0.04, plotXZ[0][1]]]} color={inkColor} lineWidth={1.6} />

      {/* Buildable envelope after setbacks */}
      {envelopeXZ.length >= 3 && (
        <>
          <FlatShape points={envelopeXZ} y={0.06} color={PRIMARY} opacity={0.08} />
          <Line
            points={[...envelopeXZ.map(([x, z]): [number, number, number] => [x, 0.07, z]), [envelopeXZ[0][0], 0.07, envelopeXZ[0][1]]]}
            color={PRIMARY}
            lineWidth={1.4}
            dashed
            dashSize={0.6}
            gapSize={0.35}
          />
        </>
      )}

      {/* Setback dimension lines */}
      {showSetbacks && envelopeXZ.length >= 3 && (
        <group>
          <Line
            points={[
              [buildingCenter.x, 0.08, plotBounds.minZ],
              [buildingCenter.x, 0.08, envXZ.minZ],
            ]}
            color={WARN}
            lineWidth={1}
            dashed
            dashSize={0.4}
            gapSize={0.25}
          />
          <Line
            points={[
              [buildingCenter.x, 0.08, envXZ.maxZ],
              [buildingCenter.x, 0.08, plotBounds.maxZ],
            ]}
            color={WARN}
            lineWidth={1}
            dashed
            dashSize={0.4}
            gapSize={0.25}
          />
          <Line
            points={[
              [plotBounds.minX, 0.08, buildingCenter.z],
              [envXZ.minX, 0.08, buildingCenter.z],
            ]}
            color={WARN}
            lineWidth={1}
            dashed
            dashSize={0.4}
            gapSize={0.25}
          />
          <Line
            points={[
              [envXZ.maxX, 0.08, buildingCenter.z],
              [plotBounds.maxX, 0.08, buildingCenter.z],
            ]}
            color={WARN}
            lineWidth={1}
            dashed
            dashSize={0.4}
            gapSize={0.25}
          />
          {showLabels && (
            <>
              <Html position={[buildingCenter.x, 0.3, (plotBounds.minZ + envXZ.minZ) / 2]} center style={{ pointerEvents: "none" }}>
                <Label tone="muted">front {(data.setbacks.front / 1000).toFixed(2)} m</Label>
              </Html>
              <Html position={[buildingCenter.x, 0.3, (plotBounds.maxZ + envXZ.maxZ) / 2]} center style={{ pointerEvents: "none" }}>
                <Label tone="muted">rear {(data.setbacks.rear / 1000).toFixed(2)} m</Label>
              </Html>
              <Html position={[(plotBounds.minX + envXZ.minX) / 2, 0.3, buildingCenter.z]} center style={{ pointerEvents: "none" }}>
                <Label tone="muted">left {(data.setbacks.left / 1000).toFixed(2)} m</Label>
              </Html>
              <Html position={[(plotBounds.maxX + envXZ.maxX) / 2, 0.3, buildingCenter.z]} center style={{ pointerEvents: "none" }}>
                <Label tone="muted">right {(data.setbacks.right / 1000).toFixed(2)} m</Label>
              </Html>
            </>
          )}
        </group>
      )}

      {/* Building massing, one prism per floor */}
      {showFloors &&
        floorXZ.map((floor, index) => {
          const base = index * (perFloorM * ex + explode);
          return (
            <group key={floor.layer + index}>
              <FloorMass points={floor.points} base={base} height={perFloorM * ex} violated={floor.violations.length > 0} dimmed={false} />
              {showLabels && (
                <Html position={[buildingCenter.x, base + (perFloorM * ex) / 2, buildingCenter.z]} center style={{ pointerEvents: "none" }}>
                  <Label tone={floor.violations.length ? "fail" : "default"}>
                    {index === 0 ? "Ground floor" : layerLabel(floor.layer)}
                    {floor.violations.length ? " · finding" : ""}
                  </Label>
                </Html>
              )}
            </group>
          );
        })}

      {/* Plot outline when floors are hidden keeps the footprint readable */}
      {!showFloors && envelopeXZ.length >= 3 && <FlatShape points={envelopeXZ} y={0.05} color={PRIMARY} opacity={0.18} />}

      {/* Height dimension line */}
      <group>
        <Line points={[[envXZ.maxX, 0, envXZ.minZ], [envXZ.maxX, stackHeight, envXZ.minZ]]} color={PRIMARY} lineWidth={1.2} />
        <Line points={[[envXZ.maxX - 0.4, 0, envXZ.minZ], [envXZ.maxX + 0.4, 0, envXZ.minZ]]} color={PRIMARY} lineWidth={1.2} />
        <Line points={[[envXZ.maxX - 0.4, stackHeight, envXZ.minZ], [envXZ.maxX + 0.4, stackHeight, envXZ.minZ]]} color={PRIMARY} lineWidth={1.2} />
        <Html position={[envXZ.maxX + 0.6, stackHeight / 2, envXZ.minZ]} center style={{ pointerEvents: "none" }}>
          <Label>{(data.height / 1000).toFixed(2)} m</Label>
        </Html>
      </group>

      {/* Road strip on the front side */}
      <mesh position={[0, 0.005, plotBounds.minZ - roadM / 2]} receiveShadow>
        <boxGeometry args={[Math.max(1, plotBounds.maxX - plotBounds.minX), 0.02, roadM]} />
        <meshStandardMaterial color={roadColor} roughness={1} />
      </mesh>
      <Line
        points={[
          [plotBounds.minX, 0.03, plotBounds.minZ - roadM],
          [plotBounds.maxX, 0.03, plotBounds.minZ - roadM],
        ]}
        color={inkColor}
        lineWidth={1}
        dashed
        dashSize={0.8}
        gapSize={0.5}
      />
      {showLabels && (
        <Html position={[0, 0.2, plotBounds.minZ - roadM / 2]} center style={{ pointerEvents: "none" }}>
          <Label tone="muted">Road {(roadWidthMm / 1000).toFixed(1)} m</Label>
        </Html>
      )}

      <NorthArrow position={[plotBounds.maxX + 1.2, 0.02, plotBounds.maxZ - 0.8]} size={Math.max(1.2, maxDim * 0.12)} showLabel={showLabels} />

      {showLabels && (
        <Html position={[plotBounds.minX + 0.6, 0.2, plotBounds.maxZ - 0.4]} center style={{ pointerEvents: "none" }}>
          <Label tone="muted">Plot</Label>
        </Html>
      )}

      <OrbitControls
        ref={controls}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={2}
        maxDistance={maxDim * 8}
        maxPolarAngle={Math.PI / 2 - 0.03}
        target={[0, Math.min(stackHeight * 0.35, 4), 0]}
      />
    </>
  );
}

export default function EnvelopeScene(props: EnvelopeSceneProps) {
  const maxDim = useMemo(() => {
    const points = props.data.plot ?? props.data.building ?? [];
    const b = polygonBounds(points.length >= 3 ? points : [{ x: 0, y: 0 }, { x: 30000, y: 40000 }]);
    return Math.max(b.width / 1000, b.height / 1000, 8);
  }, [props.data]);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{ antialias: true }}
      camera={{ fov: 45, position: [maxDim * 0.75, Math.max(6, maxDim * 0.9), -maxDim * 1.05], near: 0.1, far: 2000 }}
      aria-label="Three-dimensional building envelope"
    >
      <SiteScene {...props} />
    </Canvas>
  );
}
