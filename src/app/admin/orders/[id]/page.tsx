import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { z } from "zod";
import { adminSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatINR } from "@/lib/money";
import { formatDeliveryDate } from "@/lib/delivery";
import { ORDER_STATUS_LABEL, paymentLabel, RETURN_STATUS_LABEL, isCancellable, statusTone, type OrderStatus } from "@/lib/order-status";
import { retryRefund, updateReturn } from "@/lib/actions/admin";
import { Badge } from "@/components/ui/badge";
import { ActionButton } from "@/components/admin/action-button";
import { CancelControl, StatusControl } from "./controls";

// Per-request admin page (session + live data): navigations may block.
export const instant = false;

export const metadata = { title: "Order" };

const dateTime = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const RETURN_NEXT: Record<string, ("approved" | "rejected" | "picked_up" | "refunded")[]> = {
  requested: ["approved", "rejected"],
  approved: ["picked_up"],
  picked_up: ["refunded"],
};

export default async function AdminOrder({ params }: PageProps<"/admin/orders/[id]">) {
  const { supabase } = await adminSession();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { data: o } = await supabase
    .from("orders")
    .select(
      "*, stores(name), order_items(id, product_id, product_name, variant_name, sku, unit_price_paise, quantity, line_total_paise, discount_paise, returns(id, status, reason, created_at)), order_events(id, status, note, created_at)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!o) notFound();

  const [{ data: next }, customer] = await Promise.all([
    supabase.rpc("order_next_statuses", { p_status: o.status, p_fulfilment: o.fulfilment }),
    createAdminClient().auth.admin.getUserById(o.user_id).then((r) => r.data.user?.email ?? null, () => null),
  ]);
  const a = o.shipping_address as { fullName: string; phone: string; line1: string; line2?: string; landmark?: string; city: string; state: string; pincode: string } | null;
  const events = [...o.order_events].sort((x, y) => x.created_at.localeCompare(y.created_at));
  const nextStatuses = ((next as OrderStatus[] | null) ?? []).filter((s) => s !== "returned" || o.order_items.some((i) => i.returns));

  return (
    <div className="space-y-6">
      <Link href="/admin/orders" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" /> Orders
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{o.order_number}</h1>
          <p className="mt-1 text-sm text-muted">Placed {dateTime.format(new Date(o.created_at))}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant={statusTone(o.status)}>{ORDER_STATUS_LABEL[o.status]}</Badge>
          <Badge variant="outline">{paymentLabel(o.payment_status, o.fulfilment)}</Badge>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {(nextStatuses.length > 0 || isCancellable(o.status)) && (
            <section aria-labelledby="act-h" className="space-y-4 rounded-2xl border border-primary/30 bg-primary/5 p-5">
              <h2 id="act-h" className="font-semibold">
                Next step
              </h2>
              {nextStatuses.length > 0 && <StatusControl orderId={o.id} next={nextStatuses} />}
              {isCancellable(o.status) && <CancelControl orderId={o.id} paid={o.payment_status === "paid"} />}
            </section>
          )}
          {o.status === "cancelled" && o.payment_status === "paid" && (
            <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-warning/40 bg-warning/5 p-5 text-sm">
              <span>This cancelled order was paid online and still needs a refund of {formatINR(Number(o.total_paise))}.</span>
              <ActionButton size="sm" action={retryRefund.bind(null, o.id)}>
                Refund now
              </ActionButton>
            </section>
          )}

          <section aria-labelledby="items-h" className="rounded-2xl border border-border">
            <h2 id="items-h" className="border-b border-border px-5 py-3 font-semibold">
              Items
            </h2>
            <ul className="divide-y divide-border">
              {o.order_items.map((it) => {
                const ret = it.returns;
                return (
                  <li key={it.id} className="px-5 py-4 text-sm">
                    <div className="flex justify-between gap-4">
                      <div>
                        <Link href={`/admin/products/${it.product_id}`} className="font-medium hover:text-primary">
                          {it.product_name}
                        </Link>
                        <p className="text-muted">
                          {it.variant_name} · {it.sku} · {formatINR(Number(it.unit_price_paise))} × {it.quantity}
                          {Number(it.discount_paise) > 0 && ` · coupon −${formatINR(Number(it.discount_paise))}`}
                        </p>
                      </div>
                      <p className="font-medium tabular">{formatINR(Number(it.line_total_paise))}</p>
                    </div>
                    {ret && (
                      <div className="mt-3 rounded-lg bg-mist p-3">
                        <p>
                          <Badge variant="outline">{RETURN_STATUS_LABEL[ret.status]}</Badge> <span className="ml-1">&ldquo;{ret.reason}&rdquo;</span>
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {(RETURN_NEXT[ret.status] ?? []).map((s) => (
                            <ActionButton
                              key={s}
                              size="sm"
                              variant={s === "rejected" ? "ghost" : "secondary"}
                              confirm={s === "refunded" ? `Refund ${formatINR(Number(it.line_total_paise) - Number(it.discount_paise))}?` : undefined}
                              action={updateReturn.bind(null, { returnId: ret.id, status: s })}
                            >
                              {s === "approved" ? "Approve" : s === "rejected" ? "Decline" : s === "picked_up" ? "Mark picked up" : "Refund"}
                            </ActionButton>
                          ))}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="hist-h">
            <h2 id="hist-h" className="font-semibold">
              History
            </h2>
            <ol className="mt-3 space-y-3 border-l-2 border-border pl-5 text-sm">
              {events.map((e) => (
                <li key={e.id}>
                  <p className="font-medium">{ORDER_STATUS_LABEL[e.status]}</p>
                  {e.note && <p className="text-muted">{e.note}</p>}
                  <p className="text-xs text-muted">{dateTime.format(new Date(e.created_at))}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-4 text-sm">
          <section className="rounded-2xl border border-border p-5">
            <h2 className="font-semibold">Customer</h2>
            {a && (
              <address className="mt-2 leading-6 not-italic">
                {a.fullName}
                <br />
                <a href={`tel:${a.phone}`} className="text-primary hover:underline">
                  {a.phone}
                </a>
                {customer && (
                  <>
                    <br />
                    <span className="text-muted">{customer}</span>
                  </>
                )}
                <br />
                {a.line1}
                {a.line2 && `, ${a.line2}`}
                {a.landmark && (
                  <>
                    <br />
                    Near {a.landmark}
                  </>
                )}
                <br />
                {a.city}, {a.state} {a.pincode}
              </address>
            )}
            {o.fulfilment === "store_pickup" ? (
              <p className="mt-3">
                <span className="text-muted">Store pickup:</span> {o.stores?.name ?? "store"}
                {o.delivery_date && `, ready ${formatDeliveryDate(o.delivery_date)}`}
              </p>
            ) : (
              o.delivery_date && (
                <p className="mt-3">
                  <span className="text-muted">Delivery:</span> {formatDeliveryDate(o.delivery_date)}, {o.delivery_slot}
                </p>
              )
            )}
            {o.notes && <p className="mt-2 rounded-lg bg-mist p-2">Note: {o.notes}</p>}
          </section>
          <section className="rounded-2xl bg-mist p-5">
            <h2 className="font-semibold">Payment</h2>
            <dl className="mt-2 space-y-1.5">
              <div className="flex justify-between">
                <dt className="text-muted">Items</dt>
                <dd className="tabular">{formatINR(Number(o.subtotal_paise))}</dd>
              </div>
              {Number(o.discount_paise) > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted">Coupon {o.coupon_code}</dt>
                  <dd className="tabular">−{formatINR(Number(o.discount_paise))}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted">Delivery</dt>
                <dd className="tabular">{formatINR(Number(o.shipping_paise))}</dd>
              </div>
              <div className="flex justify-between border-t border-border pt-1.5 font-semibold">
                <dt>Total</dt>
                <dd className="tabular">{formatINR(Number(o.total_paise))}</dd>
              </div>
            </dl>
            <p className="mt-2 text-muted">
              {o.payment_method === "cod" ? "Cash on delivery" : `Razorpay ${o.razorpay_payment_id ?? o.razorpay_order_id ?? ""}`}
            </p>
            {o.invoice_number && (
              <p className="mt-2 flex items-center gap-1.5">
                <FileText className="size-4 text-muted" aria-hidden="true" /> Invoice {o.invoice_number}
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
