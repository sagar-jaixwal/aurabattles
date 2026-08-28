import type { VoteMetrics } from "@/types/voting";

/** Authoritative match outcome — computed only on the server/DB. */
export type MatchWinner = "player_1" | "player_2" | "draw";

export type MatchRoomStatus =
  | "waiting"
  | "ready"
  | "active"
  | "finished"
  | "cancelled";

export type MatchResultPayload = {
  roomId: string;
  roomCode: string;
  status: "finished" | string;
  winner: MatchWinner;
  winnerPlayerId: string | null;
  player1Votes: number;
  player2Votes: number;
  totalVotes: number;
  player1Percentage: number;
  player2Percentage: number;
  startedAt: string | null;
  endsAt: string | null;
  finishedAt: string | null;
  /** true when this call performed finalization; false when already finished */
  finalized: boolean;
};

/** Raw jsonb shape returned by public.finalize_match */
export type FinalizeMatchRpcRow = {
  room_id: string;
  room_code: string;
  status: string;
  winner: MatchWinner | string;
  winner_player_id: string | null;
  player_1_votes: number;
  player_2_votes: number;
  total_votes: number;
  player_1_percentage: number | string;
  player_2_percentage: number | string;
  started_at: string | null;
  ends_at: string | null;
  finished_at: string | null;
  finalized?: boolean;
};

export function isMatchWinner(value: unknown): value is MatchWinner {
  return value === "player_1" || value === "player_2" || value === "draw";
}

export function toMatchResultPayload(
  row: FinalizeMatchRpcRow,
): MatchResultPayload {
  const winner = isMatchWinner(row.winner) ? row.winner : "draw";

  return {
    roomId: row.room_id,
    roomCode: row.room_code,
    status: row.status,
    winner,
    winnerPlayerId: row.winner_player_id,
    player1Votes: row.player_1_votes,
    player2Votes: row.player_2_votes,
    totalVotes: row.total_votes,
    player1Percentage: Number(row.player_1_percentage),
    player2Percentage: Number(row.player_2_percentage),
    startedAt: row.started_at,
    endsAt: row.ends_at,
    finishedAt: row.finished_at,
    finalized: Boolean(row.finalized),
  };
}

export function matchResultToVoteMetrics(
  result: MatchResultPayload,
): VoteMetrics {
  return {
    roomId: result.roomId,
    player1Votes: result.player1Votes,
    player2Votes: result.player2Votes,
    totalVotes: result.totalVotes,
    player1Percentage: result.player1Percentage,
    player2Percentage: result.player2Percentage,
    updatedAt: result.finishedAt ?? new Date().toISOString(),
  };
}

export function winnerHeadline(winner: MatchWinner, name?: string): string {
  if (winner === "player_1") return `${name ?? "Player 1"} wins`;
  if (winner === "player_2") return `${name ?? "Player 2"} wins`;
  return "Draw";
}
