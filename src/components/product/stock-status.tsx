import { CheckCircle2, AlertCircle, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export const LOW_STOCK = 3;

export function StockStatus({ stock, className }: { stock: number; className?: string }) {
  const state = stock <= 0 ? "out" : stock <= LOW_STOCK ? "low" : "in";
  const Icon = state === "out" ? XCircle : state === "low" ? AlertCircle : CheckCircle2;
  return (
    <p
      className={cn(
        "inline-flex items-center gap-1.5 text-sm font-medium",
        state === "out" ? "text-danger" : state === "low" ? "text-warning" : "text-success",
        className,
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {state === "out" ? "Out of stock" : state === "low" ? `Only ${stock} left` : "In stock"}
    </p>
  );
}
