"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import type { BrowseQuery } from "@/lib/catalog/types";
import { browseQueryToParams } from "@/lib/validation/browse";

/**
 * Pushes a new browse query to the URL (resetting to page 1) without scrolling.
 * Returns an optimistic copy of the query so checkboxes respond instantly.
 */
export function useBrowseNavigation(basePath: string, current: BrowseQuery) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setOptimistic] = useOptimistic(current);
  const navigate = (next: BrowseQuery, opts: { keepPage?: boolean } = {}) => {
    const target = { ...next, page: opts.keepPage ? next.page : 1 };
    const qs = browseQueryToParams(target).toString();
    startTransition(() => {
      setOptimistic(target);
      router.push(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
    });
  };
  return { query, navigate, pending };
}
