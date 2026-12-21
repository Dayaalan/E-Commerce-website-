import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeIndianRupee, MapPin, MessageCircle, Store, Truck, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductGrid } from "@/components/product/product-grid";
import { categoriesFor, departments } from "@/config/categories";
import { shop, whatsappUrl } from "@/config/shop";
import { getBanners, getFeaturedProducts } from "@/lib/catalog";
import { HeroVisual } from "@/components/home/hero-visual";
import { ScrollReveal } from "@/components/home/scroll-reveal";
import { JsonLd } from "@/components/seo/json-ld";
import { localBusinessJsonLd } from "@/lib/seo/local-business";

const promises = [
  { icon: BadgeIndianRupee, title: "Honest prices", body: "Full price upfront, GST included. No fake discounts." },
  { icon: Truck, title: "Free delivery", body: `Our own team, across ${shop.serviceArea}.` },
  { icon: Wrench, title: "Installed for you", body: "Standard installation included." },
  { icon: Store, title: "Same-day pickup", body: `See live stock at our ${shop.city} showroom.` },
];

export default async function HomePage() {
  const [featured, banners] = await Promise.all([getFeaturedProducts(8), getBanners()]);

  return (
    <>
      <JsonLd data={localBusinessJsonLd()} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: shop.name,
          url: shop.siteUrl,
          potentialAction: { "@type": "SearchAction", target: `${shop.siteUrl}/search?q={search_term_string}`, "query-input": "required name=search_term_string" },
        }}
      />
      <ScrollReveal />
      <section className="relative overflow-hidden bg-mist pb-6 sm:pb-8">
        <div aria-hidden="true" className="pointer-events-none absolute -top-40 -right-40 size-[36rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="container-page relative grid gap-10 py-14 sm:py-20 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-sm font-semibold tracking-wide text-primary-deep">{shop.name}, {shop.city}</p>
            <h1 className="mt-3 text-4xl leading-[1.08] font-bold sm:text-5xl lg:text-6xl">
              Everything your home needs, <span className="text-primary-deep">delivered and installed.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-muted">
              TVs, appliances and furniture from one showroom. Check the delivery date for your pincode, compare honestly, and buy at the price you see.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/d/appliances">Shop appliances <ArrowRight /></Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/d/furniture">Shop furniture</Link>
              </Button>
            </div>
          </div>
          <HeroVisual />
        </div>
      </section>

      <section className="container-page -mt-6 relative sm:-mt-8" aria-label="Why shop with us">
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {promises.map(({ icon: Icon, title, body }) => (
            <li key={title} className="rounded-2xl border bg-surface p-5 shadow-card">
              <Icon className="size-6 text-primary" aria-hidden="true" />
              <p className="mt-3 font-semibold text-ink">{title}</p>
              <p className="mt-1 text-sm leading-6 text-muted">{body}</p>
            </li>
          ))}
        </ul>
      </section>

      {featured.length > 0 && (
        <section className="container-page py-14 sm:py-16" aria-labelledby="featured-heading" data-reveal>
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <h2 id="featured-heading" className="text-2xl font-bold sm:text-3xl">Popular right now</h2>
              <p className="mt-1 text-muted">Hand-picked from our showroom floor.</p>
            </div>
            <Link href="/search" className="hidden shrink-0 text-sm font-semibold text-primary hover:underline sm:inline">View all products</Link>
          </div>
          <ProductGrid products={featured} />
        </section>
      )}

      {banners.length > 0 && (
        <section className="container-page" aria-label="Offers and collections" data-reveal>
          <ul className="grid gap-5 md:grid-cols-2">
            {banners.slice(0, 2).map((b) => (
              <li key={b.id} className="group relative overflow-hidden rounded-2xl border bg-mist">
                <Image src={b.imageUrl} alt={b.imageAlt} width={1600} height={900} className="aspect-[16/9] w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-surface via-surface/95 to-transparent p-6 pt-16">
                  <h3 className="text-xl font-bold">{b.title}</h3>
                  {b.subtitle && <p className="mt-1 text-sm text-muted">{b.subtitle}</p>}
                  <Link href={b.href} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary after:absolute after:inset-0">
                    {b.ctaLabel} <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="container-page py-14 sm:py-16" aria-labelledby="departments-heading" data-reveal>
        <h2 id="departments-heading" className="text-2xl font-bold sm:text-3xl">Shop by department</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {departments.map((d) => (
            <div key={d.id} className="rounded-2xl border bg-surface p-6 shadow-card">
              <h3 className="text-lg font-semibold">
                <Link href={`/d/${d.id}`} className="hover:text-primary">{d.name}</Link>
              </h3>
              <p className="mt-1 text-sm text-muted">{d.blurb}</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {categoriesFor(d.id).map((c) => (
                  <li key={c.slug}>
                    <Link href={`/c/${c.slug}`} className="inline-flex min-h-9 items-center rounded-full border px-3 text-sm text-ink transition-colors hover:border-primary hover:text-primary">
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-primary-deep text-white" aria-labelledby="visit-heading" data-reveal>
        <div className="container-page flex flex-col gap-6 py-12 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 id="visit-heading" className="text-2xl font-bold text-white">See it in person</h2>
            <p className="mt-2 flex items-start gap-2 text-white/85">
              <MapPin className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              {shop.address}. {shop.hours}.
            </p>
          </div>
          <Button asChild size="lg" className="bg-white text-primary-deep hover:bg-mist">
            <a href={whatsappUrl("Hi, I'd like to visit the showroom. When can I come?")} target="_blank" rel="noopener noreferrer">
              <MessageCircle /> Chat on WhatsApp
            </a>
          </Button>
        </div>
      </section>
    </>
  );
}
