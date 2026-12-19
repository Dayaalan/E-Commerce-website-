/** All money is integer paise. These helpers are the only place we format or convert. */

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrPrecise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function assertPaise(value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new TypeError(`Expected integer paise, received ${value}`);
  }
}

/** ₹1,23,456 (rounded to rupees). Use `precise` for invoices. */
export function formatINR(paise: number, opts: { precise?: boolean } = {}): string {
  assertPaise(paise);
  const rupees = paise / 100;
  return opts.precise ? inrPrecise.format(rupees) : inr.format(Math.round(rupees));
}

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

/**
 * Splits a GST-inclusive amount into taxable value and tax, in paise.
 * Rate is a percentage (e.g. 18).
 */
export function splitInclusiveGst(inclusivePaise: number, ratePercent: number) {
  assertPaise(inclusivePaise);
  const taxable = Math.round((inclusivePaise * 100) / (100 + ratePercent));
  return { taxable, tax: inclusivePaise - taxable };
}

/** Real saving vs a genuine MRP. Returns null when there is no honest discount to show. */
export function honestSaving(pricePaise: number, mrpPaise: number | null | undefined) {
  if (!mrpPaise || mrpPaise <= pricePaise) return null;
  const amount = mrpPaise - pricePaise;
  const percent = Math.floor((amount / mrpPaise) * 100);
  return percent >= 1 ? { amount, percent } : null;
}
