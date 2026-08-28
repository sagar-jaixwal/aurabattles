"use client";

import dynamic from "next/dynamic";

export const MatchScreenClient = dynamic(
  () =>
    import("@/components/match/MatchScreen").then((mod) => mod.MatchScreen),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-1 flex-col gap-4">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-border/60" />
        <div className="min-h-48 animate-pulse rounded-2xl bg-border/60 md:min-h-64" />
        <div className="min-h-48 animate-pulse rounded-2xl bg-border/60 md:min-h-64" />
      </div>
    ),
  },
);
