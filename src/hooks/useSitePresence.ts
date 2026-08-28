"use client";

import { useEffect, useState } from "react";

import { SITE_ONLINE_TOPIC } from "@/lib/realtime/channels";
import { createClient } from "@/lib/supabase/client";

const GUEST_PRESENCE_KEY = "aurabattles:guest-presence-id";

function countPresenceKeys(state: Record<string, unknown[]>): number {
  return Object.keys(state).length;
}

function getGuestPresenceKey(): string {
  let id = sessionStorage.getItem(GUEST_PRESENCE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(GUEST_PRESENCE_KEY, id);
  }
  return `guest:${id}`;
}

async function resolvePresenceKey(
  supabase: ReturnType<typeof createClient>,
): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session?.user?.id) {
    return session.user.id;
  }

  return getGuestPresenceKey();
}

type UseSitePresenceResult = {
  onlineCount: number;
  isConnected: boolean;
};

/**
 * Tracks how many clients are currently on the website via Supabase Presence.
 */
export function useSitePresence(): UseSitePresenceResult {
  const [onlineCount, setOnlineCount] = useState(0);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    async function subscribe() {
      const presenceKey = await resolvePresenceKey(supabase);
      if (cancelled) {
        return null;
      }

      const channel = supabase.channel(SITE_ONLINE_TOPIC, {
        config: { presence: { key: presenceKey } },
      });

      channel.on("presence", { event: "sync" }, () => {
        if (cancelled) {
          return;
        }
        const next = countPresenceKeys(
          channel.presenceState() as Record<string, unknown[]>,
        );
        setOnlineCount(next);
      });

      channel.subscribe(async (status) => {
        if (cancelled) {
          return;
        }
        if (status === "SUBSCRIBED") {
          setIsConnected(true);
          await channel.track({
            online_at: new Date().toISOString(),
          });
          const next = countPresenceKeys(
            channel.presenceState() as Record<string, unknown[]>,
          );
          setOnlineCount(next);
        } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
          setIsConnected(false);
        }
      });

      return channel;
    }

    let channel: Awaited<ReturnType<typeof subscribe>> = null;
    void subscribe().then((ch) => {
      channel = ch;
    });

    return () => {
      cancelled = true;
      setIsConnected(false);
      if (channel) {
        void channel.untrack().finally(() => {
          void supabase.removeChannel(channel!);
        });
      }
    };
  }, []);

  return { onlineCount, isConnected };
}
