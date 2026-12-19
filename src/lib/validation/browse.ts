import { z } from "zod";
import { sortOptions, type BrowseQuery } from "@/lib/catalog/types";

export const PAGE_SIZE = 12;

type RawParams = Record<string, string | string[] | undefined>;

const list = (v: string | string[] | undefined): string[] =>
  (Array.isArray(v) ? v : v ? [v] : []).map((s) => s.trim()).filter((s) => s.length > 0 && s.length <= 80).slice(0, 20);

const optionalInt = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === undefined || v === "" ? undefined : Number(Array.isArray(v) ? v[0] : v)),
    z.number().int().min(min).max(max).optional().catch(undefined),
  );

const schema = z.object({
  q: z.preprocess((v) => (Array.isArray(v) ? v[0] : v), z.string().trim().max(100).optional().catch(undefined)),
  min: optionalInt(0, 10_000_000),
  max: optionalInt(0, 10_000_000),
  rating: optionalInt(1, 5),
  width: optionalInt(10, 1000),
  page: z.preprocess((v) => (Array.isArray(v) ? v[0] : v), z.coerce.number().int().min(1).max(500).catch(1)),
  sort: z.preprocess(
    (v) => (Array.isArray(v) ? v[0] : v),
    z.enum(sortOptions.map((o) => o.value) as [string, ...string[]]).optional().catch(undefined),
  ),
  stock: z.preprocess((v) => (Array.isArray(v) ? v[0] : v), z.string().optional().catch(undefined)),
});

/** Parses untrusted URL search params into a safe BrowseQuery. Prices in the URL are rupees. */
export function parseBrowseParams(
  raw: RawParams,
  scope: Pick<BrowseQuery, "category" | "department"> = {},
): BrowseQuery {
  const parsed = schema.parse(raw);
  const specs: Record<string, string[]> = {};
  for (const entry of list(raw.spec)) {
    const i = entry.indexOf(":");
    if (i <= 0) continue;
    const key = entry.slice(0, i);
    const value = entry.slice(i + 1);
    if (value) (specs[key] ??= []).push(value);
  }
  let minPrice = parsed.min !== undefined ? parsed.min * 100 : undefined;
  let maxPrice = parsed.max !== undefined ? parsed.max * 100 : undefined;
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];
  const q = parsed.q || undefined;
  const sort = (parsed.sort ?? (q ? "relevance" : "featured")) as BrowseQuery["sort"];
  return {
    ...scope,
    q,
    brands: list(raw.brand),
    materials: list(raw.material),
    specs,
    minPrice,
    maxPrice,
    minRating: parsed.rating,
    maxWidth: parsed.width,
    inStock: parsed.stock === "1",
    sort: sort === "relevance" && !q ? "featured" : sort,
    page: parsed.page,
    pageSize: PAGE_SIZE,
  };
}

/** Serialises a query back to URL params (rupees), omitting defaults. */
export function browseQueryToParams(query: BrowseQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  for (const b of query.brands) params.append("brand", b);
  for (const m of query.materials) params.append("material", m);
  for (const [key, values] of Object.entries(query.specs)) for (const v of values) params.append("spec", `${key}:${v}`);
  if (query.minPrice !== undefined) params.set("min", String(Math.round(query.minPrice / 100)));
  if (query.maxPrice !== undefined) params.set("max", String(Math.round(query.maxPrice / 100)));
  if (query.minRating !== undefined) params.set("rating", String(query.minRating));
  if (query.maxWidth !== undefined) params.set("width", String(query.maxWidth));
  if (query.inStock) params.set("stock", "1");
  const defaultSort = query.q ? "relevance" : "featured";
  if (query.sort !== defaultSort) params.set("sort", query.sort);
  if (query.page > 1) params.set("page", String(query.page));
  return params;
}

export function hasActiveFilters(q: BrowseQuery): boolean {
  return (
    q.brands.length > 0 ||
    q.materials.length > 0 ||
    Object.keys(q.specs).length > 0 ||
    q.minPrice !== undefined ||
    q.maxPrice !== undefined ||
    q.minRating !== undefined ||
    q.maxWidth !== undefined ||
    q.inStock
  );
}

export const pincodeSchema = z.string().trim().regex(/^[1-9][0-9]{5}$/, "Enter a valid 6-digit pincode");
export const suggestQuerySchema = z.string().trim().min(2).max(60);
