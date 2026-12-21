import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check, Info } from "lucide-react";
import { getProduct, getProductSlugs, getRelatedProducts, getReviews, getPriceHistory } from "@/lib/catalog";
import { Reviews } from "@/components/product/reviews";
import { getDepartment } from "@/config/categories";
import { shop } from "@/config/shop";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { Gallery } from "@/components/product/gallery";
import { modelKindFor, modelSize } from "@/lib/model3d";
import { FitChecker } from "@/components/product/fit-checker";
import { RunningCost } from "@/components/product/running-cost";
import { PriceHistory } from "@/components/product/price-history";
import { estimateRunningCost } from "@/lib/running-cost";
import { BuyBox } from "@/components/product/buy-box";
import { isPlannable } from "@/lib/room";
import { SpecTable } from "@/components/product/spec-table";
import { Rating } from "@/components/product/rating";
import { ProductGrid } from "@/components/product/product-grid";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { RecentlyViewed, RecordView } from "@/components/shop/recently-viewed";

// Pages read params before streaming; navigations may block briefly (statically generated for known slugs).
export const instant = false;

export async function generateStaticParams() {
  const slugs = await getProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return {};
  return {
    title: product.name,
    description: product.summary,
    alternates: { canonical: `/p/${product.slug}` },
    // Share image comes from ./opengraph-image.tsx (product art is SVG, which share previews ignore).
    openGraph: { title: product.name, description: product.summary, type: "website" },
  };
}

export default async function ProductPage({ params }: PageProps<"/p/[slug]">) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  const [related, reviews, history] = await Promise.all([getRelatedProducts(product), getReviews(product.id), getPriceHistory(product.variants.map((v) => v.id))]);
  const department = getDepartment(product.department)!;
  const prices = product.variants.map((v) => v.pricePaise / 100);
  const inStock = product.variants.some((v) => v.stock > 0);
  const kind = modelKindFor(product.categorySlug, product.name);
  const size = modelSize(product);
  const model = kind && size ? { kind, size } : null;
  const sizeCm = product.widthCm && product.heightCm && product.depthCm ? { w: product.widthCm, h: product.heightCm, d: product.depthCm } : null;
  const usesPower = estimateRunningCost({ kind, annualKwh: product.annualKwh, powerWatts: product.powerWatts, hoursPerDay: 1, ratePaise: 100 }) !== null;
  const firstVariant = product.variants[0]!;
  const tools = [
    sizeCm && { id: "fit", title: "Will it fit?", body: <FitChecker size={sizeCm} kind={kind} /> },
    usesPower && { id: "running-cost", title: "Running cost", body: <RunningCost kind={kind} annualKwh={product.annualKwh} powerWatts={product.powerWatts} stars={product.energyStars} /> },
    (history[firstVariant.id]?.length ?? 0) > 0 && {
      id: "price-history",
      title: "Price history",
      body: <PriceHistory points={history[firstVariant.id]!} variantName={product.variants.length > 1 ? firstVariant.name : undefined} />,
    },
  ].filter((t): t is { id: string; title: string; body: React.ReactElement } => Boolean(t));

  return (
    <div className="container-page py-8 sm:py-10">
      <Breadcrumbs
        items={[
          { label: department.name, href: `/d/${department.id}` },
          { label: product.categoryName, href: `/c/${product.categorySlug}` },
          { label: product.name },
        ]}
      />

      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-14">
        <Gallery images={product.images} name={product.name} model={model} />
        <div>
          <p className="text-sm font-semibold tracking-wide text-primary uppercase">{product.brandName}</p>
          <h1 className="mt-1 text-2xl leading-tight font-bold sm:text-3xl">{product.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Rating value={product.ratingAvg} count={product.ratingCount} />
            {model && <Badge variant="primary">3D view available</Badge>}
          </div>
          {product.isDemo && (
            <p className="mt-4 flex items-start gap-2 rounded-lg bg-mist p-3 text-sm text-muted">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Demo product: the brand, price and specifications are sample data for this preview.
            </p>
          )}
          <p className="mt-4 leading-7 text-ink/85">{product.summary}</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {product.highlights.map((h) => (
              <li key={h} className="flex items-start gap-2 text-sm text-ink">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                {h}
              </li>
            ))}
          </ul>
          <div className="mt-6 border-t pt-6">
            <BuyBox product={product} plannable={isPlannable(product)} />
          </div>
        </div>
      </div>

      {tools.length > 0 && (
        <section aria-labelledby="before-heading" className="mt-14">
          <h2 id="before-heading" className="text-xl font-bold">Before you buy</h2>
          <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {tools.map((t) => (
              <section key={t.id} aria-labelledby={`${t.id}-heading`} className="rounded-2xl border bg-surface p-5 shadow-card">
                <h3 id={`${t.id}-heading`} className="mb-3 text-base font-semibold">{t.title}</h3>
                {t.body}
              </section>
            ))}
          </div>
        </section>
      )}

      <div className="mt-14 grid gap-10 lg:grid-cols-[1fr_24rem]">
        <section aria-labelledby="specs-heading">
          <h2 id="specs-heading" className="text-xl font-bold">Specifications</h2>
          <div className="mt-4 rounded-2xl border px-5">
            <SpecTable product={product} />
          </div>
        </section>
        <section aria-labelledby="about-heading">
          <h2 id="about-heading" className="text-xl font-bold">About this product</h2>
          <p className="mt-4 leading-7 text-ink/85">{product.description}</p>
          <h3 className="mt-8 text-base font-semibold">Reviews</h3>
          <Reviews reviews={reviews} ratingAvg={product.ratingAvg} ratingCount={product.ratingCount} />
        </section>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="mt-16">
          <h2 id="related-heading" className="mb-6 text-xl font-bold">You may also like</h2>
          <ProductGrid products={related} />
        </section>
      )}

      <RecentlyViewed excludeId={product.id} />
      <RecordView productId={product.id} />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: product.summary,
          sku: product.variants[0]?.sku,
          brand: { "@type": "Brand", name: product.brandName },
          category: product.categoryName,
          image: product.images.map((i) => new URL(i.url, shop.siteUrl).toString()),
          offers: {
            "@type": "AggregateOffer",
            priceCurrency: "INR",
            lowPrice: Math.min(...prices),
            highPrice: Math.max(...prices),
            offerCount: product.variants.length,
            availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            seller: { "@type": "Organization", name: shop.name },
          },
          ...(product.ratingCount > 0
            ? { aggregateRating: { "@type": "AggregateRating", ratingValue: product.ratingAvg, reviewCount: product.ratingCount } }
            : {}),
          ...(reviews.length > 0
            ? {
                review: reviews.slice(0, 5).map((r) => ({
                  "@type": "Review",
                  reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 },
                  author: { "@type": "Person", name: r.authorName },
                  datePublished: r.createdAt.slice(0, 10),
                  ...(r.body ? { reviewBody: r.body } : {}),
                })),
              }
            : {}),
        }}
      />
    </div>
  );
}
