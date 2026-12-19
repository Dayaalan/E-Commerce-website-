import { describe, expect, it } from "vitest";
import { formatINR, honestSaving, rupeesToPaise, splitInclusiveGst } from "@/lib/money";

describe("formatINR", () => {
  it("formats paise as Indian rupees with lakh grouping", () => {
    expect(formatINR(12345600)).toBe("₹1,23,456");
  });
  it("formats precisely for invoices", () => {
    expect(formatINR(199999, { precise: true })).toBe("₹1,999.99");
  });
  it("rejects non-integer paise", () => {
    expect(() => formatINR(10.5)).toThrow(TypeError);
  });
});

describe("rupeesToPaise", () => {
  it("rounds float rupees to integer paise", () => {
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(rupeesToPaise(0.1 + 0.2)).toBe(30);
  });
});

describe("splitInclusiveGst", () => {
  it("splits an 18% inclusive price", () => {
    const { taxable, tax } = splitInclusiveGst(11800, 18);
    expect(taxable).toBe(10000);
    expect(tax).toBe(1800);
  });
  it("always sums back to the inclusive amount", () => {
    for (const amount of [1, 99, 4299900, 1649000]) {
      const { taxable, tax } = splitInclusiveGst(amount, 18);
      expect(taxable + tax).toBe(amount);
    }
  });
});

describe("honestSaving", () => {
  it("returns null without a genuine higher MRP", () => {
    expect(honestSaving(1000, null)).toBeNull();
    expect(honestSaving(1000, 1000)).toBeNull();
    expect(honestSaving(1000, 900)).toBeNull();
  });
  it("floors the percentage so we never overstate a discount", () => {
    expect(honestSaving(2699000, 3299000)).toEqual({ amount: 600000, percent: 18 });
  });
});
