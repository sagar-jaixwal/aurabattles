import { requirePublicEnv } from "@/lib/utils/env";

/**
 * Client-safe Agora settings only.
 * AGORA_APP_CERTIFICATE lives in `@/lib/env/server` and must never be imported here.
 */
export const agoraConfig = {
  get appId(): string {
    return requirePublicEnv("NEXT_PUBLIC_AGORA_APP_ID");
  },
} as const;
