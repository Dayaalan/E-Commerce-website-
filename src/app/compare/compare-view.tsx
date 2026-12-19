"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { GitCompareArrows, X } from "lucide-react";
import { useCompare } from "@/stores/lists";
import { useHydrated } from "@/stores/hydration";
import { useProductSummaries } from "@/components/shop/use-product-summaries";
import { buildCompareRows } from "@/lib/compare";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function CompareView() {
  const hydrated = useHydrated();
  const items = useCompare((s) => s.items);
  const remove = useCompare((s) => s.remove);
  const products = useProductSummaries(items.map((i) => i.id), hydrated);
  const [onlyDiff, setOnlyDiff] = useState(false);

  if (!hydrated || (items.length > 0 && products === null)) return <Skeleton className="h-96" />;
  if (!products || products.length < 2) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed px-6 py-20 text-center">
        <GitCompareArrows className="size-10 text-muted" aria-hidden="true" />
        <h2 className="mt-4 text-xl font-semibold">Pick at least two products</h2>
        <p className="mt-2 max-w-sm text-muted">Tick &ldquo;Compare&rdquo; on up to four products to see their specs side by side.</p>
        <Button asChild className="mt-6"><Link href="/">Browse products</Link></Button>
      </div>
    );
  }

  const mixed = new Set(products.map((p) => p.categorySlug)).size > 1;
  const rows = buildCompareRows(products).filter((r) => !onlyDiff || r.differs);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {mixed ? <p className="text-sm text-warning">These products are from different categories, so some specs won&apos;t line up.</p> : <span />}
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} className="size-4 accent-(--primary)" />
          Show only differences
        </label>
      </div>
      <div className="overflow-x-auto rounded-2xl border">
        <table className="w-full min-w-[40rem] border-collapse text-sm">
          <caption className="sr-only">Product comparison</caption>
          <thead>
            <tr>
              <td className="w-40 border-b bg-mist p-4" />
              {products.map((p) => (
                <th key={p.id} scope="col" className="border-b border-l p-4 text-left align-top font-normal">
                  <div className="relative mx-auto mb-3 aspect-square w-full max-w-36 rounded-xl bg-mist">
                    {p.imageUrl && <Image src={p.imageUrl} alt="" fill sizes="144px" className="object-contain p-2" />}
                  </div>
                  <Link href={`/p/${p.slug}`} className="line-clamp-2 font-semibold text-ink hover:text-primary">{p.name}</Link>
                  <button type="button" onClick={() => remove(p.id)} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-danger">
                    <X className="size-3.5" aria-hidden="true" /> Remove
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className={cn(r.differs && "bg-primary/[0.03]")}>
                <th scope="row" className="border-b bg-mist p-3 text-left font-medium text-muted">{r.label}</th>
                {r.values.map((v, i) => (
                  <td key={i} className="border-b border-l p-3 text-ink">{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
