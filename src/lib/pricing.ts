/**
 * Server-side cart pricing. Pure functions (no I/O) so they can be unit tested.
 * All money is integer paise and GST-inclusive.
 */
import type { VariantInfo } from "@/lib/catalog/types";
import type { CartLine } from "@/lib/validation/cart";
import { MAX_QTY_PER_LINE } from "@/lib/validation/cart";
import { formatINR, splitInclusiveGst } from "@/lib/money";

export interface PricedLine {
  variantId: string;
  quantity: number;
  unitPricePaise: number;
  mrpPaise: number | null;
  lineTotalPaise: number;
  stock: number;
  info: VariantInfo;
}

export type LineIssue =
  | { variantId: string; kind: "unavailable" }
  | { variantId: string; kind: "out_of_stock"; name: string }
  | { variantId: string; kind: "reduced"; name: string; quantity: number };

export interface Coupon {
  code: string;
  description: string;
  type: "percent" | "flat";
  value: number;
  minOrderPaise: number;
  maxDiscountPaise: number | null;
  startsAt: string;
  endsAt: string | null;
  usageLimit: number | null;
  usedCount: number;
  perUserLimit: number;
  isActive: boolean;
}

export type CouponResult = { ok: true; discountPaise: number } | { ok: false; reason: string };

export interface Totals {
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  totalPaise: number;
  /** GST contained in the total (for display and the invoice). */
  taxPaise: number;
  itemCount: number;
}

/** Joins client lines with live variant data, clamping to stock and dropping unknown variants. */
export function priceLines(lines: CartLine[], variants: VariantInfo[]): { lines: PricedLine[]; issues: LineIssue[] } {
  const byId = new Map(variants.map((v) => [v.variantId, v]));
  const merged = new Map<string, number>();
  for (const l of lines) merged.set(l.variantId, Math.min(MAX_QTY_PER_LINE, (merged.get(l.variantId) ?? 0) + l.quantity));

  const out: PricedLine[] = [];
  const issues: LineIssue[] = [];
  for (const [variantId, wanted] of merged) {
    const info = byId.get(variantId);
    if (!info) {
      issues.push({ variantId, kind: "unavailable" });
      continue;
    }
    const name = info.variantCount > 1 ? `${info.productName} (${info.variantName})` : info.productName;
    if (info.stock <= 0) {
      issues.push({ variantId, kind: "out_of_stock", name });
      continue;
    }
    const quantity = Math.min(wanted, info.stock);
    if (quantity < wanted) issues.push({ variantId, kind: "reduced", name, quantity });
    out.push({
      variantId,
      quantity,
      unitPricePaise: info.pricePaise,
      mrpPaise: info.mrpPaise,
      lineTotalPaise: info.pricePaise * quantity,
      stock: info.stock,
      info,
    });
  }
  return { lines: out, issues };
}

export function evaluateCoupon(coupon: Coupon | null, subtotalPaise: number, now: Date, userRedemptions = 0): CouponResult {
  if (!coupon || !coupon.isActive) return { ok: false, reason: "This coupon code isn't valid." };
  if (new Date(coupon.startsAt) > now) return { ok: false, reason: "This coupon isn't active yet." };
  if (coupon.endsAt && new Date(coupon.endsAt) <= now) return { ok: false, reason: "This coupon has expired." };
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) return { ok: false, reason: "This coupon has been fully used." };
  if (userRedemptions >= coupon.perUserLimit) return { ok: false, reason: "You've already used this coupon." };
  if (subtotalPaise < coupon.minOrderPaise) {
    return { ok: false, reason: `Add ${formatINR(coupon.minOrderPaise - subtotalPaise)} more to use this coupon.` };
  }
  let discount = coupon.type === "flat" ? coupon.value : Math.floor((subtotalPaise * coupon.value) / 100);
  if (coupon.maxDiscountPaise !== null) discount = Math.min(discount, coupon.maxDiscountPaise);
  discount = Math.min(discount, subtotalPaise);
  return discount > 0 ? { ok: true, discountPaise: discount } : { ok: false, reason: "This coupon doesn't apply to your cart." };
}

/** Spreads a discount across lines by value (largest remainder), so per-line GST stays exact. */
export function allocateDiscount(lineTotals: number[], discountPaise: number): number[] {
  const sum = lineTotals.reduce((a, b) => a + b, 0);
  if (sum === 0 || discountPaise === 0) return lineTotals.map(() => 0);
  const raw = lineTotals.map((t) => (t * discountPaise) / sum);
  const floored = raw.map(Math.floor);
  let remainder = discountPaise - floored.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (remainder <= 0) break;
    floored[i]!++;
    remainder--;
  }
  return floored;
}

/** GST on delivery charges (SAC 9968, 18%). */
export const SHIPPING_GST_RATE = 18;

export function computeTotals(lines: PricedLine[], discountPaise = 0, shippingPaise = 0): Totals {
  const subtotal = lines.reduce((n, l) => n + l.lineTotalPaise, 0);
  const discount = Math.min(discountPaise, subtotal);
  const shares = allocateDiscount(lines.map((l) => l.lineTotalPaise), discount);
  const tax =
    lines.reduce((n, l, i) => n + splitInclusiveGst(l.lineTotalPaise - shares[i]!, l.info.gstRate).tax, 0) +
    splitInclusiveGst(shippingPaise, SHIPPING_GST_RATE).tax;
  return {
    subtotalPaise: subtotal,
    discountPaise: discount,
    shippingPaise,
    totalPaise: subtotal - discount + shippingPaise,
    taxPaise: tax,
    itemCount: lines.reduce((n, l) => n + l.quantity, 0),
  };
}
