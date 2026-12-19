import Link from "next/link";
import { ArrowRight, BadgeIndianRupee, Store, Truck, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { categoriesFor, departments } from "@/config/categories";
import { shop } from "@/config/shop";

const promises = [
  { icon: BadgeIndianRupee, title: "Honest prices", body: "Full price upfront, GST included. No fake discounts." },
  { icon: Truck, title: "Free delivery", body: `Our own team, across ${shop.city}.` },
  { icon: Wrench, title: "Installed for you", body: "Standard installation included." },
  { icon: Store, title: "Same-day pickup", body: "See live stock at our stores." },
];

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden bg-mist">
        <div aria-hidden="true" className="pointer-events-none absolute -top-40 -right-40 size-[36rem] rounded-full bg-primary/10 blur-3xl" />
        <div className="container-page relative grid gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-sm font-semibold tracking-wide text-primary">{shop.city}&apos;s home showroom, online</p>
            <h1 className="mt-3 text-4xl leading-[1.08] font-bold sm:text-5xl lg:text-6xl">
              Everything your home needs, <span className="text-primary-deep">delivered and installed.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-muted">TVs, appliances and furniture from one showroom. See it in your room, check it fits, and know what it costs to run before you buy.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/d/appliances">
                  Shop appliances <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/d/furniture">Shop furniture</Link>
              </Button>
            </div>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4">
            {promises.map(({ icon: Icon, title, body }) => (
              <li key={title} className="rounded-2xl border bg-surface p-5 shadow-card">
                <Icon className="size-6 text-primary" aria-hidden="true" />
                <p className="mt-3 font-semibold text-ink">{title}</p>
                <p className="mt-1 text-sm leading-6 text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="container-page py-16" aria-labelledby="departments-heading">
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
                    <Link
                      href={`/c/${c.slug}`}
                      className="inline-flex min-h-9 items-center rounded-full border px-3 text-sm text-ink transition-colors hover:border-primary hover:text-primary"
                    >
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
