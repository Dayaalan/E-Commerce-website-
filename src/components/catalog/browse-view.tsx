import { PackageSearch } from "lucide-react";
import { browseProducts, getFacets } from "@/lib/catalog";
import type { BrowseQuery } from "@/lib/catalog/types";
import { hasActiveFilters } from "@/lib/validation/browse";
import { ProductGrid } from "@/components/product/product-grid";
import { FilterPanel } from "./filter-panel";
import { FilterSheet } from "./filter-sheet";
import { SortSelect } from "./sort-select";
import { Pagination } from "./pagination";
import { ActiveFilters } from "./active-filters";

function activeCount(q: BrowseQuery) {
  return (
    q.brands.length + q.materials.length + Object.values(q.specs).flat().length +
    Number(q.minPrice !== undefined || q.maxPrice !== undefined) + Number(q.maxWidth !== undefined) +
    Number(q.minRating !== undefined) + Number(q.inStock)
  );
}

/** Filters + sort + grid + pagination for any product scope (category, department, search). */
export async function BrowseView({ query, basePath, showSize = false }: { query: BrowseQuery; basePath: string; showSize?: boolean }) {
  const facetScope = { category: query.category, department: query.department, q: query.q, sort: "featured" as const, brands: [], materials: [], specs: {}, minPrice: undefined, maxPrice: undefined, minRating: undefined, maxWidth: undefined, inStock: false };
  const [result, facets] = await Promise.all([browseProducts(query), getFacets(facetScope)]);
  const panelProps = { query, facets, basePath, showSize };
  const from = (result.page - 1) * query.pageSize + 1;
  const to = Math.min(result.total, result.page * query.pageSize);

  return (
    <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
      <aside aria-label="Filters" className="hidden lg:block">
        <div className="sticky top-[calc(var(--header-height)+3.75rem)]">
          <h2 className="sr-only">Filters</h2>
          <FilterPanel {...panelProps} />
        </div>
      </aside>
      <section aria-label="Products" className="min-w-0">
        <h2 className="sr-only">Products</h2>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted" aria-live="polite">
            {result.total === 0 ? "No products" : `Showing ${from} to ${to} of ${result.total} products`}
          </p>
          <div className="flex items-center gap-2">
            <FilterSheet {...panelProps} activeCount={activeCount(query)} />
            <SortSelect query={query} basePath={basePath} />
          </div>
        </div>
        <div className="mb-5">
          <ActiveFilters query={query} facets={facets} basePath={basePath} />
        </div>
        {result.items.length > 0 ? (
          <>
            <ProductGrid products={result.items} priorityCount={4} />
            <Pagination query={query} pageCount={result.pageCount} basePath={basePath} />
          </>
        ) : (
          <div className="flex flex-col items-center rounded-2xl border border-dashed px-6 py-16 text-center">
            <PackageSearch className="size-10 text-muted" aria-hidden="true" />
            <p className="mt-4 font-semibold text-ink">Nothing matches {hasActiveFilters(query) ? "these filters" : "that search"}</p>
            <p className="mt-1 max-w-sm text-sm text-muted">
              Try removing a filter or a different spelling. You can also ask us on WhatsApp and we&apos;ll check what we can get for you.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
