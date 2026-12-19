import "server-only";
import { getVariants } from "@/lib/catalog";
import { countUserRedemptions, findCoupon } from "@/lib/coupons";
import { allocateDiscount, computeTotals, evaluateCoupon, priceLines, type LineIssue, type PricedLine, type Totals } from "@/lib/pricing";
import { cartLinesSchema, couponCodeSchema, type CartLine } from "@/lib/validation/cart";

export interface CartViewLine {
  variantId: string;
  quantity: number;
  stock: number;
  unitPricePaise: number;
  mrpPaise: number | null;
  lineTotalPaise: number;
  productId: string;
  productSlug: string;
  productName: string;
  variantName: string | null;
  brandName: string;
  imageUrl: string | null;
  imageAlt: string | null;
  isLargeItem: boolean;
}

export interface CartView {
  lines: CartViewLine[];
  /** Normalised lines the client should store (clamped to stock, unknown items removed). */
  normalized: CartLine[];
  issues: LineIssue[];
  totals: Totals;
  coupon: { code: string; description: string } | null;
  couponError: string | null;
}

export interface ComputedCart {
  view: CartView;
  priced: PricedLine[];
  /** Discount share per priced line (same order). */
  discountShares: number[];
  couponCode: string | null;
}

/** Single source of truth for cart pricing (cart page, checkout and order placement). Server only. */
export async function computeCart(rawLines: unknown, rawCoupon: unknown, userId: string | null, shippingPaise: number): Promise<ComputedCart> {
  const parsed = cartLinesSchema.safeParse(rawLines);
  const lines = parsed.success ? parsed.data : [];
  const variants = await getVariants([...new Set(lines.map((l) => l.variantId))].sort());
  const priced = priceLines(lines, variants);

  let couponError: string | null = null;
  let coupon: CartView["coupon"] = null;
  let discount = 0;
  if (rawCoupon) {
    const code = couponCodeSchema.safeParse(rawCoupon);
    if (!code.success) {
      couponError = code.error.issues[0]?.message ?? "Invalid code";
    } else {
      const found = await findCoupon(code.data);
      const subtotal = priced.lines.reduce((n, l) => n + l.lineTotalPaise, 0);
      const result = evaluateCoupon(found, subtotal, new Date(), await countUserRedemptions(code.data, userId));
      if (result.ok && found) {
        discount = result.discountPaise;
        coupon = { code: found.code, description: found.description };
      } else if (!result.ok) {
        couponError = result.reason;
      }
    }
  }

  const totals = computeTotals(priced.lines, discount, priced.lines.length ? shippingPaise : 0);
  return {
    view: {
      lines: priced.lines.map((l) => ({
        variantId: l.variantId,
        quantity: l.quantity,
        stock: l.stock,
        unitPricePaise: l.unitPricePaise,
        mrpPaise: l.mrpPaise,
        lineTotalPaise: l.lineTotalPaise,
        productId: l.info.productId,
        productSlug: l.info.productSlug,
        productName: l.info.productName,
        variantName: l.info.variantCount > 1 ? l.info.variantName : null,
        brandName: l.info.brandName,
        imageUrl: l.info.imageUrl,
        imageAlt: l.info.imageAlt,
        isLargeItem: l.info.isLargeItem,
      })),
      normalized: priced.lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
      issues: priced.issues,
      totals,
      coupon,
      couponError,
    },
    priced: priced.lines,
    discountShares: allocateDiscount(priced.lines.map((l) => l.lineTotalPaise), totals.discountPaise),
    couponCode: coupon?.code ?? null,
  };
}
