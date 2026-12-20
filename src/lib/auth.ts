import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export interface SessionUser {
  id: string;
  email: string | null;
}

/** Current user verified with Supabase (JWT checked), or null. Reads cookies: call inside <Suspense>. */
export async function getUser(): Promise<SessionUser | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null };
}

export async function requireUser(next = "/account"): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  return user;
}

/** Server-side admin check (role read through RLS-protected profiles). */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser("/admin");
  const supabase = await createClient();
  const { data } = await supabase.rpc("is_admin");
  if (data !== true) redirect("/");
  return user;
}

/** Admin page/action guard + the admin's own RLS client (admin policies apply). */
export async function adminSession() {
  const user = await requireAdmin();
  return { user, supabase: await createClient() };
}
