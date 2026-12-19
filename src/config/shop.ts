/**
 * Shop details. Replace the PLACEHOLDER values with the real shop's details.
 * Everything customer-facing (header, footer, WhatsApp links, SEO, invoices) reads from here.
 */
export const shop = {
  name: "Meridian Home & Electronics", // PLACEHOLDER
  shortName: "Meridian", // PLACEHOLDER
  tagline: "Electronics, appliances and furniture, delivered and installed.",
  logo: { src: "/logo.svg", alt: "Meridian Home & Electronics logo" }, // PLACEHOLDER
  city: "Chennai", // PLACEHOLDER
  state: "Tamil Nadu", // PLACEHOLDER
  stateCode: "33", // GST state code for Tamil Nadu. PLACEHOLDER
  gstin: "33AAAAA0000A1Z5", // PLACEHOLDER (format-valid dummy)
  phone: "+91 90000 00000", // PLACEHOLDER
  whatsapp: "919000000000", // PLACEHOLDER: digits only, country code first
  email: "hello@example.com", // PLACEHOLDER
  address: "12 Example Road, T. Nagar, Chennai 600017", // PLACEHOLDER
  hours: "Mon to Sat, 10am to 9pm; Sun, 11am to 7pm",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  currency: "INR",
  locale: "en-IN",
} as const;

export type Shop = typeof shop;

/** Builds a WhatsApp click-to-chat URL with a pre-filled message. */
export function whatsappUrl(message: string): string {
  return `https://wa.me/${shop.whatsapp}?text=${encodeURIComponent(message)}`;
}
