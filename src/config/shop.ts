/**
 * Shop details. Replace the PLACEHOLDER values with the real shop's details.
 * Everything customer-facing (header, footer, WhatsApp links, SEO, invoices) reads from here.
 */
export const shop = {
  name: "Maruthi Electronics",
  shortName: "Maruthi",
  logoSubline: "Electronics", // small caps line under the short name in the logo
  pincode: "621010",
  tagline: "Electronics, appliances and furniture, delivered and installed.",
  logo: { src: "/logo.svg", alt: "Maruthi Electronics logo" }, // PLACEHOLDER artwork
  city: "Thuraiyur",
  state: "Tamil Nadu",
  serviceArea: "Thuraiyur, Musiri and Tiruchirappalli",
  stateCode: "33", // GST state code for Tamil Nadu (not the pincode)
  gstin: "33AAAAA0000A1Z5", // PLACEHOLDER (format-valid dummy)
  phone: "+91 90000 00000", // PLACEHOLDER
  whatsapp: "919000000000", // PLACEHOLDER: digits only, country code first
  email: "hello@example.com", // PLACEHOLDER
  address: "Thuraiyur Main Road, Thuraiyur 621010",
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
