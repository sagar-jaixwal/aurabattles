import { getOptionalPublicEnv, requirePublicEnv } from "@/lib/utils/env";

const DEFAULT_SITE_URL = "https://aurabattles.vercel.app";

export const appConfig = {
  name: "AuraBattles",
  /** Brand spelling people search for */
  searchName: "Aura Battles",
  tagline: "Live 1v1 video battles where spectators vote the winner",
  description:
    "AuraBattles (Aura Battles) is a live 1v1 video battle platform. Join the lobby to fight, or watch live matches and vote for the winner in real time.",

  get supabaseUrl(): string {
    return requirePublicEnv("NEXT_PUBLIC_SUPABASE_URL");
  },

  get supabaseAnonKey(): string {
    return requirePublicEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  },

  /**
   * Canonical public origin (auth redirects + SEO).
   * Defaults to production Vercel URL when env is unset.
   */
  get siteUrl(): string {
    const configured = getOptionalPublicEnv("NEXT_PUBLIC_SITE_URL");
    return (configured || DEFAULT_SITE_URL).replace(/\/$/, "");
  },
} as const;