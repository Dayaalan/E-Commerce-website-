"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Boxes, CalendarCheck, Image as ImageIcon, MessageSquareText, Package, ShoppingCart, TicketPercent, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";

export const ADMIN_LINKS = [
  { href: "/admin", label: "Dashboard", icon: BarChart3 },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/stock", label: "Stock", icon: Boxes },
  { href: "/admin/coupons", label: "Coupons", icon: TicketPercent },
  { href: "/admin/banners", label: "Banners", icon: ImageIcon },
  { href: "/admin/reviews", label: "Reviews", icon: MessageSquareText },
  { href: "/admin/visits", label: "Store visits", icon: CalendarCheck },
  { href: "/admin/service", label: "Service", icon: Wrench },
] as const;

export function AdminNav({ static: isStatic = false }: { static?: boolean }) {
  return isStatic ? <NavList active={null} /> : <ActiveNav />;
}

function ActiveNav() {
  const path = usePathname();
  const active = [...ADMIN_LINKS].reverse().find((l) => path === l.href || path.startsWith(`${l.href}/`))?.href ?? null;
  return <NavList active={active} />;
}

function NavList({ active }: { active: string | null }) {
  return (
    <nav aria-label="Admin" className="-mx-1 flex gap-1 overflow-x-auto pb-1 lg:mx-0 lg:flex-col lg:overflow-visible">
      {ADMIN_LINKS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={active === href ? "page" : undefined}
          className={cn(
            "inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-mist",
            active === href && "bg-primary/10 text-primary-deep",
          )}
        >
          <Icon className="size-4" aria-hidden="true" /> {label}
        </Link>
      ))}
    </nav>
  );
}
