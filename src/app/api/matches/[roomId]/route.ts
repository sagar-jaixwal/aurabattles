import { NextResponse, type NextRequest } from "next/server";

import {
  finalizeMatchByRoomId,
  findRoomByParam,
} from "@/lib/match/finalize";
import { createClient } from "@/lib/supabase/server";
import {
  toMatchResultPayload,
  type FinalizeMatchRpcRow,
  type MatchResultPayload,
} from "@/types/match";
import { toVoteMetrics, type VoteMetricsRow } from "@/types/voting";

type RouteContext = {
  params: Promise<{ roomId: string }>;
};

async function readFinishedResult(
  roomId: string,
): Promise<MatchResultPayload | null> {
  const supabase = await createClient();

  const { data: room } = await supabase
    .from("rooms")
    .select(
      "id, room_code, status, winner_outcome, winner_player_id, started_at, ends_at, finished_at",
    )
    .eq("id", roomId)
    .maybeSingle();

  if (!room || (room.status !== "finished" && room.status !== "cancelled")) {
    return null;
  }

  const { data: metrics } = await supabase
    .from("vote_metrics")
    .select(
      "room_id, player_1_votes, player_2_votes, total_votes, player_1_percentage, player_2_percentage, updated_at",
    )
    .eq("room_id", roomId)
    .maybeSingle();

  const row: FinalizeMatchRpcRow = {
    room_id: room.id,
    room_code: room.room_code,
    status: room.status,
    winner: room.winner_outcome ?? "draw",
    winner_player_id: room.winner_player_id,
    player_1_votes: metrics?.player_1_votes ?? 0,
    player_2_votes: metrics?.player_2_votes ?? 0,
    total_votes: metrics?.total_votes ?? 0,
    player_1_percentage: metrics?.player_1_percentage ?? 0,
    player_2_percentage: metrics?.player_2_percentage ?? 0,
    started_at: room.started_at,
    ends_at: room.ends_at,
    finished_at: room.finished_at,
    finalized: false,
  };

  return toMatchResultPayload(row);
}

/**
 * GET match snapshot. If the match is already finished, returns authoritative results.
 * Does not finalize early — use POST /finalize after ends_at.
 */
export async function GET(_request: NextRequest, context: RouteContext) {
  const { roomId: roomParam } = await context.params;
  const trimmed = roomParam?.trim();

  if (!trimmed) {
    return NextResponse.json({ error: "roomId is required" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { room, error: roomError } = await findRoomByParam(trimmed);
  if (roomError) {
    return NextResponse.json({ error: roomError }, { status: 500 });
  }
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  if (room) {
    const finished = await readFinishedResult(room.id);
    if (finished) {
      return NextResponse.json({ ok: true, result: finished });
    }
  }

  const { data: liveRoom } = await supabase
    .from("rooms")
    .select("id, room_code, status, started_at, ends_at, finished_at")
    .eq("id", room.id)
    .maybeSingle();

  const { data: metrics } = await supabase
    .from("vote_metrics")
    .select(
      "room_id, player_1_votes, player_2_votes, total_votes, player_1_percentage, player_2_percentage, updated_at",
    )
    .eq("room_id", room.id)
    .maybeSingle();

  return NextResponse.json({
    ok: true,
    room: liveRoom,
    metrics: metrics ? toVoteMetrics(metrics as VoteMetricsRow) : null,
  });
}
