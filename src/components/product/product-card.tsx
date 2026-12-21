import Image from "next/image";
import Link from "next/link";
import type { ProductSummary } from "@/lib/catalog/types";
import { Badge } from "@/components/ui/badge";
import { has3dModel } from "@/lib/model3d";
import { Price } from "./price";
import { Rating } from "./rating";
import { StockStatus } from "./stock-status";
import { WishlistButton } from "@/components/shop/wishlist-button";
import { CompareButton } from "@/components/shop/compare-button";
import { Tilt } from "@/components/motion/tilt";

export function ProductCard({ product, priority = false }: { product: ProductSummary; priority?: boolean }) {
  return (
    <Tilt className="h-full">
      <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-surface shadow-card transition-[box-shadow,transform] duration-300 ease-(--ease-out) hover:-translate-y-0.5 hover:shadow-lift">
        <div className="relative aspect-square bg-mist">
          {product.imageUrl ? (
            <Image
              src={product.imageUrl}
              alt={product.imageAlt ?? product.name}
              fill
              sizes="(min-width: 1280px) 300px, (min-width: 768px) 33vw, 50vw"
              className="object-contain p-4 transition-transform duration-500 ease-(--ease-out) group-hover:scale-[1.03]"
              preload={priority}
              loading={priority ? "eager" : "lazy"}
            />
          ) : null}
          <WishlistButton productId={product.id} productName={product.name} className="absolute top-3 right-3 z-10" />
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {product.has360 && has3dModel(product) && <Badge variant="primary">3D</Badge>}
            {product.isDemo && <Badge variant="demo">Demo</Badge>}
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4">
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">{product.brandName}</p>
          <h3 className="line-clamp-2 text-[0.95rem] leading-snug font-semibold text-ink">
            <Link href={`/p/${product.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
              {product.name}
            </Link>
          </h3>
          <Rating value={product.ratingAvg} count={product.ratingCount} />
          <div className="mt-auto space-y-1 pt-1">
            <Price pricePaise={product.pricePaise} mrpPaise={product.mrpPaise} fromPrice={product.variantCount > 1 && product.minPricePaise < product.pricePaise} size="sm" />
            <StockStatus stock={product.totalStock} className="text-xs" />
          </div>
          <CompareButton productId={product.id} categorySlug={product.categorySlug} compact className="self-start text-xs" />
        </div>
      </article>
    </Tilt>
  );
}
