"use client";

import type { MatchPlayerNames } from "@/types/match-players";
import type { VoteMetrics } from "@/types/voting";

type VoteBarsProps = {
  /** Authoritative metrics from Postgres / realtime — never client-calculated. */
  metrics: VoteMetrics | null;
  isLoading?: boolean;
  playerNames?: MatchPlayerNames;
};

function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  if (value > 100) return 100;
  return value;
}

export function VoteBars({
  metrics,
  isLoading = false,
  playerNames,
}: VoteBarsProps) {
  const player1Percentage = clampPercent(metrics?.player1Percentage ?? 0);
  const player2Percentage = clampPercent(metrics?.player2Percentage ?? 0);
  const totalVotes = metrics?.totalVotes ?? 0;

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-surface/70 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-tight">Live votes</h2>
        <p className="text-xs text-muted">
          {isLoading && !metrics
            ? "Loading…"
            : `${totalVotes} vote${totalVotes === 1 ? "" : "s"}`}
        </p>
      </div>

      <div className="space-y-3">
        <VoteBarRow
          label={playerNames?.[1] ?? "Player 1"}
          percentage={player1Percentage}
          votes={metrics?.player1Votes ?? 0}
        />
        <VoteBarRow
          label={playerNames?.[2] ?? "Player 2"}
          percentage={player2Percentage}
          votes={metrics?.player2Votes ?? 0}
        />
      </div>
    </div>
  );
}

function VoteBarRow({
  label,
  percentage,
  votes,
}: {
  label: string;
  percentage: number;
  votes: number;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium text-foreground">{label}</span>
        <span className="tabular-nums text-muted">
          {percentage.toFixed(percentage % 1 === 0 ? 0 : 1)}%
          <span className="ml-2 text-xs">({votes})</span>
        </span>
      </div>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-border"
        role="meter"
        aria-label={`${label} vote share`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percentage)}
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
