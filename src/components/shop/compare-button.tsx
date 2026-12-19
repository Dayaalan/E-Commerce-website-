"use client";

import { useState } from "react";
import { GitCompareArrows } from "lucide-react";
import { MAX_COMPARE, useCompare } from "@/stores/lists";
import { useHydrated } from "@/stores/hydration";
import { cn } from "@/lib/utils";

export function CompareButton({ productId, categorySlug, className, compact = false }: { productId: string; categorySlug: string; className?: string; compact?: boolean }) {
  const hydrated = useHydrated();
  const selected = useCompare((s) => s.items.some((i) => i.id === productId)) && hydrated;
  const toggle = useCompare((s) => s.toggle);
  const [full, setFull] = useState(false);
  return (
    <span className={cn("relative inline-flex", className)}>
      <label className={cn("relative z-10 inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring", compact ? "min-h-9" : "min-h-11")}>
        <input
          type="checkbox"
          checked={selected}
          onChange={() => setFull(toggle(productId, categorySlug) === "full")}
          className="size-4 accent-(--primary)"
        />
        {!compact && <GitCompareArrows className="size-4 text-muted" aria-hidden="true" />}
        Compare
      </label>
      {full && (
        <span role="status" className="absolute top-full left-0 z-20 mt-1 w-48 rounded-lg bg-ink px-3 py-2 text-xs text-white shadow-lift">
          You can compare up to {MAX_COMPARE} products. Remove one first.
        </span>
      )}
    </span>
  );
}
