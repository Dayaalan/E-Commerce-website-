"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/auth";
import { addressSchema, profileSchema, type AddressInput } from "@/lib/validation/account";
import { serviceRequestSchema, type ServiceRequestInput } from "@/lib/validation/service";

export type ActionResult = { ok: true } | { ok: false; message: string };
export type SaveAddressResult = { ok: true; id: string } | { ok: false; message: string };

const fail = (message: string): ActionResult => ({ ok: false, message });

async function session() {
  const user = await getUser();
  if (!user) return null;
  return { user, supabase: await createClient() };
}

export async function updateProfile(input: z.input<typeof profileSchema>): Promise<ActionResult> {
  const s = await session();
  if (!s) return fail("Please sign in again.");
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the details");
  const { error } = await s.supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName, phone: parsed.data.phone || null })
    .eq("id", s.user.id);
  if (error) return fail("Couldn't save your details. Please try again.");
  revalidatePath("/account");
  return { ok: true };
}

export async function saveAddress(input: AddressInput): Promise<SaveAddressResult> {
  const fail = (message: string) => ({ ok: false as const, message });
  const s = await session();
  if (!s) return fail("Please sign in again.");
  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the address");
  const a = parsed.data;

  const { count } = await s.supabase.from("addresses").select("id", { count: "exact", head: true });
  if (!a.id && (count ?? 0) >= 10) return fail("You can save up to 10 addresses.");
  // First address is always the default.
  const makeDefault = a.isDefault || (count ?? 0) === 0;
  if (makeDefault) {
    await s.supabase.from("addresses").update({ is_default: false }).eq("user_id", s.user.id).eq("is_default", true);
  }
  const row = {
    user_id: s.user.id,
    label: a.label,
    full_name: a.fullName,
    phone: a.phone,
    line1: a.line1,
    line2: a.line2 || null,
    landmark: a.landmark || null,
    city: a.city,
    state: a.state,
    pincode: a.pincode,
    is_default: makeDefault,
  };
  const { data, error } = a.id
    ? await s.supabase.from("addresses").update(row).eq("id", a.id).select("id").single()
    : await s.supabase.from("addresses").insert(row).select("id").single();
  if (error || !data) return fail("Couldn't save the address. Please try again.");
  revalidatePath("/account");
  return { ok: true, id: data.id };
}

const idSchema = z.uuid();

export async function deleteAddress(id: string): Promise<ActionResult> {
  const s = await session();
  if (!s) return fail("Please sign in again.");
  if (!idSchema.safeParse(id).success) return fail("Unknown address");
  const { data: removed, error } = await s.supabase.from("addresses").delete().eq("id", id).select("is_default").maybeSingle();
  if (error) return fail("Couldn't delete the address.");
  if (removed?.is_default) {
    const { data: next } = await s.supabase.from("addresses").select("id").order("created_at").limit(1).maybeSingle();
    if (next) await s.supabase.from("addresses").update({ is_default: true }).eq("id", next.id);
  }
  revalidatePath("/account");
  return { ok: true };
}

export async function setDefaultAddress(id: string): Promise<ActionResult> {
  const s = await session();
  if (!s) return fail("Please sign in again.");
  if (!idSchema.safeParse(id).success) return fail("Unknown address");
  await s.supabase.from("addresses").update({ is_default: false }).eq("user_id", s.user.id).eq("is_default", true);
  const { error } = await s.supabase.from("addresses").update({ is_default: true }).eq("id", id);
  if (error) return fail("Couldn't update the default address.");
  revalidatePath("/account");
  return { ok: true };
}

/** Raise a repair or installation request for something the customer bought (RLS checks ownership). */
export async function requestService(input: ServiceRequestInput): Promise<ActionResult> {
  const s = await session();
  if (!s) return fail("Please sign in again.");
  const parsed = serviceRequestSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the details");
  const { orderItemId, issue, preferredDate } = parsed.data;
  const { error } = await s.supabase.from("service_requests").insert({
    user_id: s.user.id,
    order_item_id: orderItemId,
    issue,
    preferred_date: preferredDate || null,
  });
  if (error) return fail("Couldn't send the request. Please try again or WhatsApp us.");
  revalidatePath("/account/appliances");
  return { ok: true };
}
