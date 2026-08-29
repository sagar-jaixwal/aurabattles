"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

import { notifyMatchListRefresh } from "@/lib/match/list-events";
import { routes } from "@/config/routes";
import type { MatchResultPayload } from "@/types/match";
import type { AgoraRole } from "@/types/agora";

type UsePlayerExitOptions = {
  roomCode: string;
  role: AgoraRole;
  enabled: boolean;
  onEnded?: (result: MatchResultPayload) => void;
  /** Called first on exit — disconnect Agora immediately to save minutes. */
  onDisconnect?: () => void;
};

function exitStorageKey(roomCode: string): string {
  return `aurabattles:exit:${roomCode}`;
}

function exitUrl(roomCode: string): string {
  return `/api/matches/${encodeURIComponent(roomCode)}/exit`;
}

/**
 * Best-effort exit ping for tab close / refresh — survives page unload.
 */
function sendExitKeepalive(roomCode: string): void {
  sessionStorage.setItem(exitStorageKey(roomCode), "1");

  const url = exitUrl(roomCode);

  try {
    void fetch(url, {
      method: "POST",
      credentials: "same-origin",
      keepalive: true,
      cache: "no-store",
    }).catch(() => {
      navigator.sendBeacon(url, "");
    });
  } catch {
    navigator.sendBeacon(url, "");
  }
}

export function usePlayerExit({
  roomCode,
  role,
  enabled,
  onEnded,
  onDisconnect,
}: UsePlayerExitOptions) {
  const router = useRouter();
  const exitSentRef = useRef(false);
  const mountGenerationRef = useRef(0);

  const markExitSent = useCallback(() => {
    exitSentRef.current = true;
    sessionStorage.setItem(exitStorageKey(roomCode), "1");
  }, [roomCode]);

  const hasAlreadyExited = useCallback((): boolean => {
    if (exitSentRef.current) {
      return true;
    }
    if (sessionStorage.getItem(exitStorageKey(roomCode))) {
      exitSentRef.current = true;
      return true;
    }
    return false;
  }, [roomCode]);

  const exitMatch = useCallback(
    async (navigateAway = false): Promise<MatchResultPayload | null> => {
      if (role !== "player" || !enabled || hasAlreadyExited()) {
        return null;
      }

      onDisconnect?.();
      markExitSent();

      try {
        const response = await fetch(exitUrl(roomCode), {
          method: "POST",
          credentials: "same-origin",
          keepalive: true,
          cache: "no-store",
        });
        const body = (await response.json().catch(() => null)) as {
          ok?: boolean;
          result?: MatchResultPayload;
          error?: string;
        } | null;

        if (body?.result) {
          onEnded?.(body.result);
        }
        if (response.ok) {
          notifyMatchListRefresh();
        }

        if (navigateAway) {
          router.push(routes.matches);
        }

        return body?.result ?? null;
      } catch {
        if (navigateAway) {
          router.push(routes.matches);
        }
        return null;
      }
    },
    [enabled, hasAlreadyExited, markExitSent, onDisconnect, onEnded, role, roomCode, router],
  );

  useEffect(() => {
    if (role !== "player" || !enabled) {
      return;
    }

    const generation = ++mountGenerationRef.current;

    function sendExitOnPageClose() {
      if (hasAlreadyExited()) {
        return;
      }
      onDisconnect?.();
      markExitSent();
      sendExitKeepalive(roomCode);
    }

    window.addEventListener("pagehide", sendExitOnPageClose);
    window.addEventListener("beforeunload", sendExitOnPageClose);

    return () => {
      window.removeEventListener("pagehide", sendExitOnPageClose);
      window.removeEventListener("beforeunload", sendExitOnPageClose);

      // SPA navigation away — defer so React Strict Mode remount does not end the match.
      const closedGeneration = generation;
      window.setTimeout(() => {
        if (mountGenerationRef.current !== closedGeneration) {
          return;
        }
        if (hasAlreadyExited()) {
          return;
        }
        onDisconnect?.();
        markExitSent();
        sendExitKeepalive(roomCode);
      }, 250);
    };
  }, [enabled, hasAlreadyExited, markExitSent, onDisconnect, role, roomCode]);

  return { exitMatch };
}
