"use server";

import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { isBookable, visitAt } from "@/lib/visits";
import { visitSchema, type VisitInput } from "@/lib/validation/visits";

export type VisitResult = { ok: true; demo?: boolean } | { ok: false; message: string };

const STORE_SLUG = "thuraiyur";

/** Book a showroom visit. Anyone may book (RLS allows anon insert of future visits). */
export async function bookVisit(input: VisitInput): Promise<VisitResult> {
  const parsed = visitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the details" };
  const v = parsed.data;
  if (v.website) return { ok: true }; // Honeypot filled: quietly drop the bot.
  if (!isBookable(v.date, v.slot, new Date())) return { ok: false, message: "That time has passed or is outside opening hours. Please pick another." };
  if (!isSupabaseConfigured()) return { ok: true, demo: true };

  const supabase = await createClient();
  const [user, { data: store }, product] = await Promise.all([
    getUser(),
    supabase.from("stores").select("id").eq("slug", STORE_SLUG).eq("is_active", true).maybeSingle(),
    v.productSlug ? supabase.from("products").select("id").eq("slug", v.productSlug).maybeSingle().then((r) => r.data) : Promise.resolve(null),
  ]);
  if (!store) return { ok: false, message: "Bookings are closed right now. Please call or WhatsApp us." };

  const { error } = await supabase.from("store_visits").insert({
    store_id: store.id,
    user_id: user?.id ?? null,
    product_id: product?.id ?? null,
    name: v.name,
    phone: v.phone,
    visit_at: visitAt(v.date, v.slot).toISOString(),
    note: v.note || null,
  });
  if (error) return { ok: false, message: "Couldn't book the visit. Please try again or WhatsApp us." };
  return { ok: true };
}
