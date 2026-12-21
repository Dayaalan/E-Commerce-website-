import type { MetadataRoute } from "next";
import { shop } from "@/config/shop";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: shop.name,
    short_name: shop.shortName,
    description: shop.tagline,
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#1E3A8A",
    lang: "en-IN",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
