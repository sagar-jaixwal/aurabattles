"use client";

import Link from "next/link";

import { routes } from "@/config/routes";
import {
  winnerHeadline,
  type MatchResultPayload,
  type MatchWinner,
} from "@/types/match";
import type { MatchPlayerNames } from "@/types/match-players";

type MatchResultProps = {
  result: MatchResultPayload;
  playerNames?: MatchPlayerNames;
};

function winnerLabel(
  winner: MatchWinner,
  playerNames?: MatchPlayerNames,
): string {
  if (winner === "player_1") {
    return playerNames?.[1] ?? "Player 1";
  }
  if (winner === "player_2") {
    return playerNames?.[2] ?? "Player 2";
  }
  return "Draw";
}

function winnerEmoji(winner: MatchWinner): string {
  return winner === "draw" ? "🤝" : "🏆";
}

/**
 * Presentational results UI.
 * Winner/totals must come from server payload — never recomputed here.
 */
export function MatchResult({ result, playerNames }: MatchResultProps) {
  const {
    roomCode,
    winner,
    player1Votes,
    player2Votes,
    player1Percentage,
    player2Percentage,
    totalVotes,
  } = result;

  return (
    <section className="flex flex-1 flex-col gap-6">
      <div className="space-y-1 text-center md:text-left">
        <p className="text-sm text-muted">
          Room <span className="font-mono text-foreground">{roomCode}</span>
        </p>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Results
        </h1>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-6 rounded-2xl border border-border bg-surface/70 px-6 py-14 text-center">
        <p className="text-4xl" aria-hidden>
          {winnerEmoji(winner)}
        </p>
        <p className="text-xl font-semibold tracking-tight md:text-2xl">
          {winnerHeadline(winner, winnerLabel(winner, playerNames))}
        </p>
        <p className="text-sm text-muted">
          {totalVotes} total vote{totalVotes === 1 ? "" : "s"}
        </p>

        <div className="grid w-full max-w-md grid-cols-2 gap-4 pt-2">
          <ScoreColumn
            label={playerNames?.[1] ?? "Player 1"}
            percentage={player1Percentage}
            votes={player1Votes}
            highlight={winner === "player_1"}
          />
          <ScoreColumn
            label={playerNames?.[2] ?? "Player 2"}
            percentage={player2Percentage}
            votes={player2Votes}
            highlight={winner === "player_2"}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link
          href={routes.lobby}
          className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          Play again
        </Link>
        <Link
          href={routes.resultsHome}
          className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-medium transition-colors hover:bg-accent-soft/40"
        >
          All battles
        </Link>
        <Link
          href={routes.home}
          className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-medium transition-colors hover:bg-accent-soft/40"
        >
          Exit
        </Link>
      </div>
    </section>
  );
}

function ScoreColumn({
  label,
  percentage,
  votes,
  highlight,
}: {
  label: string;
  percentage: number;
  votes: number;
  highlight: boolean;
}) {
  return (
    <div
      className={[
        "rounded-xl border px-3 py-4",
        highlight
          ? "border-accent bg-accent-soft/40"
          : "border-border bg-background/60",
      ].join(" ")}
    >
      <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold tabular-nums">
        {percentage.toFixed(percentage % 1 === 0 ? 0 : 1)}%
      </p>
      <p className="mt-1 text-sm text-muted tabular-nums">{votes} votes</p>
    </div>
  );
}
