"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export function QuantityStepper({ value, max, onChange, label, disabled, className }: { value: number; max: number; onChange: (n: number) => void; label: string; disabled?: boolean; className?: string }) {
  const btn = "inline-flex size-10 items-center justify-center text-ink transition-colors hover:bg-mist disabled:opacity-40 disabled:hover:bg-transparent";
  return (
    <div role="group" aria-label={`Quantity for ${label}`} className={cn("inline-flex items-center rounded-lg border border-border-strong", className)}>
      <button type="button" className={cn(btn, "rounded-l-lg")} onClick={() => onChange(value - 1)} disabled={disabled || value <= 1} aria-label="Decrease quantity">
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <output className="tabular w-9 text-center text-sm font-semibold" aria-live="polite">{value}</output>
      <button type="button" className={cn(btn, "rounded-r-lg")} onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label="Increase quantity">
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
