import { describe, expect, it } from "vitest";
import { buildSearchText, linesToList, paiseToRupees, parseSpecs, rupeesToPaise, slugify, specsToText } from "@/lib/admin-format";
import { bannerFormSchema, couponFormSchema, productFormSchema, stockUpdateSchema } from "@/lib/validation/admin";
import { fromLocalInput, toLocalInput } from "@/components/admin/datetime";

const U = "00000000-0000-4000-8000-00000000000a";

describe("admin formatting", () => {
  it("parses spec lines and round-trips them", () => {
    const specs = parseSpecs("Panel: QLED\n\n Refresh rate : 120 Hz\nnot a spec\nHDMI: 3: eARC");
    expect(specs).toEqual({ Panel: "QLED", "Refresh rate": "120 Hz", HDMI: "3: eARC" });
    expect(parseSpecs(specsToText(specs))).toEqual(specs);
  });
  it("converts rupees and paise exactly", () => {
    expect(rupeesToPaise("26,990")).toBe(2_699_000);
    expect(rupeesToPaise("₹ 499.5")).toBe(49_950);
    expect(rupeesToPaise("0.07")).toBe(7);
    expect(rupeesToPaise("12.345")).toBeNull();
    expect(rupeesToPaise("-5")).toBeNull();
    expect(paiseToRupees(2_699_000)).toBe("26990");
    expect(paiseToRupees(49_950)).toBe("499.50");
    expect(paiseToRupees(null)).toBe("");
  });
  it("makes slugs, lists and search text", () => {
    expect(slugify('Voltix Vision 55" QLED — Smart TV!')).toBe("voltix-vision-55-qled-smart-tv");
    expect(slugify("Café Chair")).toBe("cafe-chair");
    expect(linesToList("a\n\n b \nc", 2)).toEqual(["a", "b"]);
    expect(buildSearchText({ brandName: "Voltix", categoryName: "Televisions", material: null, highlights: ["Dolby"], specs: { Panel: "QLED" } })).toBe("Voltix Televisions Dolby QLED");
  });
  it("converts IST datetime-local values", () => {
    expect(fromLocalInput("2026-12-25T10:00")).toBe("2026-12-25T10:00:00+05:30");
    expect(toLocalInput("2026-12-25T04:30:00.000Z")).toBe("2026-12-25T10:00");
    expect(new Date(fromLocalInput(toLocalInput("2026-12-25T04:30:00.000Z"))).toISOString()).toBe("2026-12-25T04:30:00.000Z");
  });
});

describe("admin validation", () => {
  const product = {
    name: "Test TV",
    slug: "test-tv",
    brandId: U,
    categoryId: U,
    warrantyMonths: "12",
    gstRate: "18",
    hsnCode: "8528",
    variants: [{ sku: "TV-1", name: "Standard", price: "26,990", mrp: "", stock: "4" }],
  } as const;

  it("converts product prices to paise and blanks to null", () => {
    const p = productFormSchema.parse({ ...product, widthCm: "", energyStars: "4" });
    expect(p.variants[0]).toMatchObject({ price: 2_699_000, mrp: null, stock: 4 });
    expect(p.widthCm).toBeNull();
    expect(p.energyStars).toBe(4);
  });
  it("rejects a fake MRP below the price, duplicate SKUs and bad slugs", () => {
    expect(productFormSchema.safeParse({ ...product, variants: [{ ...product.variants[0], mrp: "100" }] }).success).toBe(false);
    expect(productFormSchema.safeParse({ ...product, variants: [product.variants[0], { ...product.variants[0], sku: "tv-1" }] }).success).toBe(false);
    expect(productFormSchema.safeParse({ ...product, slug: "Test TV" }).success).toBe(false);
    expect(productFormSchema.safeParse({ ...product, energyStars: "6" }).success).toBe(false);
  });
  it("validates coupons by type", () => {
    const base = { code: "diwali10", description: "Festive offer", type: "percent", value: "10", perUserLimit: 1 } as const;
    expect(couponFormSchema.parse(base)).toMatchObject({ code: "DIWALI10", value: 10, minOrder: null });
    expect(couponFormSchema.safeParse({ ...base, value: "95" }).success).toBe(false);
    expect(couponFormSchema.parse({ ...base, type: "flat", value: "500" }).value).toBe(50_000);
    expect(couponFormSchema.safeParse({ ...base, startsAt: "2026-12-25T10:00:00+05:30", endsAt: "2026-12-24T10:00:00+05:30" }).success).toBe(false);
  });
  it("keeps banner links on this site", () => {
    const b = { title: "Sale", imageUrl: "/images/banners/a.svg", imageAlt: "Sale banner", href: "/c/televisions", ctaLabel: "Shop", sortOrder: 0 };
    expect(bannerFormSchema.safeParse(b).success).toBe(true);
    expect(bannerFormSchema.safeParse({ ...b, href: "https://evil.example" }).success).toBe(false);
    expect(bannerFormSchema.safeParse({ ...b, href: "//evil.example" }).success).toBe(false);
    expect(bannerFormSchema.safeParse({ ...b, imageUrl: "javascript:alert(1)" }).success).toBe(false);
  });
  it("bounds stock edits", () => {
    expect(stockUpdateSchema.safeParse([{ variantId: U, stock: "5" }]).success).toBe(true);
    expect(stockUpdateSchema.safeParse([{ variantId: U, stock: -1 }]).success).toBe(false);
    expect(stockUpdateSchema.safeParse([]).success).toBe(false);
  });
});
