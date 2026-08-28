"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";

import { PROFILE_UPDATED_EVENT } from "@/lib/auth/profile-events";
import { createClient } from "@/lib/supabase/client";

export type CurrentUser = {
  id: string;
  email: string | null;
  displayName: string;
};

type UseCurrentUserResult = {
  user: CurrentUser | null;
  isLoading: boolean;
  refresh: () => Promise<void>;
};

function nameFromUser(user: User, profileName?: string | null): string {
  const fromProfile = profileName?.trim();
  if (fromProfile) {
    return fromProfile;
  }

  const fromMeta =
    typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name.trim()
      : "";
  if (fromMeta) {
    return fromMeta;
  }

  const fromEmail = user.email?.split("@")[0]?.trim();
  return fromEmail || "Player";
}

export function useCurrentUser(): UseCurrentUserResult {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const sessionUser = session?.user ?? null;

    if (!sessionUser) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", sessionUser.id)
      .maybeSingle();

    setUser({
      id: sessionUser.id,
      email: sessionUser.email ?? null,
      displayName: nameFromUser(sessionUser, profile?.display_name),
    });
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void refresh();

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void refresh();
    });

    function onProfileUpdated() {
      void refresh();
    }

    window.addEventListener(PROFILE_UPDATED_EVENT, onProfileUpdated);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener(PROFILE_UPDATED_EVENT, onProfileUpdated);
    };
  }, [refresh]);

  return { user, isLoading, refresh };
}
