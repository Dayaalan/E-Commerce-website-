import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyPaymentSignature, verifyWebhookSignature } from "@/lib/razorpay-signature";
import { amountInWords, computeInvoice, numberToIndianWords, type InvoiceOrder } from "@/lib/invoice";
import { deliveryDateOptions } from "@/lib/delivery";
import { checkoutSchema, paymentResultSchema } from "@/lib/validation/checkout";
import { canRequestReturn, isCancellable, trackingIndex } from "@/lib/order-status";
import { gstStateCode } from "@/config/gst-states";
import { computeTotals, priceLines } from "@/lib/pricing";
import type { VariantInfo } from "@/lib/catalog/types";

describe("Razorpay signatures", () => {
  const secret = "test_secret";
  it("verifies the checkout signature", () => {
    const sig = createHmac("sha256", secret).update("order_A|pay_B").digest("hex");
    expect(verifyPaymentSignature("order_A", "pay_B", sig, secret)).toBe(true);
    expect(verifyPaymentSignature("order_A", "pay_C", sig, secret)).toBe(false);
    expect(verifyPaymentSignature("order_A", "pay_B", sig, "other")).toBe(false);
    expect(verifyPaymentSignature("order_A", "pay_B", "not-hex", secret)).toBe(false);
    expect(verifyPaymentSignature("order_A", "pay_B", sig.slice(0, 10), secret)).toBe(false);
  });
  it("verifies the webhook signature on the raw body", () => {
    const body = '{"event":"payment.captured"}';
    const sig = createHmac("sha256", "wh").update(body).digest("hex");
    expect(verifyWebhookSignature(body, sig, "wh")).toBe(true);
    expect(verifyWebhookSignature(`${body} `, sig, "wh")).toBe(false);
  });
});

describe("GST invoice", () => {
  const order: InvoiceOrder = {
    invoiceNumber: "ME/2026-27/00001",
    orderNumber: "ME-10001",
    invoiceDate: "2026-12-19T05:00:00Z",
    placeOfSupply: "33",
    paymentMethod: "cod",
    buyer: { name: "A", lines: [], phone: "9", email: null },
    items: [
      { name: "TV", hsn: "8528", quantity: 1, unitPricePaise: 118_00, lineTotalPaise: 118_00, discountPaise: 0, gstRate: 18 },
      { name: "Fan", hsn: "8414", quantity: 2, unitPricePaise: 59_00, lineTotalPaise: 118_00, discountPaise: 11_80, gstRate: 18 },
    ],
    shippingPaise: 0,
    discountPaise: 11_80,
    totalPaise: 224_20,
  };

  it("splits CGST and SGST for intra-state supply and adds up to the total", () => {
    const inv = computeInvoice(order, "33");
    expect(inv.intraState).toBe(true);
    expect(inv.lines[0]).toMatchObject({ taxablePaise: 100_00, cgstPaise: 9_00, sgstPaise: 9_00, igstPaise: 0 });
    expect(inv.totalPaise).toBe(order.totalPaise);
    expect(inv.taxablePaise + inv.cgstPaise + inv.sgstPaise).toBe(order.totalPaise);
  });

  it("uses IGST for inter-state supply and taxes delivery charges", () => {
    const inv = computeInvoice({ ...order, placeOfSupply: "29", shippingPaise: 99_00, totalPaise: order.totalPaise + 99_00 }, "33");
    expect(inv.intraState).toBe(false);
    expect(inv.cgstPaise + inv.sgstPaise).toBe(0);
    expect(inv.lines.at(-1)).toMatchObject({ hsn: "996812", grossPaise: 99_00 });
    expect(inv.taxablePaise + inv.igstPaise).toBe(order.totalPaise + 99_00);
  });

  it("matches the checkout GST figure", () => {
    const v = { variantId: "v", variantCount: 1, pricePaise: 59_00, stock: 5, gstRate: 18, productName: "Fan" } as VariantInfo;
    const { lines } = priceLines([{ variantId: "v", quantity: 2 }], [v]);
    const t = computeTotals(lines, 11_80, 99_00);
    const inv = computeInvoice({ ...order, items: [order.items[1]!], shippingPaise: 99_00, totalPaise: t.totalPaise }, "33");
    expect(inv.cgstPaise + inv.sgstPaise).toBe(t.taxPaise);
  });

  it("writes amounts in Indian words", () => {
    expect(numberToIndianWords(123456)).toBe("One Lakh Twenty Three Thousand Four Hundred Fifty Six");
    expect(numberToIndianWords(10_000_000)).toBe("One Crore");
    expect(numberToIndianWords(19)).toBe("Nineteen");
    expect(amountInWords(2_699_050)).toBe("Rupees Twenty Six Thousand Nine Hundred Ninety and Fifty Paise Only");
  });

  it("maps state names to GST codes", () => {
    expect(gstStateCode("Tamil Nadu")).toBe("33");
    expect(gstStateCode(" karnataka ")).toBe("29");
    expect(gstStateCode("Atlantis")).toBeNull();
  });
});

describe("delivery date options", () => {
  it("starts at the estimate and skips Sundays", () => {
    // Friday 18 Dec 2026, 10:00 IST
    const opts = deliveryDateOptions(new Date("2026-12-18T04:30:00Z"), 1, 4);
    expect(opts).toEqual(["2026-12-19", "2026-12-21", "2026-12-22", "2026-12-23"]);
  });
});

describe("checkout validation", () => {
  const base = {
    lines: [{ variantId: "00000000-0000-4000-8000-00000000000a", quantity: 1 }],
    addressId: "00000000-0000-4000-8000-00000000000b",
    deliveryDate: "2026-12-21",
    slot: "10am to 1pm",
    paymentMethod: "cod",
  };
  it("accepts a valid checkout and rejects bad input", () => {
    expect(checkoutSchema.safeParse(base).success).toBe(true);
    expect(checkoutSchema.safeParse({ ...base, lines: [] }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, slot: "midnight" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, paymentMethod: "upi" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, deliveryDate: "21/12/2026" }).success).toBe(false);
    // Prices from the client are ignored (stripped).
    const parsed = checkoutSchema.parse({ ...base, totalPaise: 1 });
    expect("totalPaise" in parsed).toBe(false);
  });
  it("validates Razorpay callback fields", () => {
    const ok = { orderId: base.addressId, razorpay_order_id: "order_ABC123", razorpay_payment_id: "pay_XYZ", razorpay_signature: "a".repeat(64) };
    expect(paymentResultSchema.safeParse(ok).success).toBe(true);
    expect(paymentResultSchema.safeParse({ ...ok, razorpay_order_id: "order_<script>" }).success).toBe(false);
  });
});

describe("order status rules", () => {
  it("allows cancelling only before dispatch", () => {
    expect(isCancellable("confirmed")).toBe(true);
    expect(isCancellable("packed")).toBe(true);
    expect(isCancellable("shipped")).toBe(false);
    expect(trackingIndex("shipped")).toBe(2);
    expect(trackingIndex("pending_payment")).toBe(-1);
  });
  it("allows returns for 7 days after delivery", () => {
    const now = new Date("2026-12-19T00:00:00Z");
    expect(canRequestReturn("delivered", "2026-12-15T00:00:00Z", now)).toBe(true);
    expect(canRequestReturn("delivered", "2026-12-10T00:00:00Z", now)).toBe(false);
    expect(canRequestReturn("shipped", "2026-12-18T00:00:00Z", now)).toBe(false);
  });
});
