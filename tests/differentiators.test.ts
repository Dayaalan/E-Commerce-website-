import { describe, expect, it } from "vitest";
import { checkFit, clearanceFor } from "@/lib/fit";
import { estimateRunningCost } from "@/lib/running-cost";
import { priceInsight } from "@/lib/price-insight";
import { pickupReadyAt, warrantyStatus } from "@/lib/pickup";

describe("checkFit", () => {
  const fridge = { w: 60, h: 172, d: 68 };
  it("fits with room to spare", () => {
    const r = checkFit(fridge, { w: 75, h: 200, d: 85 }, clearanceFor("fridge"));
    expect(r.verdict).toBe("fits");
    expect(r.lines[0]).toMatchObject({ needed: 65, spare: 10 });
  });
  it("is tight when the clearance is not met", () => {
    expect(checkFit(fridge, { w: 62, h: 200, d: 85 }, clearanceFor("fridge")).verdict).toBe("tight");
  });
  it("is too big when the product itself does not fit", () => {
    expect(checkFit(fridge, { w: 58, h: 200, d: 85 }, clearanceFor("fridge")).verdict).toBe("too_big");
  });
  it("checks the doorway using the two smallest sides", () => {
    expect(checkFit(fridge, { w: 80, h: 200, d: 90 }, clearanceFor("fridge"), { w: 76, h: 200 }).doorway?.fits).toBe(true);
    const sofa = checkFit({ w: 210, h: 84, d: 90 }, { w: 300, h: 250, d: 120 }, clearanceFor("sofa"), { w: 80, h: 200 });
    expect(sofa.doorway).toEqual({ fits: false, needed: 84, available: 80 });
    expect(sofa.verdict).toBe("too_big");
  });
});

describe("estimateRunningCost", () => {
  it("uses the label for fridges whatever the hours", () => {
    const r = estimateRunningCost({ kind: "fridge", annualKwh: 260, powerWatts: 150, hoursPerDay: 5, ratePaise: 700 });
    expect(r).toMatchObject({ kwhPerYear: 260, paisePerYear: 182000, basis: "label" });
  });
  it("scales AC label values by use", () => {
    const r = estimateRunningCost({ kind: "ac", annualKwh: 800, powerWatts: 1400, hoursPerDay: 8, ratePaise: 700 });
    expect(r?.kwhPerYear).toBe(1460);
  });
  it("falls back to watts x hours", () => {
    const r = estimateRunningCost({ kind: "tv", annualKwh: null, powerWatts: 100, hoursPerDay: 6, ratePaise: 700 });
    expect(r).toMatchObject({ kwhPerYear: 219, paisePerYear: 153300, basis: "watts" });
  });
  it("returns null without power data", () => {
    expect(estimateRunningCost({ kind: "sofa", annualKwh: null, powerWatts: null, hoursPerDay: 3, ratePaise: 700 })).toBeNull();
  });
});

describe("priceInsight", () => {
  const now = new Date("2026-12-20T00:00:00Z");
  it("reports the lowest price in the window and when the current price started", () => {
    const r = priceInsight(
      [
        { pricePaise: 5000000, mrpPaise: 6000000, recordedAt: "2026-06-01T00:00:00Z" },
        { pricePaise: 4500000, mrpPaise: 6000000, recordedAt: "2026-10-01T00:00:00Z" },
        { pricePaise: 4999000, mrpPaise: 6000000, recordedAt: "2026-12-01T00:00:00Z" },
      ],
      now,
    );
    expect(r).toMatchObject({ current: 4999000, lowest: 4500000, highest: 5000000, isLowest: false, since: "2026-12-01T00:00:00Z", days: 90, changes: 2 });
  });
  it("handles a single point", () => {
    const r = priceInsight([{ pricePaise: 100, mrpPaise: null, recordedAt: "2026-12-19T00:00:00Z" }], now);
    expect(r).toMatchObject({ isLowest: true, days: 1, changes: 0 });
  });
});

describe("pickup and warranty", () => {
  it("is ready the same day before 6 pm IST", () => {
    const r = pickupReadyAt(new Date("2026-12-20T05:00:00Z")); // 10:30 IST
    expect(r.sameDay).toBe(true);
    expect(r.at.toISOString()).toBe("2026-12-20T07:00:00.000Z"); // 12:30 IST
  });
  it("is ready next morning after the cutoff", () => {
    const r = pickupReadyAt(new Date("2026-12-20T13:00:00Z")); // 18:30 IST
    expect(r).toEqual({ sameDay: false, at: new Date("2026-12-21T05:30:00.000Z") }); // 11:00 IST
  });
  it("tracks warranty", () => {
    const w = warrantyStatus("2026-01-15T00:00:00Z", 12, new Date("2026-12-20T00:00:00Z"));
    expect(w.active).toBe(true);
    expect(w.endsAt?.toISOString()).toBe("2027-01-15T00:00:00.000Z");
    expect(warrantyStatus(null, 12, new Date()).active).toBe(false);
  });
});

