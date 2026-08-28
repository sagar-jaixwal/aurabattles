declare namespace NodeJS {
  interface ProcessEnv {
    NEXT_PUBLIC_SUPABASE_URL?: string;
    NEXT_PUBLIC_SUPABASE_ANON_KEY?: string;
    NEXT_PUBLIC_AGORA_APP_ID?: string;
    /** Server-only. Never expose via NEXT_PUBLIC_*. */
    AGORA_APP_CERTIFICATE?: string;
  }
}

export {};
