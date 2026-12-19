import { describe, expect, it } from "vitest";
import { brands, products, productSchema, stores, pincodes } from "../scripts/seed-data";
import { categories } from "@/config/categories";
import { buildSeedSql, seedUuid } from "../scripts/generate-seed";

describe("demo catalog", () => {
  it("has 40 valid products", () => {
    expect(products).toHaveLength(40);
    for (const p of products) expect(() => productSchema.parse(p)).not.toThrow();
  });

  it("covers every category and only known brands", () => {
    const used = new Set(products.map((p) => p.category));
    for (const c of categories) expect(used.has(c.slug)).toBe(true);
    const brandSlugs = new Set(brands.map((b) => b.slug));
    for (const p of products) expect(brandSlugs.has(p.brand)).toBe(true);
  });

  it("has unique slugs and SKUs", () => {
    const slugs = products.map((p) => p.slug);
    const skus = products.flatMap((p) => p.variants.map((v) => v.sku));
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(skus).size).toBe(skus.length);
  });

  it("never shows an MRP below the selling price", () => {
    for (const v of products.flatMap((p) => p.variants)) {
      if (v.mrp) expect(v.mrp).toBeGreaterThanOrEqual(v.price);
    }
  });

  it("uses valid Indian pincodes and store pincodes", () => {
    for (const [pin] of pincodes) expect(pin).toMatch(/^[1-9][0-9]{5}$/);
    for (const s of stores) expect(s.pincode).toMatch(/^[1-9][0-9]{5}$/);
  });
});

describe("seed SQL", () => {
  it("is deterministic and flags demo data", () => {
    const sql = buildSeedSql();
    expect(sql).toBe(buildSeedSql());
    expect(sql).not.toMatch(/insert into public\.reviews/);
    const productInserts = sql.split("\n").filter((l) => l.startsWith("insert into public.products"));
    expect(productInserts).toHaveLength(40);
  });

  it("generates stable UUIDs", () => {
    expect(seedUuid("x")).toBe(seedUuid("x"));
    expect(seedUuid("x")).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
