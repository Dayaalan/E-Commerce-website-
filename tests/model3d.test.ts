import { describe, expect, it } from "vitest";
import { formatSizeCm, has3dModel, modelKindFor, modelSize } from "@/lib/model3d";

describe("modelKindFor", () => {
  it("maps categories to models", () => {
    expect(modelKindFor("televisions", "Voltix 55 QLED")).toBe("tv");
    expect(modelKindFor("refrigerators", "Frostline Duo 340L")).toBe("fridge");
    expect(modelKindFor("sofas", "Oslo 3 seater")).toBe("sofa");
    expect(modelKindFor("office-furniture", "ErgoPro chair")).toBe("chair");
    expect(modelKindFor("office-furniture", "Study desk 120")).toBe("desk");
    expect(modelKindFor("fans-and-coolers", "Desert cooler 70L")).toBe("purifier");
  });
  it("skips products a box model would misrepresent", () => {
    expect(modelKindFor("audio", "Wireless headphones")).toBeNull();
    expect(modelKindFor("kitchen-appliances", "Mixer grinder 750W")).toBeNull();
    expect(modelKindFor("beds-and-mattresses", "Ortho mattress queen")).toBeNull();
    expect(modelKindFor("unknown", "Thing")).toBeNull();
  });
});

describe("modelSize", () => {
  it("converts cm to metres", () => {
    expect(modelSize({ widthCm: 122.8, heightCm: 77.4, depthCm: 25 })).toEqual({ w: 1.228, h: 0.774, d: 0.25 });
  });
  it("needs width and height, and estimates a missing depth", () => {
    expect(modelSize({ widthCm: null, heightCm: 50, depthCm: 10 })).toBeNull();
    expect(modelSize({ widthCm: 100, heightCm: 0, depthCm: 10 })).toBeNull();
    expect(modelSize({ widthCm: 100, heightCm: 50, depthCm: null })?.d).toBeCloseTo(0.15);
  });
  it("clamps absurd values", () => {
    expect(modelSize({ widthCm: 9000, heightCm: 0.1, depthCm: 5 })).toEqual({ w: 4, h: 0.01, d: 0.05 });
  });
});

describe("has3dModel / formatSizeCm", () => {
  it("needs both a model and a size", () => {
    expect(has3dModel({ categorySlug: "televisions", name: "TV", widthCm: 100, heightCm: 60, depthCm: 8 })).toBe(true);
    expect(has3dModel({ categorySlug: "televisions", name: "TV", widthCm: null, heightCm: 60, depthCm: 8 })).toBe(false);
    expect(has3dModel({ categorySlug: "audio", name: "Headphones", widthCm: 18, heightCm: 20, depthCm: 8 })).toBe(false);
  });
  it("formats W x H x D", () => {
    expect(formatSizeCm({ w: 1.228, h: 0.774, d: 0.25 })).toBe("122.8 × 77.4 × 25 cm");
  });
});
