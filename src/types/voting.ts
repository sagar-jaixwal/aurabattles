export type VotePlayerSlot = 1 | 2;

export type SubmitVoteRequest = {
  playerSlot: VotePlayerSlot;
};

export type VoteMetrics = {
  roomId: string;
  player1Votes: number;
  player2Votes: number;
  totalVotes: number;
  player1Percentage: number;
  player2Percentage: number;
  updatedAt: string;
};

/** Raw row shape returned by public.vote_metrics / submit_vote RPC. */
export type VoteMetricsRow = {
  room_id: string;
  player_1_votes: number;
  player_2_votes: number;
  total_votes: number;
  player_1_percentage: number | string;
  player_2_percentage: number | string;
  updated_at: string;
};

export function toVoteMetrics(row: VoteMetricsRow): VoteMetrics {
  return {
    roomId: row.room_id,
    player1Votes: row.player_1_votes,
    player2Votes: row.player_2_votes,
    totalVotes: row.total_votes,
    player1Percentage: Number(row.player_1_percentage),
    player2Percentage: Number(row.player_2_percentage),
    updatedAt: row.updated_at,
  };
}
