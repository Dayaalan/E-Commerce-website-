/** Honest pricing: what the price history actually shows. Money in paise. */

export interface PricePoint {
  pricePaise: number;
  mrpPaise: number | null;
  recordedAt: string;
}

export interface PriceInsight {
  current: number;
  lowest: number;
  highest: number;
  /** Days of history we have (capped at the window). */
  days: number;
  /** When the current price started. */
  since: string;
  isLowest: boolean;
  /** Price changes inside the window. */
  changes: number;
}

const DAY = 86_400_000;

export function priceInsight(points: PricePoint[], now: Date, windowDays = 90): PriceInsight | null {
  if (!points.length) return null;
  const sorted = [...points].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  const start = now.getTime() - windowDays * DAY;
  // The price in force at the window start is the last point before it.
  const before = sorted.filter((p) => new Date(p.recordedAt).getTime() <= start).at(-1);
  const inside = sorted.filter((p) => new Date(p.recordedAt).getTime() > start);
  const window = before ? [before, ...inside] : inside;
  const prices = window.map((p) => p.pricePaise);
  const current = sorted.at(-1)!;
  // The current price started at the last point whose price differs from its predecessor.
  let sinceIdx = sorted.length - 1;
  while (sinceIdx > 0 && sorted[sinceIdx - 1].pricePaise === current.pricePaise) sinceIdx--;
  const first = new Date(sorted[0].recordedAt).getTime();
  const changes = window.reduce((n, p, i) => (i > 0 && p.pricePaise !== window[i - 1].pricePaise ? n + 1 : n), 0);
  const lowest = Math.min(...prices);
  return {
    current: current.pricePaise,
    lowest,
    highest: Math.max(...prices),
    days: Math.min(windowDays, Math.max(0, Math.floor((now.getTime() - first) / DAY))),
    since: sorted[sinceIdx].recordedAt,
    isLowest: current.pricePaise <= lowest,
    changes,
  };
}
