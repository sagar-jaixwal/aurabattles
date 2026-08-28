"use client";

import { useEffect, useState } from "react";

import type { AgoraRole, AgoraTokenResponse } from "@/types/agora";

type UseAgoraTokenResult = {
  credentials: AgoraTokenResponse | null;
  isLoading: boolean;
  error: Error | null;
};

/**
 * Fetch a short-lived Agora token from the server.
 * Never receives or stores AGORA_APP_CERTIFICATE.
 */
export function useAgoraToken(
  roomCode: string,
  role: AgoraRole,
): UseAgoraTokenResult {
  const [credentials, setCredentials] = useState<AgoraTokenResponse | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadToken() {
      setIsLoading(true);
      setError(null);
      setCredentials(null);

      try {
        const params = new URLSearchParams({
          room: roomCode,
          role,
        });
        const response = await fetch(`/api/agora/token?${params.toString()}`);
        const body = (await response.json().catch(() => null)) as
          | AgoraTokenResponse
          | { error?: string }
          | null;

        if (!response.ok) {
          const message =
            body && "error" in body && body.error
              ? body.error
              : `Failed to fetch Agora token (${response.status})`;
          throw new Error(message);
        }

        if (!body || !("token" in body) || !("uid" in body) || !("appId" in body)) {
          throw new Error("Invalid Agora token response");
        }

        if (!cancelled) {
          setCredentials(body);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err : new Error("Failed to fetch Agora token"),
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadToken();

    return () => {
      cancelled = true;
    };
  }, [roomCode, role]);

  return { credentials, isLoading, error };
}
