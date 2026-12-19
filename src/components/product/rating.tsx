import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Shows a rating only when verified reviews exist. */
export function Rating({ value, count, className }: { value: number; count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <p className={cn("inline-flex items-center gap-1 text-sm text-ink", className)}>
      <Star className="size-4 fill-current text-warning" aria-hidden="true" />
      <span className="tabular font-semibold">{value.toFixed(1)}</span>
      <span className="text-muted">
        ({count} verified {count === 1 ? "review" : "reviews"})
      </span>
      <span className="sr-only">out of 5 stars</span>
    </p>
  );
}
