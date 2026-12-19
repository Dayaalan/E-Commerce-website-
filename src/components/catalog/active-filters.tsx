import Link from "next/link";
import { X } from "lucide-react";
import type { BrowseQuery, Facets } from "@/lib/catalog/types";
import { browseQueryToParams, hasActiveFilters } from "@/lib/validation/browse";
import { formatINR } from "@/lib/money";

/** Removable chips for each active filter. Plain links, so they work without JavaScript. */
export function ActiveFilters({ query, facets, basePath }: { query: BrowseQuery; facets: Facets; basePath: string }) {
  if (!hasActiveFilters(query)) return null;
  const href = (next: BrowseQuery) => {
    const qs = browseQueryToParams({ ...next, page: 1 }).toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const brandLabel = new Map(facets.brands.map((b) => [b.value, b.label]));
  const chips: { label: string; href: string }[] = [
    ...query.brands.map((b) => ({ label: brandLabel.get(b) ?? b, href: href({ ...query, brands: query.brands.filter((x) => x !== b) }) })),
    ...query.materials.map((m) => ({ label: m, href: href({ ...query, materials: query.materials.filter((x) => x !== m) }) })),
    ...Object.entries(query.specs).flatMap(([key, values]) =>
      values.map((v) => {
        const specs = { ...query.specs, [key]: values.filter((x) => x !== v) };
        if (specs[key]!.length === 0) delete specs[key];
        return { label: `${key}: ${v}`, href: href({ ...query, specs }) };
      }),
    ),
  ];
  if (query.minPrice !== undefined || query.maxPrice !== undefined)
    chips.push({
      label: `${query.minPrice !== undefined ? formatINR(query.minPrice) : "Any"} to ${query.maxPrice !== undefined ? formatINR(query.maxPrice) : "any"}`,
      href: href({ ...query, minPrice: undefined, maxPrice: undefined }),
    });
  if (query.maxWidth !== undefined) chips.push({ label: `Width up to ${query.maxWidth} cm`, href: href({ ...query, maxWidth: undefined }) });
  if (query.minRating !== undefined) chips.push({ label: `${query.minRating}★ and above`, href: href({ ...query, minRating: undefined }) });
  if (query.inStock) chips.push({ label: "In stock", href: href({ ...query, inStock: false }) });

  const cleared = href({ ...query, brands: [], materials: [], specs: {}, minPrice: undefined, maxPrice: undefined, maxWidth: undefined, minRating: undefined, inStock: false });

  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map((c) => (
        <li key={c.label}>
          <Link href={c.href} scroll={false} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-primary/10 px-3 text-sm font-medium text-primary-deep hover:bg-primary/15">
            {c.label}
            <X className="size-3.5" aria-hidden="true" />
            <span className="sr-only">(remove filter)</span>
          </Link>
        </li>
      ))}
      <li>
        <Link href={cleared} scroll={false} className="text-sm font-medium text-primary underline-offset-4 hover:underline">Clear all</Link>
      </li>
    </ul>
  );
}
