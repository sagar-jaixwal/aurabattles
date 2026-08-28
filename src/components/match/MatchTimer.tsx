"use client";

type MatchTimerProps = {
  display: string;
  isFinished: boolean;
  hasDeadline: boolean;
  hasStarted?: boolean;
  label?: string;
};

export function MatchTimer({
  display,
  isFinished,
  hasDeadline,
  hasStarted = true,
  label = "Time remaining",
}: MatchTimerProps) {
  if (!hasDeadline) {
    return (
      <div className="rounded-2xl border border-border bg-surface/70 px-4 py-3 text-center">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
          {label}
        </p>
        <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-muted md:text-3xl">
          --:--
        </p>
        <p className="mt-1 text-xs text-muted">Waiting for match start</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-surface/70 px-4 py-3 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
        {label}
      </p>
      <p
        className={[
          "mt-1 font-mono text-2xl font-semibold tabular-nums md:text-3xl",
          isFinished ? "text-muted" : "text-foreground",
        ].join(" ")}
        aria-live="polite"
      >
        {isFinished ? "00:00" : display}
      </p>
      <p className="mt-1 text-xs text-muted">
        {isFinished
          ? "Match time is up"
          : !hasStarted
            ? "Match starting soon"
            : "Synced from server end time"}
      </p>
    </div>
  );
}
