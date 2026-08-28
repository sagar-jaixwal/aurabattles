"use client";

import type { MatchPlayerNames } from "@/types/match-players";
import type { VotePlayerSlot } from "@/types/voting";

type VoteControlsProps = {
  selectedVote: VotePlayerSlot | null;
  disabled?: boolean;
  isSubmitting?: boolean;
  playerNames?: MatchPlayerNames;
  onVote: (playerSlot: VotePlayerSlot) => void;
  helperText?: string | null;
  error?: string | null;
};

export function VoteControls({
  selectedVote,
  disabled = false,
  isSubmitting = false,
  playerNames,
  onVote,
  helperText,
  error,
}: VoteControlsProps) {
  const locked = disabled || isSubmitting || selectedVote !== null;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <VoteButton
          label={`Vote ${playerNames?.[1] ?? "Player 1"}`}
          playerSlot={1}
          selected={selectedVote === 1}
          disabled={locked && selectedVote !== 1}
          busy={isSubmitting && selectedVote === null}
          onVote={onVote}
        />
        <VoteButton
          label={`Vote ${playerNames?.[2] ?? "Player 2"}`}
          playerSlot={2}
          selected={selectedVote === 2}
          disabled={locked && selectedVote !== 2}
          busy={isSubmitting && selectedVote === null}
          onVote={onVote}
        />
      </div>

      {selectedVote ? (
        <p className="text-sm font-medium text-accent">
          You voted for Player {selectedVote}
        </p>
      ) : null}

      {helperText && !selectedVote ? (
        <p className="text-sm text-muted">{helperText}</p>
      ) : null}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
}

function VoteButton({
  label,
  playerSlot,
  selected,
  disabled,
  busy,
  onVote,
}: {
  label: string;
  playerSlot: VotePlayerSlot;
  selected: boolean;
  disabled: boolean;
  busy: boolean;
  onVote: (playerSlot: VotePlayerSlot) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onVote(playerSlot)}
      disabled={disabled || busy}
      aria-pressed={selected}
      className={[
        "inline-flex h-12 items-center justify-center rounded-xl px-5 text-sm font-semibold transition-colors",
        selected
          ? "bg-accent text-white"
          : "border border-border bg-surface text-foreground hover:bg-accent-soft/50",
        disabled || busy ? "cursor-not-allowed opacity-50 hover:bg-surface" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {busy ? "Submitting…" : selected ? `Voted · Player ${playerSlot}` : label}
    </button>
  );
}
