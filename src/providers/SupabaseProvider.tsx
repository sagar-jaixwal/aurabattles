"use client";

import { createContext, useContext, useMemo } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/client";

const SupabaseContext = createContext<SupabaseClient | null>(null);

type SupabaseProviderProps = {
  children: React.ReactNode;
};

/**
 * Optional browser client context for Client Components.
 * Prefer importing `createClient` from `@/lib/supabase/client` when a
 * provider is not mounted yet.
 */
export function SupabaseProvider({ children }: SupabaseProviderProps) {
  const supabase = useMemo(() => createClient(), []);

  return (
    <SupabaseContext.Provider value={supabase}>
      {children}
    </SupabaseContext.Provider>
  );
}

export function useSupabase(): SupabaseClient {
  const supabase = useContext(SupabaseContext);

  if (!supabase) {
    throw new Error("useSupabase must be used within SupabaseProvider");
  }

  return supabase;
}
