import { ImageResponse } from "next/og";
import { shop } from "@/config/shop";
import { OG, OG_SIZE, ogFonts } from "@/lib/seo/og";

export const alt = `${shop.name}, ${shop.city}`;
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: OG.mist, fontFamily: "Jakarta, JakartaExt" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 72, height: 72, borderRadius: 18, background: OG.deep, color: "white", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 44, fontWeight: 800 }}>
            M
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 36, fontWeight: 800, color: OG.ink }}>{shop.shortName}</span>
            <span style={{ fontSize: 18, fontWeight: 700, letterSpacing: 6, color: OG.grey, textTransform: "uppercase" }}>{shop.logoSubline}</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <span style={{ fontSize: 68, fontWeight: 800, color: OG.ink, lineHeight: 1.1, maxWidth: 950 }}>{shop.tagline}</span>
          <span style={{ fontSize: 30, fontWeight: 500, color: OG.grey }}>
            {shop.address} · Free delivery across {shop.serviceArea}
          </span>
        </div>
        <div style={{ display: "flex", height: 10, width: 240, borderRadius: 5, background: OG.blue }} />
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
