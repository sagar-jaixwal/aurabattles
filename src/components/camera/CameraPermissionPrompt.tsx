"use client";

import { useCameraPermission } from "@/hooks/useCameraPermission";

type CameraPermissionPromptProps = {
  /** Request camera as soon as the prompt mounts (home page). */
  autoRequest?: boolean;
  compact?: boolean;
};

export function CameraPermissionPrompt({
  autoRequest = false,
  compact = false,
}: CameraPermissionPromptProps) {
  const { status, error, request } = useCameraPermission(autoRequest);

  if (status === "loading" || status === "granted") {
    return null;
  }

  return (
    <div
      className={
        compact
          ? "rounded-2xl border border-amber-200 bg-amber-50/80 p-4"
          : "rounded-2xl border border-border bg-surface/90 p-6 shadow-sm"
      }
    >
      <div className="flex items-start gap-3">
        <CameraIcon />
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">
            Camera access required
          </p>
          <p className="text-xs leading-relaxed text-muted md:text-sm">
            Allow camera and microphone to join the lobby and play. Spectators
            can watch live matches without playing.
          </p>
          {error ? <p className="text-xs text-red-600 md:text-sm">{error}</p> : null}
          <button
            type="button"
            onClick={() => {
              void request();
            }}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-accent px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            {status === "denied" ? "Try again" : "Allow camera & mic"}
          </button>
        </div>
      </div>
    </div>
  );
}

function CameraIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mt-0.5 h-5 w-5 shrink-0 text-accent"
      aria-hidden
    >
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}
