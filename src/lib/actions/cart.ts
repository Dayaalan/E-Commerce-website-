"use server";

import { getUser } from "@/lib/auth";
import { getVariants } from "@/lib/catalog";
import { countUserRedemptions, findCoupon } from "@/lib/coupons";
import { computeTotals, evaluateCoupon, priceLines, type LineIssue, type Totals } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";
import { cartLinesSchema, couponCodeSchema, type CartLine } from "@/lib/validation/cart";
import { mergeCartLines } from "@/lib/cart-merge";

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

/** Prices a cart on the server from variant ids + quantities. The client never supplies prices. */
export async function priceCart(rawLines: unknown, rawCoupon?: unknown): Promise<CartView> {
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
      const user = await getUser();
      const subtotal = priced.lines.reduce((n, l) => n + l.lineTotalPaise, 0);
      const result = evaluateCoupon(found, subtotal, new Date(), await countUserRedemptions(code.data, user?.id ?? null));
      if (result.ok && found) {
        discount = result.discountPaise;
        coupon = { code: found.code, description: found.description };
      } else if (!result.ok) {
        couponError = result.reason;
      }
    }
  }

  return {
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
    totals: computeTotals(priced.lines, discount),
    coupon,
    couponError,
  };
}

/* ---------- Signed-in cart persistence (RLS: owner only) ---------- */

async function cartId(userId: string) {
  const supabase = await createClient();
  const { data: existing } = await supabase.from("carts").select("id").eq("user_id", userId).maybeSingle();
  if (existing) return { supabase, id: existing.id };
  const { data, error } = await supabase.from("carts").insert({ user_id: userId }).select("id").single();
  if (error) throw new Error("Could not create cart");
  return { supabase, id: data.id };
}

async function readLines(): Promise<{ userId: string; lines: CartLine[] } | null> {
  const user = await getUser();
  if (!user) return null;
  const { supabase, id } = await cartId(user.id);
  const { data } = await supabase.from("cart_items").select("variant_id, quantity").eq("cart_id", id).order("added_at");
  return { userId: user.id, lines: (data ?? []).map((r) => ({ variantId: r.variant_id, quantity: r.quantity })) };
}

async function writeLines(userId: string, lines: CartLine[]) {
  const { supabase, id } = await cartId(userId);
  const ids = lines.map((l) => l.variantId);
  const del = supabase.from("cart_items").delete().eq("cart_id", id);
  await (ids.length ? del.not("variant_id", "in", `(${ids.join(",")})`) : del);
  if (lines.length) {
    await supabase
      .from("cart_items")
      .upsert(lines.map((l) => ({ cart_id: id, variant_id: l.variantId, quantity: l.quantity })), { onConflict: "cart_id,variant_id" });
  }
  await supabase.from("carts").update({ updated_at: new Date().toISOString() }).eq("id", id);
}

/**
 * Called when a signed-in session starts on this device.
 * mode "merge": guest cart + account cart. mode "server": the account cart wins (device was already synced).
 * Returns null for guests.
 */
export async function syncCartOnLogin(rawLocal: unknown, mode: "merge" | "server"): Promise<{ userId: string; lines: CartLine[] } | null> {
  const current = await readLines();
  if (!current) return null;
  const local = cartLinesSchema.safeParse(rawLocal);
  const merged = mode === "merge" && local.success ? mergeCartLines(current.lines, local.data) : current.lines;
  if (mode === "merge") await writeLines(current.userId, merged);
  return { userId: current.userId, lines: merged };
}

/** Saves the signed-in user's cart. No-op for guests. */
export async function saveCart(rawLines: unknown): Promise<{ ok: boolean }> {
  const user = await getUser();
  const parsed = cartLinesSchema.safeParse(rawLines);
  if (!user || !parsed.success) return { ok: false };
  await writeLines(user.id, parsed.data);
  return { ok: true };
}

