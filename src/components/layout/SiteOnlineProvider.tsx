"use client";

import { createContext, useContext, type ReactNode } from "react";

import { useSitePresence } from "@/hooks/useSitePresence";

type SiteOnlineContextValue = {
  onlineCount: number;
  isConnected: boolean;
};

const SiteOnlineContext = createContext<SiteOnlineContextValue>({
  onlineCount: 0,
  isConnected: false,
});

export function SiteOnlineProvider({ children }: { children: ReactNode }) {
  const value = useSitePresence();
  return (
    <SiteOnlineContext.Provider value={value}>
      {children}
    </SiteOnlineContext.Provider>
  );
}

export function useSiteOnlineCount(): SiteOnlineContextValue {
  return useContext(SiteOnlineContext);
}
