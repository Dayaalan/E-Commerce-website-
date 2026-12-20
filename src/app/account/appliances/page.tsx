import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { FileText, ShieldCheck, ShieldOff } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { warrantyStatus } from "@/lib/pickup";
import { SERVICE_STATUS_LABEL, serviceTone } from "@/lib/service";
import { istToday } from "@/lib/visits";
import { ServiceForm } from "./service-form";

export const metadata: Metadata = { title: "My appliances", robots: { index: false } };

const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export default function AppliancesPage() {
  return (
    <div className="container-page py-8 sm:py-12">
      <Breadcrumbs items={[{ label: "Account", href: "/account" }, { label: "My appliances" }]} />
      <h1 className="mt-4 text-3xl font-bold">My appliances</h1>
      <p className="mt-1 max-w-2xl text-muted">Everything you bought from us, with its warranty, invoice and a quick way to ask for a repair or installation help.</p>
      <Suspense fallback={<Skeleton className="mt-8 h-64" />}>
        <Appliances />
      </Suspense>
    </div>
  );
}

async function Appliances() {
  await connection();
  const user = await requireUser("/account/appliances");
  const supabase = await createClient();
  const { data: orders } = await supabase
    .from("orders")
    .select("id, order_number, delivered_at, invoice_number, order_items(id, product_name, variant_name, quantity, warranty_months, products(slug), service_requests(id, status, created_at))")
    .eq("user_id", user.id)
    .in("status", ["delivered", "picked_up"])
    .order("delivered_at", { ascending: false });
  const now = new Date();
  const items = (orders ?? []).flatMap((o) => o.order_items.map((i) => ({ ...i, order: o, warranty: warrantyStatus(o.delivered_at, i.warranty_months, now) })));

  if (!items.length) {
    return (
      <p className="mt-8 rounded-2xl border border-dashed border-border-strong p-10 text-center text-muted">
        Products appear here once they&apos;re delivered or collected.{" "}
        <Link href="/account" className="font-medium text-primary hover:underline">
          See your orders
        </Link>
      </p>
    );
  }

  return (
    <ul className="mt-8 grid gap-4 md:grid-cols-2">
      {items.map((i) => {
        const latest = [...i.service_requests].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
        return (
          <li key={i.id} className="flex flex-col rounded-2xl border border-border bg-surface p-5">
            <p className="font-semibold">
              {i.products?.slug ? (
                <Link href={`/p/${i.products.slug}`} className="hover:text-primary">
                  {i.product_name}
                </Link>
              ) : (
                i.product_name
              )}
              {i.variant_name && <span className="font-normal text-muted"> ({i.variant_name})</span>}
              {i.quantity > 1 && <span className="font-normal text-muted"> × {i.quantity}</span>}
            </p>
            <p className="mt-1 text-sm text-muted">
              {i.order.delivered_at ? `Received ${date.format(new Date(i.order.delivered_at))}` : "Received"} · Order{" "}
              <Link href={`/account/orders/${i.order.id}`} className="text-primary hover:underline">
                {i.order.order_number}
              </Link>
            </p>
            <p className="mt-3 flex items-center gap-2 text-sm">
              {i.warranty.active ? (
                <>
                  <ShieldCheck className="size-4 text-success" aria-hidden="true" />
                  <span>
                    Warranty until <strong className="font-semibold">{date.format(i.warranty.endsAt!)}</strong> ({i.warranty.daysLeft} days left)
                  </span>
                </>
              ) : (
                <>
                  <ShieldOff className="size-4 text-muted" aria-hidden="true" />
                  <span className="text-muted">{i.warranty.endsAt ? `Warranty ended ${date.format(i.warranty.endsAt)}. Paid repairs are still available.` : "No manufacturer warranty."}</span>
                </>
              )}
            </p>
            {latest && (
              <p className="mt-2 flex items-center gap-2 text-sm">
                Last service request: <Badge variant={serviceTone(latest.status)}>{SERVICE_STATUS_LABEL[latest.status]}</Badge>
              </p>
            )}
            <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
              {i.order.invoice_number && (
                <a href={`/account/orders/${i.order.id}/invoice`} download className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-primary hover:bg-mist">
                  <FileText className="size-4" aria-hidden="true" /> Invoice
                </a>
              )}
              <ServiceForm orderItemId={i.id} productName={i.product_name} minDate={istToday(now)} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
