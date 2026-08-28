"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { MATCH_LIST_REFRESH_EVENT } from "@/lib/match/list-events";
import { createClient } from "@/lib/supabase/client";
import type { LiveMatch } from "@/types/live-match";

type UseLiveMatchesResult = {
  matches: LiveMatch[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

type LiveMatchesPayload = {
  ok?: boolean;
  matches?: LiveMatch[];
  error?: string;
};

const POLL_INTERVAL_MS = 8_000;

export function useLiveMatches(): UseLiveMatchesResult {
  const [matches, setMatches] = useState<LiveMatch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;

    try {
      const response = await fetch("/api/matches/live", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const body = (await response.json().catch(() => null)) as LiveMatchesPayload | null;

      if (!response.ok) {
        setError(body?.error ?? "Failed to load live matches");
        return;
      }

      setMatches(body?.matches ?? []);
      setError(null);
    } catch {
      setError("Network error loading matches");
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        void refresh();
      }
    }, POLL_INTERVAL_MS);

    function onVisibilityChange() {
      if (!document.hidden) {
        void refresh();
      }
    }

    function onMatchListRefresh() {
      void refresh();
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener(MATCH_LIST_REFRESH_EVENT, onMatchListRefresh);

    const supabase = createClient();
    const channel = supabase
      .channel("live-matches-list")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "rooms" },
        () => {
          void refresh();
        },
      )
      .subscribe();

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener(MATCH_LIST_REFRESH_EVENT, onMatchListRefresh);
      void supabase.removeChannel(channel);
    };
  }, [refresh]);

  return { matches, isLoading, error, refresh };
}
