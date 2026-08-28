"use client";

import Link from "next/link";

import { CameraPermissionPrompt } from "@/components/camera/CameraPermissionPrompt";
import { routes } from "@/config/routes";
import { useCameraPermission } from "@/hooks/useCameraPermission";
import { useMatchmaking } from "@/hooks/useMatchmaking";

export function LobbyScreen() {
  const { status: cameraStatus } = useCameraPermission(false);
  const canJoinLobby = cameraStatus === "granted";
  // Opt-in only — never auto-join just because someone opened /lobby.
  const { status, roomCode, error, join, leave } = useMatchmaking(false);

  return (
    <section className="flex flex-1 flex-col gap-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Lobby
        </h1>
        <p className="max-w-md text-sm text-muted md:text-base">
          Tap <span className="font-medium text-foreground">Find a battle</span>{" "}
          only if you want to fight. Anyone else can open Match, watch live
          rooms, and vote — without joining the player queue.
        </p>
      </div>

      {!canJoinLobby ? (
        <CameraPermissionPrompt compact />
      ) : null}

      <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border bg-surface/60 px-6 py-16 text-center">
        {!canJoinLobby ? (
          <>
            <p className="text-sm font-medium text-foreground">
              Camera required to battle
            </p>
            <p className="max-w-sm text-xs text-muted">
              Allow camera and microphone before you can enter the player
              queue. Spectators do not need this — use Match to watch and vote.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link
                href={routes.matches}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-semibold"
              >
                Watch live matches
              </Link>
              <Link
                href={routes.home}
                className="text-sm font-medium text-accent underline-offset-4 hover:underline"
              >
                Back to home
              </Link>
            </div>
          </>
        ) : null}

        {canJoinLobby && status === "searching" ? (
          <>
            <p className="text-sm font-medium text-foreground">
              Searching for opponent…
            </p>
            <div
              className="h-2 w-40 overflow-hidden rounded-full bg-border"
              aria-hidden
            >
              <div className="h-full w-2/3 animate-pulse rounded-full bg-accent/70" />
            </div>
            <p className="text-xs text-muted">
              You are in the battle queue. Leave this page or cancel to stop
              searching.
            </p>
            <button
              type="button"
              onClick={() => {
                void leave();
              }}
              className="mt-2 text-sm font-medium text-accent underline-offset-4 hover:underline"
            >
              Cancel search
            </button>
          </>
        ) : null}

        {canJoinLobby && status === "matched" ? (
          <>
            <p className="text-sm font-medium text-foreground">
              Opponent found
            </p>
            <p className="text-xs text-muted">
              Connecting to room{" "}
              <span className="font-mono text-foreground">{roomCode}</span>…
            </p>
          </>
        ) : null}

        {canJoinLobby && status === "unauthenticated" ? (
          <>
            <p className="text-sm font-medium text-foreground">
              Sign in required
            </p>
            <p className="max-w-sm text-xs text-muted">
              Sign in before joining the battle queue.
            </p>
            <Link
              href={routes.login}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-white"
            >
              Go to login
            </Link>
          </>
        ) : null}

        {canJoinLobby && (status === "idle" || status === "error") ? (
          <>
            <p className="text-sm font-medium text-foreground">
              {status === "error" ? "Something went wrong" : "Ready to battle?"}
            </p>
            <p className="max-w-sm text-xs text-muted">
              Only players who tap the button below will be paired. Opening the
              site or logging in does not put you in a match.
            </p>
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <button
              type="button"
              onClick={() => {
                void join();
              }}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-white"
            >
              Find a battle
            </button>
            <Link
              href={routes.matches}
              className="text-sm font-medium text-accent underline-offset-4 hover:underline"
            >
              Or watch &amp; vote instead
            </Link>
          </>
        ) : null}

        {canJoinLobby && error && status === "searching" ? (
          <p className="text-sm text-red-600">{error}</p>
        ) : null}
      </div>

      <Link
        href={routes.home}
        className="self-start text-sm font-medium text-accent underline-offset-4 hover:underline"
      >
        Back home
      </Link>
    </section>
  );
}
