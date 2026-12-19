"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useWishlist } from "@/stores/lists";
import { useHydrated } from "@/stores/hydration";
import { ProductCard } from "@/components/product/product-card";
import { ProductGridSkeleton } from "@/components/product/product-grid";
import { useProductSummaries } from "@/components/shop/use-product-summaries";
import { Button } from "@/components/ui/button";

export function WishlistView() {
  const hydrated = useHydrated();
  const ids = useWishlist((s) => s.ids);
  const products = useProductSummaries(ids, hydrated);

  if (!hydrated || (ids.length > 0 && products === null)) return <ProductGridSkeleton count={4} />;
  if (ids.length === 0 || products?.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed px-6 py-20 text-center">
        <Heart className="size-10 text-muted" aria-hidden="true" />
        <h2 className="mt-4 text-xl font-semibold">Nothing saved yet</h2>
        <p className="mt-2 max-w-sm text-muted">Tap the heart on any product to save it here. Sign in to keep your list across devices.</p>
        <Button asChild className="mt-6"><Link href="/">Browse products</Link></Button>
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
      {products!.map((p) => (
        <li key={p.id}><ProductCard product={p} /></li>
      ))}
    </ul>
  );
}
