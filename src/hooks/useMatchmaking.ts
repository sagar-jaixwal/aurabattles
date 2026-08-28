"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { routes } from "@/config/routes";

export type MatchmakingStatus =
  | "idle"
  | "searching"
  | "matched"
  | "error"
  | "unauthenticated";

type UseMatchmakingResult = {
  status: MatchmakingStatus;
  roomCode: string | null;
  error: string | null;
  join: () => Promise<void>;
  leave: () => Promise<void>;
};

type MatchmakingPayload = {
  ok?: boolean;
  status?: string;
  room_code?: string;
  room_id?: string;
  error?: string;
};

type FetchJsonResult<T> =
  | { ok: true; data: T; response: Response }
  | { ok: false; error: string; response?: Response };

const POLL_INTERVAL_MS = 3_000;
const MAX_POLL_ATTEMPTS = 40;

async function fetchMatchmaking<T>(
  input: RequestInfo,
  init?: RequestInit,
): Promise<FetchJsonResult<T>> {
  try {
    const response = await fetch(input, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
    });

    const data = (await response.json().catch(() => null)) as T | null;

    if (!response.ok) {
      const message =
        (data as { error?: string } | null)?.error ??
        `Request failed (${response.status})`;
      return { ok: false, error: message, response };
    }

    return { ok: true, data: (data ?? ({} as T)) as T, response };
  } catch {
    return {
      ok: false,
      error: "Network error — check your connection and try again.",
    };
  }
}

function readRoomCode(body: MatchmakingPayload | null | undefined): string | null {
  if (!body?.room_code || typeof body.room_code !== "string") {
    return null;
  }
  return body.room_code;
}

/**
 * Matchmaking is opt-in only. Never auto-join — only users who tap
 * "Find a battle" enter the player queue.
 */
export function useMatchmaking(autoJoin = false): UseMatchmakingResult {
  const router = useRouter();
  const [status, setStatus] = useState<MatchmakingStatus>("idle");
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pollingRef = useRef<number | null>(null);
  const inQueueRef = useRef(false);
  const activeRef = useRef(true);
  const navigatingRef = useRef(false);
  const pollInFlightRef = useRef(false);
  const pollAttemptsRef = useRef(0);
  const autoJoinedRef = useRef(false);

  const stopPolling = useCallback(() => {
    if (pollingRef.current != null) {
      window.clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
    pollAttemptsRef.current = 0;
  }, []);

  const handleMatched = useCallback(
    (code: string) => {
      if (navigatingRef.current || !activeRef.current) {
        return;
      }
      navigatingRef.current = true;
      inQueueRef.current = false;
      stopPolling();
      setRoomCode(code);
      setStatus("matched");
      router.push(routes.match(code));
    },
    [router, stopPolling],
  );

  const refreshStatus = useCallback(async () => {
    if (
      !activeRef.current ||
      navigatingRef.current ||
      pollInFlightRef.current ||
      document.hidden ||
      !inQueueRef.current
    ) {
      return;
    }

    pollInFlightRef.current = true;
    pollAttemptsRef.current += 1;

    if (pollAttemptsRef.current > MAX_POLL_ATTEMPTS) {
      stopPolling();
      inQueueRef.current = false;
      setStatus("error");
      setError("Matchmaking timed out. Try joining again.");
      pollInFlightRef.current = false;
      return;
    }

    const result = await fetchMatchmaking<MatchmakingPayload>(
      "/api/matchmaking/status",
    );

    pollInFlightRef.current = false;

    if (!activeRef.current || navigatingRef.current || !inQueueRef.current) {
      return;
    }

    if (!result.ok) {
      if (result.response?.status === 401) {
        stopPolling();
        inQueueRef.current = false;
        setStatus("unauthenticated");
        setError("Sign in to join the lobby");
        return;
      }
      setError(result.error);
      return;
    }

    const body = result.data;
    const code = readRoomCode(body);

    if (body.status === "matched" && code) {
      handleMatched(code);
      return;
    }

    if (body.status === "waiting") {
      setStatus("searching");
      setError(null);
      return;
    }

    stopPolling();
    inQueueRef.current = false;
    setStatus("idle");
  }, [handleMatched, stopPolling]);

  const startPolling = useCallback(() => {
    stopPolling();
    pollAttemptsRef.current = 0;
    pollingRef.current = window.setInterval(() => {
      void refreshStatus();
    }, POLL_INTERVAL_MS);
  }, [refreshStatus, stopPolling]);

  const join = useCallback(async () => {
    if (!activeRef.current || navigatingRef.current) {
      return;
    }

    setError(null);
    setStatus("searching");
    inQueueRef.current = true;

    const result = await fetchMatchmaking<MatchmakingPayload>(
      "/api/matchmaking/join",
      { method: "POST" },
    );

    if (!activeRef.current || navigatingRef.current) {
      return;
    }

    if (!result.ok) {
      inQueueRef.current = false;
      if (result.response?.status === 401) {
        setStatus("unauthenticated");
        setError("Sign in to join the lobby");
        return;
      }
      setStatus("error");
      setError(result.error);
      return;
    }

    const body = result.data;
    const code = readRoomCode(body);

    if (body.status === "matched" && code) {
      handleMatched(code);
      return;
    }

    if (body.status !== "waiting") {
      inQueueRef.current = false;
      setStatus("error");
      setError("Unexpected matchmaking response. Try again.");
      return;
    }

    setStatus("searching");
    startPolling();
    void refreshStatus();
  }, [handleMatched, refreshStatus, startPolling]);

  const leave = useCallback(async () => {
    stopPolling();
    inQueueRef.current = false;
    navigatingRef.current = false;
    await fetchMatchmaking("/api/matchmaking/leave", { method: "POST" });
    if (activeRef.current) {
      setStatus("idle");
      setRoomCode(null);
      setError(null);
    }
  }, [stopPolling]);

  useEffect(() => {
    activeRef.current = true;

    if (autoJoin && !autoJoinedRef.current) {
      autoJoinedRef.current = true;
      void join();
    }

    return () => {
      activeRef.current = false;
      stopPolling();
      // Leaving the lobby cancels the queue — unless we are navigating into a match.
      if (inQueueRef.current && !navigatingRef.current) {
        inQueueRef.current = false;
        void fetchMatchmaking("/api/matchmaking/leave", {
          method: "POST",
          keepalive: true,
        });
      }
    };
  }, [autoJoin, join, stopPolling]);

  useEffect(() => {
    function onVisibilityChange() {
      if (document.hidden) {
        return;
      }
      if (pollingRef.current != null && inQueueRef.current) {
        void refreshStatus();
      }
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [refreshStatus]);

  return {
    status,
    roomCode,
    error,
    join,
    leave,
  };
}
