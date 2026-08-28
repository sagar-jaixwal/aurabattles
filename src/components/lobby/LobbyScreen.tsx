"use client";

import Link from "next/link";

import { CameraPermissionPrompt } from "@/components/camera/CameraPermissionPrompt";
import { routes } from "@/config/routes";
import { useCameraPermission } from "@/hooks/useCameraPermission";
import { useMatchmaking } from "@/hooks/useMatchmaking";

export function LobbyScreen() {
  const { status: cameraStatus } = useCameraPermission(false);
  const canJoinLobby = cameraStatus === "granted";
  const { status, roomCode, error, join, leave } = useMatchmaking(canJoinLobby);

  return (
    <section className="flex flex-1 flex-col gap-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Lobby
        </h1>
        <p className="max-w-md text-sm text-muted md:text-base">
          Join the queue to get paired with another online player. A match
          starts only when two real players are connected to the same room.
        </p>
      </div>

      {!canJoinLobby ? (
        <CameraPermissionPrompt compact />
      ) : null}

      <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border bg-surface/60 px-6 py-16 text-center">
        {!canJoinLobby ? (
          <>
            <p className="text-sm font-medium text-foreground">
              Camera required
            </p>
            <p className="max-w-sm text-xs text-muted">
              Allow camera and microphone above before the lobby can start a
              match for you.
            </p>
            <Link
              href={routes.home}
              className="text-sm font-medium text-accent underline-offset-4 hover:underline"
            >
              Back to home to allow camera
            </Link>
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
              Waiting for another player in the lobby. Both of you will enter
              the same room once matched.
            </p>
            <button
              type="button"
              onClick={() => {
                void leave();
              }}
              className="mt-2 text-sm font-medium text-accent underline-offset-4 hover:underline"
            >
              Cancel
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
              Both players must create an account / sign in before matchmaking
              can pair you.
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
              {status === "error" ? "Something went wrong" : "Ready to queue"}
            </p>
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <button
              type="button"
              onClick={() => {
                void join();
              }}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-white"
            >
              Join queue
            </button>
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
