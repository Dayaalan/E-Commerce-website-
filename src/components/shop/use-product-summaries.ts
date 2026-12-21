"use client";

import { useEffect, useState } from "react";
import type { ProductSummary } from "@/lib/catalog/types";

/** Loads product cards for a list of ids (in that order). `null` while loading. */
export function useProductSummaries(ids: string[], enabled = true) {
  const key = ids.join(",");
  const [state, setState] = useState<{ key: string; items: ProductSummary[] } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const list = key ? key.split(",") : [];
    const load = list.length
      ? fetch(`/api/products/summaries?ids=${list.map(encodeURIComponent).join(",")}`).then((r) => (r.ok ? (r.json() as Promise<ProductSummary[]>) : []))
      : Promise.resolve([]);
    load.catch(() => [] as ProductSummary[]).then((items) => {
      if (!cancelled) setState({ key, items });
    });
    return () => {
      cancelled = true;
    };
  }, [key, enabled]);
  return state && state.key === key ? state.items : null;
}
