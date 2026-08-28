export const MATCH_LIST_REFRESH_EVENT = "aurabattles:match-list-refresh";

export function notifyMatchListRefresh(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new Event(MATCH_LIST_REFRESH_EVENT));
}
