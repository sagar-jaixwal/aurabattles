"use client";

import { useEffect, useRef } from "react";
import type {
  ILocalAudioTrack,
  ILocalVideoTrack,
  IRemoteAudioTrack,
  IRemoteVideoTrack,
} from "agora-rtc-sdk-ng";

import { PlayerInfo } from "@/components/match/PlayerInfo";
import type { AgoraPlayerSlot } from "@/types/agora";

type VideoTrack = ILocalVideoTrack | IRemoteVideoTrack | null | undefined;
type AudioTrack = ILocalAudioTrack | IRemoteAudioTrack | null | undefined;

type PlayerVideoProps = {
  playerSlot: AgoraPlayerSlot;
  label?: string;
  videoTrack?: VideoTrack;
  audioTrack?: AudioTrack;
  /** Local mic/camera preview — do not play local audio (echo). */
  isLocal?: boolean;
  isMirrored?: boolean;
  memeGifUrl?: string | null;
  memeLabel?: string | null;
};

export function PlayerVideo({
  playerSlot,
  label,
  videoTrack,
  audioTrack,
  isLocal = false,
  isMirrored = isLocal,
  memeGifUrl = null,
  memeLabel = null,
}: PlayerVideoProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !videoTrack) {
      return;
    }

    videoTrack.play(container, { fit: "cover", mirror: isMirrored });

    return () => {
      // Local capture lifecycle is owned by useAgora (leave/cleanup).
      // Only stop remote playback here so remounts don't kill the camera.
      if (isLocal) {
        container.replaceChildren();
        return;
      }
      videoTrack.stop();
    };
  }, [videoTrack, isMirrored, isLocal]);

  useEffect(() => {
    if (!audioTrack || isLocal) {
      return;
    }

    audioTrack.play();

    return () => {
      audioTrack.stop();
    };
  }, [audioTrack, isLocal]);

  return (
    <div className="relative flex min-h-48 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-neutral-950 md:min-h-64">
      <div ref={containerRef} className="absolute inset-0 bg-neutral-900" />

      {!videoTrack ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-4 text-center">
          <p className="text-sm font-medium text-white/90">
            {label ?? `Player ${playerSlot}`}
          </p>
          <p className="text-xs text-white/55">Waiting for camera…</p>
        </div>
      ) : null}

      {memeGifUrl ? (
        <div className="pointer-events-none absolute top-3 right-3 z-20 flex w-24 flex-col items-center gap-1 sm:w-28">
          <div className="overflow-hidden rounded-xl border border-white/25 bg-black/45 shadow-lg backdrop-blur-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={memeGifUrl}
              alt={memeLabel ?? "Reaction meme"}
              className="h-24 w-24 object-cover sm:h-28 sm:w-28"
            />
          </div>
          {memeLabel ? (
            <span className="rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white/90">
              {memeLabel}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="relative z-10 mt-auto p-3">
        <PlayerInfo playerSlot={playerSlot} label={label} isLocal={isLocal} />
      </div>
    </div>
  );
}
