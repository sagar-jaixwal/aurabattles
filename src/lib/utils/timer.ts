/**
 * UI-only countdown helpers. Official match end is always `rooms.ends_at` on the server.
 */

export function parseTimestamp(value: string | Date | null | undefined): number | null {
  if (!value) {
    return null;
  }
  const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

export function getRemainingMs(
  endsAt: string | Date | null | undefined,
  nowMs: number = Date.now(),
): number {
  const endsAtMs = parseTimestamp(endsAt);
  if (endsAtMs == null) {
    return 0;
  }
  return Math.max(0, endsAtMs - nowMs);
}

export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
