"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { getUser } from "@/lib/auth";
import { CATALOG_TAG, getPincode } from "@/lib/catalog";
import { computeCart, type CartView } from "@/lib/cart-pricing";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createRazorpayOrder, getRazorpayConfig } from "@/lib/razorpay";
import { verifyPaymentSignature } from "@/lib/razorpay-signature";
import { deliveryDateOptions } from "@/lib/delivery";
import { cancelAndRefund } from "@/lib/orders";
import { gstStateCode } from "@/config/gst-states";
import { shop } from "@/config/shop";
import { COD_LIMIT_PAISE, checkoutSchema, paymentResultSchema, type CheckoutInput } from "@/lib/validation/checkout";

const hasServiceRole = () => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL);

export interface DeliveryQuote {
  serviceable: boolean;
  area: string | null;
  dates: string[];
  codAvailable: boolean;
  shippingPaise: number;
}

export interface CheckoutQuote {
  cart: CartView;
  delivery: DeliveryQuote | null;
  razorpayAvailable: boolean;
  ordersEnabled: boolean;
  codLimitPaise: number;
}

async function loadAddress(addressId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("addresses")
    .select("id, full_name, phone, line1, line2, landmark, city, state, pincode")
    .eq("id", addressId)
    .maybeSingle();
  return data;
}

async function deliveryFor(pincode: string, hasLargeItem: boolean): Promise<DeliveryQuote> {
  const pin = await getPincode(pincode);
  if (!pin) return { serviceable: false, area: null, dates: [], codAvailable: false, shippingPaise: 0 };
  const days = hasLargeItem ? pin.largeItemDays : pin.deliveryDays;
  return {
    serviceable: true,
    area: pin.area,
    dates: deliveryDateOptions(new Date(), days, 5),
    codAvailable: pin.codAvailable,
    shippingPaise: pin.shippingPaise,
  };
}

/** Prices the cart for the chosen address (shipping, dates, payment options). */
export async function quoteCheckout(rawLines: unknown, rawCoupon: unknown, addressId: string | null): Promise<CheckoutQuote> {
  const user = await getUser();
  let delivery: DeliveryQuote | null = null;
  let shipping = 0;
  const base = await computeCart(rawLines, rawCoupon, user?.id ?? null, 0);
  if (user && addressId) {
    const address = await loadAddress(addressId);
    if (address) {
      delivery = await deliveryFor(address.pincode, base.priced.some((l) => l.info.isLargeItem));
      shipping = delivery.serviceable ? delivery.shippingPaise : 0;
    }
  }
  const cart = shipping ? (await computeCart(rawLines, rawCoupon, user?.id ?? null, shipping)).view : base.view;
  return {
    cart,
    delivery,
    razorpayAvailable: getRazorpayConfig() !== null,
    ordersEnabled: hasServiceRole(),
    codLimitPaise: COD_LIMIT_PAISE,
  };
}

export type PlaceOrderResult =
  | { ok: true; orderId: string; orderNumber: string; razorpay: null }
  | {
      ok: true;
      orderId: string;
      orderNumber: string;
      razorpay: { keyId: string; orderId: string; amount: number; name: string; prefill: { name: string; email: string; contact: string } };
    }
  | { ok: false; message: string; cartChanged?: boolean };

const ERRORS: [RegExp, string, boolean?][] = [
  [/insufficient_stock/, "Sorry, an item in your cart just sold out. We've updated your cart.", true],
  [/price_changed|totals_mismatch/, "A price in your cart just changed. Please review the new total.", true],
  [/unavailable/, "An item in your cart is no longer available. We've updated your cart.", true],
  [/coupon_used/, "You've already used this coupon."],
  [/coupon_unavailable/, "This coupon can no longer be applied."],
  [/empty_cart/, "Your cart is empty."],
];

