"use client";

import Link from "next/link";

import { SiteOnlineBadge } from "@/components/layout/SiteOnlineBadge";
import { UserMenu } from "@/components/layout/UserMenu";
import { appConfig } from "@/config/app";
import { routes } from "@/config/routes";

type AppHeaderProps = {
  title?: string;
};

export function AppHeader(_props: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-border/80 bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-3 px-4 md:h-16 md:px-6">
        <Link
          href={routes.home}
          className="min-w-0 shrink text-base font-semibold tracking-tight text-foreground md:text-lg"
        >
          {appConfig.name}
        </Link>
        <div className="flex min-w-0 items-center gap-2">
          <SiteOnlineBadge />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
