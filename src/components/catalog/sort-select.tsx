"use client";

import { useId } from "react";
import { sortOptions, type BrowseQuery } from "@/lib/catalog/types";
import { useBrowseNavigation } from "./use-browse-navigation";

export function SortSelect({ query: current, basePath }: { query: BrowseQuery; basePath: string }) {
  const id = useId();
  const { query, navigate, pending } = useBrowseNavigation(basePath, current);
  const options = sortOptions.filter((o) => o.value !== "relevance" || query.q);
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-sm text-muted">Sort by</label>
      <select
        id={id}
        value={query.sort}
        disabled={pending}
        onChange={(e) => navigate({ ...query, sort: e.target.value as BrowseQuery["sort"] })}
        className="h-9 rounded-lg border border-border-strong bg-surface px-2.5 text-sm text-ink outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}
