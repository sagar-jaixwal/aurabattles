"use client";

import Link from "next/link";

import { CameraPermissionPrompt } from "@/components/camera/CameraPermissionPrompt";
import { routes } from "@/config/routes";
import { useCameraPermission } from "@/hooks/useCameraPermission";

export function HomeActions() {
  const { status } = useCameraPermission(false);
  const canUseLobby = status === "granted";

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <Link
        href={routes.matches}
        className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-5 text-sm font-semibold transition-colors hover:bg-accent-soft/40"
      >
        Watch &amp; vote
      </Link>
      {canUseLobby ? (
        <Link
          href={routes.lobby}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          Battle — find opponent
        </Link>
      ) : (
        <span
          className="inline-flex h-11 cursor-not-allowed items-center justify-center rounded-xl bg-accent/40 px-5 text-sm font-semibold text-white/90"
          title="Allow camera access first"
        >
          Play — allow camera first
        </span>
      )}
    </div>
  );
}

export function HomeCameraGate() {
  return <CameraPermissionPrompt autoRequest />;
}
