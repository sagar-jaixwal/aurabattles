import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import type { LiveMatch } from "@/types/live-match";

function parseLiveMatches(data: unknown): LiveMatch[] {
  if (!Array.isArray(data)) {
    return [];
  }

  return data
    .map((row) => {
      const match = row as Partial<LiveMatch>;
      if (!match.id || match.status !== "active") {
        return null;
      }

      return {
        id: match.id,
        room_code: match.room_code ?? "",
        status: match.status,
        started_at: match.started_at ?? null,
        ends_at: match.ends_at ?? null,
        viewer_count: match.viewer_count ?? 0,
        total_votes: match.total_votes ?? 0,
        player_1_name: match.player_1_name?.trim() || "Player 1",
        player_2_name: match.player_2_name?.trim() || "Player 2",
      } satisfies LiveMatch;
    })
    .filter((match): match is LiveMatch => match !== null);
}

export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_active_matches");

  if (error) {
    return NextResponse.json(
      { error: error.message || "Failed to load live matches" },
      { status: 400 },
    );
  }

  return NextResponse.json(
    { ok: true, matches: parseLiveMatches(data) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
