export type LiveMatch = {
  id: string;
  room_code: string;
  status: string;
  started_at: string | null;
  ends_at: string | null;
  viewer_count: number;
  total_votes: number;
  player_1_name: string;
  player_2_name: string;
};
