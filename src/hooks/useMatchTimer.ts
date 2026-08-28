"use client";

import { useEffect, useState } from "react";

import {
  formatCountdown,
  getRemainingMs,
  parseTimestamp,
} from "@/lib/utils/timer";

export type UseMatchTimerOptions = {
  startedAt?: string | Date | null;
  endsAt?: string | Date | null;
  /** Tick interval for UI refresh. Default 250ms. */
  intervalMs?: number;
};

export type UseMatchTimerResult = {
  remainingMs: number;
  remainingSeconds: number;
  display: string;
  isFinished: boolean;
  hasDeadline: boolean;
  hasStarted: boolean;
};

/**
 * Local countdown derived from server `ends_at`.
 * Does not write to the database — display only; server stays authoritative.
 */
export function useMatchTimer({
  startedAt = null,
  endsAt = null,
  intervalMs = 250,
}: UseMatchTimerOptions): UseMatchTimerResult {
  const [nowMs, setNowMs] = useState(() => Date.now());

  const endsAtMs = parseTimestamp(endsAt);
  const startedAtMs = parseTimestamp(startedAt);
  const hasDeadline = endsAtMs != null;
  const hasStarted = startedAtMs != null && startedAtMs <= nowMs;
  const remainingMs = getRemainingMs(endsAt, nowMs);
  const isFinished = hasDeadline && remainingMs <= 0;

  useEffect(() => {
    if (!hasDeadline) {
      return;
    }

    const syncFromWallClock = () => {
      setNowMs(Date.now());
    };

    // Immediate sync (covers mount + returning from background).
    syncFromWallClock();

    if (getRemainingMs(endsAt) <= 0) {
      return;
    }

    const intervalId = window.setInterval(() => {
      const nextNow = Date.now();
      setNowMs(nextNow);
      if (getRemainingMs(endsAt, nextNow) <= 0) {
        window.clearInterval(intervalId);
      }
    }, intervalMs);

    const onVisibilityOrFocus = () => {
      // Background tabs throttle intervals — resync from ends_at on resume.
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }
      syncFromWallClock();
    };

    document.addEventListener("visibilitychange", onVisibilityOrFocus);
    window.addEventListener("focus", onVisibilityOrFocus);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      window.removeEventListener("focus", onVisibilityOrFocus);
    };
  }, [endsAt, hasDeadline, intervalMs]);

  return {
    remainingMs,
    remainingSeconds: Math.ceil(remainingMs / 1000),
    display: formatCountdown(remainingMs),
    isFinished,
    hasDeadline,
    hasStarted,
  };
}
