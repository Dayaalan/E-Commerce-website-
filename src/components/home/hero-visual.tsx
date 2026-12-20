"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import { supportsWebGL } from "@/components/three/webgl";

const HeroScene = dynamic(() => import("@/components/three/hero-scene"), { ssr: false });

/** Lazy 3D showroom: loads after the page is idle, on desktop with WebGL, and not on Save-Data connections. */
export function HeroVisual() {
  const reduceMotion = useReducedMotion();
  const [load, setLoad] = useState(false);

  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || !window.matchMedia("(min-width: 1024px)").matches || !supportsWebGL()) return;
    const start = () => setLoad(true);
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(start, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(start, 1200);
    return () => clearTimeout(t);
  }, []);

  return (
    <div aria-hidden="true" className="relative hidden aspect-[5/4] w-full lg:block">
      {/* Poster: the platform the scene sits on, shown until (or instead of) the 3D scene. */}
      {!load && <div className="absolute inset-x-[8%] bottom-[14%] h-[30%] rounded-[50%] bg-surface shadow-lift ring-4 ring-accent/40" />}
      {load && (
        <div className="absolute inset-0 animate-[fade-in_600ms_var(--ease-out)_both]">
          <HeroScene animate={!reduceMotion} />
        </div>
      )}
    </div>
  );
}
