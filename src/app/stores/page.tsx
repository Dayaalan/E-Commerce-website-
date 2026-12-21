import type { Metadata } from "next";
import { Suspense } from "react";
import { Clock, MapPin, MessageCircle, Phone } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { Button } from "@/components/ui/button";
import { shop, whatsappUrl } from "@/config/shop";
import { VisitForm } from "@/components/stores/visit-form";
import { JsonLd } from "@/components/seo/json-ld";
import { localBusinessJsonLd } from "@/lib/seo/local-business";

export const metadata: Metadata = {
  title: "Visit our showroom",
  description: `${shop.name}, ${shop.address}. ${shop.hours}.`,
  alternates: { canonical: "/stores" },
};

const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${shop.name}, ${shop.address}`)}`;

export default function StoresPage() {
  return (
    <div className="container-page py-8 sm:py-10">
      <JsonLd data={localBusinessJsonLd()} />
      <Breadcrumbs items={[{ label: "Visit a store" }]} />
      <h1 className="mt-4 text-3xl font-bold sm:text-4xl">Visit our showroom</h1>
      <p className="mt-2 max-w-2xl text-muted">
        See TVs, appliances and furniture in person, compare them side by side and talk to our team before you buy.
      </p>
      <section className="mt-8 max-w-xl rounded-2xl border border-border bg-surface p-6" aria-labelledby="store-name">
        <h2 id="store-name" className="text-xl font-semibold">{shop.name}</h2>
        <ul className="mt-4 space-y-3 text-ink">
          <li className="flex items-start gap-3">
            <MapPin className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <span>{shop.address}, {shop.state}</span>
          </li>
          <li className="flex items-start gap-3">
            <Clock className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <span>{shop.hours}</span>
          </li>
          <li className="flex items-start gap-3">
            <Phone className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <a className="font-medium text-primary hover:underline" href={`tel:${shop.phone.replace(/\s/g, "")}`}>{shop.phone}</a>
          </li>
        </ul>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild>
            <a href={whatsappUrl("Hi, I'd like to visit the showroom. When can I come?")} target="_blank" rel="noopener noreferrer">
              <MessageCircle /> Plan a visit on WhatsApp
            </a>
          </Button>
          <Button asChild variant="secondary">
            <a href={mapUrl} target="_blank" rel="noopener noreferrer">
              <MapPin /> Open in Google Maps
            </a>
          </Button>
        </div>
      </section>

      <section id="book" className="mt-10 max-w-2xl scroll-mt-24" aria-labelledby="book-h">
        <h2 id="book-h" className="text-2xl font-semibold">Book a visit</h2>
        <p className="mt-1 text-muted">Pick a time and we&apos;ll have the product ready and a person free to help you. No obligation to buy.</p>
        <div className="mt-5">
          <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-mist" aria-hidden="true" />}>
            <VisitForm />
          </Suspense>
        </div>
      </section>
    </div>
  );
}
