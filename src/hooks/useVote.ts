"use client";

import { useCallback, useEffect, useState } from "react";

import type { VoteMetrics, VotePlayerSlot } from "@/types/voting";

type UseVoteOptions = {
  roomId: string;
  roomCode: string;
  /** When false, skip existing-vote lookup and block submits. */
  enabled?: boolean;
};

type UseVoteResult = {
  selectedVote: VotePlayerSlot | null;
  hasVoted: boolean;
  isSubmitting: boolean;
  isCheckingExisting: boolean;
  error: Error | null;
  lastAcceptedMetrics: VoteMetrics | null;
  submitVote: (playerSlot: VotePlayerSlot) => Promise<void>;
};

type VoteApiSuccess = {
  ok: true;
  metrics: VoteMetrics;
};

type VoteApiError = {
  error?: string;
};

/**
 * Client vote interaction only.
 * Official totals always come from the server (API response / realtime) — never recomputed here.
 */
export function useVote({
  roomId,
  roomCode,
  enabled = true,
}: UseVoteOptions): UseVoteResult {
  const [selectedVote, setSelectedVote] = useState<VotePlayerSlot | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingExisting, setIsCheckingExisting] = useState(enabled);
  const [error, setError] = useState<Error | null>(null);
  const [lastAcceptedMetrics, setLastAcceptedMetrics] =
    useState<VoteMetrics | null>(null);

  useEffect(() => {
    if (!enabled || !roomId) {
      setIsCheckingExisting(false);
      return;
    }

    let cancelled = false;

    async function loadExistingVote() {
      setIsCheckingExisting(true);
      setError(null);

      try {
        const { createClient } = await import("@/lib/supabase/client");
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          if (!cancelled) {
            setIsCheckingExisting(false);
          }
          return;
        }

        const { data, error: queryError } = await supabase
          .from("votes")
          .select("player_slot")
          .eq("room_id", roomId)
          .eq("voter_id", user.id)
          .maybeSingle();

        if (cancelled) {
          return;
        }

        if (queryError) {
          setError(new Error(queryError.message));
          setIsCheckingExisting(false);
          return;
        }

        if (data?.player_slot === 1 || data?.player_slot === 2) {
          setSelectedVote(data.player_slot);
          setHasVoted(true);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err
              : new Error("Failed to load existing vote"),
          );
        }
      } finally {
        if (!cancelled) {
          setIsCheckingExisting(false);
        }
      }
    }

    void loadExistingVote();

    return () => {
      cancelled = true;
    };
  }, [enabled, roomId]);

  const submitVote = useCallback(
    async (playerSlot: VotePlayerSlot) => {
      if (!enabled || hasVoted || isSubmitting) {
        return;
      }

      setIsSubmitting(true);
      setError(null);

      try {
        const response = await fetch(
          `/api/matches/${encodeURIComponent(roomCode)}/vote`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ playerSlot }),
          },
        );

        const body = (await response.json().catch(() => null)) as
          | VoteApiSuccess
          | VoteApiError
          | null;

        if (response.status === 409) {
          setHasVoted(true);
          const { createClient } = await import("@/lib/supabase/client");
          const supabase = createClient();
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (user) {
            const { data } = await supabase
              .from("votes")
              .select("player_slot")
              .eq("room_id", roomId)
              .eq("voter_id", user.id)
              .maybeSingle();
            if (data?.player_slot === 1 || data?.player_slot === 2) {
              setSelectedVote(data.player_slot);
            }
          }
          throw new Error(
            body && "error" in body && body.error
              ? body.error
              : "Already voted",
          );
        }

        if (!response.ok || !body || !("ok" in body) || !body.ok) {
          throw new Error(
            body && "error" in body && body.error
              ? body.error
              : `Failed to submit vote (${response.status})`,
          );
        }

        // Store server-returned metrics only — do not recompute percentages locally.
        setLastAcceptedMetrics(body.metrics);
        setSelectedVote(playerSlot);
        setHasVoted(true);
      } catch (err) {
        setError(
          err instanceof Error ? err : new Error("Failed to submit vote"),
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [enabled, hasVoted, isSubmitting, roomCode, roomId],
  );

  return {
    selectedVote,
    hasVoted,
    isSubmitting,
    isCheckingExisting,
    error,
    lastAcceptedMetrics,
    submitVote,
  };
}
