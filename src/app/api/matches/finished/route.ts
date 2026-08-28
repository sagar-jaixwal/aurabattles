import { NextResponse } from "next/server";

import type { FinishedMatch } from "@/types/finished-match";
import { createClient } from "@/lib/supabase/server";

function parseFinishedMatches(data: unknown): FinishedMatch[] {
  if (!Array.isArray(data)) {
    return [];
  }

  return data
    .map((row) => {
      const match = row as Partial<FinishedMatch>;
      if (!match.id || !match.room_code) {
        return null;
      }

      return {
        id: match.id,
        room_code: match.room_code,
        status: match.status ?? "finished",
        winner: match.winner ?? "draw",
        started_at: match.started_at ?? null,
        ends_at: match.ends_at ?? null,
        finished_at: match.finished_at ?? null,
        viewer_count: match.viewer_count ?? 0,
        peak_viewer_count: match.peak_viewer_count ?? 0,
        player_1_name: match.player_1_name?.trim() || "Player 1",
        player_2_name: match.player_2_name?.trim() || "Player 2",
        player_1_votes: match.player_1_votes ?? 0,
        player_2_votes: match.player_2_votes ?? 0,
        total_votes: match.total_votes ?? 0,
        player_1_percentage: Number(match.player_1_percentage ?? 0),
        player_2_percentage: Number(match.player_2_percentage ?? 0),
      } satisfies FinishedMatch;
    })
    .filter((match): match is FinishedMatch => match !== null);
}

export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_finished_matches", {
    p_limit: 50,
  });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Failed to load battle history" },
      { status: 400 },
    );
  }

  return NextResponse.json(
    { ok: true, matches: parseFinishedMatches(data) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
