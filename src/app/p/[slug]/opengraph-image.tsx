import { ImageResponse } from "next/og";
import { shop } from "@/config/shop";
import { getProduct, getProductSlugs } from "@/lib/catalog";
import { formatINR } from "@/lib/money";
import { OG, OG_SIZE, ogFonts } from "@/lib/seo/og";

export const alt = "Product photo, name and price";
export const size = OG_SIZE;
export const contentType = "image/png";

export async function generateStaticParams() {
  return (await getProductSlugs()).map((slug) => ({ slug }));
}

/** Share card for a product: name, brand, price and saving. Product art is SVG, which share previews don't show, so the card is text. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const product = await getProduct((await params).slug);
  const v = product?.variants[0];
  const mrp = v?.mrpPaise ?? 0;
  const off = v && mrp > v.pricePaise ? Math.round(((mrp - v.pricePaise) / mrp) * 100) : 0;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "white", fontFamily: "Jakarta, JakartaExt" }}>
        <span style={{ fontSize: 28, fontWeight: 700, color: OG.blue }}>{product ? `${product.brandName} · ${product.categoryName}` : shop.name}</span>
        <span style={{ fontSize: 64, fontWeight: 800, color: OG.ink, lineHeight: 1.1, maxWidth: 1050 }}>{product?.name ?? shop.tagline}</span>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          {v ? (
            <div style={{ display: "flex", alignItems: "baseline", gap: 20 }}>
              <span style={{ fontSize: 76, fontWeight: 800, color: OG.ink }}>{formatINR(v.pricePaise)}</span>
              {off > 0 && <span style={{ fontSize: 32, fontWeight: 700, color: OG.deep, background: OG.mist, padding: "6px 16px", borderRadius: 12 }}>{off}% off MRP</span>}
            </div>
          ) : (
            <span />
          )}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <span style={{ fontSize: 30, fontWeight: 800, color: OG.ink }}>{shop.name}</span>
            <span style={{ fontSize: 22, fontWeight: 500, color: OG.grey }}>GST included · {shop.city}</span>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
