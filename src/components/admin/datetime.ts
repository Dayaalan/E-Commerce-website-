/** ISO timestamp -> value for <input type="datetime-local"> in IST. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 5.5 * 3600 * 1000);
  return d.toISOString().slice(0, 16);
}
/** datetime-local value (IST wall clock) -> ISO with +05:30 offset. */
export const fromLocalInput = (v: string) => (v ? `${v}:00+05:30` : "");
