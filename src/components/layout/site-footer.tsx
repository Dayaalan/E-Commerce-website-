import Link from "next/link";
import { Logo } from "./logo";
import { departments, categoriesFor } from "@/config/categories";
import { shop } from "@/config/shop";
import { policyPages } from "@/config/policies";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t bg-mist">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-6 text-muted">{shop.tagline}</p>
          <address className="mt-4 text-sm leading-6 text-muted not-italic">
            {shop.address}
            <br />
            {shop.hours}
            <br />
            <a className="font-medium text-ink hover:text-primary" href={`tel:${shop.phone.replace(/\s/g, "")}`}>{shop.phone}</a>
          </address>
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <li><Link href="/stores#book" className="font-medium text-primary hover:underline">Book a store visit</Link></li>
            <li><Link href="/room-planner" className="font-medium text-primary hover:underline">Room planner</Link></li>
            <li><Link href="/account/appliances" className="font-medium text-primary hover:underline">My appliances</Link></li>
          </ul>
        </div>
        {departments.map((d) => (
          <nav key={d.id} aria-label={d.name}>
            <h2 className="text-sm font-semibold text-ink">{d.name}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {categoriesFor(d.id).slice(0, 5).map((c) => (
                <li key={c.slug}>
                  <Link href={`/c/${c.slug}`} className="text-muted hover:text-primary">{c.name}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t">
        <div className="container-page flex flex-col gap-3 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {shop.name}. GSTIN {shop.gstin}. Prices include GST.
          </p>
          <nav aria-label="Policies">
            <ul className="flex flex-wrap gap-x-4 gap-y-2">
              {policyPages.map((p) => (
                <li key={p.slug}>
                  <Link href={`/policies/${p.slug}`} className="hover:text-primary">{p.title}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
