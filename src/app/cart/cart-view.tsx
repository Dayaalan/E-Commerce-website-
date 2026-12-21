"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { AlertTriangle, Heart, ShoppingBag, Tag, Trash2, X } from "lucide-react";
import type { CartView as CartData } from "@/lib/cart-pricing";
import { postJson } from "@/lib/api-client";
import { useCart } from "@/stores/cart";
import { useWishlist } from "@/stores/lists";
import { useHydrated } from "@/stores/hydration";
import { formatINR } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { MAX_QTY_PER_LINE } from "@/lib/validation/cart";

const same = (a: { variantId: string; quantity: number }[], b: { variantId: string; quantity: number }[]) =>
  a.length === b.length && a.every((l, i) => l.variantId === b[i]?.variantId && l.quantity === b[i]?.quantity);

export function CartView() {
  const hydrated = useHydrated();
  const lines = useCart((s) => s.lines);
  const { setQuantity, remove, replace } = useCart.getState();
  const toggleWish = useWishlist((s) => s.toggle);
  const wishIds = useWishlist((s) => s.ids);
  const [data, setData] = useState<CartData | null>(null);
  const coupon = useCart((s) => s.coupon);
  const setCoupon = useCart((s) => s.setCoupon);
  const [couponInput, setCouponInput] = useState("");
  const [pending, startTransition] = useTransition();
  const key = JSON.stringify(lines);

  useEffect(() => {
    if (!hydrated) return;
    startTransition(async () => {
      const result = await postJson<CartData>("/api/cart/price", { lines: JSON.parse(key), coupon: coupon ?? undefined }).catch(() => null);
      if (!result) return;
      setData(result);
      // Keep the device cart consistent with what the server can sell.
      const current = useCart.getState().lines;
      const order = (l: typeof current) => [...l].sort((a, b) => a.variantId.localeCompare(b.variantId));
      if (!same(order(current), order(result.normalized))) {
        replace(current.flatMap((l) => result.normalized.find((n) => n.variantId === l.variantId) ?? []));
      }
    });
  }, [hydrated, key, coupon, replace]);

  if (!hydrated || (data === null && lines.length > 0)) {
    return (
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]" aria-busy="true">
        <div className="space-y-4">{[0, 1].map((i) => <Skeleton key={i} className="h-32" />)}</div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed px-6 py-20 text-center">
        <ShoppingBag className="size-10 text-muted" aria-hidden="true" />
        <h2 className="mt-4 text-xl font-semibold">Your cart is empty</h2>
        <p className="mt-2 max-w-sm text-muted">Browse our TVs, appliances and furniture. Your cart is saved on this device, and to your account once you sign in.</p>
        <Button asChild className="mt-6"><Link href="/">Start shopping</Link></Button>
      </div>
    );
  }

  const view = data!;
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start">
      <section aria-label="Items in your cart" className={pending ? "opacity-70 transition-opacity" : undefined}>
        {view.issues.length > 0 && (
          <div role="status" className="mb-4 flex gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4 text-sm text-ink">
            <AlertTriangle className="size-5 shrink-0 text-warning" aria-hidden="true" />
            <ul className="space-y-1">
              {view.issues.map((i) => (
                <li key={i.variantId}>
                  {i.kind === "unavailable" && "An item is no longer available and was removed."}
                  {i.kind === "out_of_stock" && `${i.name} just sold out and was removed.`}
                  {i.kind === "reduced" && `Only ${i.quantity} of ${i.name} left, so we updated the quantity.`}
                </li>
              ))}
            </ul>
          </div>
        )}
        <ul className="divide-y rounded-2xl border">
          {view.lines.map((l) => (
            <li key={l.variantId} className="flex gap-4 p-4 sm:p-5">
              <Link href={`/p/${l.productSlug}`} className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-mist sm:size-28">
                {l.imageUrl && <Image src={l.imageUrl} alt={l.imageAlt ?? l.productName} fill sizes="112px" className="object-contain p-2" />}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold tracking-wide text-muted uppercase">{l.brandName}</p>
                    <Link href={`/p/${l.productSlug}`} className="line-clamp-2 font-semibold text-ink hover:text-primary">{l.productName}</Link>
                    {l.variantName && <p className="text-sm text-muted">{l.variantName}</p>}
                  </div>
                  <p className="tabular shrink-0 text-right font-semibold text-ink">{formatINR(l.lineTotalPaise)}</p>
                </div>
                <p className="text-sm text-muted">
                  {formatINR(l.unitPricePaise)} each{l.isLargeItem ? " · Free delivery and installation" : " · Free delivery"}
                </p>
                <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2">
                  <QuantityStepper value={l.quantity} max={Math.min(l.stock, MAX_QTY_PER_LINE)} label={l.productName} onChange={(n) => setQuantity(l.variantId, n)} disabled={pending} />
                  <button type="button" onClick={() => remove(l.variantId)} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted hover:text-danger">
                    <Trash2 className="size-4" aria-hidden="true" /> Remove
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!wishIds.includes(l.productId)) toggleWish(l.productId);
                      remove(l.variantId);
                    }}
                    className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted hover:text-primary"
                  >
                    <Heart className="size-4" aria-hidden="true" /> Save for later
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <aside aria-label="Order summary" className="rounded-2xl border bg-mist p-5 lg:sticky lg:top-[calc(var(--header-height)+3.75rem)]">
        <h2 className="text-lg font-semibold">Order summary</h2>

        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (couponInput.trim()) setCoupon(couponInput.trim().toUpperCase());
          }}
        >
          <label htmlFor="coupon" className="mb-1.5 block text-sm font-medium text-ink">Coupon code</label>
          {view.coupon ? (
            <div className="flex items-center justify-between rounded-lg border border-success/30 bg-surface px-3 py-2 text-sm">
              <span className="flex items-center gap-2"><Tag className="size-4 text-success" aria-hidden="true" /><strong>{view.coupon.code}</strong> applied</span>
              <button type="button" onClick={() => { setCoupon(null); setCouponInput(""); }} className="inline-flex size-8 items-center justify-center rounded-md hover:bg-mist" aria-label="Remove coupon">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Input id="coupon" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="e.g. WELCOME500" autoCapitalize="characters" aria-invalid={Boolean(view.couponError) || undefined} aria-describedby={view.couponError ? "coupon-error" : undefined} className="bg-surface" />
              <Button type="submit" variant="secondary" disabled={pending}>Apply</Button>
            </div>
          )}
          {view.couponError && coupon && <p id="coupon-error" className="mt-1.5 text-sm text-danger">{view.couponError}</p>}
          {view.coupon && <p className="mt-1.5 text-xs text-muted">{view.coupon.description}</p>}
        </form>

        <dl className="mt-5 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-muted">Items ({view.totals.itemCount})</dt><dd className="tabular">{formatINR(view.totals.subtotalPaise)}</dd></div>
          {view.totals.discountPaise > 0 && (
            <div className="flex justify-between text-success"><dt>Coupon discount</dt><dd className="tabular">−{formatINR(view.totals.discountPaise)}</dd></div>
          )}
          <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{view.totals.shippingPaise ? formatINR(view.totals.shippingPaise) : "Free"}</dd></div>
          <div className="flex justify-between border-t pt-3 text-base font-bold text-ink"><dt>Total</dt><dd className="tabular">{formatINR(view.totals.totalPaise)}</dd></div>
          <p className="text-xs text-muted">Includes {formatINR(view.totals.taxPaise)} GST. Delivery charges for your pincode are confirmed at checkout.</p>
        </dl>

        <Button size="lg" className="mt-5 w-full" asChild>
          <Link href="/checkout">Proceed to checkout</Link>
        </Button>
        <p className="mt-2 text-center text-xs text-muted">Pay online with Razorpay or choose cash on delivery.</p>
        <Link href="/wishlist" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
          <Heart className="size-4" aria-hidden="true" /> View saved items
        </Link>
      </aside>
    </div>
  );
}
