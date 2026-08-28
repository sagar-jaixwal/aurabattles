"use client";

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "aurabattles:camera-granted";

export type CameraPermissionStatus =
  | "loading"
  | "prompt"
  | "granted"
  | "denied";

type UseCameraPermissionResult = {
  status: CameraPermissionStatus;
  error: string | null;
  request: () => Promise<boolean>;
};

function readStoredGrant(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return sessionStorage.getItem(STORAGE_KEY) === "1";
}

function storeGrant(): void {
  sessionStorage.setItem(STORAGE_KEY, "1");
}

/**
 * Requests camera + mic once; lobby/matchmaking stays blocked until granted.
 */
export function useCameraPermission(autoRequest = false): UseCameraPermissionResult {
  const [status, setStatus] = useState<CameraPermissionStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const request = useCallback(async (): Promise<boolean> => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setStatus("denied");
      setError("Camera is not supported in this browser.");
      return false;
    }

    if (
      typeof window !== "undefined" &&
      !window.isSecureContext &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
    ) {
      setStatus("denied");
      setError(
        "Camera needs HTTPS or localhost. Open http://localhost:3000 instead of a LAN IP.",
      );
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      for (const track of stream.getTracks()) {
        track.stop();
      }
      storeGrant();
      setStatus("granted");
      setError(null);
      return true;
    } catch (err) {
      setStatus("denied");
      if (err instanceof DOMException) {
        if (err.name === "NotAllowedError") {
          setError("Camera access denied. Allow camera & microphone, then try again.");
        } else if (err.name === "NotFoundError") {
          setError("No camera or microphone found on this device.");
        } else {
          setError(err.message || "Could not access camera.");
        }
      } else {
        setError("Could not access camera.");
      }
      return false;
    }
  }, []);

  useEffect(() => {
    if (readStoredGrant()) {
      setStatus("granted");
      return;
    }
    setStatus("prompt");
  }, []);

  useEffect(() => {
    if (!autoRequest || status !== "prompt") {
      return;
    }
    void request();
  }, [autoRequest, request, status]);

  return { status, error, request };
}
