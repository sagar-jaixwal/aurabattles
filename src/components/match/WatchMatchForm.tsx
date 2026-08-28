"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { routes } from "@/config/routes";

export function WatchMatchForm() {
  const router = useRouter();
  const [roomCode, setRoomCode] = useState("");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = roomCode.trim();
    if (!code) return;
    router.push(routes.match(code));
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl border border-border bg-surface/70 p-4"
    >
      <p className="text-sm font-medium text-foreground">Watch a live match</p>
      <p className="mt-1 text-xs text-muted">
        Enter a room code (e.g. RM_DY8RVC), sign in, then watch and vote.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={roomCode}
          onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
          placeholder="RM_XXXXXX"
          className="h-11 flex-1 rounded-xl border border-border bg-background px-3 font-mono text-sm outline-none ring-accent focus:ring-2"
        />
        <button
          type="submit"
          className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-semibold transition-colors hover:bg-accent-soft/40"
        >
          Join match
        </button>
      </div>
    </form>
  );
}
