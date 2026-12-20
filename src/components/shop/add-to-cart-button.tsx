"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/stores/cart";
import { flyToCart } from "@/components/motion/fly-to-cart";

export function AddToCartButton({ variantId, stock, disabled }: { variantId: string; stock: number; disabled?: boolean }) {
  const add = useCart((s) => s.add);
  const inCart = useCart((s) => s.lines.find((l) => l.variantId === variantId)?.quantity ?? 0);
  const [justAdded, setJustAdded] = useState(false);
  const soldOut = stock <= 0;
  const atLimit = inCart >= Math.min(stock, 10);

  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <Button
        size="lg"
        className="w-full"
        disabled={disabled || soldOut || atLimit}
        onClick={(e) => {
          add(variantId, 1, stock);
          flyToCart(e.currentTarget);
          setJustAdded(true);
          window.setTimeout(() => setJustAdded(false), 2500);
        }}
      >
        {justAdded ? <Check className="animate-[bump_400ms_var(--ease-out)]" /> : <ShoppingBag />}
        {soldOut ? "Sold out" : justAdded ? "Added to cart" : atLimit ? "Max in cart" : "Add to cart"}
      </Button>
      <p aria-live="polite" className="min-h-5 text-center text-sm">
        {justAdded && (
          <Link href="/cart" className="font-medium text-primary hover:underline">View cart and check out</Link>
        )}
      </p>
    </div>
  );
}
