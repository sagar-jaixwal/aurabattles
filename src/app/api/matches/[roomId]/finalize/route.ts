import { NextResponse, type NextRequest } from "next/server";

import {
  finalizeMatchByRoomId,
  findRoomByParam,
} from "@/lib/match/finalize";

type RouteContext = {
  params: Promise<{ roomId: string }>;
};

/**
 * POST /api/matches/[roomId]/finalize
 * Idempotent server-side finalization after ends_at.
 */
export async function POST(_request: NextRequest, context: RouteContext) {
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

  const { result, error, status } = await finalizeMatchByRoomId(room.id);

  if (error || !result) {
    return NextResponse.json({ error: error ?? "Finalize failed" }, { status });
  }

  return NextResponse.json({ ok: true, result });
}
