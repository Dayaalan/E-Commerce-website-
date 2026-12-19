"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { getPublicSupabaseEnv } from "@/lib/env";

/** Browser client (anon key, RLS enforced). */
export function createClient() {
  const env = getPublicSupabaseEnv();
  if (!env) throw new Error("Supabase is not configured. See .env.example.");
  return createBrowserClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
