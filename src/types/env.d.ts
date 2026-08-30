declare namespace NodeJS {
  interface ProcessEnv {
    NEXT_PUBLIC_SUPABASE_URL?: string;
    NEXT_PUBLIC_SUPABASE_ANON_KEY?: string;
    NEXT_PUBLIC_AGORA_APP_ID?: string;
    /** Canonical public origin for auth redirects (e.g. https://aurabattles.vercel.app). */
    NEXT_PUBLIC_SITE_URL?: string;
    /** Optional GIPHY API key for live meme GIF search. */
    GIPHY_API_KEY?: string;
    /** Snap Camera Kit API token (client). */
    NEXT_PUBLIC_SNAP_API_TOKEN?: string;
    /** Snap Lens Group ID containing battle filters. */
    NEXT_PUBLIC_SNAP_LENS_GROUP_ID?: string;
    /** Server-only. Never expose via NEXT_PUBLIC_*. */
    AGORA_APP_CERTIFICATE?: string;
  }
}

export {};
