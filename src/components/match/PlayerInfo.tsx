type PlayerInfoProps = {
  playerSlot: 1 | 2;
  label?: string;
  isLocal?: boolean;
};

export function PlayerInfo({ playerSlot, label, isLocal }: PlayerInfoProps) {
  return (
    <div className="inline-flex items-center gap-2 rounded-lg bg-black/55 px-2.5 py-1 text-xs text-white backdrop-blur-sm">
      <span className="font-medium">{label ?? `Player ${playerSlot}`}</span>
      {isLocal ? (
        <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] uppercase tracking-wide">
          You
        </span>
      ) : null}
    </div>
  );
}
