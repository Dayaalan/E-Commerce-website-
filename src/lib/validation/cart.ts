import { z } from "zod";

export const MAX_QTY_PER_LINE = 10;
export const MAX_CART_LINES = 30;

export const cartLineSchema = z.object({
  variantId: z.uuid(),
  quantity: z.number().int().min(1).max(MAX_QTY_PER_LINE),
});

export const cartLinesSchema = z.array(cartLineSchema).max(MAX_CART_LINES);

export const couponCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{4,20}$/, "That coupon code doesn't look right");

export const idListSchema = z.array(z.uuid()).max(50);

export type CartLine = z.infer<typeof cartLineSchema>;
