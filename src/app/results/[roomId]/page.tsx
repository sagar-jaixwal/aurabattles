import type { Metadata } from "next";
import Link from "next/link";

import { MatchResult } from "@/components/match/MatchResult";
import { routes } from "@/config/routes";
import {
  finalizeMatchByRoomId,
  findRoomByParam,
} from "@/lib/match/finalize";
import { createClient } from "@/lib/supabase/server";
import {
  toMatchResultPayload,
  type FinalizeMatchRpcRow,
} from "@/types/match";

type ResultsPageProps = {
  params: Promise<{ roomId: string }>;
};

export async function generateMetadata({
  params,
}: ResultsPageProps): Promise<Metadata> {
  const { roomId } = await params;
  return { title: `Results ${roomId}` };
}

export default async function ResultsPage({ params }: ResultsPageProps) {
  const { roomId } = await params;
  const trimmed = roomId.trim();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <section className="flex flex-1 flex-col gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Results</h1>
        <p className="text-sm text-muted">Sign in to view match results.</p>
        <Link
          href={routes.login}
          className="self-start text-sm font-medium text-accent underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </section>
    );
  }

  const { room, error: roomError } = await findRoomByParam(trimmed);

  if (roomError || !room) {
    return (
      <section className="flex flex-1 flex-col gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Results</h1>
        <p className="text-sm text-muted">{roomError ?? "Room not found"}</p>
        <Link
          href={routes.lobby}
          className="self-start text-sm font-medium text-accent underline-offset-4 hover:underline"
        >
          Back to lobby
        </Link>
      </section>
    );
  }

  const { data: liveRoom } = await supabase
    .from("rooms")
    .select(
      "id, room_code, status, winner_outcome, winner_player_id, started_at, ends_at, finished_at",
    )
    .eq("id", room.id)
    .maybeSingle();

  let result = null;

  if (liveRoom?.status === "finished") {
    const { data: metrics } = await supabase
      .from("vote_metrics")
      .select(
        "player_1_votes, player_2_votes, total_votes, player_1_percentage, player_2_percentage",
      )
      .eq("room_id", room.id)
      .maybeSingle();

    result = toMatchResultPayload({
      room_id: liveRoom.id,
      room_code: liveRoom.room_code,
      status: liveRoom.status,
      winner: liveRoom.winner_outcome ?? "draw",
      winner_player_id: liveRoom.winner_player_id,
      player_1_votes: metrics?.player_1_votes ?? 0,
      player_2_votes: metrics?.player_2_votes ?? 0,
      total_votes: metrics?.total_votes ?? 0,
      player_1_percentage: metrics?.player_1_percentage ?? 0,
      player_2_percentage: metrics?.player_2_percentage ?? 0,
      started_at: liveRoom.started_at,
      ends_at: liveRoom.ends_at,
      finished_at: liveRoom.finished_at,
      finalized: false,
    } satisfies FinalizeMatchRpcRow);
  } else if (
    liveRoom?.status === "active" &&
    liveRoom.ends_at &&
    new Date(liveRoom.ends_at).getTime() <= Date.now()
  ) {
    const finalized = await finalizeMatchByRoomId(room.id);
    result = finalized.result;
  }

  if (!result) {
    return (
      <section className="flex flex-1 flex-col gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Results</h1>
        <p className="text-sm text-muted">
          Results are available after the match ends.
        </p>
        <Link
          href={routes.match(room.room_code)}
          className="self-start text-sm font-medium text-accent underline-offset-4 hover:underline"
        >
          Back to match
        </Link>
      </section>
    );
  }

  return <MatchResult result={result} />;
}
