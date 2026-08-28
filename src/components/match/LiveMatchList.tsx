"use client";

import Link from "next/link";

import { MatchViewers } from "@/components/match/MatchViewers";
import { routes } from "@/config/routes";
import { useLiveMatches } from "@/hooks/useLiveMatches";

function formatTimeLeft(endsAt: string | null): string | null {
  if (!endsAt) return null;
  const ms = new Date(endsAt).getTime() - Date.now();
  if (ms <= 0) return "Ending soon";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")} left`;
}

function formatPlayerLine(match: {
  player_1_name?: string;
  player_2_name?: string;
}): string {
  const p1 = match.player_1_name?.trim() || "Player 1";
  const p2 = match.player_2_name?.trim() || "Player 2";
  return `${p1} vs ${p2}`;
}

export function LiveMatchList() {
  const { matches, isLoading, error } = useLiveMatches();

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Live matches</h2>
          <p className="text-xs text-muted">
            Sorted by most viewers. Tap a match to watch and vote.
          </p>
        </div>
        {!isLoading ? (
          <span className="text-xs font-medium text-muted">
            {matches.length} live
          </span>
        ) : null}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <div className="h-16 animate-pulse rounded-2xl bg-border/60" />
          <div className="h-16 animate-pulse rounded-2xl bg-border/60" />
        </div>
      ) : null}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {!isLoading && !error && matches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface/60 px-4 py-10 text-center">
          <p className="text-sm font-medium text-foreground">No live matches</p>
          <p className="mt-1 text-xs text-muted">
            Start one from the lobby or check back in a moment.
          </p>
          <Link
            href={routes.lobby}
            className="mt-4 inline-flex text-sm font-medium text-accent underline-offset-4 hover:underline"
          >
            Go to lobby
          </Link>
        </div>
      ) : null}

      <ul className="space-y-2">
        {matches.map((match, index) => {
          const timeLeft = formatTimeLeft(match.ends_at);
          const playerLine = formatPlayerLine(match);

          return (
            <li key={match.id}>
              <Link
                href={routes.match(match.room_code)}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface/80 px-4 py-3 transition-colors hover:border-accent/40 hover:bg-accent-soft/20"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {index === 0 && match.viewer_count > 0 ? (
                      <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
                        Top viewed
                      </span>
                    ) : null}
                    <span className="text-sm font-semibold text-foreground">
                      {playerLine}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    <span className="font-mono">{match.room_code}</span>
                    <span className="mx-1.5 text-border">·</span>
                    {match.total_votes} vote{match.total_votes === 1 ? "" : "s"}
                    {timeLeft ? (
                      <>
                        <span className="mx-1.5 text-border">·</span>
                        {timeLeft}
                      </>
                    ) : null}
                  </p>
                </div>
                <MatchViewers count={match.viewer_count} />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
