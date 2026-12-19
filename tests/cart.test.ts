import { describe, expect, it } from "vitest";
import { allocateDiscount, computeTotals, evaluateCoupon, priceLines, type Coupon } from "@/lib/pricing";
import { mergeCartLines, mergeIds } from "@/lib/cart-merge";
import { safeNext, addressSchema, profileSchema } from "@/lib/validation/account";
import { couponCodeSchema, cartLinesSchema } from "@/lib/validation/cart";
import type { ProductSummary, VariantInfo } from "@/lib/catalog/types";
import { buildCompareRows } from "@/lib/compare";

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const C = "00000000-0000-4000-8000-00000000000c";

function variant(id: string, pricePaise: number, stock: number, gstRate = 18): VariantInfo {
  return {
    variantId: id,
    sku: id,
    variantName: "Default",
    variantCount: 1,
    pricePaise,
    mrpPaise: null,
    stock,
    productId: id,
    productSlug: id,
    productName: `Product ${id.slice(-1)}`,
    brandName: "Demo",
    categorySlug: "tv",
    department: "electronics",
    imageUrl: null,
    imageAlt: null,
    gstRate,
    isLargeItem: false,
  } as VariantInfo;
}

const coupon = (over: Partial<Coupon> = {}): Coupon => ({
  code: "WELCOME500",
  description: "",
  type: "flat",
  value: 50000,
  minOrderPaise: 500000,
  maxDiscountPaise: null,
  startsAt: "2020-01-01T00:00:00Z",
  endsAt: null,
  usageLimit: null,
  usedCount: 0,
  perUserLimit: 1,
  isActive: true,
  ...over,
});
const now = new Date("2026-12-19T10:00:00Z");

describe("priceLines", () => {
  it("uses server prices, merges duplicates and clamps to stock", () => {
    const { lines, issues } = priceLines(
      [
        { variantId: A, quantity: 2 },
        { variantId: A, quantity: 1 },
        { variantId: B, quantity: 5 },
        { variantId: C, quantity: 1 },
      ],
      [variant(A, 1000_00, 10), variant(B, 500_00, 2), variant(C, 100_00, 0)],
    );
    expect(lines.map((l) => [l.variantId, l.quantity, l.lineTotalPaise])).toEqual([
      [A, 3, 3000_00],
      [B, 2, 1000_00],
    ]);
    expect(issues.map((i) => i.kind)).toEqual(["reduced", "out_of_stock"]);
  });

  it("flags unknown variants", () => {
    expect(priceLines([{ variantId: A, quantity: 1 }], []).issues).toEqual([{ variantId: A, kind: "unavailable" }]);
  });
});

describe("evaluateCoupon", () => {
  it("applies flat and capped percent discounts", () => {
    expect(evaluateCoupon(coupon(), 600000, now)).toEqual({ ok: true, discountPaise: 50000 });
    const pct = coupon({ type: "percent", value: 5, minOrderPaise: 0, maxDiscountPaise: 300000 });
    expect(evaluateCoupon(pct, 2_000_000, now)).toEqual({ ok: true, discountPaise: 100000 });
    expect(evaluateCoupon(pct, 10_000_000, now)).toEqual({ ok: true, discountPaise: 300000 });
  });

  it("rejects invalid coupons", () => {
    expect(evaluateCoupon(null, 600000, now).ok).toBe(false);
    expect(evaluateCoupon(coupon({ isActive: false }), 600000, now).ok).toBe(false);
    expect(evaluateCoupon(coupon({ endsAt: "2026-01-01T00:00:00Z" }), 600000, now).ok).toBe(false);
    expect(evaluateCoupon(coupon({ startsAt: "2027-01-01T00:00:00Z" }), 600000, now).ok).toBe(false);
    expect(evaluateCoupon(coupon({ usageLimit: 5, usedCount: 5 }), 600000, now).ok).toBe(false);
    expect(evaluateCoupon(coupon(), 600000, now, 1).ok).toBe(false);
    const short = evaluateCoupon(coupon(), 400000, now);
    expect(short.ok).toBe(false);
    if (!short.ok) expect(short.reason).toMatch(/1,000/);
  });

  it("never discounts more than the subtotal", () => {
    expect(evaluateCoupon(coupon({ minOrderPaise: 0, value: 99_999_00 }), 1000, now)).toEqual({ ok: true, discountPaise: 1000 });
  });
});

