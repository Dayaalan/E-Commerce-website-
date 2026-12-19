import { describe, expect, it } from "vitest";
import { shop, whatsappUrl } from "@/config/shop";
import { policyPages } from "@/config/policies";

describe("shop config", () => {
  it("builds an encoded WhatsApp link", () => {
    const url = whatsappUrl("Is the Voltix 55\" TV in stock?");
    expect(url.startsWith(`https://wa.me/${shop.whatsapp}?text=`)).toBe(true);
    expect(url).toContain("%22");
  });
  it("has a GSTIN-shaped value", () => {
    expect(shop.gstin).toMatch(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/);
  });
  it("has all four policy pages", () => {
    expect(policyPages.map((p) => p.slug).sort()).toEqual(["privacy", "returns", "shipping", "terms"]);
  });
});
