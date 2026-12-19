"use client";

import { Heart } from "lucide-react";
import { useWishlist } from "@/stores/lists";
import { useHydrated } from "@/stores/hydration";
import { cn } from "@/lib/utils";

export function WishlistButton({ productId, productName, className, withLabel = false }: { productId: string; productName: string; className?: string; withLabel?: boolean }) {
  const hydrated = useHydrated();
  const saved = useWishlist((s) => s.ids.includes(productId)) && hydrated;
  const toggle = useWishlist((s) => s.toggle);
  return (
    <button
      type="button"
      onClick={() => toggle(productId)}
      aria-pressed={saved}
      aria-label={withLabel ? undefined : saved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        withLabel ? "h-11 border border-border-strong px-4 text-sm font-semibold text-ink hover:border-primary" : "size-10 bg-surface/90 shadow-card backdrop-blur hover:text-danger",
        saved ? "text-danger" : "text-ink",
        className,
      )}
    >
      <Heart className={cn("size-5", saved && "fill-current")} aria-hidden="true" />
      {withLabel && (saved ? "In wishlist" : "Add to wishlist")}
    </button>
  );
}
