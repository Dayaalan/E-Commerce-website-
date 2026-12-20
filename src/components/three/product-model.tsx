"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import type { Group } from "three";
import type { ModelKind, ModelSize } from "@/lib/model3d";

/** Material colours for the 3D scenes (three.js needs literal colours, so they live here, once). */
export const MODEL_COLORS = {
  white: "#f8fafc",
  steel: "#cbd5e1",
  graphite: "#1e293b",
  screen: "#0f172a",
  glass: "#14234a",
  blue: "#2563eb",
  accent: "#38bdf8",
  fabric: "#64748b",
  cushion: "#94a3b8",
  wood: "#9a6b3f",
  woodDark: "#5b3a24",
  linen: "#e2e8f0",
} as const;

type Color = string;

function Box({ size, position = [0, 0, 0], color, radius = 0.01, rotation }: { size: [number, number, number]; position?: [number, number, number]; color: Color; radius?: number; rotation?: [number, number, number] }) {
  const r = Math.min(radius, size[0] / 2.01, size[1] / 2.01, size[2] / 2.01);
  return (
    <RoundedBox args={size} radius={r} smoothness={3} position={position} rotation={rotation} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.55} metalness={0.05} />
    </RoundedBox>
  );
}

function Cylinder({ r, h, position, color, rotation, segments = 32 }: { r: number; h: number; position: [number, number, number]; color: Color; rotation?: [number, number, number]; segments?: number }) {
  return (
    <mesh position={position} rotation={rotation} castShadow>
      <cylinderGeometry args={[r, r, h, segments]} />
      <meshStandardMaterial color={color} roughness={0.4} metalness={0.2} />
    </mesh>
  );
}

const C = MODEL_COLORS;

function Tv({ w, h, d }: ModelSize) {
  const panel = Math.min(d, 0.05);
  const standH = Math.min(h * 0.12, 0.09);
  const screenH = h - standH;
  return (
    <group>
      <Box size={[w, screenH, panel]} position={[0, standH + screenH / 2, 0]} color={C.graphite} radius={0.008} />
      <mesh position={[0, standH + screenH / 2, panel / 2 + 0.001]}>
        <planeGeometry args={[w * 0.97, screenH * 0.94]} />
        <meshStandardMaterial color={C.glass} roughness={0.15} metalness={0.3} emissive={C.blue} emissiveIntensity={0.08} />
      </mesh>
      {[-1, 1].map((s) => (
        <Box key={s} size={[0.03, standH, d * 0.9]} position={[s * w * 0.36, standH / 2, 0]} color={C.graphite} radius={0.006} />
      ))}
    </group>
  );
}

function Laptop({ w, h, d }: ModelSize) {
  const base = Math.max(Math.min(h, 0.025), 0.012);
  return (
    <group>
      <Box size={[w, base, d]} position={[0, base / 2, 0]} color={C.steel} radius={0.006} />
      <Box size={[w * 0.82, 0.002, d * 0.45]} position={[0, base + 0.001, -d * 0.12]} color={C.graphite} radius={0.001} />
      <group position={[0, base, -d / 2]} rotation={[-0.32, 0, 0]}>
        <Box size={[w, d * 0.92, 0.008]} position={[0, (d * 0.92) / 2, 0]} color={C.steel} radius={0.004} />
        <mesh position={[0, (d * 0.92) / 2, 0.0045]}>
          <planeGeometry args={[w * 0.92, d * 0.82]} />
          <meshStandardMaterial color={C.glass} emissive={C.blue} emissiveIntensity={0.2} roughness={0.2} />
        </mesh>
      </group>
    </group>
  );
}

function Phone({ w, h, d }: ModelSize) {
  return (
    <group position={[0, h / 2, 0]}>
      <Box size={[w, h, Math.max(d, 0.007)]} color={C.graphite} radius={0.008} />
      <mesh position={[0, 0, Math.max(d, 0.007) / 2 + 0.0005]}>
        <planeGeometry args={[w * 0.92, h * 0.95]} />
        <meshStandardMaterial color={C.glass} emissive={C.blue} emissiveIntensity={0.2} roughness={0.15} />
      </mesh>
    </group>
  );
}

