import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { adminSession } from "@/lib/auth";
import { formatINR } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Per-request admin page (session + live data): navigations may block.
export const instant = false;

export const metadata = { title: "Products" };
const PAGE = 30;

export default async function AdminProducts({ searchParams }: PageProps<"/admin/products">) {
  const { supabase } = await adminSession();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const cat = typeof sp.category === "string" ? sp.category : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const { data: categories } = await supabase.from("categories").select("id, name").order("sort_order");
  let query = supabase
    .from("products")
    .select("id, name, slug, is_active, is_featured, is_demo, category:categories(name), brand:brands(name), product_variants(price_paise, stock)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (q) query = query.ilike("name", `%${q.replace(/[%_]/g, "")}%`);
  if (cat) query = query.eq("category_id", cat);
  const { data: products, count } = await query;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const qs = (p: number) => `/admin/products?${new URLSearchParams({ ...(q ? { q } : {}), ...(cat ? { category: cat } : {}), page: String(p) })}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-bold">Products</h1>
        <Button asChild>
          <Link href="/admin/products/new">
            <Plus aria-hidden /> New product
          </Link>
        </Button>
      </div>
      <form action="/admin/products" className="flex flex-wrap gap-2">
        <label htmlFor="pq" className="sr-only">
          Search products
        </label>
        <Input id="pq" name="q" defaultValue={q} placeholder="Search by name" className="w-56" />
        <label htmlFor="pc" className="sr-only">
          Category
        </label>
        <select id="pc" name="category" defaultValue={cat} className="h-11 rounded-lg border border-border-strong bg-surface px-3 text-sm">
          <option value="">All categories</option>
          {(categories ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <Button type="submit" variant="secondary">
          <Search aria-hidden /> Filter
        </Button>
      </form>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="bg-mist text-left text-muted">
            <tr>
              <th className="px-4 py-2.5 font-medium">Product</th>
              <th className="px-4 py-2.5 font-medium">Category</th>
              <th className="px-4 py-2.5 text-right font-medium">Price</th>
              <th className="px-4 py-2.5 text-right font-medium">Stock</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {(products ?? []).map((p) => {
              const prices = p.product_variants.map((v) => Number(v.price_paise));
              const stock = p.product_variants.reduce((n, v) => n + v.stock, 0);
              return (
                <tr key={p.id} className="border-t border-border hover:bg-mist/60">
                  <td className="px-4 py-3">
                    <Link href={`/admin/products/${p.id}`} className="font-medium text-primary hover:underline">
                      {p.name}
                    </Link>
                    <span className="block text-xs text-muted">{p.brand?.name}</span>
                  </td>
                  <td className="px-4 py-3">{p.category?.name}</td>
                  <td className="px-4 py-3 text-right tabular">{prices.length ? formatINR(Math.min(...prices)) : "—"}</td>
                  <td className={stock <= 3 ? "px-4 py-3 text-right font-medium text-warning tabular" : "px-4 py-3 text-right tabular"}>{stock}</td>
                  <td className="space-x-1 px-4 py-3">
                    {p.is_active ? <Badge variant="success">Live</Badge> : <Badge>Hidden</Badge>}
                    {p.is_featured && <Badge variant="primary">Featured</Badge>}
                    {p.is_demo && <Badge variant="demo">Demo</Badge>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between text-sm">
          {page > 1 ? <Link href={qs(page - 1)} className="text-primary hover:underline">Previous</Link> : <span />}
          <span className="text-muted">
            Page {page} of {pages}
          </span>
          {page < pages ? <Link href={qs(page + 1)} className="text-primary hover:underline">Next</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
