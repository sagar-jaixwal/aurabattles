import AgoraRTC, { type IAgoraRTCClient } from "agora-rtc-sdk-ng";

/**
 * Create a live-mode Agora RTC client (host + audience).
 * Call only in the browser — never from Server Components or layout.
 */
export function createAgoraClient(): IAgoraRTCClient {
  if (typeof window === "undefined") {
    throw new Error("Agora client can only be created in the browser");
  }

  return AgoraRTC.createClient({
    mode: "live",
    codec: "vp8",
  });
}

export { AgoraRTC };
