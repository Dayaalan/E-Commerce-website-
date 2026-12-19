"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { cancelAndRefund } from "@/lib/orders";
import { CATALOG_TAG } from "@/lib/catalog";
import { cancelSchema, returnSchema, reviewSchema } from "@/lib/validation/checkout";
import { canRequestReturn, isCancellable } from "@/lib/order-status";

export type OrderActionResult = { ok: true; message: string } | { ok: false; message: string };

const signInAgain: OrderActionResult = { ok: false, message: "Please sign in again." };

export async function cancelMyOrder(input: unknown): Promise<OrderActionResult> {
  const user = await getUser();
  if (!user) return signInAgain;
  const parsed = cancelSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the details" };
  // RLS: only the owner's order is visible.
  const supabase = await createClient();
  const { data: order } = await supabase.from("orders").select("id, status").eq("id", parsed.data.orderId).maybeSingle();
  if (!order) return { ok: false, message: "Order not found." };
  if (!isCancellable(order.status)) return { ok: false, message: "This order can no longer be cancelled." };

  const res = await cancelAndRefund(order.id, `Cancelled by customer: ${parsed.data.reason}`);
  revalidatePath(`/account/orders/${order.id}`);
  revalidatePath("/account");
  revalidateTag(CATALOG_TAG, "max");
  if (!res.ok) return { ok: false, message: res.message ?? "We couldn't cancel the order." };
  return { ok: true, message: res.refunded ? "Order cancelled. Your refund has started." : "Order cancelled." };
}

export async function requestReturn(input: unknown): Promise<OrderActionResult> {
  const user = await getUser();
  if (!user) return signInAgain;
  const parsed = returnSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the details" };
  const supabase = await createClient();
  const { data: item } = await supabase
    .from("order_items")
    .select("id, order_id, orders!inner(status, delivered_at)")
    .eq("id", parsed.data.orderItemId)
    .maybeSingle();
  if (!item || !canRequestReturn(item.orders.status, item.orders.delivered_at, new Date())) {
    return { ok: false, message: "Returns can be requested within 7 days of delivery." };
  }
  const { error } = await supabase.from("returns").insert({ order_item_id: item.id, user_id: user.id, reason: parsed.data.reason });
  if (error) return { ok: false, message: error.code === "23505" ? "A return is already open for this item." : "We couldn't request the return." };
  revalidatePath(`/account/orders/${item.order_id}`);
  return { ok: true, message: "Return requested. We'll call you to arrange a pickup." };
}

export async function submitReview(input: unknown): Promise<OrderActionResult> {
  const user = await getUser();
  if (!user) return signInAgain;
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the details" };
  const supabase = await createClient();
  const { data: item } = await supabase
    .from("order_items")
    .select("id, order_id, product_id, orders!inner(status)")
    .eq("id", parsed.data.orderItemId)
    .maybeSingle();
  if (!item || (item.orders.status !== "delivered" && item.orders.status !== "picked_up")) {
    return { ok: false, message: "You can review a product once it has been delivered." };
  }
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  const firstName = profile?.full_name?.trim().split(/\s+/)[0];
  const { error } = await supabase.from("reviews").insert({
    product_id: item.product_id,
    user_id: user.id,
    order_item_id: item.id,
    rating: parsed.data.rating,
    title: parsed.data.title || null,
    body: parsed.data.body || null,
    author_name: firstName ? firstName.slice(0, 40) : "Verified buyer",
  });
  if (error) return { ok: false, message: error.code === "23505" ? "You've already reviewed this product." : "We couldn't save your review." };
  revalidateTag(CATALOG_TAG, "max");
  revalidatePath(`/account/orders/${item.order_id}`);
  return { ok: true, message: "Thanks! Your review is live." };
}
