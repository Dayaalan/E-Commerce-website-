"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Float, RoundedBox } from "@react-three/drei";
import type { Group } from "three";
import { MODEL_COLORS, ProductModel } from "./product-model";

function Showroom({ animate }: { animate: boolean }) {
  const stage = useRef<Group>(null);
  useFrame((state, dt) => {
    const g = stage.current;
    if (!g || !animate) return;
    // Slow turn plus a gentle lean towards the pointer.
    g.rotation.y += dt * 0.08;
    g.rotation.x += (state.pointer.y * 0.06 - g.rotation.x) * 0.05;
  });

  return (
    <group ref={stage} rotation={[0, -0.35, 0]}>
      <mesh position={[0, -0.03, 0]} receiveShadow>
        <cylinderGeometry args={[2.25, 2.3, 0.06, 96]} />
        <meshStandardMaterial color={MODEL_COLORS.white} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.12, 2.18, 96]} />
        <meshStandardMaterial color={MODEL_COLORS.accent} emissive={MODEL_COLORS.accent} emissiveIntensity={0.4} />
      </mesh>

      {/* Living room: TV on a unit, sofa facing it */}
      <group position={[-0.2, 0, -1.2]}>
        <RoundedBox args={[1.6, 0.42, 0.4]} radius={0.02} position={[0, 0.21, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={MODEL_COLORS.wood} roughness={0.6} />
        </RoundedBox>
        <group position={[0, 0.42, 0]}>
          <ProductModel kind="tv" size={{ w: 1.23, h: 0.77, d: 0.25 }} />
        </group>
      </group>
      <group position={[-0.35, 0, 0.75]} rotation={[0, Math.PI, 0]}>
        <ProductModel kind="sofa" size={{ w: 1.9, h: 0.85, d: 0.88 }} />
      </group>

      {/* Kitchen corner */}
      <Float enabled={animate} speed={1.4} rotationIntensity={0} floatIntensity={0.25} floatingRange={[0, 0.06]}>
        <group position={[1.45, 0, -0.35]} rotation={[0, -1.1, 0]}>
          <ProductModel kind="fridge" size={{ w: 0.6, h: 1.72, d: 0.68 }} />
        </group>
      </Float>
      <Float enabled={animate} speed={1.8} rotationIntensity={0} floatIntensity={0.25} floatingRange={[0, 0.05]}>
        <group position={[1.35, 0, 0.75]} rotation={[0, -1.3, 0]}>
          <ProductModel kind="washer" size={{ w: 0.6, h: 0.85, d: 0.56 }} />
        </group>
      </Float>
    </group>
  );
}

/** Decorative 3D showroom for the home hero. Client only; load it lazily. */
export default function HeroScene({ animate }: { animate: boolean }) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      frameloop={animate ? "always" : "demand"}
      camera={{ position: [0, 2.3, 5.4], fov: 38 }}
      onCreated={({ camera }) => camera.lookAt(0, 0.55, 0)}
      aria-hidden="true"
    >
      <hemisphereLight args={["#ffffff", "#dbeafe", 1]} />
      <directionalLight position={[4, 6, 5]} intensity={1.7} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} />
      <directionalLight position={[-5, 3, -2]} intensity={0.5} color="#bfdbfe" />
      <Showroom animate={animate} />
      <ContactShadows position={[0, -0.06, 0]} opacity={0.25} scale={7} blur={3} far={2} />
    </Canvas>
  );
}
