/** Same-day store pickup timing, in IST. */

export const PICKUP_CUTOFF_HOUR = 18; // Orders before 6 pm are ready the same day.
export const PICKUP_PREP_HOURS = 2;
export const PICKUP_NEXT_DAY_HOUR = 11;

const IST_OFFSET_MS = 5.5 * 3_600_000;

/** When an order placed at `now` will be ready to collect. */
export function pickupReadyAt(now: Date): { at: Date; sameDay: boolean } {
  const ist = new Date(now.getTime() + IST_OFFSET_MS); // Wall clock in IST, read with UTC getters.
  const hour = ist.getUTCHours() + ist.getUTCMinutes() / 60;
  if (hour < PICKUP_CUTOFF_HOUR) {
    const opens = 10;
    const ready = Math.max(hour, opens) + PICKUP_PREP_HOURS;
    const at = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) + Math.ceil(ready * 2) * 1_800_000 - IST_OFFSET_MS);
    return { at, sameDay: true };
  }
  const at = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + 1, PICKUP_NEXT_DAY_HOUR) - IST_OFFSET_MS);
  return { at, sameDay: false };
}

/** Warranty end date and whether it is still running. */
export function warrantyStatus(deliveredAt: string | null, months: number, now: Date): { endsAt: Date | null; active: boolean; daysLeft: number } {
  if (!deliveredAt || months <= 0) return { endsAt: null, active: false, daysLeft: 0 };
  const start = new Date(deliveredAt);
  const endsAt = new Date(start);
  endsAt.setUTCMonth(endsAt.getUTCMonth() + months);
  const daysLeft = Math.ceil((endsAt.getTime() - now.getTime()) / 86_400_000);
  return { endsAt, active: daysLeft > 0, daysLeft: Math.max(0, daysLeft) };
}
