import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Check, CheckCircle2, FileText } from "lucide-react";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatINR } from "@/lib/money";
import { formatDeliveryDate } from "@/lib/delivery";
import {
  ORDER_STATUS_LABEL,
  paymentLabel,
  RETURN_STATUS_LABEL,
  trackingSteps,
  canRequestReturn,
  isCancellable,
  statusTone,
  trackingIndex,
} from "@/lib/order-status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { CancelOrder, ReturnRequest, ReviewForm } from "./order-actions";

export const metadata: Metadata = { title: "Order details", robots: { index: false } };

const dateTime = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export default function OrderPage({ params, searchParams }: PageProps<"/account/orders/[id]">) {
  return (
    <div className="container-page py-8 sm:py-12">
      <Link href="/account" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" /> Your account
      </Link>
      <Suspense fallback={<Skeleton className="mt-6 h-96" />}>
        <OrderContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

interface ShippingAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
}

async function OrderContent({ params, searchParams }: Pick<PageProps<"/account/orders/[id]">, "params" | "searchParams">) {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/account/orders/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, payment_method, payment_status, shipping_address, fulfilment, stores(name, address, phone, hours), delivery_date, delivery_slot, subtotal_paise, discount_paise, shipping_paise, tax_paise, total_paise, coupon_code, invoice_number, notes, cancel_reason, delivered_at, created_at, order_items(id, product_id, product_name, variant_name, sku, unit_price_paise, quantity, line_total_paise, warranty_months, products(slug)), order_events(id, status, note, created_at)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!order) notFound();

  const itemIds = order.order_items.map((i) => i.id);
  const [{ data: returns }, { data: reviews }] = await Promise.all([
    supabase.from("returns").select("order_item_id, status").in("order_item_id", itemIds),
    supabase.from("reviews").select("product_id").eq("user_id", user.id).in("product_id", order.order_items.map((i) => i.product_id)),
  ]);
  const returnByItem = new Map((returns ?? []).map((r) => [r.order_item_id, r.status]));
  const reviewed = new Set((reviews ?? []).map((r) => r.product_id));

  const address = order.shipping_address as unknown as ShippingAddress | null;
  const pickup = order.fulfilment === "store_pickup";
  const steps = trackingSteps(order.fulfilment);
  const step = trackingIndex(order.status, order.fulfilment);
  const delivered = order.status === "delivered" || order.status === "picked_up";
  const now = new Date();
  const events = [...order.order_events].sort((a, b) => a.created_at.localeCompare(b.created_at));

  return (
    <div className="mt-6">
      {sp.placed === "1" && order.status !== "cancelled" && (
        <div role="status" className="mb-6 flex gap-3 rounded-2xl border border-success/30 bg-success/5 p-5">
          <CheckCircle2 className="size-6 shrink-0 text-success" aria-hidden="true" />
          <div>
            <p className="font-semibold">Thank you! Your order is confirmed.</p>
            <p className="mt-1 text-sm text-muted">
              {pickup
                ? `We'll message you when it is ready to collect${order.delivery_date ? ` (expected ${formatDeliveryDate(order.delivery_date)})` : ""}. Bring the order number.`
                : `We'll call you before delivery${order.delivery_date ? ` on ${formatDeliveryDate(order.delivery_date)}` : ""}.`}{" "}
              You can track it here any time.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Order {order.order_number}</h1>
          <p className="mt-1 text-sm text-muted">Placed {dateTime.format(new Date(order.created_at))}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={statusTone(order.status)}>{ORDER_STATUS_LABEL[order.status]}</Badge>
          <Badge variant="outline">{paymentLabel(order.payment_status, order.fulfilment)}</Badge>
        </div>
      </div>

      {/* Tracking */}
      {order.status !== "cancelled" && order.status !== "pending_payment" && (
        <ol aria-label="Order progress" className={cn("mt-8 grid gap-1", pickup ? "grid-cols-4" : "grid-cols-5")}>
          {steps.map((s, i) => {
            const done = i <= step;
            return (
              <li key={s} className="flex flex-col items-center text-center" aria-current={i === step ? "step" : undefined}>
                <span className={cn("flex size-8 items-center justify-center rounded-full border-2", done ? "border-primary bg-primary text-primary-foreground" : "border-border-strong bg-surface text-muted")}>
                  {done ? <Check className="size-4" aria-hidden="true" /> : <span className="text-xs">{i + 1}</span>}
                </span>
                <span className={cn("mt-2 text-xs sm:text-sm", done ? "font-medium text-ink" : "text-muted")}>{ORDER_STATUS_LABEL[s]}</span>
              </li>
            );
          })}
        </ol>
      )}
      {order.status === "cancelled" && (
        <p className="mt-6 rounded-lg bg-mist p-4 text-sm">This order was cancelled{order.cancel_reason ? `: ${order.cancel_reason}` : "."}</p>
      )}
      {order.status === "pending_payment" && (
        <p className="mt-6 rounded-lg bg-warning/10 p-4 text-sm">
          We haven&apos;t received the payment yet. If you paid, it will show here within a few minutes. Unpaid orders are released after 30 minutes.
        </p>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-8">
          <section aria-labelledby="items-h">
            <h2 id="items-h" className="text-lg font-semibold">
              Items
            </h2>
            <ul className="mt-3 divide-y divide-border rounded-2xl border border-border">
              {order.order_items.map((it) => {
                const ret = returnByItem.get(it.id);
                return (
                  <li key={it.id} className="p-4 sm:p-5">
                    <div className="flex justify-between gap-4">
                      <div>
                        <Link href={`/p/${it.products?.slug ?? ""}`} className="font-medium hover:text-primary">
                          {it.product_name}
                        </Link>
                        <p className="text-sm text-muted">
                          {it.variant_name} · {formatINR(Number(it.unit_price_paise))} × {it.quantity} · {it.warranty_months} months warranty
                        </p>
                      </div>
                      <p className="tabular shrink-0 font-medium">{formatINR(Number(it.line_total_paise))}</p>
                    </div>
                    {delivered && (
                      <div className="mt-2 flex flex-wrap gap-x-4">
                        {ret ? (
                          <Badge variant="outline">{RETURN_STATUS_LABEL[ret]}</Badge>
                        ) : (
                          canRequestReturn(order.status, order.delivered_at, now) && <ReturnRequest orderItemId={it.id} />
                        )}
                        {reviewed.has(it.product_id) ? (
                          <span className="text-sm text-muted">You reviewed this product</span>
                        ) : (
                          <ReviewForm orderItemId={it.id} productName={it.product_name} />
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="history-h">
            <h2 id="history-h" className="text-lg font-semibold">
              History
            </h2>
            <ol className="mt-3 space-y-3 border-l-2 border-border pl-5">
              {events.map((e) => (
                <li key={e.id} className="relative text-sm">
                  <span className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full bg-primary" aria-hidden="true" />
                  <p className="font-medium">{ORDER_STATUS_LABEL[e.status]}</p>
                  {e.note && <p className="text-muted">{e.note}</p>}
                  <p className="text-xs text-muted">{dateTime.format(new Date(e.created_at))}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-6">
          <section aria-labelledby="sum-h" className="rounded-2xl bg-mist p-5">
            <h2 id="sum-h" className="font-semibold">
              Payment summary
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Items</dt>
                <dd className="tabular">{formatINR(Number(order.subtotal_paise))}</dd>
              </div>
              {Number(order.discount_paise) > 0 && (
                <div className="flex justify-between text-success">
                  <dt>Coupon {order.coupon_code}</dt>
                  <dd className="tabular">−{formatINR(Number(order.discount_paise))}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted">{pickup ? "Store pickup" : "Delivery"}</dt>
                <dd>{Number(order.shipping_paise) ? formatINR(Number(order.shipping_paise)) : "Free"}</dd>
              </div>
              <div className="flex justify-between border-t pt-2 text-base font-bold">
                <dt>Total</dt>
                <dd className="tabular">{formatINR(Number(order.total_paise))}</dd>
              </div>
              <p className="text-xs text-muted">Includes {formatINR(Number(order.tax_paise))} GST. {order.payment_method === "cod" ? (pickup ? "Pay at the store." : "Cash on delivery.") : "Paid with Razorpay."}</p>
            </dl>
            {order.invoice_number && order.status !== "cancelled" && (
              <Button asChild variant="secondary" className="mt-4 w-full">
                <a href={`/account/orders/${order.id}/invoice`} download>
                  <FileText aria-hidden /> Download GST invoice
                </a>
              </Button>
            )}
          </section>

          {pickup && order.stores && (
            <section aria-labelledby="pickup-h" className="rounded-2xl border border-border p-5 text-sm">
              <h2 id="pickup-h" className="font-semibold">
                Collect from
              </h2>
              <p className="mt-2 font-medium">{order.stores.name}</p>
              <p className="mt-1 leading-6 text-muted">
                {order.stores.address}
                <br />
                {order.stores.hours}
                <br />
                {order.stores.phone}
              </p>
              {order.delivery_date && <p className="mt-2">Ready from {formatDeliveryDate(order.delivery_date)}. We hold it for 3 days.</p>}
            </section>
          )}

          {address && (
            <section aria-labelledby="addr-h" className="rounded-2xl border border-border p-5 text-sm">
              <h2 id="addr-h" className="font-semibold">
                {pickup ? "Billing address" : "Delivery"}
              </h2>
              {!pickup && order.delivery_date && (
                <p className="mt-2">
                  {formatDeliveryDate(order.delivery_date)}, {order.delivery_slot}
                </p>
              )}
              <address className="mt-2 leading-6 not-italic text-muted">
                {address.fullName}
                <br />
                {address.line1}
                {address.line2 && `, ${address.line2}`}
                <br />
                {address.city}, {address.state} {address.pincode}
                <br />
                {address.phone}
              </address>
              {order.notes && <p className="mt-2 text-muted">Note: {order.notes}</p>}
            </section>
          )}

          {isCancellable(order.status) && <CancelOrder orderId={order.id} paidOnline={order.payment_status === "paid"} />}
        </aside>
      </div>
    </div>
  );
}
