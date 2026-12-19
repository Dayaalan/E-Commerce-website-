import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold leading-5 [&_svg]:size-3.5",
  {
    variants: {
      variant: {
        neutral: "bg-mist text-ink",
        primary: "bg-primary/10 text-primary-deep",
        success: "bg-success/10 text-success",
        warning: "bg-warning/10 text-warning",
        outline: "border border-border-strong text-ink",
        demo: "border border-dashed border-border-strong bg-surface text-muted",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}
