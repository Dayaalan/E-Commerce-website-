import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { renderInvoicePdf, type InvoiceOrder } from "@/lib/invoice";
import { shop } from "@/config/shop";

interface ShippingAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
}

/** GST invoice PDF for the signed-in owner (RLS) once the order is confirmed. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/account/orders/[id]/invoice">) {
  const { id } = await ctx.params;
  const user = await getUser();
  if (!user) return NextResponse.redirect(new URL(`/sign-in?next=/account/orders/${id}`, shop.siteUrl));
  if (!z.uuid().safeParse(id).success) return new NextResponse("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: o } = await supabase
    .from("orders")
    .select(
      "order_number, invoice_number, status, payment_method, place_of_supply, shipping_address, shipping_paise, discount_paise, total_paise, paid_at, created_at, order_items(product_name, variant_name, hsn_code, quantity, unit_price_paise, line_total_paise, discount_paise, gst_rate)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!o || !o.invoice_number || o.status === "cancelled") return new NextResponse("Invoice not available", { status: 404 });

  const a = o.shipping_address as unknown as ShippingAddress;
  const order: InvoiceOrder = {
    invoiceNumber: o.invoice_number,
    orderNumber: o.order_number,
    invoiceDate: o.paid_at ?? o.created_at,
    placeOfSupply: o.place_of_supply ?? shop.stateCode,
    paymentMethod: o.payment_method,
    buyer: {
      name: a.fullName,
      lines: [[a.line1, a.line2].filter(Boolean).join(", "), a.landmark ? `Near ${a.landmark}` : "", `${a.city}, ${a.state} ${a.pincode}`].filter(Boolean),
      phone: a.phone,
      email: user.email,
    },
    items: o.order_items.map((i) => ({
      name: i.variant_name && i.variant_name !== "Standard" ? `${i.product_name} (${i.variant_name})` : i.product_name,
      hsn: i.hsn_code,
      quantity: i.quantity,
      unitPricePaise: Number(i.unit_price_paise),
      lineTotalPaise: Number(i.line_total_paise),
      discountPaise: Number(i.discount_paise),
      gstRate: Number(i.gst_rate),
    })),
    shippingPaise: Number(o.shipping_paise),
    discountPaise: Number(o.discount_paise),
    totalPaise: Number(o.total_paise),
  };
  const pdf = await renderInvoicePdf(
    order,
    { name: shop.name, address: shop.address, gstin: shop.gstin, stateCode: shop.stateCode, phone: shop.phone, email: shop.email },
    { sample: shop.gstin === "33AAAAA0000A1Z5" },
  );
  const filename = `invoice-${o.invoice_number.replace(/[^A-Za-z0-9-]/g, "-")}.pdf`;
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "private, no-store",
    },
  });
}
