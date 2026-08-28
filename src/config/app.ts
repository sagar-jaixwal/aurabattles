import { requirePublicEnv } from "@/lib/utils/env";

export const appConfig = {
  name: "AuraBattles",

  get supabaseUrl(): string {
    return requirePublicEnv("NEXT_PUBLIC_SUPABASE_URL");
  },

  get supabaseAnonKey(): string {
    return requirePublicEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  },
} as const;