export async function placeOrder(input: CheckoutInput): Promise<PlaceOrderResult> {
  const user = await getUser();
  if (!user) return { ok: false, message: "Please sign in to place your order." };
  if (!hasServiceRole()) return { ok: false, message: "Ordering isn't switched on yet. Add SUPABASE_SERVICE_ROLE_KEY to the server settings." };

  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check your details" };
  const c = parsed.data;

  const address = await loadAddress(c.addressId);
  if (!address) return { ok: false, message: "Choose a delivery address." };

  const first = await computeCart(c.lines, c.coupon, user.id, 0);
  const delivery = await deliveryFor(address.pincode, first.priced.some((l) => l.info.isLargeItem));
  if (!delivery.serviceable) return { ok: false, message: `We don't deliver to ${address.pincode} yet.` };
  if (!delivery.dates.includes(c.deliveryDate)) return { ok: false, message: "That delivery date is no longer available. Pick another date." };

  const cart = await computeCart(c.lines, c.coupon, user.id, delivery.shippingPaise);
  const { totals, issues, couponError } = cart.view;
  if (issues.length) return { ok: false, message: "Some items in your cart changed. Please review your cart.", cartChanged: true };
  if (c.coupon && couponError) return { ok: false, message: couponError };
  if (cart.priced.length === 0) return { ok: false, message: "Your cart is empty." };

  if (c.paymentMethod === "cod") {
    if (!delivery.codAvailable) return { ok: false, message: "Cash on delivery isn't available for this pincode." };
    if (totals.totalPaise > COD_LIMIT_PAISE) return { ok: false, message: "Cash on delivery is available for orders up to ₹1,00,000. Please pay online." };
  }
  const rzp = getRazorpayConfig();
  if (c.paymentMethod === "razorpay" && !rzp) return { ok: false, message: "Online payment isn't available right now. Choose cash on delivery." };

  const shippingAddress = {
    fullName: address.full_name,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2,
    landmark: address.landmark,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
  };

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("place_order", {
    p: {
      user_id: user.id,
      payment_method: c.paymentMethod,
      shipping_address: shippingAddress,
      place_of_supply: gstStateCode(address.state) ?? shop.stateCode,
      delivery_date: c.deliveryDate,
      delivery_slot: c.slot,
      notes: c.notes,
      subtotal_paise: totals.subtotalPaise,
      discount_paise: totals.discountPaise,
      shipping_paise: totals.shippingPaise,
      tax_paise: totals.taxPaise,
      total_paise: totals.totalPaise,
      coupon_code: cart.couponCode,
      items: cart.priced.map((l, i) => ({
        variant_id: l.variantId,
        quantity: l.quantity,
        unit_price_paise: l.unitPricePaise,
        discount_paise: cart.discountShares[i] ?? 0,
      })),
    },
  });
  if (error || !data) {
    const match = ERRORS.find(([re]) => re.test(error?.message ?? ""));
    if (match?.[2]) revalidateTag(CATALOG_TAG, { expire: 0 });
    return { ok: false, message: match?.[1] ?? "We couldn't place your order. Please try again.", cartChanged: match?.[2] };
  }
  const order = data as { id: string; order_number: string };
  revalidateTag(CATALOG_TAG, "max"); // stock changed
  revalidatePath("/account");

  if (c.paymentMethod === "cod" || !rzp) return { ok: true, orderId: order.id, orderNumber: order.order_number, razorpay: null };

  try {
    const rzpOrder = await createRazorpayOrder(totals.totalPaise, order.order_number, { order_id: order.id });
    await admin.rpc("set_razorpay_order", { p_order_id: order.id, p_razorpay_order_id: rzpOrder.id });
    const { data: profile } = await admin.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle();
    return {
      ok: true,
      orderId: order.id,
      orderNumber: order.order_number,
      razorpay: {
        keyId: rzp.keyId,
        orderId: rzpOrder.id,
        amount: totals.totalPaise,
        name: shop.name,
        prefill: { name: profile?.full_name ?? address.full_name, email: user.email ?? "", contact: address.phone },
      },
    };
  } catch {
    await admin.rpc("cancel_order", { p_order_id: order.id, p_reason: "Online payment could not be started" });
    return { ok: false, message: "We couldn't start the online payment. Please try again or choose cash on delivery." };
  }
}

/** Browser callback after Razorpay Checkout. The webhook does the same work; both are idempotent. */
export async function verifyPayment(input: unknown): Promise<{ ok: boolean; message?: string }> {
  const user = await getUser();
  const rzp = getRazorpayConfig();
  const parsed = paymentResultSchema.safeParse(input);
  if (!user || !rzp || !parsed.success) return { ok: false, message: "We couldn't verify the payment." };
  const p = parsed.data;
  if (!verifyPaymentSignature(p.razorpay_order_id, p.razorpay_payment_id, p.razorpay_signature, rzp.keySecret)) {
    return { ok: false, message: "We couldn't verify the payment." };
  }
  // Ownership check through RLS.
  const supabase = await createClient();
  const { data: order } = await supabase.from("orders").select("id, razorpay_order_id").eq("id", p.orderId).maybeSingle();
  if (!order || order.razorpay_order_id !== p.razorpay_order_id) return { ok: false, message: "We couldn't verify the payment." };

  const admin = createAdminClient();
  const { data: state } = await admin.rpc("confirm_payment", {
    p_razorpay_order_id: p.razorpay_order_id,
    p_payment_id: p.razorpay_payment_id,
    p_amount: null as unknown as number,
  });
  if (state === "paid_after_cancel") {
    await cancelAndRefund(order.id, "Payment arrived after the order expired");
    return { ok: false, message: "Your payment arrived after the order expired, so we're refunding it in full." };
  }
  revalidatePath(`/account/orders/${order.id}`);
  return { ok: state === "confirmed" || state === "already_paid" };
}
