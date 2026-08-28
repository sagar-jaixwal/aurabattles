"use client";

import type { AgoraConnectionState } from "@/types/agora";

type ConnectionStateProps = {
  state: AgoraConnectionState;
  channel?: string;
  error?: Error | null;
};

const STATE_LABEL: Record<AgoraConnectionState, string> = {
  idle: "Idle",
  connecting: "Connecting…",
  connected: "Connected",
  disconnecting: "Disconnecting…",
  disconnected: "Disconnected",
  failed: "Connection failed",
};

export function ConnectionState({
  state,
  channel,
  error,
}: ConnectionStateProps) {
  const tone =
    state === "connected"
      ? "text-accent"
      : state === "failed"
        ? "text-red-600"
        : "text-muted";

  return (
    <div className="space-y-1 text-sm">
      <p className={tone}>
        <span className="font-medium text-foreground">Connection: </span>
        {STATE_LABEL[state]}
      </p>
      {channel ? (
        <p className="font-mono text-xs text-muted">{channel}</p>
      ) : null}
      {error ? <p className="text-xs text-red-600">{error.message}</p> : null}
    </div>
  );
}
