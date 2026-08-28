/**
 * Deterministic room code → Agora channel name.
 * Players and spectators must join the same channel for a match.
 */
export function getAgoraChannel(roomCode: string): string {
  const normalized = roomCode.trim();
  if (!normalized) {
    throw new Error("roomCode is required to build an Agora channel name");
  }
  return `match_${normalized}`;
}
