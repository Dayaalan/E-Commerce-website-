"use client";

const MAX_DEG = 4;

/**
 * Subtle 3D tilt towards a mouse pointer. Plain CSS transform with a transition (no animation
 * library, so listing pages stay light). Off for touch, pens and reduced motion.
 */
export function Tilt({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`${className ?? ""} transition-transform duration-300 ease-out motion-reduce:transform-none!`}
      style={{ transform: "perspective(900px) rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg))" }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const el = e.currentTarget;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--tilt-y", `${((e.clientX - r.left) / r.width - 0.5) * MAX_DEG * 2}deg`);
        el.style.setProperty("--tilt-x", `${-((e.clientY - r.top) / r.height - 0.5) * MAX_DEG * 2}deg`);
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.setProperty("--tilt-x", "0deg");
        e.currentTarget.style.setProperty("--tilt-y", "0deg");
      }}
    >
      {children}
    </div>
  );
}
