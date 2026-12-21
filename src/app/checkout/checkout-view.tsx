"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, Banknote, CreditCard, Plus, ShoppingBag, Store, Truck } from "lucide-react";
import { quoteCheckout, placeOrder, verifyPayment, type CheckoutQuote, type PlaceOrderResult } from "@/lib/actions/checkout";
import { useCart } from "@/stores/cart";
import { useHydrated } from "@/stores/hydration";
import { formatINR } from "@/lib/money";
import { DELIVERY_SLOTS, formatDeliveryDate, type DeliverySlot } from "@/lib/delivery";
import type { Address } from "@/lib/validation/account";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AddressForm, EMPTY_ADDRESS } from "@/components/shop/address-form";
import { cn } from "@/lib/utils";

type RazorpayInfo = Extract<PlaceOrderResult, { ok: true }>["razorpay"];

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (event: string, cb: () => void) => void };
  }
}

function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

const radioCard =
  "flex cursor-pointer gap-3 rounded-xl border border-border bg-surface p-4 transition-colors hover:border-primary has-checked:border-primary has-checked:bg-primary/5 has-checked:ring-1 has-checked:ring-primary has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:outline-ring";

export function CheckoutView({ addresses, email }: { addresses: Address[]; email: string | null }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const lines = useCart((s) => s.lines);
  const coupon = useCart((s) => s.coupon);
  const [addressId, setAddressId] = useState<string | null>(addresses[0]?.id ?? null);
  const [adding, setAdding] = useState(addresses.length === 0);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<DeliverySlot>(DELIVERY_SLOTS[0]);
  const [method, setMethod] = useState<"razorpay" | "cod" | null>(null);
  const [fulfilment, setFulfilment] = useState<"delivery" | "store_pickup">("delivery");
  const [storeSlug, setStoreSlug] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState<{ orderId: string; razorpay: NonNullable<RazorpayInfo> } | null>(null);
  const [pricing, startPricing] = useTransition();
  const [placing, startPlacing] = useTransition();
  const [version, setVersion] = useState(0);
  const key = JSON.stringify(lines);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!hydrated) return;
    startPricing(async () => {
      const q = await quoteCheckout(JSON.parse(key), coupon, addressId, fulfilment);
      setQuote(q);
      const dates = q.delivery?.dates ?? [];
      setDate((d) => (d && dates.includes(d) ? d : (dates[0] ?? null)));
      const open = q.pickup.stores.filter((st) => st.available);
      setStoreSlug((cur) => (cur && open.some((st) => st.slug === cur) ? cur : (open[0]?.slug ?? null)));
      const codOk = (fulfilment === "store_pickup" || Boolean(q.delivery?.codAvailable)) && q.cart.totals.totalPaise <= q.codLimitPaise;
      setMethod((m) => (m === "cod" && !codOk ? null : m) ?? (q.razorpayAvailable ? "razorpay" : codOk ? "cod" : null));
    });
  }, [hydrated, key, coupon, addressId, version, fulfilment]);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  if (!hydrated || (quote === null && lines.length > 0)) {
    return (
      <div aria-busy="true" className="grid gap-8 lg:grid-cols-[1fr_24rem]">
        <Skeleton className="h-96" />
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed px-6 py-20 text-center">
        <ShoppingBag className="size-10 text-muted" aria-hidden="true" />
        <h2 className="mt-4 text-xl font-semibold">Your cart is empty</h2>
        <Button asChild className="mt-6">
          <Link href="/">Continue shopping</Link>
        </Button>
      </div>
    );
  }
  if (!quote) return null;

  const { cart, delivery } = quote;
  const t = cart.totals;
  const pickup = fulfilment === "store_pickup";
  const codOk = (pickup || Boolean(delivery?.codAvailable)) && t.totalPaise <= quote.codLimitPaise;
  const anyPickup = quote.pickup.stores.some((st) => st.available);
  const readyLabel = `${quote.pickup.sameDay ? "today" : "tomorrow"} from ${new Date(quote.pickup.readyAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}`;
  const canPlace =
    quote.ordersEnabled &&
    !!addressId &&
    (pickup ? !!storeSlug : !!delivery?.serviceable && !!date) &&
    !!method &&
    cart.issues.length === 0 &&
    !pricing &&
    !placing;

  const finish = (orderId: string) => {
    useCart.getState().replace([]);
    useCart.getState().setCoupon(null);
    router.push(`/account/orders/${orderId}?placed=1`);
  };

  const pay = async (orderId: string, rp: NonNullable<RazorpayInfo>) => {
    if (!(await loadRazorpay()) || !window.Razorpay) {
      setError("Couldn't load the payment window. Check your connection and try again.");
      setRetry({ orderId, razorpay: rp });
      return;
    }
    const checkout = new window.Razorpay({
      key: rp.keyId,
      amount: rp.amount,
      currency: "INR",
      name: rp.name,
      description: "Order payment",
      order_id: rp.orderId,
      prefill: rp.prefill,
      theme: { color: "#2563EB" },
      handler: (res: RazorpayResponse) =>
        startPlacing(async () => {
          const v = await verifyPayment({ orderId, ...res });
          if (v.ok) finish(orderId);
          else setError(v.message ?? "We couldn't confirm the payment. If money was taken, it will be refunded.");
        }),
      modal: {
        ondismiss: () => {
          setError("Payment wasn't completed. Your items are held for 30 minutes. You can try again.");
          setRetry({ orderId, razorpay: rp });
        },
      },
    });
    checkout.open();
  };

  const submit = () =>
    startPlacing(async () => {
      setError(null);
      if (!addressId || !method || (pickup ? !storeSlug : !date)) return;
      const res = await placeOrder({
        lines,
        coupon,
        addressId,
        fulfilment,
        storeSlug: pickup ? storeSlug : null,
        deliveryDate: pickup ? null : date,
        slot: pickup ? null : slot,
        paymentMethod: method,
        notes,
      });
      if (!res.ok) {
        setError(res.message);
        if (res.cartChanged) setVersion((v) => v + 1);
        return;
      }
      if (res.razorpay) await pay(res.orderId, res.razorpay);
      else finish(res.orderId);
    });

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_24rem] lg:items-start">
      <div className="space-y-6">
        {/* How to receive it */}
        <section aria-labelledby="co-how" className="rounded-2xl border border-border p-5 sm:p-6">
          <h2 id="co-how" className="text-lg font-semibold">
            How would you like it?
          </h2>
          <fieldset className="mt-4 grid gap-3 sm:grid-cols-2">
            <legend className="sr-only">Delivery or store pickup</legend>
            <label className={radioCard}>
              <input type="radio" name="fulfilment" className="mt-1 size-4 accent-primary" checked={!pickup} onChange={() => setFulfilment("delivery")} />
              <span className="text-sm">
                <span className="flex items-center gap-2 font-semibold">
                  <Truck className="size-4" aria-hidden="true" /> Home delivery
                </span>
                <span className="text-muted">Delivered and installed by our team.</span>
              </span>
            </label>
            <label className={radioCard}>
              <input type="radio" name="fulfilment" className="mt-1 size-4 accent-primary" disabled={!anyPickup} checked={pickup} onChange={() => setFulfilment("store_pickup")} />
              <span className="text-sm">
                <span className="flex items-center gap-2 font-semibold">
                  <Store className="size-4" aria-hidden="true" /> Pick up at the store
                </span>
                <span className="text-muted">{anyPickup ? `Free. Ready ${readyLabel}.` : "Not every item is on a store shelf right now."}</span>
              </span>
            </label>
          </fieldset>
          {pickup && (
            <fieldset className="mt-4 grid gap-3">
              <legend className="mb-2 text-sm font-medium">Store</legend>
              {quote.pickup.stores.map((st) => (
                <label key={st.slug} className={radioCard}>
                  <input type="radio" name="store" className="mt-1 size-4 accent-primary" disabled={!st.available} checked={storeSlug === st.slug} onChange={() => setStoreSlug(st.slug)} />
                  <span className="text-sm leading-6">
                    <span className="font-semibold">{st.name}</span>
                    <br />
                    {st.address}
                    <br />
                    <span className="text-muted">{st.available ? `${st.hours}. We hold your order for 3 days.` : "Some items aren't in stock here."}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
        </section>

        {/* 1. Address */}
        <section aria-labelledby="co-address" className="rounded-2xl border border-border p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 id="co-address" className="text-lg font-semibold">
              {pickup ? "Billing address (for your GST invoice)" : "Delivery address"}
            </h2>
            {!adding && addresses.length < 10 && (
              <Button variant="ghost" size="sm" onClick={() => setAdding(true)}>
                <Plus aria-hidden /> New address
              </Button>
            )}
          </div>
          {adding ? (
            <AddressForm
              initial={{ ...EMPTY_ADDRESS, fullName: "", isDefault: addresses.length === 0 }}
              onDone={() => setAdding(false)}
              onSaved={(id) => {
                setAddressId(id);
                router.refresh();
              }}
            />
          ) : (
            <fieldset className="mt-4 grid gap-3 sm:grid-cols-2">
              <legend className="sr-only">Choose a delivery address</legend>
              {addresses.map((a) => (
                <label key={a.id} className={radioCard}>
                  <input type="radio" name="address" className="mt-1 size-4 accent-primary" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                  <span className="text-sm leading-6">
                    <span className="font-semibold">{a.fullName}</span> <span className="text-muted">· {a.label}</span>
                    <br />
                    {a.line1}
                    {a.line2 && `, ${a.line2}`}
                    <br />
                    {a.city}, {a.state} {a.pincode}
                    <br />
                    <span className="text-muted">{a.phone}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          {!pickup && delivery && !delivery.serviceable && (
            <p role="alert" className="mt-4 flex gap-2 rounded-lg bg-warning/10 p-3 text-sm text-ink">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
              We don&apos;t deliver to this pincode yet. Choose another address or visit our showroom.
            </p>
          )}
        </section>

        {/* 2. Delivery slot */}
        {!pickup && (
          <section aria-labelledby="co-slot" className="rounded-2xl border border-border p-5 sm:p-6">
            <h2 id="co-slot" className="text-lg font-semibold">
              Delivery date and time
            </h2>
            {delivery?.serviceable ? (
              <>
                <fieldset className="mt-4">
                  <legend className="mb-2 text-sm font-medium">Date{delivery.area ? ` (delivering to ${delivery.area})` : ""}</legend>
                  <div className="flex flex-wrap gap-2">
                    {delivery.dates.map((d) => (
                      <label key={d} className={cn(radioCard, "px-4 py-2.5 text-sm font-medium")}>
                        <input type="radio" name="date" className="sr-only" checked={date === d} onChange={() => setDate(d)} />
                        {formatDeliveryDate(d)}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="mt-4">
                  <legend className="mb-2 text-sm font-medium">Time slot</legend>
                  <div className="flex flex-wrap gap-2">
                    {DELIVERY_SLOTS.map((s) => (
                      <label key={s} className={cn(radioCard, "px-4 py-2.5 text-sm font-medium")}>
                        <input type="radio" name="slot" className="sr-only" checked={slot === s} onChange={() => setSlot(s)} />
                        {s}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <p className="mt-3 text-xs text-muted">We call before we arrive. Large items include free installation.</p>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">Choose a delivery address to see available dates.</p>
            )}
          </section>
        )}

        {/* 3. Payment */}
        <section aria-labelledby="co-pay" className="rounded-2xl border border-border p-5 sm:p-6">
          <h2 id="co-pay" className="text-lg font-semibold">
            Payment
          </h2>
          <fieldset className="mt-4 grid gap-3">
            <legend className="sr-only">Choose how to pay</legend>
            <label className={radioCard}>
              <input type="radio" name="pay" className="mt-1 size-4 accent-primary" disabled={!quote.razorpayAvailable} checked={method === "razorpay"} onChange={() => setMethod("razorpay")} />
              <span className="text-sm">
                <span className="flex items-center gap-2 font-semibold">
                  <CreditCard className="size-4" aria-hidden="true" /> Pay online
                </span>
                <span className="text-muted">
                  {quote.razorpayAvailable ? "UPI, cards, net banking and wallets through Razorpay (test mode)." : "Online payment is not set up yet."}
                </span>
              </span>
            </label>
            <label className={radioCard}>
              <input type="radio" name="pay" className="mt-1 size-4 accent-primary" disabled={!codOk} checked={method === "cod"} onChange={() => setMethod("cod")} />
              <span className="text-sm">
                <span className="flex items-center gap-2 font-semibold">
                  <Banknote className="size-4" aria-hidden="true" /> {pickup ? "Pay at the store" : "Cash on delivery"}
                </span>
                <span className="text-muted">
                  {codOk
                    ? pickup
                      ? "Pay by cash, card or UPI when you collect."
                      : "Pay by cash or UPI when your order arrives."
                    : delivery && !delivery.codAvailable
                      ? "Not available for this pincode."
                      : `Available for orders up to ${formatINR(quote.codLimitPaise)}.`}
                </span>
              </span>
            </label>
          </fieldset>
          <label htmlFor="co-notes" className="mt-4 block text-sm font-medium">
            {pickup ? "Notes for the store (optional)" : "Delivery notes (optional)"}
          </label>
          <textarea
            id="co-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value.slice(0, 300))}
            rows={2}
            placeholder="Gate code, floor, best time to call"
            className="mt-1.5 w-full rounded-lg border border-border-strong bg-surface px-3.5 py-2.5 text-base outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20 sm:text-sm"
          />
        </section>
      </div>

      {/* Summary */}
      <aside aria-label="Order summary" className="rounded-2xl border bg-mist p-5 lg:sticky lg:top-[calc(var(--header-height)+3.75rem)]">
        <h2 className="text-lg font-semibold">Your order</h2>
        <ul className="mt-4 divide-y divide-border text-sm">
          {cart.lines.map((l) => (
            <li key={l.variantId} className="flex justify-between gap-3 py-2.5">
              <span>
                {l.productName}
                {l.variantName && <span className="text-muted"> · {l.variantName}</span>}
                <span className="text-muted"> × {l.quantity}</span>
              </span>
              <span className="tabular shrink-0">{formatINR(l.lineTotalPaise)}</span>
            </li>
          ))}
        </ul>
        {cart.issues.length > 0 && (
          <p className="mt-3 rounded-lg bg-warning/10 p-3 text-sm">
            Some items changed. <Link href="/cart" className="font-medium text-primary underline">Review your cart</Link>
          </p>
        )}
        <dl className="mt-4 space-y-2 border-t pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Items ({t.itemCount})</dt>
            <dd className="tabular">{formatINR(t.subtotalPaise)}</dd>
          </div>
          {t.discountPaise > 0 && (
            <div className="flex justify-between text-success">
              <dt>Coupon {cart.coupon?.code}</dt>
              <dd className="tabular">−{formatINR(t.discountPaise)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted">{fulfilment === "store_pickup" ? "Store pickup" : "Delivery"}</dt>
            <dd>{t.shippingPaise ? formatINR(t.shippingPaise) : "Free"}</dd>
          </div>
          <div className="flex justify-between border-t pt-3 text-base font-bold">
            <dt>Total</dt>
            <dd className="tabular">{formatINR(t.totalPaise)}</dd>
          </div>
          <p className="text-xs text-muted">Includes {formatINR(t.taxPaise)} GST. A GST invoice is available in your account.</p>
        </dl>
        {cart.couponError && coupon && <p className="mt-2 text-sm text-danger">{cart.couponError}</p>}

        {error && (
          <p ref={errorRef} tabIndex={-1} role="alert" className="mt-4 rounded-lg bg-danger/10 p-3 text-sm text-danger outline-none">
            {error}
          </p>
        )}
        {retry ? (
          <Button size="lg" className="mt-4 w-full" disabled={placing} onClick={() => pay(retry.orderId, retry.razorpay)}>
            Try payment again
          </Button>
        ) : (
          <Button size="lg" className="mt-4 w-full" disabled={!canPlace} onClick={submit}>
            {placing ? "Placing order…" : method === "cod" ? "Place order" : `Pay ${formatINR(t.totalPaise)}`}
          </Button>
        )}
        {!quote.ordersEnabled && <p className="mt-2 text-center text-xs text-muted">Ordering is switched off until the shop finishes setup.</p>}
        <p className="mt-3 text-center text-xs text-muted">
          By placing this order you agree to our <Link href="/policies/terms" className="underline">terms</Link> and{" "}
          <Link href="/policies/returns" className="underline">returns policy</Link>.{email ? ` Updates go to ${email}.` : ""}
        </p>
      </aside>
    </div>
  );
}
