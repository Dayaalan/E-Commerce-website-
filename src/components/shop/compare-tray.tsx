"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_COMPARE, useCompare } from "@/stores/lists";
import { useHydrated } from "@/stores/hydration";
import { useProductSummaries } from "./use-product-summaries";

/** Sticky bottom bar listing products picked for comparison. Hidden on cart/checkout/compare. */
export function CompareTray() {
  const hydrated = useHydrated();
  const pathname = usePathname();
  const items = useCompare((s) => s.items);
  const remove = useCompare((s) => s.remove);
  const clear = useCompare((s) => s.clear);
  const hidden = !hydrated || items.length === 0 || ["/cart", "/checkout", "/compare"].some((p) => pathname.startsWith(p));
  const products = useProductSummaries(items.map((i) => i.id), !hidden);
  if (hidden) return null;

  return (
    <aside aria-label="Compare products" className="fixed inset-x-0 bottom-0 z-30 border-t bg-surface/95 shadow-lift backdrop-blur">
      <div className="container-page flex items-center gap-3 py-3">
        <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
          {items.map((item) => {
            const p = products?.find((x) => x.id === item.id);
            return (
              <li key={item.id} className="flex max-w-56 shrink-0 items-center gap-2 rounded-full border bg-mist py-1 pr-1 pl-3 text-sm">
                <span className="truncate">{p?.name ?? "Loading..."}</span>
                <button type="button" onClick={() => remove(item.id)} className="inline-flex size-7 items-center justify-center rounded-full hover:bg-border" aria-label={`Remove ${p?.name ?? "product"} from compare`}>
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
        <span className="hidden text-sm text-muted sm:inline">{items.length}/{MAX_COMPARE}</span>
        <Button variant="ghost" size="sm" onClick={clear}>Clear</Button>
        {items.length >= 2 ? (
          <Button asChild size="sm">
            <Link href="/compare">Compare ({items.length})</Link>
          </Button>
        ) : (
          <Button size="sm" disabled title="Pick at least 2 products">Compare</Button>
        )}
      </div>
    </aside>
  );
}
