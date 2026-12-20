import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { getPublicSupabaseEnv } from "@/lib/env";

/** Per-request server client acting as the signed-in user (RLS enforced). */
export async function createClient() {
  const env = getPublicSupabaseEnv();
  if (!env) throw new Error("Supabase is not configured. See .env.example.");
  const cookieStore = await cookies();
  // Auth reads the clock (session expiry): mark the render as per-request before that happens.
  await connection();

  return createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are read-only there. The proxy refreshes sessions.
        }
      },
    },
  });
}
