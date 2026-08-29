/**
 * Room-scoped Supabase Realtime channel topic (ARCHITECTURE.md §5.22).
 * Example: room:RM_A123
 */
export function getRoomRealtimeTopic(roomCode: string): string {
  const normalized = roomCode.trim();
  if (!normalized) {
    throw new Error("roomCode is required for a realtime topic");
  }
  return `room:${normalized}`;
}

/** Global presence channel — one key per browser tab / signed-in user. */
export const SITE_ONLINE_TOPIC = "site:online";

/** Room meme-reaction broadcast channel. */
export function getRoomMemeTopic(roomCode: string): string {
  return `${getRoomRealtimeTopic(roomCode)}:memes`;
}
