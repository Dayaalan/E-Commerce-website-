import { describe, expect, it } from "vitest";
import { applyBrowse, computeFacets, matchesFilters } from "@/lib/catalog/browse";
import { fuzzyScore, similarity } from "@/lib/catalog/fuzzy";
import { browseQueryToParams, parseBrowseParams } from "@/lib/validation/browse";
import type { BrowseQuery, ProductSummary } from "@/lib/catalog/types";

const base: Omit<ProductSummary, "id" | "slug" | "name" | "brandSlug" | "brandName" | "pricePaise"> = {
  summary: "", categorySlug: "televisions", categoryName: "Televisions", department: "electronics", specs: {}, material: null,
  warrantyMonths: 12, widthCm: 100, heightCm: 60, depthCm: 20, energyStars: null, ratingAvg: 0, ratingCount: 0,
  isFeatured: false, isDemo: true, isLargeItem: false, has360: false, createdAt: "2026-12-01T00:00:00Z", defaultSku: "SKU",
  mrpPaise: null, minPricePaise: 0, totalStock: 5, variantCount: 1, imageUrl: null, imageAlt: null,
};
const make = (o: Partial<ProductSummary> & Pick<ProductSummary, "slug" | "name" | "pricePaise">): ProductSummary => ({
  ...base, id: o.slug, brandSlug: "voltix", brandName: "Voltix", ...o, minPricePaise: o.pricePaise,
});
const items = [
  make({ slug: "tv-a", name: "Voltix 43 TV", pricePaise: 2699000, specs: { Panel: "LED" }, isFeatured: true }),
  make({ slug: "tv-b", name: "Voltix 55 QLED", pricePaise: 4999000, specs: { Panel: "QLED" }, totalStock: 0 }),
  make({ slug: "tv-c", name: "Lumora 65 OLED", pricePaise: 15499000, brandSlug: "lumora", brandName: "Lumora", specs: { Panel: "OLED" }, widthCm: 145 }),
  make({ slug: "fridge", name: "Frostline Duo Refrigerator", pricePaise: 3899000, categorySlug: "refrigerators", categoryName: "Refrigerators", department: "appliances" }),
];
const q = (o: Partial<BrowseQuery> = {}): BrowseQuery => ({ brands: [], materials: [], specs: {}, inStock: false, sort: "featured", page: 1, pageSize: 12, ...o });
const text = (p: ProductSummary) => `${p.categoryName} fridge television`;

describe("parseBrowseParams", () => {
  it("parses repeated params, rupees to paise and spec pairs", () => {
    const r = parseBrowseParams({ brand: ["voltix", "lumora"], min: "20000", max: "50000", spec: ["Panel:QLED", "bad"], stock: "1", page: "2" }, { category: "televisions" });
    expect(r).toMatchObject({ category: "televisions", brands: ["voltix", "lumora"], minPrice: 2000000, maxPrice: 5000000, specs: { Panel: ["QLED"] }, inStock: true, page: 2, sort: "featured" });
  });
  it("ignores junk safely", () => {
    const r = parseBrowseParams({ min: "abc", page: "-4", sort: "evil", rating: "9" });
    expect(r.minPrice).toBeUndefined();
    expect(r.page).toBe(1);
    expect(r.sort).toBe("featured");
    expect(r.minRating).toBeUndefined();
  });
  it("swaps an inverted price range and defaults search to relevance", () => {
    const r = parseBrowseParams({ q: "tv", min: "500", max: "100" });
    expect([r.minPrice, r.maxPrice]).toEqual([10000, 50000]);
    expect(r.sort).toBe("relevance");
  });
  it("round-trips through URL params", () => {
    const original = parseBrowseParams({ brand: "voltix", spec: "Panel:QLED", max: "50000", sort: "price-asc", page: "3" });
    const again = parseBrowseParams(Object.fromEntries([...new Set(browseQueryToParams(original).keys())].map((k) => [k, browseQueryToParams(original).getAll(k)])));
    expect(again).toEqual(original);
  });
});

describe("applyBrowse (demo catalog)", () => {
  it("filters by category, brand, spec, stock and width", () => {
    expect(applyBrowse(items, q({ category: "televisions" }), text).total).toBe(3);
    expect(applyBrowse(items, q({ brands: ["lumora"] }), text).items.map((p) => p.slug)).toEqual(["tv-c"]);
    expect(applyBrowse(items, q({ specs: { Panel: ["QLED", "OLED"] } }), text).total).toBe(2);
    expect(applyBrowse(items, q({ category: "televisions", inStock: true }), text).total).toBe(2);
    expect(applyBrowse(items, q({ category: "televisions", maxWidth: 120 }), text).total).toBe(2);
  });
  it("sorts by price and puts featured first by default", () => {
    expect(applyBrowse(items, q({ sort: "price-asc" }), text).items[0]!.slug).toBe("tv-a");
    expect(applyBrowse(items, q({ sort: "price-desc" }), text).items[0]!.slug).toBe("tv-c");
    expect(applyBrowse(items, q(), text).items[0]!.slug).toBe("tv-a");
  });
  it("paginates", () => {
    const r = applyBrowse(items, q({ pageSize: 3, page: 2 }), text);
    expect(r).toMatchObject({ total: 4, pageCount: 2 });
    expect(r.items).toHaveLength(1);
  });
  it("finds products despite typos", () => {
    const r = applyBrowse(items, q({ q: "refrigerater", sort: "relevance" }), text);
    expect(r.items[0]!.slug).toBe("fridge");
    expect(applyBrowse(items, q({ q: "zzzzqx" }), text).total).toBe(0);
  });
  it("matchesFilters respects price bounds", () => {
    expect(matchesFilters(items[0]!, q({ minPrice: 3000000 }))).toBe(false);
    expect(matchesFilters(items[0]!, q({ maxPrice: 3000000 }))).toBe(true);
  });
});

describe("fuzzy search", () => {
  it("scores close spellings", () => {
    expect(similarity("frige", "fridge")).toBeGreaterThan(0.4);
    expect(fuzzyScore("frige", { primary: "Frostline Duo", secondary: "fridge refrigerator" })).toBeGreaterThan(0);
    expect(fuzzyScore("washing machine", { primary: "Breezo EasyWash", secondary: "washer washing machine" })).toBeGreaterThan(0);
  });
});

describe("computeFacets", () => {
  it("counts brands and spec values and reports price range", () => {
    const f = computeFacets(items.slice(0, 3), ["Panel"]);
    expect(f.brands).toEqual([
      { value: "lumora", label: "Lumora", count: 1 },
      { value: "voltix", label: "Voltix", count: 2 },
    ]);
    expect(f.specs[0]!.options.map((o) => o.value)).toEqual(["LED", "OLED", "QLED"]);
    expect(f.price).toEqual({ min: 2699000, max: 15499000 });
    expect(f.hasRatings).toBe(false);
  });
});
