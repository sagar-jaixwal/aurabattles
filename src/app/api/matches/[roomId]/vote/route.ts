import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import {
  toVoteMetrics,
  type VoteMetricsRow,
  type VotePlayerSlot,
} from "@/types/voting";

type RouteContext = {
  params: Promise<{ roomId: string }>;
};

type RoomRow = {
  id: string;
  room_code: string;
};

function parsePlayerSlot(value: unknown): VotePlayerSlot | null {
  if (value === 1 || value === "1") return 1;
  if (value === 2 || value === "2") return 2;
  return null;
}

async function findRoom(
  supabase: Awaited<ReturnType<typeof createClient>>,
  roomId: string,
): Promise<{ room: RoomRow | null; error: string | null }> {
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (uuidPattern.test(roomId)) {
    const byId = await supabase
      .from("rooms")
      .select("id, room_code")
      .eq("id", roomId)
      .maybeSingle();

    if (byId.error) {
      return { room: null, error: "Failed to load room" };
    }
    if (byId.data) {
      return { room: byId.data, error: null };
    }
  }

  const byCode = await supabase
    .from("rooms")
    .select("id, room_code")
    .eq("room_code", roomId)
    .maybeSingle();

  if (byCode.error) {
    return { room: null, error: "Failed to load room" };
  }

  return { room: byCode.data, error: null };
}

function mapRpcError(message: string): { status: number; error: string } {
  const normalized = message.toLowerCase();

  if (normalized.includes("unauthorized")) {
    return { status: 401, error: "Unauthorized" };
  }
  if (normalized.includes("forbidden")) {
    return { status: 403, error: "Forbidden" };
  }
  if (normalized.includes("voting is closed")) {
    return { status: 403, error: "Voting is closed" };
  }
  if (normalized.includes("players cannot vote")) {
    return { status: 403, error: "Players cannot vote" };
  }
  if (normalized.includes("already voted")) {
    return { status: 409, error: "Already voted" };
  }
  if (normalized.includes("invalid player slot")) {
    return { status: 400, error: "playerSlot must be 1 or 2" };
  }

  return { status: 400, error: message || "Failed to submit vote" };
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { roomId: roomParam } = await context.params;
  const roomId = roomParam?.trim();

  if (!roomId) {
    return NextResponse.json({ error: "roomId is required" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const playerSlot = parsePlayerSlot(
    typeof body === "object" && body !== null && "playerSlot" in body
      ? (body as { playerSlot?: unknown }).playerSlot
      : undefined,
  );

  if (!playerSlot) {
    return NextResponse.json(
      { error: "Body must include playerSlot: 1 or 2" },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { room, error: roomLookupError } = await findRoom(supabase, roomId);

  if (roomLookupError) {
    return NextResponse.json({ error: roomLookupError }, { status: 500 });
  }

  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const { data, error: rpcError } = await supabase.rpc("submit_vote", {
    p_room_id: room.id,
    p_voter_id: user.id,
    p_player_slot: playerSlot,
  });

  if (rpcError) {
    const mapped = mapRpcError(rpcError.message);
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }

  if (!data) {
    return NextResponse.json(
      { error: "Vote submitted but metrics were not returned" },
      { status: 500 },
    );
  }

  const metrics = toVoteMetrics(data as VoteMetricsRow);

  return NextResponse.json({
    ok: true,
    metrics,
  });
}
