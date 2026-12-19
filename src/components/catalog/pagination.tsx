import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { BrowseQuery } from "@/lib/catalog/types";
import { browseQueryToParams } from "@/lib/validation/browse";
import { cn } from "@/lib/utils";

function pages(current: number, count: number): (number | "gap")[] {
  const set = new Set([1, count, current - 1, current, current + 1].filter((p) => p >= 1 && p <= count));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1]! > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

export function Pagination({ query, pageCount, basePath }: { query: BrowseQuery; pageCount: number; basePath: string }) {
  if (pageCount <= 1) return null;
  const href = (page: number) => {
    const qs = browseQueryToParams({ ...query, page }).toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const item = "inline-flex size-11 items-center justify-center rounded-lg text-sm font-medium";
  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-1">
      {query.page > 1 ? (
        <Link href={href(query.page - 1)} className={cn(item, "hover:bg-mist")} aria-label="Previous page"><ChevronLeft className="size-4" /></Link>
      ) : (
        <span className={cn(item, "text-border-strong")} aria-hidden="true"><ChevronLeft className="size-4" /></span>
      )}
      {pages(query.page, pageCount).map((p, i) =>
        p === "gap" ? (
          <span key={`gap-${i}`} className={cn(item, "text-muted")} aria-hidden="true">…</span>
        ) : (
          <Link key={p} href={href(p)} aria-current={p === query.page ? "page" : undefined} className={cn(item, p === query.page ? "bg-primary text-primary-foreground" : "hover:bg-mist")}>
            {p}
          </Link>
        ),
      )}
      {query.page < pageCount ? (
        <Link href={href(query.page + 1)} className={cn(item, "hover:bg-mist")} aria-label="Next page"><ChevronRight className="size-4" /></Link>
      ) : (
        <span className={cn(item, "text-border-strong")} aria-hidden="true"><ChevronRight className="size-4" /></span>
      )}
    </nav>
  );
}
