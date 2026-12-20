/** Store-visit booking slots, in IST. Mon to Sat 10am to 9pm; Sun 11am to 7pm (matches `shop.hours`). */

export const VISIT_DAYS_AHEAD = 14;
const IST_OFFSET_MS = 5.5 * 3_600_000;

/** Opening hours for a weekday (0 = Sunday), as [open, close) hours. */
export const hoursFor = (weekday: number): [number, number] => (weekday === 0 ? [11, 19] : [10, 21]);

/** Today's date in IST as YYYY-MM-DD. */
export function istToday(now: Date): string {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Bookable dates: today plus the next 14 days. */
export function visitDates(now: Date): string[] {
  const start = new Date(`${istToday(now)}T00:00:00Z`);
  return Array.from({ length: VISIT_DAYS_AHEAD + 1 }, (_, i) => new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10));
}

/** Half-hour slots for a date, ending an hour before closing. */
export function visitSlots(date: string): string[] {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const [open, close] = hoursFor(weekday);
  const slots: string[] = [];
  for (let m = open * 60; m <= (close - 1) * 60; m += 30) slots.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${m % 60 ? "30" : "00"}`);
  return slots;
}

/** The instant a slot starts. */
export const visitAt = (date: string, slot: string) => new Date(`${date}T${slot}:00+05:30`);

/** Slots still bookable on a date: at least an hour from now. */
export function openSlots(date: string, now: Date): string[] {
  const earliest = now.getTime() + 3_600_000;
  return visitSlots(date).filter((s) => visitAt(date, s).getTime() >= earliest);
}

/** Whether a date and slot are a real, future slot within the booking window. */
export function isBookable(date: string, slot: string, now: Date): boolean {
  return visitDates(now).includes(date) && openSlots(date, now).includes(slot);
}

export function slotLabel(slot: string): string {
  const [h, m] = slot.split(":").map(Number) as [number, number];
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}
