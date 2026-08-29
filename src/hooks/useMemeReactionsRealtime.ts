"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { getMemeById, type MemeEntry } from "@/lib/meme/catalog";
import { getRoomMemeTopic } from "@/lib/realtime/channels";
import { createClient } from "@/lib/supabase/client";
import type { AgoraPlayerSlot } from "@/types/agora";

export const MEME_REACTION_TTL_MS = 3_500;

export type ActiveMemeReaction = {
  meme: MemeEntry;
  expiresAt: number;
};

type MemeReactionPayload = {
  playerSlot: AgoraPlayerSlot;
  memeId: string;
  gifUrl: string;
  displayName: string;
  at: number;
};

type UseMemeReactionsRealtimeOptions = {
  roomCode: string;
  enabled?: boolean;
};

type UseMemeReactionsRealtimeResult = {
  activeBySlot: Partial<Record<AgoraPlayerSlot, ActiveMemeReaction>>;
  publishReaction: (
    playerSlot: AgoraPlayerSlot,
    meme: Pick<MemeEntry, "id" | "gifUrl" | "displayName">,
  ) => void;
};

function isPlayerSlot(value: unknown): value is AgoraPlayerSlot {
  return value === 1 || value === 2;
}

/**
 * Syncs short-lived meme GIF overlays across everyone in the match room.
 */
export function useMemeReactionsRealtime({
  roomCode,
  enabled = true,
}: UseMemeReactionsRealtimeOptions): UseMemeReactionsRealtimeResult {
  const [activeBySlot, setActiveBySlot] = useState<
    Partial<Record<AgoraPlayerSlot, ActiveMemeReaction>>
  >({});
  const channelRef = useRef<ReturnType<
    ReturnType<typeof createClient>["channel"]
  > | null>(null);
  const clearTimersRef = useRef<Partial<Record<AgoraPlayerSlot, number>>>({});

  const applyReaction = useCallback(
    (
      playerSlot: AgoraPlayerSlot,
      meme: Pick<MemeEntry, "id" | "gifUrl" | "displayName">,
    ) => {
      const resolved: MemeEntry =
        getMemeById(meme.id) ??
        ({
          id: meme.id,
          gifUrl: meme.gifUrl,
          displayName: meme.displayName,
        } satisfies MemeEntry);

      if (!resolved.gifUrl) {
        return;
      }

      const expiresAt = Date.now() + MEME_REACTION_TTL_MS;
      setActiveBySlot((prev) => ({
        ...prev,
        [playerSlot]: { meme: resolved, expiresAt },
      }));

      const existing = clearTimersRef.current[playerSlot];
      if (existing != null) {
        window.clearTimeout(existing);
      }

      clearTimersRef.current[playerSlot] = window.setTimeout(() => {
        setActiveBySlot((prev) => {
          const current = prev[playerSlot];
          if (!current || current.expiresAt > Date.now() + 50) {
            return prev;
          }
          const next = { ...prev };
          delete next[playerSlot];
          return next;
        });
      }, MEME_REACTION_TTL_MS);
    },
    [],
  );

  const publishReaction = useCallback(
    (
      playerSlot: AgoraPlayerSlot,
      meme: Pick<MemeEntry, "id" | "gifUrl" | "displayName">,
    ) => {
      applyReaction(playerSlot, meme);

      const channel = channelRef.current;
      if (!channel) {
        return;
      }

      const payload: MemeReactionPayload = {
        playerSlot,
        memeId: meme.id,
        gifUrl: meme.gifUrl,
        displayName: meme.displayName,
        at: Date.now(),
      };

      void channel.send({
        type: "broadcast",
        event: "meme_reaction",
        payload,
      });
    },
    [applyReaction],
  );

  useEffect(() => {
    if (!enabled || !roomCode) {
      return;
    }

    const supabase = createClient();
    const topic = getRoomMemeTopic(roomCode);
    const channel = supabase.channel(topic, {
      config: { broadcast: { self: false } },
    });

    channel.on("broadcast", { event: "meme_reaction" }, ({ payload }) => {
      const data = payload as Partial<MemeReactionPayload>;
      if (
        !isPlayerSlot(data.playerSlot) ||
        typeof data.memeId !== "string" ||
        typeof data.gifUrl !== "string"
      ) {
        return;
      }
      applyReaction(data.playerSlot, {
        id: data.memeId,
        gifUrl: data.gifUrl,
        displayName:
          typeof data.displayName === "string" && data.displayName.trim()
            ? data.displayName
            : "Meme",
      });
    });

    channel.subscribe();
    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      Object.values(clearTimersRef.current).forEach((timerId) => {
        if (timerId != null) {
          window.clearTimeout(timerId);
        }
      });
      clearTimersRef.current = {};
      void supabase.removeChannel(channel);
    };
  }, [applyReaction, enabled, roomCode]);

  return { activeBySlot, publishReaction };
}