describe("allocateDiscount / computeTotals", () => {
  it("allocates the exact discount proportionally", () => {
    const shares = allocateDiscount([100, 200, 300], 100);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(100);
    expect(shares).toEqual([17, 33, 50]);
    expect(allocateDiscount([100, 200], 0)).toEqual([0, 0]);
  });

  it("computes GST-inclusive totals after discount", () => {
    const { lines } = priceLines([{ variantId: A, quantity: 1 }], [variant(A, 118_00, 5, 18)]);
    const t = computeTotals(lines, 0, 0);
    expect(t).toMatchObject({ subtotalPaise: 11800, totalPaise: 11800, taxPaise: 1800, itemCount: 1 });
    const d = computeTotals(lines, 1180, 4900);
    expect(d.totalPaise).toBe(11800 - 1180 + 4900);
    expect(d.taxPaise).toBe(1620 + 747); // items + GST on delivery charges
  });
});

describe("cart merge", () => {
  it("keeps the larger quantity per variant and is idempotent", () => {
    const local = [{ variantId: A, quantity: 2 }, { variantId: B, quantity: 1 }];
    const server = [{ variantId: A, quantity: 1 }, { variantId: C, quantity: 3 }];
    const once = mergeCartLines(local, server);
    expect(once).toEqual([
      { variantId: A, quantity: 2 },
      { variantId: B, quantity: 1 },
      { variantId: C, quantity: 3 },
    ]);
    expect(mergeCartLines(once, server)).toEqual(once);
  });

  it("unions id lists without duplicates", () => {
    expect(mergeIds(["a", "b"], ["b", "c"])).toEqual(["a", "b", "c"]);
    expect(mergeIds(["a", "b"], ["c"], 2)).toEqual(["a", "b"]);
  });
});

describe("validation", () => {
  it("only allows same-site redirects", () => {
    expect(safeNext("/cart")).toBe("/cart");
    expect(safeNext("//evil.com")).toBe("/account");
    expect(safeNext("https://evil.com")).toBe("/account");
    expect(safeNext("/\\evil.com")).toBe("/account");
    expect(safeNext(undefined, "/")).toBe("/");
  });

  it("normalises coupon codes and limits cart lines", () => {
    expect(couponCodeSchema.parse(" welcome500 ")).toBe("WELCOME500");
    expect(couponCodeSchema.safeParse("x").success).toBe(false);
    expect(cartLinesSchema.safeParse([{ variantId: A, quantity: 11 }]).success).toBe(false);
    expect(cartLinesSchema.safeParse([{ variantId: "nope", quantity: 1 }]).success).toBe(false);
  });

  it("validates Indian phone numbers and pincodes", () => {
    expect(profileSchema.parse({ fullName: "Dayaa", phone: "98765 43210" }).phone).toBe("9876543210");
    expect(profileSchema.safeParse({ fullName: "Dayaa", phone: "12345" }).success).toBe(false);
    const base = { fullName: "A B", phone: "9876543210", line1: "12 Main Rd", city: "Thuraiyur", state: "Tamil Nadu" };
    expect(addressSchema.safeParse({ ...base, pincode: "621010" }).success).toBe(true);
    expect(addressSchema.safeParse({ ...base, pincode: "021010" }).success).toBe(false);
  });
});

describe("compare rows", () => {
  it("builds aligned rows, drops empty rows and marks differences", () => {
    const a = { pricePaise: 100000, brandName: "Voltix", categoryName: "Televisions", ratingAvg: 0, ratingCount: 0, warrantyMonths: 12,
      widthCm: null, heightCm: null, depthCm: null, energyStars: null, material: null, totalStock: 3, specs: { Panel: "LED" } };
    const b = { ...a, pricePaise: 200000, specs: { Panel: "LED", HDR: "Yes" } };
    const rows = buildCompareRows([a, b] as unknown as ProductSummary[]);
    const by = Object.fromEntries(rows.map((r) => [r.label, r]));
    expect(rows[0]!.label).toBe("Price");
    expect(by.Price!.differs).toBe(true);
    expect(by.Brand!.differs).toBe(false);
    expect(by.Panel!.differs).toBe(false);
    expect(by.HDR!.values).toEqual(["—", "Yes"]);
    expect(by["Size (W x H x D)"]).toBeUndefined();
  });
});
