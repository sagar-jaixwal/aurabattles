export type FinishedMatch = {
  id: string;
  room_code: string;
  status: string;
  winner: "player_1" | "player_2" | "draw" | string;
  started_at: string | null;
  ends_at: string | null;
  finished_at: string | null;
  viewer_count: number;
  peak_viewer_count: number;
  player_1_name: string;
  player_2_name: string;
  player_1_votes: number;
  player_2_votes: number;
  total_votes: number;
  player_1_percentage: number;
  player_2_percentage: number;
};
