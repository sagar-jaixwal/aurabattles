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
};

export function PlayerVideo({
  playerSlot,
  label,
  videoTrack,
  audioTrack,
  isLocal = false,
  isMirrored = isLocal,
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

      <div className="relative z-10 mt-auto p-3">
        <PlayerInfo playerSlot={playerSlot} label={label} isLocal={isLocal} />
      </div>
    </div>
  );
}
