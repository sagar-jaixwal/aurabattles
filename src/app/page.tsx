import type { Metadata } from "next";

import { HomeActions, HomeCameraGate } from "@/components/home/HomeActions";
import { HomeOnlineCount } from "@/components/home/HomeOnlineCount";
import { appConfig } from "@/config/app";

export const metadata: Metadata = {
  title: {
    absolute: `${appConfig.name} — Live 1v1 Video Battles & Voting`,
  },
  description: appConfig.description,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: `${appConfig.name} — Live 1v1 Video Battles & Voting`,
    description: appConfig.description,
    url: "/",
  },
};

export default function HomePage() {
  return (
    <section className="flex flex-1 flex-col gap-8">
      <div className="space-y-3">
        <p className="text-sm font-medium uppercase tracking-[0.14em] text-muted">
          Live video battles
        </p>
        <h1 className="max-w-lg text-3xl font-semibold tracking-tight md:text-4xl">
          {appConfig.name}
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-muted md:text-base">
          {appConfig.searchName}: go live in a 1v1 video battle, or watch
          matches and vote for the winner in real time.
        </p>
        <HomeOnlineCount />
      </div>

      <HomeCameraGate />
      <HomeActions />
    </section>
  );
}