import { clampToRoom, freeFloorShare, problems, type PlacedItem } from "@/lib/room";

describe("room planner", () => {
  const room = { w: 400, d: 300 };
  const item = (key: string, x: number, y: number, w = 200, d = 90, rotated = false): PlacedItem => ({ key, productId: key, name: key, w, d, x, y, rotated });
  it("flags overlaps and items outside the room", () => {
    expect([...problems([item("a", 0, 0), item("b", 200, 0)], room)]).toEqual([]);
    expect([...problems([item("a", 0, 0), item("b", 150, 50)], room)].sort()).toEqual(["a", "b"]);
    expect([...problems([item("a", 300, 0)], room)]).toEqual(["a"]);
  });
  it("rotation swaps the footprint", () => {
    expect([...problems([item("a", 350, 0, 200, 40, true)], room)]).toEqual([]);
  });
  it("clamps into the room and reports free floor", () => {
    expect(clampToRoom(item("a", 380, 290), room)).toMatchObject({ x: 200, y: 210 });
    expect(freeFloorShare([item("a", 0, 0)], room)).toBeCloseTo(0.85);
  });
});

import { isBookable, openSlots, slotLabel, visitAt, visitDates, visitSlots } from "@/lib/visits";
import { visitSchema } from "@/lib/validation/visits";
import { serviceRequestSchema } from "@/lib/validation/service";
import { PICKUP_STEPS, trackingIndex, trackingSteps } from "@/lib/order-status";

describe("store visit slots", () => {
  // 2026-12-21 is a Monday; 2026-12-20 a Sunday.
  it("follows weekday and Sunday hours", () => {
    expect(visitSlots("2026-12-21")[0]).toBe("10:00");
    expect(visitSlots("2026-12-21").at(-1)).toBe("20:00");
    expect(visitSlots("2026-12-20")[0]).toBe("11:00");
    expect(visitSlots("2026-12-20").at(-1)).toBe("18:00");
  });
  it("offers 15 days starting today in IST", () => {
    const now = new Date("2026-12-20T20:00:00Z"); // 1:30 am on 21 Dec in IST
    const days = visitDates(now);
    expect(days).toHaveLength(15);
    expect(days[0]).toBe("2026-12-21");
  });
  it("only offers slots at least an hour away", () => {
    const now = new Date("2026-12-21T06:00:00Z"); // 11:30 am IST
    expect(openSlots("2026-12-21", now)[0]).toBe("12:30");
    expect(isBookable("2026-12-21", "12:00", now)).toBe(false);
    expect(isBookable("2026-12-21", "12:30", now)).toBe(true);
    expect(isBookable("2027-02-01", "12:30", now)).toBe(false);
  });
  it("builds IST instants and labels", () => {
    expect(visitAt("2026-12-21", "10:30").toISOString()).toBe("2026-12-21T05:00:00.000Z");
    expect(slotLabel("13:30")).toBe("1:30 pm");
    expect(slotLabel("10:00")).toBe("10:00 am");
  });
});

describe("visit and service schemas", () => {
  const base = { name: "Anu", phone: "98765 43210", date: "2026-12-21", slot: "10:30" };
  it("accepts a normal booking", () => expect(visitSchema.safeParse(base).success).toBe(true));
  it("rejects bad phones and slots", () => {
    expect(visitSchema.safeParse({ ...base, phone: "12345" }).success).toBe(false);
    expect(visitSchema.safeParse({ ...base, slot: "10:15" }).success).toBe(false);
  });
  it("rejects a filled honeypot", () => expect(visitSchema.safeParse({ ...base, website: "spam.example" }).success).toBe(false));
  it("needs a real issue for service", () => {
    const id = "6f1e2d3c-4b5a-4678-9abc-def012345678";
    expect(serviceRequestSchema.safeParse({ orderItemId: id, issue: "noisy" }).success).toBe(false);
    expect(serviceRequestSchema.safeParse({ orderItemId: id, issue: "Cooling has stopped since yesterday" }).success).toBe(true);
  });
});

describe("pickup tracking", () => {
  it("uses pickup steps for store pickup orders", () => {
    expect(trackingSteps("store_pickup")).toBe(PICKUP_STEPS);
    expect(trackingIndex("ready_for_pickup", "store_pickup")).toBe(2);
    expect(trackingIndex("picked_up", "store_pickup")).toBe(3);
    expect(trackingIndex("shipped", "delivery")).toBe(2);
  });
});
