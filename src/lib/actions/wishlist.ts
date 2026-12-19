"use server";

import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { idListSchema } from "@/lib/validation/cart";
import { mergeIds } from "@/lib/cart-merge";

async function read(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("wishlist_items").select("product_id").eq("user_id", userId).order("added_at", { ascending: false });
  return (data ?? []).map((r) => r.product_id);
}

async function write(userId: string, ids: string[]) {
  const supabase = await createClient();
  const del = supabase.from("wishlist_items").delete().eq("user_id", userId);
  await (ids.length ? del.not("product_id", "in", `(${ids.join(",")})`) : del);
  if (ids.length) {
    await supabase.from("wishlist_items").upsert(ids.map((product_id) => ({ user_id: userId, product_id })), { onConflict: "user_id,product_id", ignoreDuplicates: true });
  }
}

export async function syncWishlistOnLogin(rawLocal: unknown, mode: "merge" | "server"): Promise<{ userId: string; ids: string[] } | null> {
  const user = await getUser();
  if (!user) return null;
  const current = await read(user.id);
  const local = idListSchema.safeParse(rawLocal);
  if (mode === "server" || !local.success) return { userId: user.id, ids: current };
  const merged = mergeIds(local.data, current, 50);
  await write(user.id, merged);
  return { userId: user.id, ids: merged };
}

export async function saveWishlist(rawIds: unknown): Promise<{ ok: boolean }> {
  const user = await getUser();
  const parsed = idListSchema.safeParse(rawIds);
  if (!user || !parsed.success) return { ok: false };
  await write(user.id, parsed.data);
  return { ok: true };
}
