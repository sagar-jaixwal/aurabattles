import type { User } from "@supabase/supabase-js";

import type { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Fast auth read for high-frequency API routes (polls, lists).
 * Uses the cookie session locally — no round trip to Supabase Auth.
 */
export async function getSessionUser(
  supabase: SupabaseServerClient,
): Promise<User | null> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.user ?? null;
}

/**
 * Validates the JWT with Supabase Auth. Slower — use for sensitive writes.
 */
export async function getVerifiedUser(
  supabase: SupabaseServerClient,
): Promise<User | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ?? null;
}
