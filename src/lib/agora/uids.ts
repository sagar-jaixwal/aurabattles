import type { AgoraPlayerSlot } from "@/types/agora";

/** Stable Agora UIDs for match players (ARCHITECTURE.md §3.4). */
export const PLAYER_AGORA_UID: Record<AgoraPlayerSlot, number> = {
  1: 10001,
  2: 10002,
};

export function getPlayerAgoraUid(playerSlot: AgoraPlayerSlot): number {
  return PLAYER_AGORA_UID[playerSlot];
}

export function getPlayerSlotForAgoraUid(
  uid: number,
): AgoraPlayerSlot | null {
  if (uid === PLAYER_AGORA_UID[1]) return 1;
  if (uid === PLAYER_AGORA_UID[2]) return 2;
  return null;
}
