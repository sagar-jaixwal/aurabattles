"use client";

import { useSiteOnlineCount } from "@/components/layout/SiteOnlineProvider";

type SiteOnlineBadgeProps = {
  variant?: "compact" | "prominent";
};

function formatOnlineLabel(count: number): string {
  if (count === 1) {
    return "1 online";
  }
  return `${count} online`;
}

export function SiteOnlineBadge({ variant = "compact" }: SiteOnlineBadgeProps) {
  const { onlineCount, isConnected } = useSiteOnlineCount();

  const label = formatOnlineLabel(onlineCount);
  const title = isConnected
    ? `${onlineCount} ${onlineCount === 1 ? "person is" : "people are"} on the site right now`
    : "Connecting…";

  if (variant === "prominent") {
    return (
      <div
        className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/80 px-4 py-2 text-sm"
        title={title}
      >
        <OnlineDot isConnected={isConnected} large />
        <span className="font-medium text-emerald-900">
          {isConnected ? (
            <>
              <span className="tabular-nums">{onlineCount}</span>
              <span className="ml-1">
                {onlineCount === 1 ? "person online" : "people online"}
              </span>
            </>
          ) : (
            "Checking who’s online…"
          )}
        </span>
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/80 px-2.5 py-1 text-xs font-medium text-muted"
      title={title}
    >
      <OnlineDot isConnected={isConnected} />
      <span className="tabular-nums text-foreground">
        {isConnected ? label : "…"}
      </span>
    </div>
  );
}

function OnlineDot({
  isConnected,
  large = false,
}: {
  isConnected: boolean;
  large?: boolean;
}) {
  const size = large ? "h-2.5 w-2.5" : "h-2 w-2";

  return (
    <span
      className={`relative inline-flex ${size}`}
      aria-hidden
    >
      <span
        className={`absolute inline-flex h-full w-full rounded-full ${
          isConnected ? "animate-ping bg-emerald-400/70" : "bg-muted/40"
        }`}
      />
      <span
        className={`relative inline-flex rounded-full ${size} ${
          isConnected ? "bg-emerald-500" : "bg-muted"
        }`}
      />
    </span>
  );
}
