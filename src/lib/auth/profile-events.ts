export const PROFILE_UPDATED_EVENT = "aurabattles:profile-updated";

export function notifyProfileUpdated(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
}
