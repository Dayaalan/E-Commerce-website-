import type { MetadataRoute } from "next";
import { shop } from "@/config/shop";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/cart", "/checkout", "/wishlist", "/compare", "/sign-in", "/search", "/api/", "/auth/"] },
    sitemap: new URL("/sitemap.xml", shop.siteUrl).toString(),
    host: shop.siteUrl,
  };
}
