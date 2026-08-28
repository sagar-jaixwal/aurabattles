type MatchViewersProps = {
  count: number;
  spectatorCount?: number;
};

export function MatchViewers({ count, spectatorCount }: MatchViewersProps) {
  const label =
    spectatorCount != null && spectatorCount !== count
      ? `${count} watching · ${spectatorCount} can vote`
      : `${count} watching`;

  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/80 px-3 py-1 text-xs font-medium text-muted"
      title={label}
    >
      <EyeIcon />
      <span className="tabular-nums text-foreground">{count}</span>
      <span className="hidden sm:inline">watching</span>
    </div>
  );
}

function EyeIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 text-accent"
      aria-hidden
    >
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
