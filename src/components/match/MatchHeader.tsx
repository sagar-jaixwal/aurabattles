import { MatchViewers } from "@/components/match/MatchViewers";

import type { MatchPlayerNames } from "@/types/match-players";

type MatchHeaderProps = {
  roomCode: string;
  role: "player" | "spectator";
  playerSlot?: 1 | 2;
  playerNames?: MatchPlayerNames;
  viewerCount?: number;
  spectatorCount?: number;
};

export function MatchHeader({
  roomCode,
  role,
  playerSlot,
  playerNames,
  viewerCount = 0,
  spectatorCount,
}: MatchHeaderProps) {
  const roleLabel =
    role === "player"
      ? playerNames?.[playerSlot ?? 1] ?? `Player ${playerSlot ?? ""}`.trim()
      : "Spectator";
  const matchupLabel = playerNames
    ? `${playerNames[1]} vs ${playerNames[2]}`
    : null;

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Match
        </h1>
        <p className="text-sm text-muted md:text-base">
          {matchupLabel ? (
            <>
              <span className="font-medium text-foreground">{matchupLabel}</span>
              <span className="mx-2 text-border">·</span>
            </>
          ) : null}
          Room <span className="font-mono text-foreground">{roomCode}</span>
          <span className="mx-2 text-border">·</span>
          {roleLabel}
        </p>
      </div>
      <MatchViewers count={viewerCount} spectatorCount={spectatorCount} />
    </div>
  );
}
