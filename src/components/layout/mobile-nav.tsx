"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, ChevronRight } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { categoriesFor, departments } from "@/config/categories";
import { shop } from "@/config/shop";

export function MobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" aria-describedby={undefined}>
        <div className="border-b px-5 py-4">
          <SheetTitle className="font-display text-lg font-bold">Shop by category</SheetTitle>
          <SheetDescription className="sr-only">Browse departments and categories</SheetDescription>
        </div>
        <nav aria-label="Categories" className="flex-1 overflow-y-auto px-3 py-3">
          {departments.map((d) => (
            <div key={d.id} className="mb-4">
              <p className="px-2 pb-1 text-xs font-semibold tracking-wider text-muted uppercase">{d.name}</p>
              <ul>
                {categoriesFor(d.id).map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={`/c/${c.slug}`}
                      onClick={() => setOpen(false)}
                      className="flex min-h-11 items-center justify-between rounded-lg px-2 text-[0.95rem] text-ink hover:bg-mist"
                    >
                      {c.name}
                      <ChevronRight className="size-4 text-muted" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <ul className="border-t pt-3">
            {[
              { href: "/room-planner", label: "Room planner" },
              { href: "/stores#book", label: "Book a store visit" },
              { href: "/account/appliances", label: "My appliances" },
            ].map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} className="flex min-h-11 items-center rounded-lg px-2 text-[0.95rem] font-medium text-primary hover:bg-mist">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="border-t px-5 py-4 text-sm text-muted">
          Need help? Call <a className="font-semibold text-primary" href={`tel:${shop.phone.replace(/\s/g, "")}`}>{shop.phone}</a>
        </div>
      </SheetContent>
    </Sheet>
  );
}
