"use client";

import Link from "next/link";

import { useFinishedMatches } from "@/hooks/useFinishedMatches";
import { routes } from "@/config/routes";
import type { FinishedMatch } from "@/types/finished-match";

function formatWhen(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function winnerLine(match: FinishedMatch): string {
  if (match.winner === "player_1") {
    return `${match.player_1_name} won`;
  }
  if (match.winner === "player_2") {
    return `${match.player_2_name} won`;
  }
  if (match.status === "cancelled") {
    return "Cancelled";
  }
  return "Draw";
}

function voteLeader(match: FinishedMatch): string {
  if (match.total_votes <= 0) {
    return "No votes cast";
  }
  if (match.player_1_votes === match.player_2_votes) {
    return `Tied ${match.player_1_votes}–${match.player_2_votes}`;
  }
  if (match.player_1_votes > match.player_2_votes) {
    return `${match.player_1_name} ${match.player_1_votes} votes`;
  }
  return `${match.player_2_name} ${match.player_2_votes} votes`;
}

export function BattleHistoryList() {
  const { matches, isLoading, error } = useFinishedMatches();

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Battle history
        </h1>
        <p className="max-w-md text-sm text-muted md:text-base">
          Past battles ranked by most viewers. See who fought, who watched, and
          who got more votes.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <div className="h-24 animate-pulse rounded-2xl bg-border/60" />
          <div className="h-24 animate-pulse rounded-2xl bg-border/60" />
        </div>
      ) : null}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {!isLoading && !error && matches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface/60 px-4 py-10 text-center">
          <p className="text-sm font-medium text-foreground">No finished battles yet</p>
          <p className="mt-1 text-xs text-muted">
            After matches end, they will show up here.
          </p>
          <Link
            href={routes.lobby}
            className="mt-4 inline-flex text-sm font-medium text-accent underline-offset-4 hover:underline"
          >
            Find a battle
          </Link>
        </div>
      ) : null}

      <ul className="space-y-3">
        {matches.map((match, index) => (
          <li key={match.id}>
            <Link
              href={routes.results(match.room_code)}
              className="block rounded-2xl border border-border bg-surface/80 px-4 py-3 transition-colors hover:border-accent/40 hover:bg-accent-soft/20"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {index === 0 && match.peak_viewer_count > 0 ? (
                      <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
                        Most viewed
                      </span>
                    ) : null}
                    <span className="text-sm font-semibold text-foreground">
                      {match.player_1_name} vs {match.player_2_name}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    <span className="font-mono">{match.room_code}</span>
                    {match.finished_at ? (
                      <>
                        <span className="mx-1.5 text-border">·</span>
                        {formatWhen(match.finished_at)}
                      </>
                    ) : null}
                  </p>
                </div>
                <p className="text-sm font-semibold text-accent">
                  {winnerLine(match)}
                </p>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <Stat label="Watched" value={`${match.peak_viewer_count}`} />
                <Stat label="Votes" value={`${match.total_votes}`} />
                <Stat
                  label={match.player_1_name}
                  value={`${match.player_1_votes} (${Number(match.player_1_percentage).toFixed(0)}%)`}
                />
                <Stat
                  label={match.player_2_name}
                  value={`${match.player_2_votes} (${Number(match.player_2_percentage).toFixed(0)}%)`}
                />
              </div>
              <p className="mt-2 text-xs text-muted">{voteLeader(match)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-background/70 px-2.5 py-2">
      <p className="truncate text-[10px] uppercase tracking-[0.12em] text-muted">
        {label}
      </p>
      <p className="mt-0.5 truncate font-semibold tabular-nums text-foreground">
        {value}
      </p>
    </div>
  );
}
