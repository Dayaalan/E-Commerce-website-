"use client";

import { useEffect, useState } from "react";
import { getProductSummaries } from "@/lib/actions/catalog";
import type { ProductSummary } from "@/lib/catalog/types";

/** Loads product cards for a list of ids (in that order). `null` while loading. */
export function useProductSummaries(ids: string[], enabled = true) {
  const key = ids.join(",");
  const [state, setState] = useState<{ key: string; items: ProductSummary[] } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const list = key ? key.split(",") : [];
    (list.length ? getProductSummaries(list) : Promise.resolve([])).then((items) => {
      if (!cancelled) setState({ key, items });
    });
    return () => {
      cancelled = true;
    };
  }, [key, enabled]);
  return state && state.key === key ? state.items : null;
}
