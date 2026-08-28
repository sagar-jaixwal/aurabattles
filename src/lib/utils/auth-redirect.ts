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
