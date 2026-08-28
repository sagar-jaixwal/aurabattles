"use client";

import { useCallback, useState } from "react";

import { routes } from "@/config/routes";

type ShareMatchLinkProps = {
  roomCode: string;
};

export function ShareMatchLink({ roomCode }: ShareMatchLinkProps) {
  const [copied, setCopied] = useState(false);

  const watchUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${routes.match(roomCode)}`
      : routes.match(roomCode);

  const copyLink = useCallback(async () => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}${routes.match(roomCode)}`
        : routes.match(roomCode);

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      window.prompt("Copy this link to watch and vote:", url);
    }
  }, [roomCode]);

  return (
    <div className="rounded-2xl border border-border bg-surface/70 p-4">
      <p className="text-sm font-medium text-foreground">
        Invite spectators to watch &amp; vote
      </p>
      <p className="mt-1 text-xs text-muted">
        Anyone with this link can join (after login), watch the match, and cast
        one vote.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <code className="flex-1 truncate rounded-lg bg-background px-3 py-2 text-xs text-foreground">
          {watchUrl}
        </code>
        <button
          type="button"
          onClick={() => {
            void copyLink();
          }}
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-accent px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          {copied ? "Copied!" : "Copy link"}
        </button>
      </div>
    </div>
  );
}
