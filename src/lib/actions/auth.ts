"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { emailSchema, safeNext } from "@/lib/validation/account";
import { shop } from "@/config/shop";

export type SignInState = { status: "idle" } | { status: "sent"; email: string } | { status: "error"; message: string };

export async function sendMagicLink(_prev: SignInState, formData: FormData): Promise<SignInState> {
  if (!isSupabaseConfigured()) return { status: "error", message: "Sign-in isn't set up yet. Add the Supabase keys to .env.local." };
  const parsed = emailSchema.safeParse({ email: formData.get("email"), next: formData.get("next") ?? undefined });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Enter a valid email address" };

  const origin = (await headers()).get("origin") ?? shop.siteUrl;
  const next = safeNext(parsed.data.next);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: { emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(next)}`, shouldCreateUser: true },
  });
  if (error) {
    const message = error.status === 429 ? "Too many sign-in emails. Please wait a few minutes and try again." : "We couldn't send the email. Please try again.";
    return { status: "error", message };
  }
  return { status: "sent", email: parsed.data.email };
}

export async function signOut() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}
