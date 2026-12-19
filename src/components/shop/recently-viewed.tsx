"use client";

import { useEffect } from "react";
import { useRecent } from "@/stores/lists";
import { useHydrated } from "@/stores/hydration";
import { ProductCard } from "@/components/product/product-card";
import { useProductSummaries } from "./use-product-summaries";

/** Records a product view (mount once on the product page). */
export function RecordView({ productId }: { productId: string }) {
  const hydrated = useHydrated();
  useEffect(() => {
    if (hydrated) useRecent.getState().record(productId);
  }, [hydrated, productId]);
  return null;
}

export function RecentlyViewed({ excludeId, title = "Recently viewed" }: { excludeId?: string; title?: string }) {
  const hydrated = useHydrated();
  const ids = useRecent((s) => s.ids).filter((id) => id !== excludeId).slice(0, 4);
  const products = useProductSummaries(ids, hydrated && ids.length > 0);
  if (!hydrated || !products || products.length === 0) return null;
  return (
    <section aria-labelledby="recent-heading" className="mt-16">
      <h2 id="recent-heading" className="mb-6 text-xl font-bold">{title}</h2>
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
        {products.map((p) => (
          <li key={p.id}><ProductCard product={p} /></li>
        ))}
      </ul>
    </section>
  );
}
