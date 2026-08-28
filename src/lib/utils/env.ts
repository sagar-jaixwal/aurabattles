/**
 * Read a required environment variable.
 * Throws only when accessed, so unused config does not break builds.
 */
export function requireEnv(
  name: string,
  value: string | undefined = process.env[name],
): string {
  const trimmed = value?.trim();
  if (!trimmed) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return trimmed;
}

type PublicEnvName =
  | "NEXT_PUBLIC_SUPABASE_URL"
  | "NEXT_PUBLIC_SUPABASE_ANON_KEY"
  | "NEXT_PUBLIC_AGORA_APP_ID"
  | "NEXT_PUBLIC_SITE_URL";

/**
 * Next.js only inlines NEXT_PUBLIC_* vars that are referenced with static
 * property access (process.env.NEXT_PUBLIC_FOO). Dynamic process.env[name]
 * works on the server but is undefined in the browser bundle.
 */
function readPublicEnv(name: PublicEnvName): string | undefined {
  switch (name) {
    case "NEXT_PUBLIC_SUPABASE_URL":
      return process.env.NEXT_PUBLIC_SUPABASE_URL;
    case "NEXT_PUBLIC_SUPABASE_ANON_KEY":
      return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    case "NEXT_PUBLIC_AGORA_APP_ID":
      return process.env.NEXT_PUBLIC_AGORA_APP_ID;
    case "NEXT_PUBLIC_SITE_URL":
      return process.env.NEXT_PUBLIC_SITE_URL;
    default:
      return undefined;
  }
}

/**
 * Client-safe env vars must use the NEXT_PUBLIC_ prefix.
 */
export function requirePublicEnv(name: Exclude<PublicEnvName, "NEXT_PUBLIC_SITE_URL">): string {
  return requireEnv(name, readPublicEnv(name));
}

/** Optional public site origin, e.g. https://aurabattles.vercel.app */
export function getOptionalPublicEnv(name: "NEXT_PUBLIC_SITE_URL"): string | undefined {
  const value = readPublicEnv(name)?.trim();
  return value || undefined;
}
