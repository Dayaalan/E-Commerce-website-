import { BadgeCheck, Star } from "lucide-react";
import type { Review } from "@/lib/catalog/types";
import { Rating } from "@/components/product/rating";

const date = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/** Verified-buyer reviews only. Nothing here is ever generated. */
export function Reviews({ reviews, ratingAvg, ratingCount }: { reviews: Review[]; ratingAvg: number; ratingCount: number }) {
  if (reviews.length === 0) {
    return <p className="mt-2 text-sm text-muted">No reviews yet. Only customers who bought this product from us can review it.</p>;
  }
  return (
    <div className="mt-3">
      <div className="flex items-center gap-3">
        <Rating value={ratingAvg} count={ratingCount} />
        <span className="text-sm text-muted">from verified buyers</span>
      </div>
      <ul className="mt-4 space-y-5">
        {reviews.map((r) => (
          <li key={r.id} className="border-t border-border pt-4">
            <p className="flex gap-0.5" aria-label={`${r.rating} out of 5 stars`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} className={n <= r.rating ? "size-4 fill-warning text-warning" : "size-4 text-border-strong"} aria-hidden="true" />
              ))}
            </p>
            {r.title && <p className="mt-1.5 font-semibold">{r.title}</p>}
            {r.body && <p className="mt-1 text-sm leading-6 text-ink/85">{r.body}</p>}
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
              <BadgeCheck className="size-3.5 text-success" aria-hidden="true" /> {r.authorName}, verified buyer · {date.format(new Date(r.createdAt))}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
