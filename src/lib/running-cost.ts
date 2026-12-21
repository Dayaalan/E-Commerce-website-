/**
 * Estimated electricity cost. Uses the BEE label's annual kWh when the product has one
 * (scaled by use for ACs, whose label assumes 1,600 hours a year), otherwise rated watts x hours.
 */
import type { ModelKind } from "@/lib/model3d";

/** Typical Tamil Nadu domestic rate above the free units, in paise per kWh. Shoppers can change it. */
export const DEFAULT_RATE_PAISE = 700;
export const AC_LABEL_HOURS_PER_YEAR = 1600;

/** Sensible daily use per kind, to start the calculator with. */
export function defaultHoursPerDay(kind: ModelKind | null): number {
  switch (kind) {
    case "fridge":
    case "purifier":
      return 24;
    case "ac":
      return 8;
    case "tv":
    case "fan":
      return 6;
    case "laptop":
      return 5;
    case "washer":
      return 1;
    case "microwave":
      return 0.5;
    default:
      return 3;
  }
}

/** Fridges run all day: the label value is the whole year, whatever hours are entered. */
const ALWAYS_ON: (ModelKind | null)[] = ["fridge"];

export interface RunningCostInput {
  kind: ModelKind | null;
  annualKwh: number | null;
  powerWatts: number | null;
  hoursPerDay: number;
  ratePaise: number;
}

export interface RunningCost {
  kwhPerYear: number;
  paisePerYear: number;
  paisePerMonth: number;
  basis: "label" | "watts";
}

export function estimateRunningCost({ kind, annualKwh, powerWatts, hoursPerDay, ratePaise }: RunningCostInput): RunningCost | null {
  const hours = Math.min(Math.max(hoursPerDay, 0), 24);
  let kwh: number;
  let basis: RunningCost["basis"];
  if (annualKwh && annualKwh > 0) {
    basis = "label";
    kwh = ALWAYS_ON.includes(kind) ? annualKwh : kind === "ac" ? (annualKwh * hours * 365) / AC_LABEL_HOURS_PER_YEAR : annualKwh;
  } else if (powerWatts && powerWatts > 0) {
    basis = "watts";
    kwh = (powerWatts * hours * 365) / 1000;
  } else {
    return null;
  }
  const kwhPerYear = Math.round(kwh);
  const paisePerYear = Math.round((kwh * Math.max(ratePaise, 0)) / 100) * 100;
  return { kwhPerYear, paisePerYear, paisePerMonth: Math.round(paisePerYear / 12 / 100) * 100, basis };
}

/** Yearly saving of one product over another at the same use, in paise (positive = this one is cheaper to run). */
export function yearlySaving(thisOne: RunningCost, other: RunningCost): number {
  return other.paisePerYear - thisOne.paisePerYear;
}
