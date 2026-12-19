import "server-only";

const API = "https://api.razorpay.com/v1";

export function getRazorpayConfig() {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret || keyId.includes("xxxx")) return null;
  return { keyId, keySecret };
}

export const isRazorpayConfigured = () => getRazorpayConfig() !== null;

export function getWebhookSecret(): string | null {
  const s = process.env.RAZORPAY_WEBHOOK_SECRET;
  return s && !s.startsWith("your-") ? s : null;
}

async function call<T>(path: string, body: unknown): Promise<T> {
  const cfg = getRazorpayConfig();
  if (!cfg) throw new Error("Razorpay is not configured");
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Basic ${Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString("base64")}`,
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Razorpay ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

/** Creates a Razorpay order for the exact server-computed total (paise). */
export function createRazorpayOrder(amountPaise: number, receipt: string, notes: Record<string, string>) {
  return call<{ id: string; amount: number; currency: string }>("/orders", {
    amount: amountPaise,
    currency: "INR",
    receipt: receipt.slice(0, 40),
    notes,
  });
}

export function refundPayment(paymentId: string, amountPaise: number) {
  return call<{ id: string; status: string }>(`/payments/${encodeURIComponent(paymentId)}/refund`, { amount: amountPaise });
}
