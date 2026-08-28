"use client";

import { SiteOnlineBadge } from "@/components/layout/SiteOnlineBadge";

export function HomeOnlineCount() {
  return (
    <div className="space-y-1">
      <SiteOnlineBadge variant="prominent" />
      <p className="text-xs text-muted">
        Live count of everyone browsing the site right now.
      </p>
    </div>
  );
}
