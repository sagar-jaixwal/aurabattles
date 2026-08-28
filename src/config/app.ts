import { getOptionalPublicEnv, requirePublicEnv } from "@/lib/utils/env";

export const appConfig = {
  name: "AuraBattles",

  get supabaseUrl(): string {
    return requirePublicEnv("NEXT_PUBLIC_SUPABASE_URL");
  },

  get supabaseAnonKey(): string {
    return requirePublicEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  },

  /**
   * Canonical public origin for auth email redirects.
   * Production: https://aurabattles.vercel.app
   */
  get siteUrl(): string | undefined {
    const configured = getOptionalPublicEnv("NEXT_PUBLIC_SITE_URL");
    if (!configured) {
      return undefined;
    }
    return configured.replace(/\/$/, "");
  },
} as const;
