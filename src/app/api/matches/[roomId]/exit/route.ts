import { NextResponse, type NextRequest } from "next/server";

import { findRoomByParam } from "@/lib/match/finalize";
import { playerExitMatchByRoomId } from "@/lib/match/exit";

type RouteContext = {
  params: Promise<{ roomId: string }>;
};

/**
 * POST /api/matches/[roomId]/exit
 * Ends an active match when a player leaves (button, navigation, tab close).
 * Also accepts empty-body POST from navigator.sendBeacon on unload.
 */
export async function POST(request: NextRequest, context: RouteContext) {
  const { roomId: roomParam } = await context.params;
  const trimmed = roomParam?.trim();

  if (!trimmed) {
    return NextResponse.json({ error: "roomId is required" }, { status: 400 });
  }

  const { room, error: roomError } = await findRoomByParam(trimmed);
  if (roomError) {
    return NextResponse.json({ error: roomError }, { status: 500 });
  }
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const { result, error, status } = await playerExitMatchByRoomId(room.id);

  if (error || !result) {
    return NextResponse.json({ error: error ?? "Exit failed" }, { status });
  }

  return NextResponse.json({ ok: true, result });
}