function Speaker({ w, h, d }: ModelSize) {
  return (
    <group>
      <Box size={[w, h, d]} position={[0, h / 2, 0]} color={C.graphite} radius={Math.min(h, d) * 0.3} />
      <Box size={[w * 0.96, h * 0.8, 0.002]} position={[0, h / 2, d / 2]} color={C.fabric} radius={0.001} />
    </group>
  );
}

function Fridge({ w, h, d }: ModelSize) {
  const split = h * 0.68;
  return (
    <group>
      <Box size={[w, h, d]} position={[0, h / 2, 0]} color={C.steel} radius={0.02} />
      <Box size={[w * 0.98, 0.006, 0.004]} position={[0, split, d / 2 + 0.002]} color={C.graphite} radius={0.001} />
      <Box size={[0.02, h * 0.22, 0.03]} position={[w * 0.4, split + h * 0.16, d / 2 + 0.02]} color={C.graphite} radius={0.008} />
      <Box size={[0.02, h * 0.16, 0.03]} position={[w * 0.4, split - h * 0.12, d / 2 + 0.02]} color={C.graphite} radius={0.008} />
    </group>
  );
}

function Washer({ w, h, d }: ModelSize) {
  const r = Math.min(w, h) * 0.3;
  return (
    <group>
      <Box size={[w, h, d]} position={[0, h / 2, 0]} color={C.white} radius={0.02} />
      <Box size={[w * 0.96, h * 0.12, 0.004]} position={[0, h * 0.9, d / 2 + 0.001]} color={C.linen} radius={0.002} />
      <mesh position={[0, h * 0.45, d / 2 + 0.01]}>
        <torusGeometry args={[r, r * 0.12, 16, 48]} />
        <meshStandardMaterial color={C.steel} metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, h * 0.45, d / 2 + 0.005]}>
        <circleGeometry args={[r * 0.95, 48]} />
        <meshStandardMaterial color={C.glass} roughness={0.1} metalness={0.4} transparent opacity={0.85} />
      </mesh>
      <Cylinder r={w * 0.05} h={0.02} position={[w * 0.32, h * 0.9, d / 2 + 0.01]} rotation={[Math.PI / 2, 0, 0]} color={C.steel} />
    </group>
  );
}

function Ac({ w, h, d }: ModelSize) {
  return (
    <group position={[0, 0.2, 0]}>
      <Box size={[w, h, d]} position={[0, h / 2, 0]} color={C.white} radius={Math.min(h, d) * 0.35} />
      <Box size={[w * 0.86, 0.012, 0.01]} position={[0, h * 0.18, d / 2]} color={C.steel} radius={0.004} />
      <mesh position={[w * 0.4, h * 0.7, d / 2 + 0.001]}>
        <circleGeometry args={[0.006, 16]} />
        <meshStandardMaterial color={C.accent} emissive={C.accent} emissiveIntensity={0.8} />
      </mesh>
    </group>
  );
}

function Microwave({ w, h, d }: ModelSize) {
  return (
    <group>
      <Box size={[w, h, d]} position={[0, h / 2, 0]} color={C.graphite} radius={0.015} />
      <Box size={[w * 0.66, h * 0.72, 0.004]} position={[-w * 0.1, h / 2, d / 2 + 0.001]} color={C.glass} radius={0.004} />
      <Box size={[w * 0.18, h * 0.72, 0.004]} position={[w * 0.37, h / 2, d / 2 + 0.001]} color={C.steel} radius={0.004} />
    </group>
  );
}

function Fan({ w, h, spin = false }: ModelSize & { spin?: boolean }) {
  const blades = useRef<Group>(null);
  useFrame((_, dt) => {
    if (spin && blades.current) blades.current.rotation.y += dt * 1.2;
  });
  const drop = Math.max(h, 0.3);
  return (
    <group>
      <Cylinder r={0.012} h={drop * 0.5} position={[0, drop * 0.75, 0]} color={C.steel} />
      <group ref={blades} position={[0, drop * 0.45, 0]}>
        <Cylinder r={0.09} h={0.06} position={[0, 0, 0]} color={C.white} />
        {[0, 1, 2].map((i) => (
          <group key={i} rotation={[0, (i * Math.PI * 2) / 3, 0]}>
            <Box size={[w / 2 - 0.06, 0.008, 0.1]} position={[(w / 2 - 0.06) / 2 + 0.06, 0, 0]} color={C.white} radius={0.003} rotation={[0.08, 0, 0]} />
          </group>
        ))}
      </group>
    </group>
  );
}

