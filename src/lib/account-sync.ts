import "server-only";
import { createClient } from "@/lib/supabase/server";
import { mergeCartLines, mergeIds } from "@/lib/cart-merge";
import { cartLinesSchema, idListSchema, type CartLine } from "@/lib/validation/cart";

/**
 * Signed-in cart and wishlist persistence (RLS: owner only). Called from route handlers in
 * `src/app/api/me/*`, not server actions: actions share the router's queue, so a background
 * save would hold up the next page navigation.
 */

type Db = Awaited<ReturnType<typeof createClient>>;

async function readCart(db: Db, userId: string): Promise<{ id: string; lines: CartLine[] }> {
  const { data } = await db
    .from("carts")
    .select("id, cart_items(variant_id, quantity, added_at)")
    .eq("user_id", userId)
    .order("added_at", { referencedTable: "cart_items" })
    .maybeSingle();
  if (data) return { id: data.id, lines: data.cart_items.map((r) => ({ variantId: r.variant_id, quantity: r.quantity })) };
  const { data: created, error } = await db.from("carts").insert({ user_id: userId }).select("id").single();
  if (error) throw new Error("Could not create cart");
  return { id: created.id, lines: [] };
}

async function writeCart(db: Db, cartId: string, lines: CartLine[]) {
  const ids = lines.map((l) => l.variantId);
  const del = db.from("cart_items").delete().eq("cart_id", cartId);
  // The delete and the upsert touch different rows, so they can run together.
  await Promise.all([
    ids.length ? del.not("variant_id", "in", `(${ids.join(",")})`) : del,
    lines.length
      ? db.from("cart_items").upsert(lines.map((l) => ({ cart_id: cartId, variant_id: l.variantId, quantity: l.quantity })), { onConflict: "cart_id,variant_id" })
      : null,
    db.from("carts").update({ updated_at: new Date().toISOString() }).eq("id", cartId),
  ]);
}

async function readWishlist(db: Db, userId: string) {
  const { data } = await db.from("wishlist_items").select("product_id").eq("user_id", userId).order("added_at", { ascending: false });
  return (data ?? []).map((r) => r.product_id);
}

async function writeWishlist(db: Db, userId: string, ids: string[]) {
  const del = db.from("wishlist_items").delete().eq("user_id", userId);
  await Promise.all([
    ids.length ? del.not("product_id", "in", `(${ids.join(",")})`) : del,
    ids.length
      ? db.from("wishlist_items").upsert(ids.map((product_id) => ({ user_id: userId, product_id })), { onConflict: "user_id,product_id", ignoreDuplicates: true })
      : null,
  ]);
}

export type SyncMode = "merge" | "server";

/**
 * When a signed-in session starts on a device. "merge": guest items + account items.
 * "server": the account wins (this device was already in sync).
 */
export async function syncOnSignIn(
  userId: string,
  input: { cart: unknown; cartMode: SyncMode; wishlist: unknown; wishMode: SyncMode },
): Promise<{ cart: CartLine[]; wishlist: string[] }> {
  const db = await createClient();
  const [cart, wishIds] = await Promise.all([readCart(db, userId), readWishlist(db, userId)]);

  const localCart = cartLinesSchema.safeParse(input.cart);
  const lines = input.cartMode === "merge" && localCart.success ? mergeCartLines(cart.lines, localCart.data) : cart.lines;
  const localWish = idListSchema.safeParse(input.wishlist);
  const wishlist = input.wishMode === "merge" && localWish.success ? mergeIds(localWish.data, wishIds, 50) : wishIds;

  await Promise.all([
    input.cartMode === "merge" ? writeCart(db, cart.id, lines) : null,
    input.wishMode === "merge" && localWish.success ? writeWishlist(db, userId, wishlist) : null,
  ]);
  return { cart: lines, wishlist };
}

/** Mirrors later changes from the device. Invalid input is ignored. */
export async function saveForUser(userId: string, input: { cart?: unknown; wishlist?: unknown }) {
  const db = await createClient();
  const cart = input.cart === undefined ? null : cartLinesSchema.safeParse(input.cart);
  const wish = input.wishlist === undefined ? null : idListSchema.safeParse(input.wishlist);
  await Promise.all([
    cart?.success ? readCart(db, userId).then((c) => writeCart(db, c.id, cart.data)) : null,
    wish?.success ? writeWishlist(db, userId, wish.data) : null,
  ]);
  return { ok: (cart === null || cart.success) && (wish === null || wish.success) };
}
