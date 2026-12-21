import "server-only";
import { banners, brands, pincodes, products, productSchema, seedUuid, stores } from "../../../scripts/seed-data";
import { categories, type CategoryConfig, type Department } from "@/config/categories";
import { applyBrowse, computeFacets } from "./browse";
import type { CatalogSource } from "./source";
import type { PincodeInfo, ProductDetail, ProductSummary, VariantInfo } from "./types";

/**
 * Demo catalog built from scripts/seed-data.ts. Used when Supabase is not configured,
 * so the storefront renders (and tests run) without any keys. Same data as supabase/seed.sql.
 */
const brandName = new Map(brands.map((b) => [b.slug, b.name]));
const category = new Map<string, CategoryConfig>(categories.map((c) => [c.slug, c]));

const details: ProductDetail[] = products.map((raw, index) => {
  const p = productSchema.parse(raw);
  const c = category.get(p.category)!;
  return {
    id: seedUuid(`product:${p.slug}`),
    slug: p.slug,
    name: p.name,
    summary: p.summary,
    description: `${p.summary} ${p.highlights.join(". ")}.`,
    highlights: p.highlights,
    brandSlug: p.brand,
    brandName: brandName.get(p.brand) ?? p.brand,
    categorySlug: c.slug,
    categoryName: c.name,
    department: c.department as Department,
    specs: p.specs,
    material: p.material ?? null,
    warrantyMonths: p.warrantyMonths,
    widthCm: p.size.w,
    heightCm: p.size.h,
    depthCm: p.size.d,
    weightKg: p.weightKg,
    powerWatts: p.powerWatts ?? null,
    annualKwh: p.annualKwh ?? null,
    energyStars: p.stars ?? null,
    gstRate: p.gstRate,
    hsnCode: p.hsn,
    ratingAvg: 0,
    ratingCount: 0,
    isFeatured: p.featured,
    isDemo: true,
    isLargeItem: p.large,
    has360: p.has360,
    createdAt: new Date(Date.UTC(2026, 11, 1) - index * 86_400_000).toISOString(),
    variants: p.variants.map((v, i) => ({
      id: seedUuid(`variant:${v.sku}`),
      sku: v.sku,
      name: v.name,
      attributes: v.attributes,
      pricePaise: v.price * 100,
      mrpPaise: v.mrp ? v.mrp * 100 : null,
      stock: v.stock,
      isDefault: i === 0,
      storeStock: stores.map((s, si) => ({
        storeSlug: s.slug,
        storeName: s.name,
        quantity: Math.max(0, Math.floor(v.stock / (si + 2)) - (i % 2)),
      })),
    })),
    images: [{ url: `/images/products/${c.slug}.svg`, alt: `${p.name} (illustration)`, width: 1200, height: 1200 }],
  };
});

function toSummary(d: ProductDetail): ProductSummary {
  const def = d.variants.find((v) => v.isDefault) ?? d.variants[0]!;
  return {
    id: d.id, slug: d.slug, name: d.name, summary: d.summary, brandSlug: d.brandSlug, brandName: d.brandName,
    categorySlug: d.categorySlug, categoryName: d.categoryName, department: d.department, specs: d.specs,
    material: d.material, warrantyMonths: d.warrantyMonths, widthCm: d.widthCm, heightCm: d.heightCm, depthCm: d.depthCm,
    energyStars: d.energyStars, ratingAvg: d.ratingAvg, ratingCount: d.ratingCount, isFeatured: d.isFeatured,
    isDemo: d.isDemo, isLargeItem: d.isLargeItem, has360: d.has360, createdAt: d.createdAt,
    defaultSku: def.sku, pricePaise: def.pricePaise, mrpPaise: def.mrpPaise,
    minPricePaise: Math.min(...d.variants.map((v) => v.pricePaise)),
    totalStock: d.variants.reduce((n, v) => n + v.stock, 0),
    variantCount: d.variants.length,
    imageUrl: d.images[0]?.url ?? null,
    imageAlt: d.images[0]?.alt ?? null,
  };
}

const summaries = details.map(toSummary);
const searchTextBySlug = new Map(
  products.map((p) => [p.slug, [p.category.replace(/-/g, " "), p.keywords ?? "", p.material ?? "", ...p.highlights].join(" ")]),
);
const searchText = (p: ProductSummary) => `${p.categoryName} ${searchTextBySlug.get(p.slug) ?? ""}`;

export const demoSource: CatalogSource = {
  kind: "demo",
  async browse(query) {
    return applyBrowse(summaries, query, searchText);
  },
  async facets(scope, specKeys) {
    const inScope = applyBrowse(summaries, { ...scope, page: 1, pageSize: 500 }, searchText).items;
    return computeFacets(inScope, specKeys);
  },
  async product(slug) {
    return details.find((d) => d.slug === slug) ?? null;
  },
  async slugs() {
    return details.map((d) => d.slug);
  },
  async pincode(pin) {
    const row = pincodes.find(([p]) => p === pin);
    if (!row) return null;
    const [pincode, area, city, deliveryDays, largeItemDays] = row;
    return { pincode, area, city, deliveryDays, largeItemDays, codAvailable: true, shippingPaise: 0 } satisfies PincodeInfo;
  },
  async summaries(ids) {
    const set = new Set(ids);
    return summaries.filter((p) => set.has(p.id));
  },
  async variants(ids) {
    const set = new Set(ids);
    const out: VariantInfo[] = [];
    for (const d of details) {
      for (const v of d.variants) {
        if (!set.has(v.id)) continue;
        out.push({
          variantId: v.id, sku: v.sku, variantName: v.name, pricePaise: v.pricePaise, mrpPaise: v.mrpPaise, stock: v.stock,
          productId: d.id, productSlug: d.slug, productName: d.name, brandName: d.brandName, categorySlug: d.categorySlug,
          department: d.department, imageUrl: d.images[0]?.url ?? null, imageAlt: d.images[0]?.alt ?? null,
          gstRate: d.gstRate, isLargeItem: d.isLargeItem, variantCount: d.variants.length,
        });
      }
    }
    return out;
  },
  async reviews() {
    return []; // Never invent reviews.
  },
  async priceHistory() {
    return {}; // No invented price history either.
  },
  async banners() {
    return banners.map((b, i) => ({ id: seedUuid(`banner:${i}`), title: b.title, subtitle: b.subtitle, imageUrl: b.image, imageAlt: b.alt, href: b.href, ctaLabel: b.cta }));
  },
};
