import { appConfig } from "@/config/app";
import { routes } from "@/config/routes";

const SAFE_PATH = /^\/(?!\/)[^?#]*$/;

export function sanitizeRedirectPath(
  value: string | null | undefined,
  fallback: string,
): string {
  if (!value) {
    return fallback;
  }

  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || !SAFE_PATH.test(trimmed)) {
    return fallback;
  }

  return trimmed;
}

export function loginHref(nextPath: string): string {
  return `/login?next=${encodeURIComponent(nextPath)}`;
}

/**
 * Absolute URL for Supabase email confirmation / magic-link redirects.
 * Uses the current browser origin so local stays local and production stays Vercel.
 */
export function authCallbackUrl(nextPath: string = routes.home): string {
  const next = sanitizeRedirectPath(nextPath, routes.home);
  const origin =
    typeof window !== "undefined" ? window.location.origin : appConfig.siteUrl;

  const url = new URL(routes.authCallback, origin);
  url.searchParams.set("next", next);
  return url.toString();
}
