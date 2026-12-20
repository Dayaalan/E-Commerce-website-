import Link from "next/link";
import { AlertTriangle, ArrowDownRight, ArrowUpRight } from "lucide-react";
import { adminSession } from "@/lib/auth";
import { formatINR } from "@/lib/money";
import { SalesChart, type SalesPoint } from "@/components/admin/sales-chart";
import { cn } from "@/lib/utils";

// Per-request admin page (session + live data): navigations may block.
export const instant = false;

export const metadata = { title: "Dashboard" };

interface Dashboard {
  days: number;
  revenue: number;
  orders: number;
  prev_revenue: number;
  prev_orders: number;
  cod_orders: number;
  series: SalesPoint[];
  to_process: number;
  awaiting_payment: number;
  open_returns: number;
  refunds_due: number;
  low_stock: { id: string; sku: string; stock: number; name: string; product_id: string }[];
  top_products: { product_id: string; name: string; units: number; revenue: number }[];
}

const RANGES = [7, 30, 90] as const;

function Delta({ now, prev }: { now: number; prev: number }) {
  if (prev === 0) return <span className="text-xs text-muted">No earlier sales to compare</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  const up = pct >= 0;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", up ? "text-success" : "text-danger")}>
      {up ? <ArrowUpRight className="size-3.5" aria-hidden="true" /> : <ArrowDownRight className="size-3.5" aria-hidden="true" />}
      {Math.abs(pct)}% vs previous period
    </span>
  );
}

export default async function AdminDashboard({ searchParams }: PageProps<"/admin">) {
  const { supabase } = await adminSession();
  const sp = await searchParams;
  const days = RANGES.find((r) => String(r) === sp.days) ?? 30;
  const { data, error } = await supabase.rpc("admin_dashboard", { p_days: days });
  if (error || !data) return <p className="text-danger">Couldn&apos;t load the dashboard. Run the latest database migration.</p>;
  const d = data as unknown as Dashboard;
  const aov = d.orders ? Math.round(d.revenue / d.orders) : 0;
  const prevAov = d.prev_orders ? Math.round(d.prev_revenue / d.prev_orders) : 0;
  const alerts = [
    d.to_process > 0 && { href: "/admin/orders?status=to_process", text: `${d.to_process} order${d.to_process === 1 ? "" : "s"} to pack or ship` },
    d.open_returns > 0 && { href: "/admin/orders?status=returns", text: `${d.open_returns} open return${d.open_returns === 1 ? "" : "s"}` },
    d.refunds_due > 0 && { href: "/admin/orders?status=refunds", text: `${d.refunds_due} cancelled order${d.refunds_due === 1 ? "" : "s"} still need a refund` },
    d.low_stock.length > 0 && { href: "/admin/stock?low=1", text: `${d.low_stock.length} variant${d.low_stock.length === 1 ? "" : "s"} low on stock` },
  ].filter(Boolean) as { href: string; text: string }[];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Sales dashboard</h1>
          <p className="mt-1 text-sm text-muted">Confirmed orders, including cash on delivery. Prices include GST.</p>
        </div>
        <nav aria-label="Date range" className="inline-flex rounded-lg border border-border p-1">
          {RANGES.map((r) => (
            <Link
              key={r}
              href={`/admin?days=${r}`}
              aria-current={r === days ? "true" : undefined}
              className={cn("rounded-md px-3 py-1.5 text-sm font-medium", r === days ? "bg-primary text-primary-foreground" : "text-ink hover:bg-mist")}
            >
              {r} days
            </Link>
          ))}
        </nav>
      </div>

      {alerts.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {alerts.map((a) => (
            <li key={a.href}>
              <Link href={a.href} className="flex items-center gap-2 rounded-xl border border-warning/30 bg-warning/5 px-4 py-3 text-sm font-medium hover:border-warning">
                <AlertTriangle className="size-4 text-warning" aria-hidden="true" /> {a.text}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <dl className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Sales", value: formatINR(d.revenue), delta: <Delta now={d.revenue} prev={d.prev_revenue} /> },
          { label: "Orders", value: String(d.orders), delta: <Delta now={d.orders} prev={d.prev_orders} /> },
          { label: "Average order", value: formatINR(aov), delta: <Delta now={aov} prev={prevAov} /> },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-border p-5">
            <dt className="text-sm text-muted">{k.label}</dt>
            <dd className="mt-1 text-2xl font-bold tabular">{k.value}</dd>
            <dd className="mt-1">{k.delta}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="chart-h" className="rounded-2xl border border-border p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="chart-h" className="font-semibold">
            Daily sales, last {d.days} days
          </h2>
          <p className="text-xs text-muted">
            {d.cod_orders} of {d.orders} orders cash on delivery
          </p>
        </div>
        <div className="mt-3">
          <SalesChart series={d.series} />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="top-h" className="rounded-2xl border border-border p-5">
          <h2 id="top-h" className="font-semibold">
            Best sellers
          </h2>
          {d.top_products.length ? (
            <table className="mt-3 w-full text-sm">
              <thead>
                <tr className="text-left text-muted">
                  <th className="py-1.5 font-medium">Product</th>
                  <th className="py-1.5 text-right font-medium">Units</th>
                  <th className="py-1.5 text-right font-medium">Sales</th>
                </tr>
              </thead>
              <tbody>
                {d.top_products.map((p) => (
                  <tr key={p.product_id} className="border-t border-border">
                    <td className="py-2">
                      <Link href={`/admin/products/${p.product_id}`} className="hover:text-primary">
                        {p.name}
                      </Link>
                    </td>
                    <td className="py-2 text-right tabular">{p.units}</td>
                    <td className="py-2 text-right tabular">{formatINR(p.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="mt-3 text-sm text-muted">No sales in this period yet.</p>
          )}
        </section>
        <section aria-labelledby="low-h" className="rounded-2xl border border-border p-5">
          <h2 id="low-h" className="font-semibold">
            Low stock
          </h2>
          {d.low_stock.length ? (
            <ul className="mt-3 divide-y divide-border text-sm">
              {d.low_stock.map((v) => (
                <li key={v.id} className="flex justify-between gap-3 py-2">
                  <Link href={`/admin/products/${v.product_id}`} className="hover:text-primary">
                    {v.name} <span className="text-muted">· {v.sku}</span>
                  </Link>
                  <span className={cn("tabular font-medium", v.stock === 0 ? "text-danger" : "text-warning")}>{v.stock === 0 ? "Out" : `${v.stock} left`}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">Everything is well stocked.</p>
          )}
        </section>
      </div>
    </div>
  );
}
