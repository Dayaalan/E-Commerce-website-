"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarCheck, LayoutGrid, MessageCircle, ShieldCheck, Store } from "lucide-react";
import { AddToCartButton } from "@/components/shop/add-to-cart-button";
import { WishlistButton } from "@/components/shop/wishlist-button";
import { CompareButton } from "@/components/shop/compare-button";
import type { ProductDetail } from "@/lib/catalog/types";
import { Button } from "@/components/ui/button";
import { Price } from "./price";
import { StockStatus } from "./stock-status";
import { DeliveryCheck } from "./delivery-check";
import { whatsappUrl } from "@/config/shop";
import { cn } from "@/lib/utils";
import { pickupReadyAt } from "@/lib/pickup";
import { useHydrated } from "@/stores/hydration";

const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** "Ready today by 2:30 pm", computed on the device so it is never stale in a cached page. */
function PickupWhen() {
  const hydrated = useHydrated();
  if (!hydrated) return <>Pick up at the store</>;
  const { at, sameDay } = pickupReadyAt(new Date());
  return <>{sameDay ? "Pick up today" : "Pick up tomorrow"} from {time.format(at)}</>;
}

function warrantyLabel(months: number) {
  if (months % 12 === 0) return `${months / 12} year${months === 12 ? "" : "s"}`;
  return `${months} months`;
}

export function BuyBox({ product, plannable = false }: { product: ProductDetail; plannable?: boolean }) {
  const [variantId, setVariantId] = useState(product.variants[0]!.id);
  const variant = product.variants.find((v) => v.id === variantId) ?? product.variants[0]!;
  const pickup = variant.storeStock.filter((s) => s.quantity > 0);
  const enquiry = `Hi, I'm interested in ${product.name}${product.variants.length > 1 ? ` (${variant.name})` : ""}, SKU ${variant.sku}. Is it available?`;

  return (
    <div className="space-y-5">
      <div>
        <Price pricePaise={variant.pricePaise} mrpPaise={variant.mrpPaise} size="lg" />
        <p className="mt-1 text-sm text-muted">Inclusive of all taxes (GST {product.gstRate}%). No hidden charges.</p>
      </div>

      {product.variants.length > 1 && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink">
            {Object.keys(product.variants[0]!.attributes)[0] ?? "Option"}: <span className="font-normal text-muted">{variant.name}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {product.variants.map((v) => (
              <label
                key={v.id}
                className={cn(
                  "inline-flex min-h-11 cursor-pointer items-center rounded-lg border px-4 text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                  v.id === variant.id ? "border-primary bg-primary/10 text-primary-deep ring-1 ring-primary" : "border-border-strong text-ink hover:border-primary",
                  v.stock <= 0 && "opacity-60",
                )}
              >
                <input type="radio" name="variant" value={v.id} checked={v.id === variant.id} onChange={() => setVariantId(v.id)} className="sr-only" />
                {v.name}
                {v.stock <= 0 && <span className="ml-1.5 text-xs text-muted">(sold out)</span>}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <StockStatus stock={variant.stock} />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <AddToCartButton variantId={variant.id} stock={variant.stock} />
        <Button size="lg" variant="secondary" asChild>
          <a href={whatsappUrl(enquiry)} target="_blank" rel="noopener noreferrer">
            <MessageCircle /> Ask on WhatsApp
          </a>
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <WishlistButton productId={product.id} productName={product.name} withLabel />
        <CompareButton productId={product.id} categorySlug={product.categorySlug} />
      </div>

      <DeliveryCheck largeItem={product.isLargeItem} />

      <ul className="space-y-3 text-sm">
        <li className="flex gap-3">
          <ShieldCheck className="size-5 shrink-0 text-primary" aria-hidden="true" />
          <span><strong className="font-semibold text-ink">{warrantyLabel(product.warrantyMonths)} warranty</strong> <span className="text-muted">from the manufacturer. Your invoice is stored in your account.</span></span>
        </li>
        <li className="flex gap-3">
          <Store className="size-5 shrink-0 text-primary" aria-hidden="true" />
          {pickup.length > 0 ? (
            <span>
              <strong className="font-semibold text-ink">
                <PickupWhen />
              </strong>{" "}
              <span className="text-muted">at {pickup.map((s) => `${s.storeName} (${s.quantity} in store)`).join(", ")}</span>
            </span>
          ) : (
            <span className="text-muted">Not on display in store right now. We can deliver it from our warehouse.</span>
          )}
        </li>
        <li className="flex gap-3">
          <CalendarCheck className="size-5 shrink-0 text-primary" aria-hidden="true" />
          <Link href={`/stores?product=${product.slug}#book`} className="font-medium text-primary hover:underline">
            Book a visit to see it in person
          </Link>
        </li>
        {plannable && (
          <li className="flex gap-3">
            <LayoutGrid className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <Link href={`/room-planner?add=${product.slug}`} className="font-medium text-primary hover:underline">
              Plan it in your room
            </Link>
          </li>
        )}
      </ul>
    </div>
  );
}
