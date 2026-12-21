import { shop } from "@/config/shop";

/** schema.org LocalBusiness for the showroom (home page and /stores). */
export function localBusinessJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ElectronicsStore",
    name: shop.name,
    url: shop.siteUrl,
    logo: new URL(shop.logo.src, shop.siteUrl).toString(),
    image: new URL("/opengraph-image", shop.siteUrl).toString(),
    telephone: shop.phone,
    priceRange: "₹₹",
    currenciesAccepted: "INR",
    paymentAccepted: "Cash, UPI, Credit Card, Debit Card",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Thuraiyur Main Road",
      addressLocality: shop.city,
      addressRegion: shop.state,
      postalCode: shop.pincode,
      addressCountry: "IN",
    },
    geo: { "@type": "GeoCoordinates", latitude: 11.1456, longitude: 78.5987 },
    areaServed: shop.serviceArea,
    openingHoursSpecification: [
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], opens: "10:00", closes: "21:00" },
      { "@type": "OpeningHoursSpecification", dayOfWeek: "Sunday", opens: "11:00", closes: "19:00" },
    ],
  };
}
