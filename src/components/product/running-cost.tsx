"use client";

import { useId, useState } from "react";
import { Zap } from "lucide-react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { DEFAULT_RATE_PAISE, defaultHoursPerDay, estimateRunningCost } from "@/lib/running-cost";
import type { ModelKind } from "@/lib/model3d";
import { formatINR } from "@/lib/money";

/** Electricity cost estimate with the shopper's own hours and tariff. */
export function RunningCost({ kind, annualKwh, powerWatts, stars }: { kind: ModelKind | null; annualKwh: number | null; powerWatts: number | null; stars: number | null }) {
  const id = useId();
  const alwaysOn = kind === "fridge";
  const [hours, setHours] = useState(String(defaultHoursPerDay(kind)));
  const [rate, setRate] = useState(String(DEFAULT_RATE_PAISE / 100));
  const h = Number(hours);
  const r = Number(rate);
  const cost = estimateRunningCost({ kind, annualKwh, powerWatts, hoursPerDay: Number.isFinite(h) ? h : 0, ratePaise: Number.isFinite(r) ? Math.round(r * 100) : 0 });
  if (!estimateRunningCost({ kind, annualKwh, powerWatts, hoursPerDay: 1, ratePaise: 100 })) return null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {!alwaysOn && (
          <Field id={`${id}-h`} label="Hours a day">
            <Input type="number" min={0} max={24} step={0.5} value={hours} onChange={(e) => setHours(e.target.value)} />
          </Field>
        )}
        <Field id={`${id}-r`} label="Your rate (₹ per unit)" hint="See your EB bill">
          <Input type="number" min={0} max={30} step={0.1} value={rate} onChange={(e) => setRate(e.target.value)} />
        </Field>
      </div>
      <div aria-live="polite" className="rounded-xl bg-mist p-4">
        {cost ? (
          <>
            <p className="flex items-baseline gap-2">
              <Zap className="size-5 self-center text-primary" aria-hidden="true" />
              <span className="text-2xl font-bold tabular">{formatINR(cost.paisePerMonth)}</span>
              <span className="text-sm text-muted">a month, about {formatINR(cost.paisePerYear)} a year</span>
            </p>
            <p className="mt-1 text-xs text-muted">
              {cost.kwhPerYear} units a year,{" "}
              {cost.basis === "label" ? `from the ${stars ? `${stars}-star ` : ""}BEE label${alwaysOn ? " (runs all day)" : ""}` : `from the rated ${powerWatts} W`}. An estimate: real use varies.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted">Enter your hours and rate.</p>
        )}
      </div>
    </div>
  );
}
