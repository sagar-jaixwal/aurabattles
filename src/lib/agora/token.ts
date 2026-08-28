import "server-only";

import { RtcRole, RtcTokenBuilder } from "agora-token";

import { agoraConfig } from "@/config/agora";
import { getPlayerAgoraUid } from "@/lib/agora/uids";
import { getAgoraAppCertificate } from "@/lib/env/server";

export { getPlayerAgoraUid, PLAYER_AGORA_UID } from "@/lib/agora/uids";

/** Short-lived RTC token lifetime (seconds). */
export const AGORA_TOKEN_TTL_SECONDS = 60 * 60;

/**
 * Session-stable spectator UID derived from the auth user id.
 * Stays in a range that does not collide with player UIDs (10001 / 10002).
 */
export function getSpectatorAgoraUid(userId: string): number {
  let hash = 2166136261;

  for (let i = 0; i < userId.length; i += 1) {
    hash ^= userId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return 20_000 + (hash >>> 0) % 1_000_000;
}

type BuildAgoraRtcTokenParams = {
  channel: string;
  uid: number;
  /** Players publish; spectators subscribe only. */
  role: "publisher" | "subscriber";
};

/**
 * Build an Agora RTC token. Uses AGORA_APP_CERTIFICATE only on the server.
 */
export function buildAgoraRtcToken({
  channel,
  uid,
  role,
}: BuildAgoraRtcTokenParams): string {
  const appId = agoraConfig.appId;
  const appCertificate = getAgoraAppCertificate();
  const rtcRole =
    role === "publisher" ? RtcRole.PUBLISHER : RtcRole.SUBSCRIBER;

  return RtcTokenBuilder.buildTokenWithUid(
    appId,
    appCertificate,
    channel,
    uid,
    rtcRole,
    AGORA_TOKEN_TTL_SECONDS,
    AGORA_TOKEN_TTL_SECONDS,
  );
}
