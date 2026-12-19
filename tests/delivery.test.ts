import { describe, expect, it } from "vitest";
import { estimateDeliveryDate, formatDeliveryDate, istDate } from "@/lib/delivery";

// 2026-12-19 is a Saturday.
const at = (iso: string) => new Date(iso);

describe("delivery estimates (IST)", () => {
  it("uses the IST calendar date", () => {
    expect(istDate(at("2026-12-18T20:00:00Z"))).toBe("2026-12-19"); // 01:30 IST Saturday
  });
  it("adds business days and skips Sunday", () => {
    // Saturday 10:00 IST + 1 day -> Monday (Sunday skipped)
    expect(estimateDeliveryDate(at("2026-12-19T04:30:00Z"), 1)).toBe("2026-12-21");
    // Friday 10:00 IST + 2 days -> Monday
    expect(estimateDeliveryDate(at("2026-12-18T04:30:00Z"), 2)).toBe("2026-12-21");
  });
  it("pushes orders after the 6pm IST cut-off by a day", () => {
    // Thursday 19:00 IST + 1 -> Saturday
    expect(estimateDeliveryDate(at("2026-12-17T13:30:00Z"), 1)).toBe("2026-12-19");
  });
  it("formats dates for humans", () => {
    expect(formatDeliveryDate("2026-12-21")).toBe("Mon, 21 Dec");
  });
});
