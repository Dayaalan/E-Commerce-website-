"use client";

/** Sends a small dot from the add-to-cart button to the header cart icon, then bumps the icon. Skipped with reduced motion. */
export function flyToCart(from: HTMLElement) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const target = document.querySelector<HTMLElement>("[data-cart-target]");
  if (!target) return;
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  if (b.bottom < 0) return; // Header scrolled away (it is sticky, so this is rare).

  const dot = document.createElement("span");
  dot.setAttribute("aria-hidden", "true");
  dot.className = "pointer-events-none fixed z-[100] size-4 rounded-full bg-primary shadow-lift";
  dot.style.left = `${a.left + a.width / 2 - 8}px`;
  dot.style.top = `${a.top + a.height / 2 - 8}px`;
  document.body.appendChild(dot);

  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  // Web Animations API: no animation library on listing pages.
  const flight = dot.animate(
    [
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy - 80}px) scale(1.1)`, opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.5)`, opacity: 0.6 },
    ],
    { duration: 650, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
  );
  flight.finished.then(() => {
    dot.remove();
    target.animate([{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 320, easing: "ease-out" });
  });
}
