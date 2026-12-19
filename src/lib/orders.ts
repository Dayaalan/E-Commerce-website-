import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRazorpayConfig, refundPayment } from "@/lib/razorpay";

export const CANCELLABLE = ["pending_payment", "confirmed", "packed"] as const;
export const RETURN_WINDOW_DAYS = 7;

/**
 * Cancels an order (restoring stock and coupon use) and refunds an online payment in full.
 * Safe to call more than once. A failed refund is logged on the order for the shop to retry.
 */
export async function cancelAndRefund(orderId: string, reason: string): Promise<{ ok: boolean; refunded: boolean; message?: string }> {
  const admin = createAdminClient();
  const { error } = await admin.rpc("cancel_order", { p_order_id: orderId, p_reason: reason });
  if (error) {
    return { ok: false, refunded: false, message: /not_cancellable/.test(error.message) ? "This order has already been dispatched, so it can't be cancelled. You can request a return after delivery." : "We couldn't cancel the order. Please try again." };
  }
  const { data: order } = await admin.from("orders").select("payment_status, razorpay_payment_id, total_paise").eq("id", orderId).single();
  if (order?.payment_status !== "paid" || !order.razorpay_payment_id) return { ok: true, refunded: false };
  if (!getRazorpayConfig()) return { ok: true, refunded: false };
  try {
    await refundPayment(order.razorpay_payment_id, Number(order.total_paise));
    await admin.rpc("mark_refunded", { p_order_id: orderId });
    await admin.from("order_events").insert({ order_id: orderId, status: "cancelled", note: "Refund started to your original payment method" });
    return { ok: true, refunded: true };
  } catch {
    await admin.from("order_events").insert({ order_id: orderId, status: "cancelled", note: "Refund pending. Our team will process it shortly." });
    return { ok: true, refunded: false };
  }
}
