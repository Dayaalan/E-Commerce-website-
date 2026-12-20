"use client";

import { useEffect } from "react";

/**
 * Home page only: fades `[data-reveal]` blocks up as they scroll into view (GSAP ScrollTrigger).
 * Content is visible without JavaScript; only blocks below the fold are hidden, and nothing moves with reduced motion.
 */
export function ScrollReveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cleanup = () => {};
    let cancelled = false;
    void (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      const below = gsap.utils.toArray<HTMLElement>("[data-reveal]").filter((el) => el.getBoundingClientRect().top > window.innerHeight);
      if (!below.length) return;
      const ctx = gsap.context(() => {
        gsap.set(below, { autoAlpha: 0, y: 28 });
        ScrollTrigger.batch(below, {
          start: "top 88%",
          once: true,
          onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.7, ease: "power3.out", stagger: 0.08, overwrite: true }),
        });
      });
      cleanup = () => ctx.revert();
    })();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);
  return null;
}
