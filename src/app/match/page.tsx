import type { Metadata } from "next";

import { LiveMatchList } from "@/components/match/LiveMatchList";

export const metadata: Metadata = {
  title: "Live matches",
};

export default function MatchBrowsePage() {
  return (
    <section className="flex flex-1 flex-col gap-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Matches
        </h1>
        <p className="max-w-md text-sm text-muted md:text-base">
          Watch any live match and cast your vote as a spectator.
        </p>
      </div>

      <LiveMatchList />
    </section>
  );
}
