import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { LogOut } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Address } from "@/lib/validation/account";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatINR } from "@/lib/money";
import { ORDER_STATUS_LABEL, statusTone } from "@/lib/order-status";
import { ProfileForm } from "./profile-form";

const orderDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
import { AddressBook } from "./address-book";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default function AccountPage() {
  return (
    <div className="container-page py-8 sm:py-12">
      <Suspense fallback={<AccountSkeleton />}>
        <AccountContent />
      </Suspense>
    </div>
  );
}

async function AccountContent() {
  await connection(); // always per-request, even when Supabase env is missing at build time
  const user = await requireUser("/account");
  const supabase = await createClient();
  const [{ data: profile }, { data: rows }, { data: orders }, { data: isAdmin }] = await Promise.all([
    supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle(),
    supabase
      .from("addresses")
      .select("id, label, full_name, phone, line1, line2, landmark, city, state, pincode, is_default")
      .order("is_default", { ascending: false })
      .order("created_at"),
    supabase.from("orders").select("id, order_number, status, total_paise, created_at, order_items(count)").order("created_at", { ascending: false }).limit(20),
    supabase.rpc("is_admin"),
  ]);
  const addresses: Address[] = (rows ?? []).map((r) => ({
    id: r.id,
    label: r.label,
    fullName: r.full_name,
    phone: r.phone,
    line1: r.line1,
    line2: r.line2 ?? "",
    landmark: r.landmark ?? "",
    city: r.city,
    state: r.state as Address["state"],
    pincode: r.pincode,
    isDefault: r.is_default,
  }));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Your account</h1>
          <p className="mt-1 text-muted">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary">
            <Link href="/account/appliances">My appliances</Link>
          </Button>
          {isAdmin === true && (
            <Button asChild>
              <Link href="/admin">Shop admin</Link>
            </Button>
          )}
          <form action={signOut}>
            <Button type="submit" variant="secondary">
              <LogOut aria-hidden /> Sign out
            </Button>
          </form>
        </div>
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <section aria-labelledby="profile-heading" className="h-fit rounded-2xl border border-border bg-surface p-6">
          <h2 id="profile-heading" className="text-lg font-semibold">
            Your details
          </h2>
          <ProfileForm defaults={{ fullName: profile?.full_name ?? "", phone: profile?.phone ?? "" }} />
        </section>
        <section aria-labelledby="addresses-heading">
          <AddressBook addresses={addresses} />
        </section>
      </div>
      <section aria-labelledby="orders-heading" className="mt-10">
        <h2 id="orders-heading" className="text-lg font-semibold">
          Your orders
        </h2>
        {orders && orders.length > 0 ? (
          <ul className="mt-4 divide-y divide-border rounded-2xl border border-border">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/account/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-mist sm:px-5">
                  <span>
                    <span className="font-semibold">{o.order_number}</span>
                    <span className="block text-sm text-muted">
                      {orderDate.format(new Date(o.created_at))} · {o.order_items[0]?.count ?? 0} item{(o.order_items[0]?.count ?? 0) === 1 ? "" : "s"}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <Badge variant={statusTone(o.status)}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                    <span className="tabular font-medium">{formatINR(Number(o.total_paise))}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-border-strong p-8 text-center text-muted">
            No orders yet.{" "}
            <Link href="/" className="font-medium text-primary hover:underline">
              Start shopping
            </Link>
          </p>
        )}
      </section>
    </>
  );
}

function AccountSkeleton() {
  return (
    <div aria-hidden className="space-y-6">
      <Skeleton className="h-9 w-56" />
      <div className="grid gap-8 lg:grid-cols-[1fr_2fr]">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}
