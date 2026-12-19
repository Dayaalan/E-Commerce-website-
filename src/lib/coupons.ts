import "server-only";
import { coupons as demoCoupons } from "../../scripts/seed-data";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Coupon } from "@/lib/pricing";

function hasServiceRole() {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL);
}

/** Looks up a coupon on the server. Coupons are never readable by clients (RLS). */
export async function findCoupon(code: string): Promise<Coupon | null> {
  if (!hasServiceRole()) {
    const c = demoCoupons.find((x) => x.code === code);
    return c
      ? { code: c.code, description: c.description, type: c.type, value: c.value, minOrderPaise: c.minOrder, maxDiscountPaise: c.maxDiscount, startsAt: "2026-01-01T00:00:00Z", endsAt: null, usageLimit: null, usedCount: 0, perUserLimit: 1, isActive: true }
      : null;
  }
  const { data } = await createAdminClient().from("coupons").select("*").eq("code", code).maybeSingle();
  if (!data) return null;
  return {
    code: data.code,
    description: data.description,
    type: data.type,
    value: data.value,
    minOrderPaise: Number(data.min_order_paise),
    maxDiscountPaise: data.max_discount_paise === null ? null : Number(data.max_discount_paise),
    startsAt: data.starts_at,
    endsAt: data.ends_at,
    usageLimit: data.usage_limit,
    usedCount: data.used_count,
    perUserLimit: data.per_user_limit,
    isActive: data.is_active,
  };
}

export async function countUserRedemptions(code: string, userId: string | null): Promise<number> {
  if (!userId || !hasServiceRole()) return 0;
  const admin = createAdminClient();
  const { data: coupon } = await admin.from("coupons").select("id").eq("code", code).maybeSingle();
  if (!coupon) return 0;
  const { count } = await admin
    .from("coupon_redemptions")
    .select("order_id, orders!inner(status)", { count: "exact", head: true })
    .eq("coupon_id", coupon.id)
    .eq("user_id", userId)
    .neq("orders.status", "cancelled");
  return count ?? 0;
}
