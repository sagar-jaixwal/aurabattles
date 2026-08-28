import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/route-auth";
import {
  toMatchResultPayload,
  type FinalizeMatchRpcRow,
  type MatchResultPayload,
} from "@/types/match";

export async function playerExitMatchByRoomId(
  roomId: string,
): Promise<{ result: MatchResultPayload | null; error: string | null; status: number }> {
  const supabase = await createClient();
  const user = await getSessionUser(supabase);

  if (!user) {
    return { result: null, error: "Unauthorized", status: 401 };
  }

  const { data, error } = await supabase.rpc("player_exit_match", {
    p_room_id: roomId,
  });

  if (error) {
    const message = error.message || "Failed to exit match";
    const normalized = message.toLowerCase();

    if (normalized.includes("unauthorized") || normalized.includes("only match players")) {
      return { result: null, error: "Unauthorized", status: 403 };
    }
    if (normalized.includes("not found")) {
      return { result: null, error: "Room not found", status: 404 };
    }
    if (normalized.includes("not active")) {
      return { result: null, error: "Match is not active", status: 409 };
    }

    return { result: null, error: message, status: 400 };
  }

  if (!data) {
    return {
      result: null,
      error: "Exit returned no payload",
      status: 500,
    };
  }

  return {
    result: toMatchResultPayload(data as FinalizeMatchRpcRow),
    error: null,
    status: 200,
  };
}
