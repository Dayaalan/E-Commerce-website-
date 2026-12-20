import { adminSession } from "@/lib/auth";
import { formatINR } from "@/lib/money";
import { paiseToRupees } from "@/lib/admin-format";
import { setCouponActive } from "@/lib/actions/admin";
import { Badge } from "@/components/ui/badge";
import { ActionButton } from "@/components/admin/action-button";
import { toLocalInput } from "@/components/admin/datetime";
import { CouponForm } from "./coupon-form";

// Per-request admin page (session + live data): navigations may block.
export const instant = false;

export const metadata = { title: "Coupons" };
const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export default async function AdminCoupons() {
  const { supabase } = await adminSession();
  const { data: coupons } = await supabase.from("coupons").select("*").order("created_at", { ascending: false });
  const now = new Date();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Coupons</h1>
        <p className="mt-1 text-sm text-muted">Codes are checked on the server at checkout. Customers can&apos;t see the list.</p>
      </div>
      <CouponForm />
      <ul className="space-y-3">
        {(coupons ?? []).map((c) => {
          const expired = c.ends_at && new Date(c.ends_at) <= now;
          const usedUp = c.usage_limit !== null && c.used_count >= c.usage_limit;
          return (
            <li key={c.id} className="rounded-2xl border border-border p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-base font-bold">{c.code}</span>
                    {!c.is_active ? <Badge>Off</Badge> : expired ? <Badge variant="warning">Expired</Badge> : usedUp ? <Badge variant="warning">Used up</Badge> : <Badge variant="success">Active</Badge>}
                  </p>
                  <p className="mt-1 text-sm">{c.description}</p>
                  <p className="mt-1 text-xs text-muted">
                    {c.type === "percent" ? `${c.value}% off${c.max_discount_paise ? ` up to ${formatINR(Number(c.max_discount_paise))}` : ""}` : `${formatINR(c.value)} off`}
                    {Number(c.min_order_paise) > 0 && ` · min order ${formatINR(Number(c.min_order_paise))}`} · used {c.used_count}
                    {c.usage_limit ? ` of ${c.usage_limit}` : ""} · {c.per_user_limit} per customer · from {date.format(new Date(c.starts_at))}
                    {c.ends_at && ` to ${date.format(new Date(c.ends_at))}`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ActionButton size="sm" variant="secondary" action={setCouponActive.bind(null, c.id, !c.is_active)}>
                    {c.is_active ? "Turn off" : "Turn on"}
                  </ActionButton>
                </div>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-sm font-medium text-primary">Edit</summary>
                <CouponForm
                  initial={{
                    id: c.id,
                    code: c.code,
                    description: c.description,
                    type: c.type,
                    value: c.type === "percent" ? String(c.value) : paiseToRupees(c.value),
                    minOrder: paiseToRupees(Number(c.min_order_paise)),
                    maxDiscount: paiseToRupees(c.max_discount_paise === null ? null : Number(c.max_discount_paise)),
                    startsAt: toLocalInput(c.starts_at),
                    endsAt: toLocalInput(c.ends_at),
                    usageLimit: c.usage_limit?.toString() ?? "",
                    perUserLimit: c.per_user_limit,
                    isActive: c.is_active,
                  }}
                />
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
