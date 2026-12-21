import Link from "next/link";
import { User } from "lucide-react";
import { CartLink, WishlistLink } from "@/components/shop/header-links";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { SearchForm } from "./search-form";
import { categoriesFor, departments } from "@/config/categories";
import { shop } from "@/config/shop";

const iconLink =
  "relative inline-flex size-11 items-center justify-center rounded-lg text-ink transition-colors hover:bg-mist hover:text-primary";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-surface/90 backdrop-blur-md supports-[backdrop-filter]:bg-surface/80">
      <div className="hidden bg-primary-deep text-white sm:block">
        <p className="container-page flex h-8 items-center justify-between text-xs">
          <span>Free delivery and installation across {shop.serviceArea}</span>
          <a href={`tel:${shop.phone.replace(/\s/g, "")}`} className="font-medium hover:underline">
            Call {shop.phone}
          </a>
        </p>
      </div>
      <div className="container-page flex h-(--header-height) items-center gap-2 sm:gap-4">
        <MobileNav />
        <Logo />
        <SearchForm className="mx-auto hidden max-w-xl md:block" />
        <nav aria-label="Account" className="ml-auto flex items-center md:ml-0">
          <Link href="/account" className={iconLink} aria-label="Account">
            <User className="size-5" aria-hidden="true" />
          </Link>
          <WishlistLink />
          <CartLink />
        </nav>
      </div>
      <div className="container-page pb-3 md:hidden">
        <SearchForm id="site-search-mobile" />
      </div>
      <nav aria-label="Departments" className="hidden border-t border-border/80 lg:block">
        <ul className="container-page flex h-11 items-center gap-1 text-sm">
          {departments.map((d) => (
            <li key={d.id} className="group relative">
              <Link
                href={`/d/${d.id}`}
                className="inline-flex h-11 items-center rounded-md px-3 font-medium text-ink hover:text-primary"
              >
                {d.name}
              </Link>
              <div className="invisible absolute top-full left-0 z-50 w-64 translate-y-1 rounded-xl border bg-surface p-2 opacity-0 shadow-lift transition-all duration-200 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                <ul>
                  {categoriesFor(d.id).map((c) => (
                    <li key={c.slug}>
                      <Link href={`/c/${c.slug}`} className="block rounded-lg px-3 py-2 text-ink hover:bg-mist hover:text-primary">
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
          <li className="ml-auto">
            <Link href="/room-planner" className="inline-flex h-11 items-center px-3 font-medium text-muted hover:text-primary">
              Room planner
            </Link>
          </li>
          <li>
            <Link href="/stores" className="inline-flex h-11 items-center px-3 font-medium text-muted hover:text-primary">
              Visit a store
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}
