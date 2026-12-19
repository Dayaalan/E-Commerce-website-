import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Lock } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Skeleton } from "@/components/ui/skeleton";
import type { Address } from "@/lib/validation/account";
import { CheckoutView } from "./checkout-view";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <div className="container-page py-8 sm:py-12">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Checkout</h1>
        <p className="inline-flex items-center gap-1.5 text-sm text-muted">
          <Lock className="size-4" aria-hidden="true" /> Secure checkout. Prices include GST.
        </p>
      </div>
      <Suspense fallback={<CheckoutSkeleton />}>
        <CheckoutContent />
      </Suspense>
    </div>
  );
}

async function CheckoutContent() {
  await connection();
  const user = await requireUser("/checkout");
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("addresses")
    .select("id, label, full_name, phone, line1, line2, landmark, city, state, pincode, is_default")
    .order("is_default", { ascending: false })
    .order("created_at");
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
  return <CheckoutView addresses={addresses} email={user.email} />;
}

function CheckoutSkeleton() {
  return (
    <div aria-hidden className="grid gap-8 lg:grid-cols-[1fr_24rem]">
      <div className="space-y-4">
        <Skeleton className="h-48" />
        <Skeleton className="h-40" />
        <Skeleton className="h-32" />
      </div>
      <Skeleton className="h-80" />
    </div>
  );
}
