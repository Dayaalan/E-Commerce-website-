/** Delivery date estimates in India Standard Time. Pure functions, unit tested. */

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
export const ORDER_CUTOFF_HOUR_IST = 18;

/** Returns the calendar date (YYYY-MM-DD) in IST for a given instant. */
export function istDate(now: Date): string {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Adds business days (Mon to Sat; we do not deliver on Sundays) to the IST date of `now`.
 * Orders after the daily cut-off start counting from the next day.
 */
export function estimateDeliveryDate(now: Date, businessDays: number): string {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const day = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()));
  let remaining = Math.max(0, businessDays) + (ist.getUTCHours() >= ORDER_CUTOFF_HOUR_IST ? 1 : 0);
  if (remaining === 0 && day.getUTCDay() === 0) remaining = 1; // same-day not possible on Sunday
  while (remaining > 0) {
    day.setUTCDate(day.getUTCDate() + 1);
    if (day.getUTCDay() !== 0) remaining--;
  }
  return day.toISOString().slice(0, 10);
}

/** "Tue, 22 Dec" for an ISO date string. */
export function formatDeliveryDate(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(d);
}

export const DELIVERY_SLOTS = ["10am to 1pm", "1pm to 5pm", "5pm to 8pm"] as const;
export type DeliverySlot = (typeof DELIVERY_SLOTS)[number];

/** The earliest delivery date and the next business days after it (Mon to Sat). */
export function deliveryDateOptions(now: Date, businessDays: number, count = 4): string[] {
  const first = estimateDeliveryDate(now, businessDays);
  const out = [first];
  const d = new Date(`${first}T00:00:00Z`);
  while (out.length < count) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() !== 0) out.push(d.toISOString().slice(0, 10));
  }
  return out;
}
