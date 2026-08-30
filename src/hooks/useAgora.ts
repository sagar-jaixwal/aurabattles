"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  ConnectionState,
  IAgoraRTCClient,
  IAgoraRTCRemoteUser,
  ICameraVideoTrack,
  ILocalAudioTrack,
  ILocalVideoTrack,
  IMicrophoneAudioTrack,
} from "agora-rtc-sdk-ng";

import { getAgoraChannel } from "@/lib/agora/channel";
import { AgoraRTC, createAgoraClient } from "@/lib/agora/client";
import { isSnapFiltersConfigured } from "@/lib/snap/config";
import type { SnapLensOption } from "@/lib/snap/config";
import { SnapCameraPipeline } from "@/lib/snap/SnapCameraPipeline";
import type {
  AgoraJoinCredentials,
  AgoraConnectionState,
  UseAgoraOptions,
  UseAgoraResult,
} from "@/types/agora";

/**
 * Browser-only Agora lifecycle for match experiences.
 * Token + certificate stay on the server; pass join credentials from a token API.
 */
export function useAgora(options: UseAgoraOptions): UseAgoraResult {
  const { roomCode, role, playerSlot } = options;
  const channel = useMemo(() => getAgoraChannel(roomCode), [roomCode]);

  const clientRef = useRef<IAgoraRTCClient | null>(null);
  const localVideoTrackRef = useRef<ICameraVideoTrack | ILocalVideoTrack | null>(
    null,
  );
  const localAudioTrackRef = useRef<IMicrophoneAudioTrack | null>(null);
  const snapPipelineRef = useRef<SnapCameraPipeline | null>(null);
  const joiningRef = useRef(false);
  /** Sync joined flag — React state is too late for join→publish in the same tick. */
  const joinedRef = useRef(false);
  const publishingRef = useRef(false);

  const [connectionState, setConnectionState] =
    useState<AgoraConnectionState>("idle");
  const [agoraConnectionState, setAgoraConnectionState] =
    useState<ConnectionState | null>(null);
  const [localVideoTrack, setLocalVideoTrack] = useState<
    ICameraVideoTrack | ILocalVideoTrack | null
  >(null);
  const [localAudioTrack, setLocalAudioTrack] =
    useState<IMicrophoneAudioTrack | null>(null);
  const [remoteUsers, setRemoteUsers] = useState<IAgoraRTCRemoteUser[]>([]);
  const [isJoined, setIsJoined] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [snapLenses, setSnapLenses] = useState<SnapLensOption[]>([]);
  const [activeSnapLensId, setActiveSnapLensId] = useState<string | null>(null);
  const [snapEnabled, setSnapEnabled] = useState(false);
  const [snapError, setSnapError] = useState<string | null>(null);

  const syncRemoteUsers = useCallback((client: IAgoraRTCClient) => {
    setRemoteUsers([...client.remoteUsers]);
  }, []);

  const attachClientListeners = useCallback(
    (client: IAgoraRTCClient) => {
      client.on("connection-state-change", (cur) => {
        setAgoraConnectionState(cur);
      });

      client.on("user-published", async (user, mediaType) => {
        try {
          await client.subscribe(user, mediaType);
          syncRemoteUsers(client);
        } catch (err) {
          setError(
            err instanceof Error ? err : new Error("Failed to subscribe"),
          );
        }
      });

      client.on("user-unpublished", () => {
        syncRemoteUsers(client);
      });

      client.on("user-left", () => {
        syncRemoteUsers(client);
      });

      client.on("user-joined", () => {
        syncRemoteUsers(client);
      });
    },
    [syncRemoteUsers],
  );

  const ensureClient = useCallback(() => {
    if (!clientRef.current) {
      const client = createAgoraClient();
      attachClientListeners(client);
      clientRef.current = client;
    }
    return clientRef.current;
  }, [attachClientListeners]);

  const stopLocalTracks = useCallback(async () => {
    const videoTrack = localVideoTrackRef.current;
    const audioTrack = localAudioTrackRef.current;

    if (videoTrack) {
      videoTrack.stop();
      videoTrack.close();
      localVideoTrackRef.current = null;
      setLocalVideoTrack(null);
    }

    if (audioTrack) {
      audioTrack.stop();
      audioTrack.close();
      localAudioTrackRef.current = null;
      setLocalAudioTrack(null);
    }

    if (snapPipelineRef.current) {
      snapPipelineRef.current.dispose();
      snapPipelineRef.current = null;
    }
    setSnapLenses([]);
    setActiveSnapLensId(null);
    setSnapEnabled(false);

    publishingRef.current = false;
    setIsPublishing(false);
  }, []);

  /**
   * Tear down Agora ASAP — stops camera/mic first so free-tier minutes aren't burned.
   */
  const leaveFast = useCallback(() => {
    if (!joinedRef.current && !clientRef.current) {
      return;
    }

    joinedRef.current = false;
    publishingRef.current = false;
    setConnectionState("disconnecting");

    void stopLocalTracks();

    const client = clientRef.current;
    if (!client) {
      setIsJoined(false);
      setConnectionState("disconnected");
      return;
    }

    for (const user of client.remoteUsers) {
      user.audioTrack?.stop();
      user.videoTrack?.stop();
    }

    void client.unpublish().catch(() => {
      /* best-effort */
    });
    void client.leave().then(() => {
      setRemoteUsers([]);
      setIsJoined(false);
      setIsPublishing(false);
      setConnectionState("disconnected");
    }).catch(() => {
      setRemoteUsers([]);
      setIsJoined(false);
      setConnectionState("disconnected");
    });
  }, [stopLocalTracks]);

  const leave = useCallback(async () => {
    leaveFast();
  }, [leaveFast]);

  const cleanup = useCallback(async () => {
    leaveFast();

    const client = clientRef.current;
    if (client) {
      client.removeAllListeners();
      clientRef.current = null;
    }

    setAgoraConnectionState(null);
    setError(null);
    setSnapError(null);
    setConnectionState("idle");
  }, [leaveFast]);

  const publish = useCallback(async () => {
    if (role !== "player") {
      throw new Error("Only players can publish media tracks");
    }

    const client = clientRef.current;
    if (!client || !joinedRef.current) {
      throw new Error("Join the Agora channel before publishing");
    }

    if (publishingRef.current) {
      return;
    }

    publishingRef.current = true;

    try {
      if (
        typeof window !== "undefined" &&
        !window.isSecureContext &&
        window.location.hostname !== "localhost" &&
        window.location.hostname !== "127.0.0.1"
      ) {
        throw new Error(
          "Camera needs HTTPS or localhost. Open http://localhost:3000 — not a LAN IP over HTTP.",
        );
      }

      const microphoneTrack = await AgoraRTC.createMicrophoneAudioTrack();
      localAudioTrackRef.current = microphoneTrack;
      setLocalAudioTrack(microphoneTrack);

      let videoTrack: ICameraVideoTrack | ILocalVideoTrack;

      if (isSnapFiltersConfigured()) {
        try {
          const cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: "user",
              width: { ideal: 720 },
              height: { ideal: 1280 },
            },
            audio: false,
          });

          try {
            const pipeline = new SnapCameraPipeline();
            const { outputTrack, lenses } = await pipeline.start(cameraStream);
            snapPipelineRef.current = pipeline;
            setSnapLenses(lenses);
            setSnapEnabled(true);
            setSnapError(null);

            videoTrack = AgoraRTC.createCustomVideoTrack({
              mediaStreamTrack: outputTrack,
            });
          } catch (innerSnapErr) {
            cameraStream.getTracks().forEach((track) => track.stop());
            throw innerSnapErr;
          }
        } catch (snapErr) {
          console.warn("[snap] falling back to raw camera", snapErr);
          setSnapError(
            snapErr instanceof Error
              ? snapErr.message
              : "Snap filters failed to start",
          );
          setSnapEnabled(false);
          videoTrack = await AgoraRTC.createCameraVideoTrack();
        }
      } else {
        videoTrack = await AgoraRTC.createCameraVideoTrack();
        setSnapEnabled(false);
      }

      localVideoTrackRef.current = videoTrack;
      setLocalVideoTrack(videoTrack);

      await client.publish([microphoneTrack, videoTrack]);
      setIsPublishing(true);
      setError(null);
    } catch (err) {
      publishingRef.current = false;
      await stopLocalTracks();

      let nextError: Error;
      if (err instanceof Error) {
        const name = err.name || "";
        const msg = err.message || "";
        if (
          name === "NotAllowedError" ||
          msg.toLowerCase().includes("permission")
        ) {
          nextError = new Error(
            "Camera/mic permission denied. Allow access in the browser and refresh.",
          );
        } else if (
          name === "NotFoundError" ||
          msg.toLowerCase().includes("device not found")
        ) {
          nextError = new Error("No camera or microphone found on this device.");
        } else {
          nextError = err;
        }
      } else {
        nextError = new Error("Failed to publish local tracks");
      }

      setError(nextError);
      throw nextError;
    }
  }, [role, stopLocalTracks]);

  const applySnapLens = useCallback(async (lensId: string | null) => {
    const pipeline = snapPipelineRef.current;
    if (!pipeline) {
      return;
    }
    try {
      if (!lensId) {
        await pipeline.clearLens();
        setActiveSnapLensId(null);
        return;
      }
      await pipeline.applyLens(lensId);
      setActiveSnapLensId(lensId);
      setSnapError(null);
    } catch (err) {
      setSnapError(
        err instanceof Error ? err.message : "Failed to apply Snap lens",
      );
    }
  }, []);

  const join = useCallback(
    async (credentials: AgoraJoinCredentials) => {
      if (joiningRef.current || joinedRef.current) {
        return;
      }

      if (!credentials.appId) {
        throw new Error("Agora appId is required to join");
      }

      if (typeof credentials.uid !== "number") {
        throw new Error("Agora uid must be a number assigned by the server");
      }

      joiningRef.current = true;
      setConnectionState("connecting");
      setError(null);

      try {
        const client = ensureClient();
        await client.setClientRole(role === "player" ? "host" : "audience");
        await client.join(
          credentials.appId,
          channel,
          credentials.token,
          credentials.uid,
        );

        joinedRef.current = true;
        syncRemoteUsers(client);
        setIsJoined(true);
        setConnectionState("connected");
      } catch (err) {
        joinedRef.current = false;
        const nextError =
          err instanceof Error ? err : new Error("Failed to join Agora channel");
        setError(nextError);
        setConnectionState("failed");

        try {
          await leave();
        } catch {
          // Best-effort teardown after a failed join.
        }

        throw nextError;
      } finally {
        joiningRef.current = false;
      }
    },
    [channel, ensureClient, leave, role, syncRemoteUsers],
  );

  const muteAudio = useCallback(async (muted = true) => {
    const track = localAudioTrackRef.current;
    if (!track) {
      return;
    }
    await track.setEnabled(!muted);
  }, []);

  const toggleCamera = useCallback(async (enabled?: boolean) => {
    const track = localVideoTrackRef.current;
    if (!track) {
      return;
    }
    const nextEnabled = enabled ?? !track.enabled;
    await track.setEnabled(nextEnabled);
  }, []);

  useEffect(() => {
    function disconnectOnUnload() {
      leaveFast();
    }

    window.addEventListener("pagehide", disconnectOnUnload);
    window.addEventListener("beforeunload", disconnectOnUnload);

    return () => {
      window.removeEventListener("pagehide", disconnectOnUnload);
      window.removeEventListener("beforeunload", disconnectOnUnload);
      leaveFast();
      const client = clientRef.current;
      if (client) {
        client.removeAllListeners();
        clientRef.current = null;
      }
    };
  }, [leaveFast]);

  return {
    client: clientRef.current,
    channel,
    role,
    playerSlot,
    connectionState,
    agoraConnectionState,
    localVideoTrack,
    localAudioTrack,
    remoteUsers,
    isJoined,
    isPublishing,
    error,
    snapEnabled,
    snapLenses,
    activeSnapLensId,
    snapError,
    join,
    publish,
    leave,
    leaveFast,
    cleanup,
    muteAudio,
    toggleCamera,
    applySnapLens,
  };
}
