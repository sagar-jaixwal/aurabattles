"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { routes } from "@/config/routes";

const navItems = [
  { href: routes.home, label: "Home", match: (path: string) => path === routes.home },
  {
    href: routes.lobby,
    label: "Lobby",
    match: (path: string) => path.startsWith(routes.lobby),
  },
  {
    href: routes.matches,
    label: "Match",
    match: (path: string) => path === routes.matches || /^\/match\/.+/.test(path),
  },
  {
    href: routes.results("demo"),
    label: "Results",
    match: (path: string) => path.startsWith("/results"),
  },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="sticky bottom-0 z-20 border-t border-border/80 bg-surface/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid h-14 w-full max-w-3xl grid-cols-4 md:h-16">
        {navItems.map((item) => {
          const active = item.match(pathname);

          return (
            <li key={item.href} className="contents">
              <Link
                href={item.href}
                className={[
                  "flex items-center justify-center text-xs font-medium transition-colors md:text-sm",
                  active
                    ? "text-accent"
                    : "text-muted hover:text-foreground",
                ].join(" ")}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
