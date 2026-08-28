"use client";

import { useCallback, useRef, useState } from "react";

import { notifyMatchListRefresh } from "@/lib/match/list-events";
import type { MatchResultPayload } from "@/types/match";

type UseFinalizeMatchResult = {
  result: MatchResultPayload | null;
  isFinalizing: boolean;
  error: Error | null;
  finalize: () => Promise<MatchResultPayload | null>;
  applyResult: (payload: MatchResultPayload) => void;
};

/**
 * Calls server finalization. Winner is never computed on the client.
 */
export function useFinalizeMatch(roomCode: string): UseFinalizeMatchResult {
  const [result, setResult] = useState<MatchResultPayload | null>(null);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const inFlightRef = useRef(false);
  const resultRef = useRef<MatchResultPayload | null>(null);

  const applyResult = useCallback((payload: MatchResultPayload) => {
    resultRef.current = payload;
    setResult(payload);
    setError(null);
    notifyMatchListRefresh();
  }, []);

  const finalize = useCallback(async () => {
    if (resultRef.current) {
      return resultRef.current;
    }
    if (inFlightRef.current) {
      return null;
    }

    inFlightRef.current = true;
    setIsFinalizing(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/matches/${encodeURIComponent(roomCode)}/finalize`,
        { method: "POST" },
      );
      const body = (await response.json().catch(() => null)) as
        | { ok?: boolean; result?: MatchResultPayload; error?: string }
        | null;

      if (!response.ok || !body?.result) {
        throw new Error(body?.error ?? `Finalize failed (${response.status})`);
      }

      resultRef.current = body.result;
      setResult(body.result);
      notifyMatchListRefresh();
      return body.result;
    } catch (err) {
      const next =
        err instanceof Error ? err : new Error("Failed to finalize match");
      setError(next);
      return null;
    } finally {
      inFlightRef.current = false;
      setIsFinalizing(false);
    }
  }, [roomCode]);

  return {
    result,
    isFinalizing,
    error,
    finalize,
    applyResult,
  };
}
