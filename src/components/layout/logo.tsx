import Link from "next/link";
import { shop } from "@/config/shop";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5 rounded-lg", className)}>
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="var(--primary-deep)" />
        <path d="M8 22V10l8 7 8-7v12" fill="none" stroke="var(--white)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="24" cy="10" r="2.2" fill="var(--accent)" />
      </svg>
      <span className="flex flex-col leading-none">
        <span className="font-display text-[1.05rem] font-bold tracking-tight text-ink">{shop.shortName}</span>{" "}
        <span className="mt-0.5 text-[0.65rem] font-medium tracking-[0.14em] text-muted uppercase">{shop.logoSubline}</span>
        <span className="sr-only">, home</span>
      </span>
    </Link>
  );
}
