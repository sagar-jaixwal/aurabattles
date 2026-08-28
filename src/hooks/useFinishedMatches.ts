"use client";

import { useCallback, useEffect, useState } from "react";

import type { FinishedMatch } from "@/types/finished-match";

type UseFinishedMatchesResult = {
  matches: FinishedMatch[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

type FinishedMatchesPayload = {
  ok?: boolean;
  matches?: FinishedMatch[];
  error?: string;
};

export function useFinishedMatches(): UseFinishedMatchesResult {
  const [matches, setMatches] = useState<FinishedMatch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/matches/finished", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const body = (await response.json().catch(() => null)) as FinishedMatchesPayload | null;

      if (!response.ok) {
        setError(body?.error ?? "Failed to load battle history");
        return;
      }

      setMatches(body?.matches ?? []);
      setError(null);
    } catch {
      setError("Network error loading battle history");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { matches, isLoading, error, refresh };
}
