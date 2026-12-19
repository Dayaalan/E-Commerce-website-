import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getWebhookSecret } from "@/lib/razorpay";
import { verifyWebhookSignature } from "@/lib/razorpay-signature";
import { cancelAndRefund } from "@/lib/orders";

interface PaymentEntity {
  id: string;
  order_id: string | null;
  amount: number;
}
interface WebhookBody {
  event: string;
  payload?: { payment?: { entity?: PaymentEntity } };
}

/**
 * Razorpay webhook. Verifies the signature on the raw body, records each event id once
 * (payment_events primary key) and confirms payments through the idempotent confirm_payment().
 */
export async function POST(req: NextRequest) {
  const secret = getWebhookSecret();
  if (!secret) return NextResponse.json({ error: "not configured" }, { status: 503 });

  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(raw, signature, secret)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  const payment = body.payload?.payment?.entity;
  const eventId = req.headers.get("x-razorpay-event-id") ?? `${body.event}:${payment?.id ?? "none"}`;

  const admin = createAdminClient();
  const { error: claimError } = await admin.from("payment_events").insert({
    event_id: eventId.slice(0, 200),
    event_type: body.event,
    razorpay_order_id: payment?.order_id ?? null,
    payload: body as unknown as never,
  });
  if (claimError) {
    // 23505 = already processed: acknowledge so Razorpay stops retrying.
    if (claimError.code === "23505") return NextResponse.json({ ok: true, duplicate: true });
    return NextResponse.json({ error: "storage" }, { status: 500 });
  }

  try {
    if ((body.event === "payment.captured" || body.event === "order.paid") && payment?.order_id) {
      const { data: state, error } = await admin.rpc("confirm_payment", {
        p_razorpay_order_id: payment.order_id,
        p_payment_id: payment.id,
        p_amount: payment.amount,
      });
      if (error) throw error;
      if (state === "paid_after_cancel") {
        const { data: order } = await admin.from("orders").select("id").eq("razorpay_order_id", payment.order_id).single();
        if (order) await cancelAndRefund(order.id, "Payment arrived after the order expired");
      }
    }
    // payment.failed: nothing to do. The unpaid order releases its stock after 30 minutes.
    return NextResponse.json({ ok: true });
  } catch {
    // Release the claim so Razorpay's retry is processed.
    await admin.from("payment_events").delete().eq("event_id", eventId.slice(0, 200));
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}
