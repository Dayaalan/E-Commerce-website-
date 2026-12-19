import type { BrowseQuery, BrowseResult, Facets, FacetOption, ProductSummary } from "./types";
import { fuzzyScore } from "./fuzzy";

/** In-memory implementation of browse_products() used by the demo catalog. Mirrors the SQL semantics. */
export function applyBrowse(all: ProductSummary[], query: BrowseQuery, searchText: (p: ProductSummary) => string): BrowseResult {
  const scored = all
    .map((p) => ({ p, score: query.q ? fuzzyScore(query.q, { primary: `${p.name} ${p.brandName}`, secondary: searchText(p) }) : 0 }))
    .filter(({ p, score }) => (!query.q || score > 0) && matchesFilters(p, query));

  const cmp: Record<string, (a: (typeof scored)[number], b: (typeof scored)[number]) => number> = {
    "price-asc": (a, b) => a.p.pricePaise - b.p.pricePaise,
    "price-desc": (a, b) => b.p.pricePaise - a.p.pricePaise,
    rating: (a, b) => b.p.ratingAvg - a.p.ratingAvg,
    newest: (a, b) => b.p.createdAt.localeCompare(a.p.createdAt),
    relevance: (a, b) => b.score - a.score,
  };
  const primary = cmp[query.sort] ?? (query.q ? cmp.relevance : undefined);
  scored.sort(
    (a, b) =>
      (primary?.(a, b) || 0) || Number(b.p.isFeatured) - Number(a.p.isFeatured) || a.p.name.localeCompare(b.p.name),
  );

  const total = scored.length;
  const pageCount = Math.max(1, Math.ceil(total / query.pageSize));
  const start = (query.page - 1) * query.pageSize;
  return { items: scored.slice(start, start + query.pageSize).map((s) => s.p), total, page: query.page, pageCount };
}

export function matchesFilters(p: ProductSummary, q: BrowseQuery): boolean {
  if (q.category && p.categorySlug !== q.category) return false;
  if (q.department && p.department !== q.department) return false;
  if (q.brands.length && !q.brands.includes(p.brandSlug)) return false;
  if (q.materials.length && (!p.material || !q.materials.includes(p.material))) return false;
  if (q.minPrice !== undefined && p.pricePaise < q.minPrice) return false;
  if (q.maxPrice !== undefined && p.pricePaise > q.maxPrice) return false;
  if (q.minRating !== undefined && p.ratingAvg < q.minRating) return false;
  if (q.maxWidth !== undefined && (p.widthCm === null || p.widthCm > q.maxWidth)) return false;
  if (q.inStock && p.totalStock <= 0) return false;
  for (const [key, values] of Object.entries(q.specs)) {
    if (values.length && !values.includes(p.specs[key] ?? "")) return false;
  }
  return true;
}

function countBy(items: ProductSummary[], pick: (p: ProductSummary) => [string, string] | null): FacetOption[] {
  const map = new Map<string, FacetOption>();
  for (const p of items) {
    const kv = pick(p);
    if (!kv) continue;
    const [value, label] = kv;
    const existing = map.get(value);
    if (existing) existing.count++;
    else map.set(value, { value, label, count: 1 });
  }
  return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, "en", { numeric: true }));
}

/** Builds filter options from the products in scope (category, department or search). */
export function computeFacets(items: ProductSummary[], specKeys: readonly string[] = []): Facets {
  const prices = items.map((p) => p.pricePaise);
  const widths = items.map((p) => p.widthCm).filter((w): w is number => w !== null);
  return {
    brands: countBy(items, (p) => [p.brandSlug, p.brandName]),
    materials: countBy(items, (p) => (p.material ? [p.material, p.material] : null)),
    specs: specKeys
      .map((key) => ({ key, options: countBy(items, (p) => (p.specs[key] ? [p.specs[key], p.specs[key]] : null)) }))
      .filter((s) => s.options.length > 1),
    price: prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null,
    maxWidth: widths.length ? Math.ceil(Math.max(...widths)) : null,
    hasRatings: items.some((p) => p.ratingCount > 0),
  };
}

/** Maps a product_listing row (snake_case JSON from Postgres) to ProductSummary. */
export function mapListingRow(r: Record<string, unknown>): ProductSummary {
  const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    summary: String(r.summary ?? ""),
    brandSlug: String(r.brand_slug),
    brandName: String(r.brand_name),
    categorySlug: String(r.category_slug),
    categoryName: String(r.category_name),
    department: r.department as ProductSummary["department"],
    specs: (r.specs ?? {}) as Record<string, string>,
    material: (r.material as string | null) ?? null,
    warrantyMonths: Number(r.warranty_months ?? 0),
    widthCm: n(r.width_cm),
    heightCm: n(r.height_cm),
    depthCm: n(r.depth_cm),
    energyStars: n(r.energy_star_rating),
    ratingAvg: Number(r.rating_avg ?? 0),
    ratingCount: Number(r.rating_count ?? 0),
    isFeatured: Boolean(r.is_featured),
    isDemo: Boolean(r.is_demo),
    isLargeItem: Boolean(r.is_large_item),
    has360: Boolean(r.has_360),
    createdAt: String(r.created_at ?? ""),
    defaultSku: String(r.default_sku),
    pricePaise: Number(r.price_paise),
    mrpPaise: n(r.mrp_paise),
    minPricePaise: Number(r.min_price_paise ?? r.price_paise),
    totalStock: Number(r.total_stock ?? 0),
    variantCount: Number(r.variant_count ?? 1),
    imageUrl: (r.image_url as string | null) ?? null,
    imageAlt: (r.image_alt as string | null) ?? null,
  };
}
