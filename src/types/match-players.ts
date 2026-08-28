import type { AgoraPlayerSlot } from "@/types/agora";

export type MatchPlayerNames = Record<AgoraPlayerSlot, string>;

export function buildMatchPlayerNames(
  rows: Array<{ player_slot: number; display_name: string | null }>,
): MatchPlayerNames {
  const names: MatchPlayerNames = {
    1: "Player 1",
    2: "Player 2",
  };

  for (const row of rows) {
    if (row.player_slot !== 1 && row.player_slot !== 2) {
      continue;
    }
    if (row.display_name?.trim()) {
      names[row.player_slot] = row.display_name.trim();
    }
  }

  return names;
}
