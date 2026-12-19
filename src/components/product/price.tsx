import { formatINR, honestSaving } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * Honest price display: the full GST-inclusive price first. A struck-through MRP and saving
 * appear only when a genuine, higher MRP exists. No countdowns, no "was" prices we invented.
 */
export function Price({
  pricePaise,
  mrpPaise,
  fromPrice = false,
  size = "md",
  className,
}: {
  pricePaise: number;
  mrpPaise?: number | null;
  fromPrice?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const saving = honestSaving(pricePaise, mrpPaise);
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-0.5", className)}>
      <span
        className={cn(
          "tabular font-bold text-ink",
          size === "lg" ? "text-3xl" : size === "md" ? "text-lg" : "text-base",
        )}
      >
        {fromPrice && <span className="mr-1 text-sm font-medium text-muted">from</span>}
        {formatINR(pricePaise)}
      </span>
      {saving && mrpPaise ? (
        <>
          <span className="tabular text-sm text-muted line-through">
            <span className="sr-only">MRP </span>
            {formatINR(mrpPaise)}
          </span>
          <span className="tabular text-sm font-semibold text-success">
            Save {formatINR(saving.amount)} ({saving.percent}%)
          </span>
        </>
      ) : null}
    </div>
  );
}
