import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  toMatchResultPayload,
  type FinalizeMatchRpcRow,
  type MatchResultPayload,
} from "@/types/match";

type RoomLookup = {
  id: string;
  room_code: string;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function findRoomByParam(
  roomParam: string,
): Promise<{ room: RoomLookup | null; error: string | null }> {
  const supabase = await createClient();

  if (UUID_PATTERN.test(roomParam)) {
    const byId = await supabase
      .from("rooms")
      .select("id, room_code")
      .eq("id", roomParam)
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
    .eq("room_code", roomParam)
    .maybeSingle();

  if (byCode.error) {
    return { room: null, error: "Failed to load room" };
  }

  return { room: byCode.data, error: null };
}

export async function finalizeMatchByRoomId(
  roomId: string,
): Promise<{ result: MatchResultPayload | null; error: string | null; status: number }> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { result: null, error: "Unauthorized", status: 401 };
  }

  const { data, error } = await supabase.rpc("finalize_match", {
    p_room_id: roomId,
  });

  if (error) {
    const message = error.message || "Failed to finalize match";
    const normalized = message.toLowerCase();

    if (normalized.includes("unauthorized")) {
      return { result: null, error: "Unauthorized", status: 401 };
    }
    if (normalized.includes("not found")) {
      return { result: null, error: "Room not found", status: 404 };
    }
    if (normalized.includes("has not ended")) {
      return { result: null, error: "Match has not ended", status: 409 };
    }
    if (normalized.includes("cannot be finalized")) {
      return { result: null, error: "Match cannot be finalized", status: 409 };
    }

    return { result: null, error: message, status: 400 };
  }

  if (!data) {
    return {
      result: null,
      error: "Finalize returned no payload",
      status: 500,
    };
  }

  return {
    result: toMatchResultPayload(data as FinalizeMatchRpcRow),
    error: null,
    status: 200,
  };
}
