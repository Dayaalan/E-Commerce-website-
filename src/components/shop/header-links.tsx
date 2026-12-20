"use client";

import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
import { useCart, cartCount } from "@/stores/cart";
import { useWishlist } from "@/stores/lists";
import { useHydrated } from "@/stores/hydration";

const iconLink = "relative inline-flex size-11 items-center justify-center rounded-lg text-ink transition-colors hover:bg-mist hover:text-primary";

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="tabular absolute top-1 right-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[0.7rem] leading-5 font-bold text-primary-foreground" aria-hidden="true">
      {count > 99 ? "99+" : count}
    </span>
  );
}

export function WishlistLink() {
  const hydrated = useHydrated();
  const count = useWishlist((s) => s.ids.length);
  const n = hydrated ? count : 0;
  return (
    <Link href="/wishlist" className={iconLink} aria-label={n ? `Wishlist, ${n} items` : "Wishlist"}>
      <Heart className="size-5" aria-hidden="true" />
      <CountBadge count={n} />
    </Link>
  );
}

export function CartLink() {
  const hydrated = useHydrated();
  const count = useCart(cartCount);
  const n = hydrated ? count : 0;
  return (
    <Link href="/cart" data-cart-target className={iconLink} aria-label={n ? `Cart, ${n} items` : "Cart"}>
      <ShoppingBag className="size-5" aria-hidden="true" />
      <CountBadge count={n} />
    </Link>
  );
}
