import type { Database } from "@/types/database";

export type OrderStatus = Database["public"]["Enums"]["order_status"];
export type PaymentStatus = Database["public"]["Enums"]["payment_status"];
export type ReturnStatus = Database["public"]["Enums"]["return_status"];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Awaiting payment",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  ready_for_pickup: "Ready for pickup",
  picked_up: "Picked up",
  cancelled: "Cancelled",
  returned: "Returned",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "Payment pending",
  paid: "Paid online",
  failed: "Payment not completed",
  refunded: "Refunded",
  cod_due: "Pay on delivery",
};

export const RETURN_STATUS_LABEL: Record<ReturnStatus, string> = {
  requested: "Return requested",
  approved: "Return approved",
  rejected: "Return declined",
  picked_up: "Return picked up",
  refunded: "Refunded",
};

/** Delivery tracking steps in order. */
export const TRACKING_STEPS: OrderStatus[] = ["confirmed", "packed", "shipped", "out_for_delivery", "delivered"];

export function trackingIndex(status: OrderStatus): number {
  if (status === "pending_payment") return -1;
  if (status === "returned") return TRACKING_STEPS.length - 1;
  return TRACKING_STEPS.indexOf(status);
}

export const isCancellable = (s: OrderStatus) => s === "pending_payment" || s === "confirmed" || s === "packed";

/** Badge variant for a status. */
export function statusTone(s: OrderStatus): "success" | "warning" | "primary" | "neutral" {
  if (s === "delivered" || s === "picked_up") return "success";
  if (s === "cancelled" || s === "returned") return "neutral";
  if (s === "pending_payment") return "warning";
  return "primary";
}

/** Whether a return can still be requested (7 days from delivery). */
export function canRequestReturn(status: OrderStatus, deliveredAt: string | null, now: Date, windowDays = 7): boolean {
  if ((status !== "delivered" && status !== "picked_up") || !deliveredAt) return false;
  return now.getTime() - new Date(deliveredAt).getTime() < windowDays * 24 * 60 * 60 * 1000;
}
