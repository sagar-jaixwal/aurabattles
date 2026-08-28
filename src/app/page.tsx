import type { Metadata } from "next";

import { HomeActions, HomeCameraGate } from "@/components/home/HomeActions";
import { HomeOnlineCount } from "@/components/home/HomeOnlineCount";
import { appConfig } from "@/config/app";

export const metadata: Metadata = {
  title: "Home",
};

export default function HomePage() {
  return (
    <section className="flex flex-1 flex-col gap-8">
      <div className="space-y-3">
        <p className="text-sm font-medium uppercase tracking-[0.14em] text-muted">
          Welcome
        </p>
        <h1 className="max-w-lg text-3xl font-semibold tracking-tight md:text-4xl">
          {appConfig.name}
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-muted md:text-base">
          Allow camera access to play in the lobby, or browse live matches to
          watch and vote as a spectator.
        </p>
        <HomeOnlineCount />
      </div>

      <HomeCameraGate />
      <HomeActions />
    </section>
  );
}
