import { createBrowserClient } from "@supabase/ssr";

import { appConfig } from "@/config/app";

/**
 * Browser Supabase client for Client Components.
 * Safe to call multiple times — `@supabase/ssr` reuses a singleton in the browser.
 * Uses only NEXT_PUBLIC_* credentials (anon key). Never import server secrets here.
 */
export function createClient() {
  return createBrowserClient(
    appConfig.supabaseUrl,
    appConfig.supabaseAnonKey,
  );
}
