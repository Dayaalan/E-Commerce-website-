"use client";

import { useState } from "react";
import { formatINR } from "@/lib/money";
import { formatDeliveryDate } from "@/lib/delivery";

export interface SalesPoint {
  day: string;
  revenue: number;
  orders: number;
}

/** Daily sales bars (one series). Hover or focus a bar for the exact figures; a table follows for screen readers. */
export function SalesChart({ series }: { series: SalesPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...series.map((s) => s.revenue));
  const W = 640;
  const H = 180;
  const gap = 2;
  const barW = Math.max(2, W / series.length - gap);
  const ticks = [...new Set([0, 0.5, 1].map((t) => Math.round(max * t)))];
  const active = hover === null ? null : series[hover];

  return (
    <figure className="relative">
      <div className="mb-2 h-10 text-sm" aria-hidden="true">
        {active ? (
          <p>
            <span className="font-semibold tabular">{formatINR(active.revenue)}</span>{" "}
            <span className="text-muted">
              · {active.orders} order{active.orders === 1 ? "" : "s"} · {formatDeliveryDate(active.day)}
            </span>
          </p>
        ) : (
          <p className="text-muted">Hover a bar for the day&apos;s sales.</p>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H + 20}`} className="w-full" role="img" aria-label="Daily sales" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => {
          const y = H - (t / max) * H;
          return (
            <g key={t}>
              <line x1={0} x2={W} y1={y} y2={y} className="stroke-border" strokeWidth={1} />
              <text x={W} y={y - 4} textAnchor="end" className="fill-muted text-[10px]">
                {t === 0 ? "₹0" : formatINR(t).replace(/\.00$/, "")}
              </text>
            </g>
          );
        })}
        {series.map((s, i) => {
          const h = (s.revenue / max) * H;
          const x = i * (barW + gap);
          return (
            <g key={s.day}>
              {/* Hit target covers the full column. */}
              <rect
                x={x}
                y={0}
                width={barW + gap}
                height={H}
                fill="transparent"
                tabIndex={0}
                aria-label={`${formatDeliveryDate(s.day)}: ${formatINR(s.revenue)}, ${s.orders} orders`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="outline-none"
              />
              {h > 0 && (
                <path
                  d={`M${x},${H} v${-Math.max(h - 4, 0)} q0,-4 4,-4 h${barW - 8} q4,0 4,4 v${Math.max(h - 4, 0)} z`}
                  className={hover === i ? "fill-primary-deep" : "fill-primary"}
                  pointerEvents="none"
                />
              )}
              {(i === 0 || i === series.length - 1) && (
                <text x={i === 0 ? x : x + barW} y={H + 14} textAnchor={i === 0 ? "start" : "end"} className="fill-muted text-[10px]">
                  {formatDeliveryDate(s.day)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted">Show as table</summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr className="text-muted">
              <th className="py-1 font-medium">Day</th>
              <th className="py-1 text-right font-medium">Orders</th>
              <th className="py-1 text-right font-medium">Sales</th>
            </tr>
          </thead>
          <tbody>
            {series.map((s) => (
              <tr key={s.day} className="border-t border-border">
                <td className="py-1">{formatDeliveryDate(s.day)}</td>
                <td className="py-1 text-right tabular">{s.orders}</td>
                <td className="py-1 text-right tabular">{formatINR(s.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
