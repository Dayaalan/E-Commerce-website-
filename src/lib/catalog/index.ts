import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { getCategory } from "@/config/categories";
import { demoSource } from "./demo";
import { createSupabaseSource } from "./supabase";
import type { CatalogSource, FacetScope } from "./source";
import type { BrowseQuery, ProductSummary, Suggestion } from "./types";

export const CATALOG_TAG = "catalog";

function source(): CatalogSource {
  const client = createPublicClient();
  return client ? createSupabaseSource(client) : demoSource;
}

export async function browseProducts(query: BrowseQuery) {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return source().browse(query);
}

export async function getFacets(scope: FacetScope) {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const specKeys = scope.category ? (getCategory(scope.category)?.filterSpecs ?? []) : [];
  return source().facets(scope, specKeys);
}

export async function getProduct(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG, `product:${slug}`);
  return source().product(slug);
}

export async function getProductSlugs() {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return source().slugs();
}

export async function getFeaturedProducts(limit = 8, department?: BrowseQuery["department"]) {
  const { items } = await browseProducts(baseQuery({ department, sort: "featured", pageSize: limit }));
  return items;
}

export async function getRelatedProducts(product: { slug: string; categorySlug: string; department: BrowseQuery["department"] }, limit = 4) {
  const sameCategory = await browseProducts(baseQuery({ category: product.categorySlug, pageSize: limit + 1 }));
  let items = sameCategory.items.filter((p) => p.slug !== product.slug);
  if (items.length < limit) {
    const dept = await browseProducts(baseQuery({ department: product.department, pageSize: limit * 2 }));
    const seen = new Set([product.slug, ...items.map((p) => p.slug)]);
    items = [...items, ...dept.items.filter((p) => !seen.has(p.slug))];
  }
  return items.slice(0, limit);
}

export async function suggestProducts(q: string): Promise<Suggestion[]> {
  const { items } = await browseProducts(baseQuery({ q, sort: "relevance", pageSize: 6 }));
  return items.map((p: ProductSummary) => ({
    slug: p.slug,
    name: p.name,
    brandName: p.brandName,
    categoryName: p.categoryName,
    pricePaise: p.pricePaise,
    imageUrl: p.imageUrl,
  }));
}

export async function getPincode(pin: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return source().pincode(pin);
}

export function isDemoCatalog() {
  return createPublicClient() === null;
}

export function baseQuery(overrides: Partial<BrowseQuery> = {}): BrowseQuery {
  return {
    brands: [],
    materials: [],
    specs: {},
    inStock: false,
    sort: "featured",
    page: 1,
    pageSize: 12,
    ...overrides,
  };
}

export async function getBanners() {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG, "banners");
  return source().banners();
}

/** Product summaries by id, returned in the order of `ids` (missing/inactive ids are dropped). */
export async function getSummaries(ids: string[]) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);
  const rows = await source().summaries(ids);
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter((p): p is NonNullable<typeof p> => Boolean(p));
}

/** Live variant data for pricing. Short cache: stock and price must be fresh for the cart. */
export async function getReviews(productId: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return source().reviews(productId);
}

export async function getVariants(ids: string[]) {
  "use cache";
  cacheLife("seconds");
  cacheTag(CATALOG_TAG);
  return source().variants(ids);
}

/** Price history per variant for honest pricing. Refreshed when the catalog changes. */
export async function getPriceHistory(variantIds: string[]) {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return source().priceHistory(variantIds);
}
