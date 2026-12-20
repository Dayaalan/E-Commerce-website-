import Link from "next/link";
import { Search } from "lucide-react";
import { adminSession } from "@/lib/auth";
import { formatINR } from "@/lib/money";
import { ORDER_STATUS_LABEL, paymentLabel, statusTone, type OrderStatus } from "@/lib/order-status";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Per-request admin page (session + live data): navigations may block.
export const instant = false;

export const metadata = { title: "Orders" };

const FILTERS: { key: string; label: string; statuses?: OrderStatus[] }[] = [
  { key: "all", label: "All" },
  { key: "to_process", label: "To pack / ship", statuses: ["confirmed", "packed"] },
  { key: "in_transit", label: "On the way", statuses: ["shipped", "out_for_delivery"] },
  { key: "pending_payment", label: "Awaiting payment", statuses: ["pending_payment"] },
  { key: "delivered", label: "Delivered", statuses: ["delivered", "picked_up"] },
  { key: "cancelled", label: "Cancelled", statuses: ["cancelled", "returned"] },
  { key: "returns", label: "Open returns" },
  { key: "refunds", label: "Refunds due" },
];
const PAGE = 25;
const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export default async function AdminOrders({ searchParams }: PageProps<"/admin/orders">) {
  const { supabase } = await adminSession();
  const sp = await searchParams;
  const filter = FILTERS.find((f) => f.key === sp.status) ?? FILTERS[0]!;
  const q = typeof sp.q === "string" ? sp.q.trim().toUpperCase().slice(0, 20) : "";
  const page = Math.max(1, Number(sp.page) || 1);

  let query = supabase
    .from("orders")
    .select("id, order_number, status, payment_method, payment_status, fulfilment, total_paise, created_at, delivery_date, shipping_address, order_items(count)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (filter.statuses) query = query.in("status", filter.statuses);
  if (filter.key === "refunds") query = query.eq("status", "cancelled").eq("payment_status", "paid");
  if (filter.key === "returns") {
    const { data: open } = await supabase.from("returns").select("order_items!inner(order_id)").in("status", ["requested", "approved", "picked_up"]);
    const ids = [...new Set((open ?? []).map((r) => r.order_items.order_id))];
    query = query.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  }
  if (q) query = query.ilike("order_number", `%${q.replace(/[%_]/g, "")}%`);
  const { data: orders, count } = await query;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const href = (o: Record<string, string | number>) => {
    const p = new URLSearchParams({ status: filter.key, ...(q ? { q } : {}), ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)])) });
    return `/admin/orders?${p}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-bold">Orders</h1>
        <form className="flex gap-2" action="/admin/orders">
          <input type="hidden" name="status" value={filter.key} />
          <label htmlFor="q" className="sr-only">
            Order number
          </label>
          <Input id="q" name="q" defaultValue={q} placeholder="ME-10001" className="w-40" />
          <Button type="submit" variant="secondary" size="icon" aria-label="Search orders">
            <Search aria-hidden />
          </Button>
        </form>
      </div>
      <nav aria-label="Order filters" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={`/admin/orders?status=${f.key}`}
            aria-current={f.key === filter.key ? "true" : undefined}
            className={cn("rounded-full border px-3 py-1.5 text-sm font-medium", f.key === filter.key ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary")}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full min-w-[44rem] text-sm">
          <thead className="bg-mist text-left text-muted">
            <tr>
              <th className="px-4 py-2.5 font-medium">Order</th>
              <th className="px-4 py-2.5 font-medium">Customer</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium">Payment</th>
              <th className="px-4 py-2.5 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {(orders ?? []).map((o) => {
              const a = o.shipping_address as { fullName?: string; city?: string } | null;
              return (
                <tr key={o.id} className="border-t border-border hover:bg-mist/60">
                  <td className="px-4 py-3">
                    <Link href={`/admin/orders/${o.id}`} className="font-semibold text-primary hover:underline">
                      {o.order_number}
                    </Link>
                    <span className="block text-xs text-muted">
                      {date.format(new Date(o.created_at))} · {o.order_items[0]?.count ?? 0} item(s)
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {a?.fullName}
                    <span className="block text-xs text-muted">{o.fulfilment === "store_pickup" ? "Store pickup" : a?.city}</span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={statusTone(o.status)}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                  </td>
                  <td className="px-4 py-3 text-muted">{paymentLabel(o.payment_status, o.fulfilment)}</td>
                  <td className="px-4 py-3 text-right font-medium tabular">{formatINR(Number(o.total_paise))}</td>
                </tr>
              );
            })}
            {!orders?.length && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-muted">
                  No orders here.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between text-sm">
          {page > 1 ? <Link href={href({ page: page - 1 })} className="text-primary hover:underline">Previous</Link> : <span />}
          <span className="text-muted">
            Page {page} of {pages}
          </span>
          {page < pages ? <Link href={href({ page: page + 1 })} className="text-primary hover:underline">Next</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
