import { NextResponse, type NextRequest } from "next/server";

import { findRoomByParam } from "@/lib/match/finalize";
import { getSessionUser } from "@/lib/supabase/route-auth";
import { createClient } from "@/lib/supabase/server";

type RouteContext = {
  params: Promise<{ roomId: string }>;
};

/**
 * POST /api/matches/[roomId]/close-if-empty
 * Ends an active match when no players remain on the page.
 */
export async function POST(_request: NextRequest, context: RouteContext) {
  const { roomId: roomParam } = await context.params;
  const trimmed = roomParam?.trim();

  if (!trimmed) {
    return NextResponse.json({ error: "roomId is required" }, { status: 400 });
  }

  const supabase = await createClient();
  const user = await getSessionUser(supabase);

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

  const { data, error } = await supabase.rpc("close_abandoned_match", {
    p_room_id: room.id,
  });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Failed to close match" },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, ...(data as object) });
}
