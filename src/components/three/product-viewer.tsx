"use client";

import { useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import { Canvas } from "@react-three/fiber";
import { Bounds, ContactShadows, Html, Line, OrbitControls } from "@react-three/drei";
import { Box3, Vector3, type Group } from "three";
import dynamic from "next/dynamic";
import { Pause, Play, RotateCcw, RotateCw, Ruler, Smartphone } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { ProductModel } from "./product-model";
import { formatSizeCm, type ModelKind, type ModelSize } from "@/lib/model3d";
import { Button } from "@/components/ui/button";

const ArDialog = dynamic(() => import("./ar-dialog"), { ssr: false });

/** The model as a binary glTF blob URL, for AR. */
async function exportGlb(object: Group): Promise<string> {
  const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
  const result = await new GLTFExporter().parseAsync(object, { binary: true });
  return URL.createObjectURL(new Blob([result as ArrayBuffer], { type: "model/gltf-binary" }));
}
import { cn } from "@/lib/utils";

const cm = (m: number) => `${Math.round(m * 1000) / 10} cm`;

function DimensionLines({ target, size }: { target: React.RefObject<Group | null>; size: ModelSize }) {
  const [box, setBox] = useState<Box3 | null>(null);
  useLayoutEffect(() => {
    // Measure after the model has rendered once.
    const id = requestAnimationFrame(() => target.current && setBox(new Box3().setFromObject(target.current)));
    return () => cancelAnimationFrame(id);
  }, [target]);
  if (!box) return null;
  const { min, max } = box;
  const pad = 0.04;
  const color = "#2563eb";
  const label = (text: string, at: Vector3) => (
    <Html position={at} center zIndexRange={[10, 0]}>
      <span className="pointer-events-none rounded-md bg-surface/95 px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-primary-deep shadow-card tabular">{text}</span>
    </Html>
  );
  const w: [Vector3, Vector3] = [new Vector3(min.x, min.y, max.z + pad), new Vector3(max.x, min.y, max.z + pad)];
  const h: [Vector3, Vector3] = [new Vector3(max.x + pad, min.y, max.z), new Vector3(max.x + pad, max.y, max.z)];
  const d: [Vector3, Vector3] = [new Vector3(max.x + pad, min.y, min.z), new Vector3(max.x + pad, min.y, max.z)];
  const mid = (a: Vector3, b: Vector3) => a.clone().add(b).multiplyScalar(0.5);
  return (
    <group>
      <Line points={w} color={color} lineWidth={2} />
      <Line points={h} color={color} lineWidth={2} />
      <Line points={d} color={color} lineWidth={2} />
      {label(`W ${cm(size.w)}`, mid(...w))}
      {label(`H ${cm(size.h)}`, mid(...h))}
      {label(`D ${cm(size.d)}`, mid(...d))}
    </group>
  );
}

function ControlButton({ label, onClick, pressed, children }: { label: string; onClick: () => void; pressed?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cn(
        "inline-flex size-10 items-center justify-center rounded-full border bg-surface text-ink shadow-card transition-colors hover:border-primary hover:text-primary",
        pressed && "border-primary text-primary",
      )}
    >
      {children}
    </button>
  );
}

/** Drag-to-rotate 3D view of a simplified product model at its real size. Client only; load it lazily. */
export default function ProductViewer({ kind, size, name }: { kind: ModelKind; size: ModelSize; name: string }) {
  const reduceMotion = useReducedMotion();
  const [spinning, setSpinning] = useState(!reduceMotion);
  const [showDims, setShowDims] = useState(true);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const model = useRef<Group>(null);
  const [glb, setGlb] = useState<string | null>(null);
  const [arOpen, setArOpen] = useState(false);
  const [arBusy, setArBusy] = useState(false);

  const openAr = async () => {
    if (!model.current) return;
    setArBusy(true);
    try {
      const url = glb ?? (await exportGlb(model.current));
      setGlb(url);
      setArOpen(true);
    } finally {
      setArBusy(false);
    }
  };

  const rotateBy = (deg: number) => {
    const c = controls.current;
    if (!c) return;
    c.setAzimuthalAngle(c.getAzimuthalAngle() + (deg * Math.PI) / 180);
    c.update();
  };

  return (
    <div className="relative size-full">
      <Canvas
        shadows
        dpr={[1, 2]}
        frameloop={spinning ? "always" : "demand"}
        camera={{ position: [1.6, 1.1, 2.4], fov: 35, near: 0.01, far: 100 }}
        aria-hidden="true"
        className="touch-none"
      >
        <hemisphereLight args={["#ffffff", "#cbd5e1", 0.9]} />
        <directionalLight position={[3, 5, 4]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.02} />
        <directionalLight position={[-4, 2, -2]} intensity={0.4} />
        <Bounds fit clip observe margin={1.6}>
          <group ref={model}>
            <ProductModel kind={kind} size={size} animate={spinning} />
          </group>
        </Bounds>
        {showDims && <DimensionLines target={model} size={size} />}
        <ContactShadows position={[0, 0, 0]} opacity={0.35} scale={Math.max(size.w, size.d) * 3} blur={2.4} far={Math.max(size.h, 1)} />
        <OrbitControls ref={controls} makeDefault enablePan={false} autoRotate={spinning} autoRotateSpeed={1.2} minPolarAngle={0.2} maxPolarAngle={Math.PI / 2 - 0.05} />
      </Canvas>
      <div className="absolute top-3 left-3 flex gap-2">
        <ControlButton label="Rotate left" onClick={() => rotateBy(-30)}>
          <RotateCcw className="size-4" aria-hidden="true" />
        </ControlButton>
        <ControlButton label={spinning ? "Pause rotation" : "Start rotation"} onClick={() => setSpinning((s) => !s)}>
          {spinning ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
        </ControlButton>
        <ControlButton label="Rotate right" onClick={() => rotateBy(30)}>
          <RotateCw className="size-4" aria-hidden="true" />
        </ControlButton>
        <ControlButton label="Show dimensions" pressed={showDims} onClick={() => setShowDims((s) => !s)}>
          <Ruler className="size-4" aria-hidden="true" />
        </ControlButton>
      </div>
      <Button size="sm" variant="secondary" className="absolute top-3 right-3 shadow-card" onClick={openAr} disabled={arBusy}>
        <Smartphone /> {arBusy ? "Preparing..." : "View in your room"}
      </Button>
      {arOpen && glb && <ArDialog glbUrl={glb} name={name} sizeLabel={formatSizeCm(size)} onClose={() => setArOpen(false)} />}
      <p className="sr-only">
        Simplified 3D model of {name}. Use the buttons to rotate it or show its dimensions.
      </p>
    </div>
  );
}
