"use client";

import { useSyncExternalStore } from "react";
import { BadgeIndianRupee } from "lucide-react";
import { priceInsight, type PricePoint } from "@/lib/price-insight";
import { formatINR } from "@/lib/money";

const noop = () => () => {};
const today = () => Math.floor(Date.now() / 86_400_000) * 86_400_000;
const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/** Honest pricing: the real recorded prices, including when the current one started. */
export function PriceHistory({ points, variantName }: { points: PricePoint[]; variantName?: string }) {
  const now = useSyncExternalStore(noop, today, () => null);
  if (now === null || !points.length) return null;
  const insight = priceInsight(points, new Date(now));
  if (!insight) return null;

  // Step chart of the last 90 days.
  const W = 280;
  const H = 56;
  const start = now - 90 * 86_400_000;
  const prices = points.map((p) => p.pricePaise);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const y = (v: number) => (max === min ? H / 2 : H - 4 - ((v - min) / (max - min)) * (H - 8));
  const x = (t: number) => Math.max(0, ((t - start) / (now - start)) * W);
  let d = "";
  points.forEach((p, i) => {
    const px = x(new Date(p.recordedAt).getTime());
    d += i === 0 ? `M${px},${y(p.pricePaise)}` : `H${px}V${y(p.pricePaise)}`;
  });
  d += `H${W}`;

  return (
    <div className="space-y-3">
      <p className="flex items-start gap-2 text-sm text-ink">
        <BadgeIndianRupee className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          {insight.isLowest ? (
            <strong className="font-semibold">This is the lowest price in the last {insight.days >= 90 ? "90 days" : `${Math.max(insight.days, 1)} days`}.</strong>
          ) : (
            <>
              <strong className="font-semibold">Lowest in 90 days: {formatINR(insight.lowest)}.</strong> Today&apos;s price is {formatINR(insight.current - insight.lowest)} higher.
            </>
          )}{" "}
          <span className="text-muted">Current price since {fmt(insight.since)}{variantName ? ` (${variantName})` : ""}.</span>
        </span>
      </p>
      {insight.changes > 0 && (
        <svg viewBox={`0 0 ${W} ${H}`} className="h-14 w-full max-w-sm" role="img" aria-label={`Price over 90 days, from ${formatINR(min)} to ${formatINR(max)}`}>
          <path d={d} fill="none" className="stroke-primary" strokeWidth={2} strokeLinejoin="round" />
        </svg>
      )}
      <p className="text-xs text-muted">Every change to the price and MRP is recorded automatically, so the discount you see is real.</p>
    </div>
  );
}
