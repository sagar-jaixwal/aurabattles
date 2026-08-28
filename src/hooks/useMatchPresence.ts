"use client";

import { useEffect, useRef, useState } from "react";

import { notifyMatchListRefresh } from "@/lib/match/list-events";
import { getRoomRealtimeTopic } from "@/lib/realtime/channels";
import { createClient } from "@/lib/supabase/client";
import type { AgoraRole } from "@/types/agora";

type PresenceMeta = {
  role?: AgoraRole;
};

function countPresence(state: Record<string, PresenceMeta[]>): {
  total: number;
  spectators: number;
  players: number;
} {
  const entries = Object.values(state).flat();
  const spectators = entries.filter((e) => e.role === "spectator").length;
  const players = entries.filter((e) => e.role === "player").length;
  return {
    total: entries.length,
    spectators,
    players,
  };
}

type UseMatchPresenceOptions = {
  roomId?: string;
  roomCode: string;
  role: AgoraRole;
  enabled?: boolean;
  /** When true, close the match server-side if no players remain. */
  closeWhenNoPlayers?: boolean;
};

type UseMatchPresenceResult = {
  viewerCount: number;
  spectatorCount: number;
  playerCount: number;
};

/**
 * Tracks how many clients are on the match page via Supabase Presence.
 */
export function useMatchPresence({
  roomId,
  roomCode,
  role,
  enabled = true,
  closeWhenNoPlayers = false,
}: UseMatchPresenceOptions): UseMatchPresenceResult {
  const [viewerCount, setViewerCount] = useState(0);
  const [spectatorCount, setSpectatorCount] = useState(0);
  const [playerCount, setPlayerCount] = useState(0);
  const syncTimeoutRef = useRef<number | null>(null);
  const closeTimeoutRef = useRef<number | null>(null);
  const closeRequestedRef = useRef(false);

  useEffect(() => {
    if (!enabled || !roomCode) {
      return;
    }

    let cancelled = false;
    const supabase = createClient();
    const topic = `${getRoomRealtimeTopic(roomCode)}:presence`;

    async function subscribe() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || cancelled) {
        return null;
      }

      const channel = supabase.channel(topic, {
        config: { presence: { key: user.id } },
      });

      channel.on("presence", { event: "sync" }, () => {
        if (cancelled) return;
        const counts = countPresence(
          channel.presenceState() as Record<string, PresenceMeta[]>,
        );
        setViewerCount(counts.total);
        setSpectatorCount(counts.spectators);
        setPlayerCount(counts.players);

        if (
          closeWhenNoPlayers &&
          roomId &&
          counts.players === 0 &&
          !closeRequestedRef.current
        ) {
          if (closeTimeoutRef.current != null) {
            window.clearTimeout(closeTimeoutRef.current);
          }
          closeTimeoutRef.current = window.setTimeout(() => {
            if (closeRequestedRef.current) {
              return;
            }
            closeRequestedRef.current = true;
            void fetch(
              `/api/matches/${encodeURIComponent(roomCode)}/close-if-empty`,
              { method: "POST", credentials: "same-origin", keepalive: true },
            ).then(() => {
              notifyMatchListRefresh();
            });
          }, 2000);
        }

        if (syncTimeoutRef.current != null) {
          window.clearTimeout(syncTimeoutRef.current);
        }
        syncTimeoutRef.current = window.setTimeout(() => {
          void fetch(`/api/matches/${encodeURIComponent(roomCode)}/viewers`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ count: counts.total }),
          });
        }, 2500);
      });

      channel.subscribe(async (status) => {
        if (status === "SUBSCRIBED" && !cancelled) {
          await channel.track({
            role,
            online_at: new Date().toISOString(),
          });
        }
      });

      return channel;
    }

    let channel: Awaited<ReturnType<typeof subscribe>> = null;

    async function flushViewerCount(
      activeChannel: NonNullable<Awaited<ReturnType<typeof subscribe>>>,
    ) {
      try {
        await activeChannel.untrack();
      } catch {
        // Best-effort — page may already be unloading.
      }

      const counts = countPresence(
        activeChannel.presenceState() as Record<string, PresenceMeta[]>,
      );

      void fetch(`/api/matches/${encodeURIComponent(roomCode)}/viewers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: counts.total }),
        credentials: "same-origin",
        keepalive: true,
      });
    }

    void subscribe().then((ch) => {
      channel = ch;
    });

    return () => {
      cancelled = true;
      if (syncTimeoutRef.current != null) {
        window.clearTimeout(syncTimeoutRef.current);
      }
      if (closeTimeoutRef.current != null) {
        window.clearTimeout(closeTimeoutRef.current);
      }
      if (channel) {
        void flushViewerCount(channel).finally(() => {
          void supabase.removeChannel(channel!);
        });
      }
    };
  }, [closeWhenNoPlayers, enabled, role, roomCode, roomId]);

  return { viewerCount, spectatorCount, playerCount };
}
