import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

/** Plain GET form so search works without JS. Autocomplete is layered on in phase 2. */
export function SearchForm({ className, id = "site-search" }: { className?: string; id?: string }) {
  return (
    <form action="/search" method="get" role="search" className={cn("relative w-full", className)}>
      <label htmlFor={id} className="sr-only">
        Search products
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        id={id}
        name="q"
        type="search"
        autoComplete="off"
        placeholder="Search TVs, ACs, sofas..."
        className="h-11 w-full rounded-full border border-border bg-mist pr-4 pl-10 text-base text-ink placeholder:text-muted transition-colors outline-none focus-visible:border-primary focus-visible:bg-surface focus-visible:ring-3 focus-visible:ring-primary/20 sm:text-sm"
      />
    </form>
  );
}
