import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { appConfig } from "@/config/app";

/**
 * Server Supabase client for Server Components, Server Actions, and Route Handlers.
 * Create a new client per request — do not share across requests.
 * Uses the anon key + cookie session; never the Agora certificate or service role.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    appConfig.supabaseUrl,
    appConfig.supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet, _headers) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Called from a Server Component where cookies cannot be set.
            // Session refresh is handled by `src/middleware.ts`.
          }
        },
      },
    },
  );
}