function Purifier({ w, h, d }: ModelSize) {
  return (
    <group>
      <Box size={[w, h, d]} position={[0, h / 2, 0]} color={C.white} radius={Math.min(w, d) * 0.2} />
      <Box size={[w * 0.6, h * 0.25, 0.004]} position={[0, h * 0.68, d / 2 + 0.001]} color={C.glass} radius={0.003} />
      <mesh position={[0, h * 0.4, d / 2 + 0.002]}>
        <circleGeometry args={[Math.min(w, h) * 0.06, 24]} />
        <meshStandardMaterial color={C.accent} emissive={C.accent} emissiveIntensity={0.6} />
      </mesh>
    </group>
  );
}

function Sofa({ w, h, d }: ModelSize) {
  const seatH = h * 0.5;
  const arm = Math.min(0.18, w * 0.08);
  const seats = Math.max(1, Math.round((w - arm * 2) / 0.6));
  const seatW = (w - arm * 2) / seats;
  return (
    <group>
      <Box size={[w, seatH * 0.55, d]} position={[0, seatH * 0.275 + 0.05, 0]} color={C.fabric} radius={0.03} />
      {Array.from({ length: seats }, (_, i) => (
        <Box key={i} size={[seatW - 0.015, seatH * 0.3, d * 0.72]} position={[-w / 2 + arm + seatW * (i + 0.5), seatH * 0.7 + 0.05, d * 0.1]} color={C.cushion} radius={0.05} />
      ))}
      <Box size={[w - arm * 2, h - seatH * 0.55, d * 0.22]} position={[0, (h + seatH * 0.55) / 2, -d / 2 + d * 0.11]} color={C.fabric} radius={0.05} />
      {[-1, 1].map((s) => (
        <Box key={s} size={[arm, h * 0.68, d]} position={[s * (w / 2 - arm / 2), (h * 0.68) / 2 + 0.02, 0]} color={C.fabric} radius={0.04} />
      ))}
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Cylinder key={`${x}${z}`} r={0.02} h={0.05} position={[x * (w / 2 - 0.08), 0.025, z * (d / 2 - 0.08)]} color={C.woodDark} />))}
    </group>
  );
}

function Bed({ w, h, d }: ModelSize) {
  const frameH = Math.min(0.35, h * 0.35);
  const mattress = 0.2;
  return (
    <group>
      <Box size={[w, frameH, d]} position={[0, frameH / 2, 0]} color={C.wood} radius={0.02} />
      <Box size={[w * 0.96, mattress, d * 0.94]} position={[0, frameH + mattress / 2, d * 0.02]} color={C.linen} radius={0.06} />
      <Box size={[w, h, 0.06]} position={[0, h / 2, -d / 2 + 0.03]} color={C.woodDark} radius={0.02} />
      {(w > 1.3 ? [-1, 1] : [0]).map((s) => (
        <Box key={s} size={[w > 1.3 ? w * 0.36 : w * 0.6, 0.1, 0.35]} position={[s * w * 0.22, frameH + mattress + 0.05, -d / 2 + 0.3]} color={C.white} radius={0.04} />
      ))}
    </group>
  );
}

function Dining({ w, h, d }: ModelSize) {
  const tableH = Math.min(h, 0.76);
  const chairs = w > 1.4 ? 3 : 2;
  return (
    <group>
      <Box size={[w, 0.04, d]} position={[0, tableH - 0.02, 0]} color={C.wood} radius={0.01} />
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Box key={`${x}${z}`} size={[0.05, tableH - 0.04, 0.05]} position={[x * (w / 2 - 0.06), (tableH - 0.04) / 2, z * (d / 2 - 0.06)]} color={C.woodDark} radius={0.008} />))}
      {[-1, 1].flatMap((side) =>
        Array.from({ length: chairs }, (_, i) => {
          const x = -w / 2 + (w / chairs) * (i + 0.5);
          const z = side * (d / 2 + 0.18);
          return (
            <group key={`${side}${i}`} position={[x, 0, z]} rotation={[0, side > 0 ? Math.PI : 0, 0]}>
              <Box size={[0.42, 0.04, 0.42]} position={[0, 0.45, 0]} color={C.cushion} radius={0.01} />
              <Box size={[0.42, 0.45, 0.03]} position={[0, 0.7, -0.2]} color={C.woodDark} radius={0.008} />
              {[-1, 1].flatMap((a) => [-1, 1].map((b) => <Box key={`${a}${b}`} size={[0.03, 0.45, 0.03]} position={[a * 0.18, 0.225, b * 0.18]} color={C.woodDark} radius={0.005} />))}
            </group>
          );
        }),
      )}
    </group>
  );
}

