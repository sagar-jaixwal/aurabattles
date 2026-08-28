"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useCurrentUser } from "@/hooks/useCurrentUser";
import { createClient } from "@/lib/supabase/client";
import { routes } from "@/config/routes";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "P";
}

export function UserMenu() {
  const router = useRouter();
  const { user, isLoading } = useCurrentUser();
  const [open, setOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  async function signOut() {
    if (isSigningOut) {
      return;
    }
    setIsSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    setOpen(false);
    router.push(routes.home);
    router.refresh();
    setIsSigningOut(false);
  }

  if (isLoading) {
    return (
      <div
        className="h-8 w-20 animate-pulse rounded-full bg-border/70"
        aria-hidden
      />
    );
  }

  if (!user) {
    return (
      <Link
        href={routes.login}
        className="inline-flex h-8 items-center rounded-full border border-border bg-surface px-3 text-xs font-semibold text-foreground transition-colors hover:bg-accent-soft/40"
      >
        Sign in
      </Link>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex max-w-[10.5rem] items-center gap-2 rounded-full border border-border bg-surface py-0.5 pr-2.5 pl-0.5 text-left transition-colors hover:bg-accent-soft/40 sm:max-w-[14rem]"
      >
        <span
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-white"
          aria-hidden
        >
          {initials(user.displayName)}
        </span>
        <span className="min-w-0 truncate text-xs font-semibold text-foreground">
          {user.displayName}
        </span>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 w-56 overflow-hidden rounded-xl border border-border bg-surface py-1 shadow-[0_8px_24px_rgba(18,22,28,0.12)]"
        >
          <div className="border-b border-border px-3 py-2">
            <p className="truncate text-sm font-semibold text-foreground">
              {user.displayName}
            </p>
            {user.email ? (
              <p className="truncate text-xs text-muted">{user.email}</p>
            ) : null}
          </div>
          <Link
            href={routes.profile}
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-3 py-2 text-sm text-foreground transition-colors hover:bg-accent-soft/50"
          >
            Edit profile
          </Link>
          <button
            type="button"
            role="menuitem"
            disabled={isSigningOut}
            onClick={() => {
              void signOut();
            }}
            className="block w-full px-3 py-2 text-left text-sm text-red-700 transition-colors hover:bg-red-50 disabled:opacity-60"
          >
            {isSigningOut ? "Signing out…" : "Log out"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
