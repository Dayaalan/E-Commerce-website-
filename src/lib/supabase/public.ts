import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getPublicSupabaseEnv } from "@/lib/env";

/**
 * Cookie-free anon client for public catalog reads inside `'use cache'` functions.
 * Returns null when Supabase is not configured yet.
 */
export function createPublicClient() {
  const env = getPublicSupabaseEnv();
  if (!env) return null;
  return createSupabaseClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