function Wardrobe({ w, h, d }: ModelSize) {
  const doors = Math.max(2, Math.round(w / 0.5));
  const doorW = w / doors;
  return (
    <group>
      <Box size={[w, h, d]} position={[0, h / 2, 0]} color={C.wood} radius={0.01} />
      {Array.from({ length: doors - 1 }, (_, i) => (
        <Box key={i} size={[0.004, h * 0.96, 0.004]} position={[-w / 2 + doorW * (i + 1), h / 2, d / 2 + 0.001]} color={C.woodDark} radius={0.001} />
      ))}
      {Array.from({ length: doors }, (_, i) => (
        <Box key={i} size={[0.015, 0.16, 0.025]} position={[-w / 2 + doorW * (i + 0.5) + (i % 2 ? -1 : 1) * doorW * 0.35, h * 0.52, d / 2 + 0.015]} color={C.steel} radius={0.005} />
      ))}
    </group>
  );
}

function Chair({ w, h, d }: ModelSize) {
  const seatY = Math.min(0.5, h * 0.42);
  return (
    <group>
      {[0, 1, 2, 3, 4].map((i) => (
        <group key={i} rotation={[0, (i * Math.PI * 2) / 5, 0]}>
          <Box size={[w * 0.42, 0.03, 0.04]} position={[w * 0.21, 0.06, 0]} color={C.graphite} radius={0.01} />
        </group>
      ))}
      <Cylinder r={0.025} h={seatY - 0.08} position={[0, (seatY - 0.08) / 2 + 0.07, 0]} color={C.steel} />
      <Box size={[w * 0.8, 0.08, d * 0.75]} position={[0, seatY, 0.02]} color={C.graphite} radius={0.03} />
      <Box size={[w * 0.74, h - seatY - 0.05, 0.06]} position={[0, (h + seatY) / 2 + 0.02, -d * 0.36]} color={C.graphite} radius={0.03} rotation={[-0.1, 0, 0]} />
    </group>
  );
}

function Desk({ w, h, d }: ModelSize) {
  return (
    <group>
      <Box size={[w, 0.03, d]} position={[0, h - 0.015, 0]} color={C.wood} radius={0.008} />
      {[-1, 1].map((s) => (
        <Box key={s} size={[0.04, h - 0.03, d * 0.9]} position={[s * (w / 2 - 0.03), (h - 0.03) / 2, 0]} color={C.graphite} radius={0.008} />
      ))}
      <Box size={[w * 0.3, h * 0.35, d * 0.85]} position={[w / 2 - 0.06 - w * 0.15, h * 0.75, 0]} color={C.woodDark} radius={0.008} />
    </group>
  );
}

/** A simplified product model at its real size, standing on y = 0. */
export function ProductModel({ kind, size, animate = false }: { kind: ModelKind; size: ModelSize; animate?: boolean }) {
  switch (kind) {
    case "tv":
      return <Tv {...size} />;
    case "laptop":
      return <Laptop {...size} />;
    case "phone":
      return <Phone {...size} />;
    case "speaker":
      return <Speaker {...size} />;
    case "fridge":
      return <Fridge {...size} />;
    case "washer":
      return <Washer {...size} />;
    case "ac":
      return <Ac {...size} />;
    case "microwave":
      return <Microwave {...size} />;
    case "fan":
      return <Fan {...size} spin={animate} />;
    case "purifier":
      return <Purifier {...size} />;
    case "sofa":
      return <Sofa {...size} />;
    case "bed":
      return <Bed {...size} />;
    case "dining":
      return <Dining {...size} />;
    case "wardrobe":
      return <Wardrobe {...size} />;
    case "chair":
      return <Chair {...size} />;
    case "desk":
      return <Desk {...size} />;
  }
}
