import "server-only";

import { requireEnv } from "@/lib/utils/env";

/**
 * Server-only secrets. Import only from Server Components, Route Handlers,
 * or other server modules — never from Client Components.
 */
export function getAgoraAppCertificate(): string {
  return requireEnv("AGORA_APP_CERTIFICATE");
}
