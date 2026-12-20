import { z } from "zod";
import { DELIVERY_SLOTS } from "@/lib/delivery";
import { cartLinesSchema, couponCodeSchema } from "@/lib/validation/cart";

export const PAYMENT_METHODS = ["razorpay", "cod"] as const;
/** Cash on delivery is offered up to this order value. */
export const COD_LIMIT_PAISE = 100_000_00;

export const FULFILMENTS = ["delivery", "store_pickup"] as const;

export const checkoutSchema = z
  .object({
    lines: cartLinesSchema.min(1, "Your cart is empty"),
    coupon: couponCodeSchema.nullish(),
    addressId: z.uuid("Choose an address"),
    fulfilment: z.enum(FULFILMENTS).default("delivery"),
    storeSlug: z.string().regex(/^[a-z0-9-]{1,60}$/).nullish(),
    deliveryDate: z.iso.date("Choose a delivery date").nullish(),
    slot: z.enum(DELIVERY_SLOTS, "Choose a delivery slot").nullish(),
    paymentMethod: z.enum(PAYMENT_METHODS, "Choose how to pay"),
    notes: z.string().trim().max(300).optional().default(""),
  })
  .superRefine((v, ctx) => {
    if (v.fulfilment === "delivery") {
      if (!v.deliveryDate) ctx.addIssue({ code: "custom", path: ["deliveryDate"], message: "Choose a delivery date" });
      if (!v.slot) ctx.addIssue({ code: "custom", path: ["slot"], message: "Choose a delivery slot" });
    } else if (!v.storeSlug) {
      ctx.addIssue({ code: "custom", path: ["storeSlug"], message: "Choose a store for pickup" });
    }
  });
export type CheckoutInput = z.input<typeof checkoutSchema>;

export const paymentResultSchema = z.object({
  orderId: z.uuid(),
  razorpay_order_id: z.string().regex(/^order_[A-Za-z0-9]+$/),
  razorpay_payment_id: z.string().regex(/^pay_[A-Za-z0-9]+$/),
  razorpay_signature: z.string().regex(/^[0-9a-f]{64}$/i),
});

export const cancelSchema = z.object({
  orderId: z.uuid(),
  reason: z.string().trim().min(3, "Tell us why").max(300),
});

export const returnSchema = z.object({
  orderItemId: z.uuid(),
  reason: z.string().trim().min(5, "Describe the problem (at least 5 characters)").max(1000),
});

export const reviewSchema = z.object({
  orderItemId: z.uuid(),
  rating: z.coerce.number().int().min(1, "Choose a rating").max(5),
  title: z.string().trim().max(120).optional().default(""),
  body: z.string().trim().max(2000).optional().default(""),
});
