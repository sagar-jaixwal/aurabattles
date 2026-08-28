"use client";

import { SupabaseProvider } from "@/providers/SupabaseProvider";

type AppProvidersProps = {
  children: React.ReactNode;
};

/**
 * Root client providers. Compose into the root layout when auth/data clients are needed.
 */
export function AppProviders({ children }: AppProvidersProps) {
  return <SupabaseProvider>{children}</SupabaseProvider>;
}
