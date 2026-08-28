import type { Metadata } from "next";
import Link from "next/link";

import { MatchScreenClient } from "@/components/match/MatchScreenClient";
import { routes } from "@/config/routes";
import { createClient } from "@/lib/supabase/server";
import { loginHref } from "@/lib/utils/auth-redirect";
import { buildMatchPlayerNames } from "@/types/match-players";
import type { AgoraPlayerSlot, AgoraRole } from "@/types/agora";

type MatchPageProps = {
  params: Promise<{ roomId: string }>;
};

type RoomRow = {
  id: string;
  room_code: string;
  status: string;
  started_at: string | null;
  ends_at: string | null;
};

type MatchRoomStatus =
  | "waiting"
  | "ready"
  | "active"
  | "finished"
  | "cancelled";

function isMatchRoomStatus(value: string): value is MatchRoomStatus {
  return (
    value === "waiting" ||
    value === "ready" ||
    value === "active" ||
    value === "finished" ||
    value === "cancelled"
  );
}

export async function generateMetadata({
  params,
}: MatchPageProps): Promise<Metadata> {
  const { roomId } = await params;
  return { title: `Match ${roomId}` };
}

function isPlayerSlot(value: number): value is AgoraPlayerSlot {
  return value === 1 || value === 2;
}

async function loadMatchContext(roomId: string): Promise<{
  room: RoomRow | null;
  role: AgoraRole;
  playerSlot?: AgoraPlayerSlot;
  playerNames: ReturnType<typeof buildMatchPlayerNames>;
  isAuthenticated: boolean;
  error: string | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  let room: RoomRow | null = null;
  let roomError: { message: string } | null = null;

  if (uuidPattern.test(roomId)) {
    const byId = await supabase
      .from("rooms")
      .select("id, room_code, status, started_at, ends_at")
      .eq("id", roomId)
      .maybeSingle();
    room = byId.data;
    roomError = byId.error;
  }

  if (!room && !roomError) {
    const byCode = await supabase
      .from("rooms")
      .select("id, room_code, status, started_at, ends_at")
      .eq("room_code", roomId)
      .maybeSingle();
    room = byCode.data;
    roomError = byCode.error;
  }

  if (roomError) {
    return {
      room: null,
      role: "spectator",
      playerNames: buildMatchPlayerNames([]),
      isAuthenticated: Boolean(user),
      error: "Failed to load room",
    };
  }

  if (!room) {
    return {
      room: null,
      role: "spectator",
      playerNames: buildMatchPlayerNames([]),
      isAuthenticated: Boolean(user),
      error: "Room not found",
    };
  }

  const { data: playerRows, error: playersError } = await supabase
    .from("room_players")
    .select("player_slot, profiles(display_name)")
    .eq("room_id", room.id);

  const playerNames = buildMatchPlayerNames(
    (playerRows ?? []).map((row) => ({
      player_slot: row.player_slot,
      display_name:
        row.profiles &&
        typeof row.profiles === "object" &&
        "display_name" in row.profiles
          ? (row.profiles.display_name as string | null)
          : null,
    })),
  );

  if (playersError) {
    return {
      room,
      role: "spectator",
      playerNames,
      isAuthenticated: Boolean(user),
      error: "Failed to load match players",
    };
  }

  if (!user) {
    return {
      room,
      role: "spectator",
      playerNames,
      isAuthenticated: false,
      error: "Sign in to join the match video channel",
    };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("room_players")
    .select("player_slot")
    .eq("room_id", room.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    return {
      room,
      role: "spectator",
      playerNames,
      isAuthenticated: true,
      error: "Failed to verify match membership",
    };
  }

  if (membership && isPlayerSlot(membership.player_slot)) {
    return {
      room,
      role: "player",
      playerSlot: membership.player_slot,
      playerNames,
      isAuthenticated: true,
      error: null,
    };
  }

  return {
    room,
    role: "spectator",
    playerNames,
    isAuthenticated: true,
    error: null,
  };
}

export default async function MatchPage({ params }: MatchPageProps) {
  const { roomId } = await params;
  const { room, role, playerSlot, playerNames, isAuthenticated, error } =
    await loadMatchContext(roomId);

  if (!room) {
    return (
      <section className="flex flex-1 flex-col gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Match</h1>
        <p className="text-sm text-muted">{error ?? "Room not found"}</p>
        <Link
          href={routes.lobby}
          className="self-start text-sm font-medium text-accent underline-offset-4 hover:underline"
        >
          Back to lobby
        </Link>
      </section>
    );
  }

  if (!isAuthenticated) {
    const returnPath = routes.match(room.room_code);
    return (
      <section className="flex flex-1 flex-col gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Match</h1>
        <p className="text-sm text-muted">
          Room <span className="font-mono text-foreground">{room.room_code}</span>
        </p>
        <p className="text-sm text-muted">{error}</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Link
            href={loginHref(returnPath)}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-white"
          >
            Sign in to watch &amp; vote
          </Link>
          <Link
            href={routes.matches}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-border px-5 text-sm font-semibold"
          >
            Browse live matches
          </Link>
        </div>
      </section>
    );
  }

  return (
    <MatchScreenClient
      roomId={room.id}
      roomCode={room.room_code}
      roomStatus={
        isMatchRoomStatus(room.status) ? room.status : "waiting"
      }
      startedAt={room.started_at}
      endsAt={room.ends_at}
      role={role}
      playerSlot={playerSlot}
      playerNames={playerNames}
    />
  );
}
