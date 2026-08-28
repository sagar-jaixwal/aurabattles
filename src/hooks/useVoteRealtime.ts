"use client";

import { useEffect, useState } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";

import { getRoomRealtimeTopic } from "@/lib/realtime/channels";
import { createClient } from "@/lib/supabase/client";
import {
  toVoteMetrics,
  type VoteMetrics,
  type VoteMetricsRow,
} from "@/types/voting";

export type UseVoteRealtimeOptions = {
  /** Database room UUID — used to filter vote_metrics rows. */
  roomId: string;
  /** Public room code — used for the room-specific realtime topic. */
  roomCode: string;
  /** When false, skip subscribe (e.g. room not ready). Default true. */
  enabled?: boolean;
};

export type UseVoteRealtimeResult = {
  metrics: VoteMetrics | null;
  isLoading: boolean;
  error: Error | null;
  /** Realtime channel topic, e.g. room:RM_A123 */
  topic: string;
};

function isVoteMetricsRow(value: unknown): value is VoteMetricsRow {
  if (!value || typeof value !== "object") {
    return false;
  }

  const row = value as Record<string, unknown>;
  return (
    typeof row.room_id === "string" &&
    typeof row.player_1_votes === "number" &&
    typeof row.player_2_votes === "number" &&
    typeof row.total_votes === "number"
  );
}

function metricsFromPayload(
  payload: RealtimePostgresChangesPayload<VoteMetricsRow>,
): VoteMetrics | null {
  const row = payload.new;
  if (!isVoteMetricsRow(row)) {
    return null;
  }
  return toVoteMetrics(row);
}

/**
 * Subscribe to authoritative vote_metrics for a room.
 * Totals/percentages always come from Postgres — never recomputed here.
 */
export function useVoteRealtime({
  roomId,
  roomCode,
  enabled = true,
}: UseVoteRealtimeOptions): UseVoteRealtimeResult {
  const topic = getRoomRealtimeTopic(roomCode);
  const [metrics, setMetrics] = useState<VoteMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(enabled));
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !roomId || !roomCode) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    const supabase = createClient();

    async function loadInitialMetrics() {
      setIsLoading(true);
      setError(null);

      const { data, error: queryError } = await supabase
        .from("vote_metrics")
        .select(
          "room_id, player_1_votes, player_2_votes, total_votes, player_1_percentage, player_2_percentage, updated_at",
        )
        .eq("room_id", roomId)
        .maybeSingle();

      if (cancelled) {
        return;
      }

      if (queryError) {
        setError(new Error(queryError.message));
        setIsLoading(false);
        return;
      }

      if (data) {
        setMetrics(toVoteMetrics(data as VoteMetricsRow));
      } else {
        setMetrics(null);
      }

      setIsLoading(false);
    }

    void loadInitialMetrics();

    const channel = supabase
      .channel(topic)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "vote_metrics",
          filter: `room_id=eq.${roomId}`,
        },
        (payload: RealtimePostgresChangesPayload<VoteMetricsRow>) => {
          if (cancelled) {
            return;
          }

          if (payload.eventType === "DELETE") {
            setMetrics(null);
            return;
          }

          const next = metricsFromPayload(payload);
          if (next) {
            setMetrics(next);
            setError(null);
          }
        },
      )
      .subscribe((status, err) => {
        if (cancelled) {
          return;
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setError(
            err instanceof Error
              ? err
              : new Error(`Realtime subscription failed (${status})`),
          );
        }
      });

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [enabled, roomCode, roomId, topic]);

  return {
    metrics,
    isLoading,
    error,
    topic,
  };
}
