import Link from "next/link";
import { adminSession } from "@/lib/auth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { StockEditor } from "./stock-editor";

// Per-request admin page (session + live data): navigations may block.
export const instant = false;

export const metadata = { title: "Stock" };

export default async function AdminStock({ searchParams }: PageProps<"/admin/stock">) {
  const { supabase } = await adminSession();
  const sp = await searchParams;
  const low = sp.low === "1";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  let query = supabase
    .from("product_variants")
    .select("id, sku, name, stock, product:products!inner(id, name, is_active)")
    .order("stock")
    .limit(200);
  if (low) query = query.lte("stock", 3);
  if (q) query = query.or(`sku.ilike.%${q.replace(/[%_,()]/g, "")}%,name.ilike.%${q.replace(/[%_,()]/g, "")}%`);
  const { data } = await query;
  const rows = (data ?? []).map((v) => ({ id: v.id, sku: v.sku, variant: v.name, stock: v.stock, productId: v.product.id, product: v.product.name, active: v.product.is_active }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Stock</h1>
          <p className="mt-1 text-sm text-muted">Online stock per variant. Orders reduce it automatically; cancellations put it back.</p>
        </div>
        <form action="/admin/stock" className="flex gap-2">
          {low && <input type="hidden" name="low" value="1" />}
          <label htmlFor="sq" className="sr-only">
            Search by SKU
          </label>
          <Input id="sq" name="q" defaultValue={q} placeholder="SKU or variant" className="w-48" />
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
      </div>
      <nav aria-label="Stock filter" className="flex gap-2">
        {[
          { href: "/admin/stock", label: "All", on: !low },
          { href: "/admin/stock?low=1", label: "Low (3 or fewer)", on: low },
        ].map((l) => (
          <Link key={l.href} href={l.href} aria-current={l.on ? "true" : undefined} className={cn("rounded-full border px-3 py-1.5 text-sm font-medium", l.on ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary")}>
            {l.label}
          </Link>
        ))}
      </nav>
      <StockEditor rows={rows} />
    </div>
  );
}
