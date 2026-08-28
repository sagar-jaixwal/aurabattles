import { NextResponse, type NextRequest } from "next/server";

import { agoraConfig } from "@/config/agora";
import { getAgoraChannel } from "@/lib/agora/channel";
import {
  buildAgoraRtcToken,
  getPlayerAgoraUid,
  getSpectatorAgoraUid,
} from "@/lib/agora/token";
import { createClient } from "@/lib/supabase/server";
import type { AgoraPlayerSlot, AgoraRole, AgoraTokenResponse } from "@/types/agora";

const JOINABLE_ROOM_STATUSES = new Set([
  "waiting",
  "ready",
  "active",
]);

function parseRole(value: string | null): AgoraRole | null {
  if (value === "player" || value === "spectator") {
    return value;
  }
  return null;
}

function isPlayerSlot(value: number): value is AgoraPlayerSlot {
  return value === 1 || value === 2;
}

export async function GET(request: NextRequest) {
  const roomCode = request.nextUrl.searchParams.get("room")?.trim();
  const role = parseRole(request.nextUrl.searchParams.get("role"));

  if (!roomCode) {
    return NextResponse.json(
      { error: "Query parameter `room` is required" },
      { status: 400 },
    );
  }

  if (!role) {
    return NextResponse.json(
      { error: "Query parameter `role` must be `player` or `spectator`" },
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

  const { data: room, error: roomError } = await supabase
    .from("rooms")
    .select("id, room_code, status")
    .eq("room_code", roomCode)
    .maybeSingle();

  if (roomError) {
    return NextResponse.json(
      { error: "Failed to load room" },
      { status: 500 },
    );
  }

  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  if (!JOINABLE_ROOM_STATUSES.has(room.status)) {
    return NextResponse.json(
      { error: "Room is not joinable" },
      { status: 403 },
    );
  }

  const { data: roomPlayer, error: roomPlayerError } = await supabase
    .from("room_players")
    .select("id, player_slot, agora_uid")
    .eq("room_id", room.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (roomPlayerError) {
    return NextResponse.json(
      { error: "Failed to verify room membership" },
      { status: 500 },
    );
  }

  let uid: number;
  let tokenRole: "publisher" | "subscriber";

  if (role === "player") {
    if (!roomPlayer) {
      return NextResponse.json(
        { error: "Only assigned players can request a player token" },
        { status: 403 },
      );
    }

    if (!isPlayerSlot(roomPlayer.player_slot)) {
      return NextResponse.json(
        { error: "Invalid player slot" },
        { status: 500 },
      );
    }

    uid =
      roomPlayer.agora_uid != null
        ? Number(roomPlayer.agora_uid)
        : getPlayerAgoraUid(roomPlayer.player_slot);

    if (roomPlayer.agora_uid == null) {
      const { error: updateError } = await supabase
        .from("room_players")
        .update({ agora_uid: uid })
        .eq("id", roomPlayer.id);

      if (updateError) {
        return NextResponse.json(
          { error: "Failed to assign Agora UID" },
          { status: 500 },
        );
      }
    }

    tokenRole = "publisher";
  } else {
    if (roomPlayer) {
      return NextResponse.json(
        { error: "Players must request a player token for this room" },
        { status: 403 },
      );
    }

    uid = getSpectatorAgoraUid(user.id);
    tokenRole = "subscriber";
  }

  const channel = getAgoraChannel(room.room_code);

  let token: string;
  try {
    token = buildAgoraRtcToken({
      channel,
      uid,
      role: tokenRole,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to generate Agora token";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  const body: AgoraTokenResponse = {
    appId: agoraConfig.appId,
    channel,
    token,
    uid,
  };

  return NextResponse.json(body);
}
