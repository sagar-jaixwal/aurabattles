"use client";

import { useEffect } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";

import { getRoomRealtimeTopic } from "@/lib/realtime/channels";
import { createClient } from "@/lib/supabase/client";
import type { MatchResultPayload } from "@/types/match";

type RoomRow = {
  id: string;
  status: string;
};

type UseMatchEndedRealtimeOptions = {
  roomId: string;
  roomCode: string;
  enabled?: boolean;
  onEnded: (result: MatchResultPayload) => void;
};

export function useMatchEndedRealtime({
  roomId,
  roomCode,
  enabled = true,
  onEnded,
}: UseMatchEndedRealtimeOptions) {
  useEffect(() => {
    if (!enabled || !roomId || !roomCode) {
      return;
    }

    let cancelled = false;
    const supabase = createClient();
    const topic = `${getRoomRealtimeTopic(roomCode)}:status`;

    async function fetchResult() {
      const response = await fetch(
        `/api/matches/${encodeURIComponent(roomCode)}`,
        { credentials: "same-origin", cache: "no-store" },
      );
      const body = (await response.json().catch(() => null)) as {
        result?: MatchResultPayload;
      } | null;

      if (!cancelled && body?.result) {
        onEnded(body.result);
      }
    }

    const channel = supabase
      .channel(topic)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "rooms",
          filter: `id=eq.${roomId}`,
        },
        (payload: RealtimePostgresChangesPayload<RoomRow>) => {
          const row = payload.new as RoomRow | undefined;
          const status = row?.status;
          if (status === "finished" || status === "cancelled") {
            void fetchResult();
          }
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [enabled, onEnded, roomCode, roomId]);
}
