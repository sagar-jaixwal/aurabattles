import { NextResponse, type NextRequest } from "next/server";

import { searchLocalMemes, type MemeEntry } from "@/lib/meme/catalog";

type GiphyImage = {
  url?: string;
};

type GiphyItem = {
  id?: string;
  title?: string;
  images?: {
    fixed_height_small?: GiphyImage;
    fixed_height?: GiphyImage;
    downsized?: GiphyImage;
    original?: GiphyImage;
  };
};

type CacheEntry = {
  expiresAt: number;
  results: MemeEntry[];
  source: "giphy" | "local" | "mixed";
  giphyOk: boolean;
};

const serverCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000;

function cacheKey(query: string): string {
  return query.trim().toLowerCase() || "__trending__";
}

function mapGiphyResults(
  items: GiphyItem[] | undefined,
  query: string,
): MemeEntry[] {
  const mapped: MemeEntry[] = [];

  for (const [index, item] of (items ?? []).entries()) {
    const gifUrl =
      item.images?.fixed_height_small?.url ??
      item.images?.fixed_height?.url ??
      item.images?.downsized?.url ??
      item.images?.original?.url;
    if (!gifUrl) {
      continue;
    }
    mapped.push({
      id: `giphy-${item.id ?? index}`,
      displayName: item.title?.trim() || "GIPHY meme",
      gifUrl,
      tags: ["giphy", "meme", query.trim().toLowerCase()],
    });
  }

  return mapped;
}

type GiphyFetchResult = {
  results: MemeEntry[];
  ok: boolean;
  error?: string;
};

/**
 * GIPHY search / trending — Instagram & chat apps also use GIPHY for GIF stickers.
 */
async function searchGiphy(query: string): Promise<GiphyFetchResult> {
  const apiKey = process.env.GIPHY_API_KEY?.trim();
  if (!apiKey) {
    return {
      results: [],
      ok: false,
      error: "GIPHY_API_KEY missing — create a key at developers.giphy.com",
    };
  }

  const trimmed = query.trim();
  const params = new URLSearchParams({
    api_key: apiKey,
    limit: "24",
    rating: "pg-13",
    lang: "en",
  });

  // Empty → trending; typed → search (meme slang works best as plain query).
  const path = trimmed ? "gifs/search" : "gifs/trending";
  if (trimmed) {
    params.set("q", trimmed);
  }

  const response = await fetch(
    `https://api.giphy.com/v1/${path}?${params.toString()}`,
    { cache: "no-store" },
  );

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
      meta?: { msg?: string };
    } | null;
    return {
      results: [],
      ok: false,
      error:
        body?.meta?.msg ??
        body?.message ??
        `GIPHY HTTP ${response.status} — check GIPHY_API_KEY`,
    };
  }

  const body = (await response.json()) as { data?: GiphyItem[] };
  return {
    results: mapGiphyResults(body.data, trimmed),
    ok: true,
  };
}

function mergeMemes(
  primary: MemeEntry[],
  fallback: MemeEntry[],
  limit: number,
): MemeEntry[] {
  const seen = new Set<string>();
  const merged: MemeEntry[] = [];

  for (const entry of [...primary, ...fallback]) {
    if (seen.has(entry.gifUrl) || seen.has(entry.id)) {
      continue;
    }
    seen.add(entry.gifUrl);
    seen.add(entry.id);
    merged.push(entry);
    if (merged.length >= limit) {
      break;
    }
  }

  return merged;
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const key = cacheKey(query);
  const cached = serverCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(
      {
        ok: true,
        results: cached.results,
        cached: true,
        source: cached.source,
        giphyOk: cached.giphyOk,
      },
      { headers: { "Cache-Control": "private, max-age=60" } },
    );
  }

  let giphy: GiphyFetchResult = { results: [], ok: false };
  try {
    giphy = await searchGiphy(query);
  } catch {
    giphy = {
      results: [],
      ok: false,
      error: "GIPHY request failed",
    };
  }

  const local =
    giphy.ok && giphy.results.length > 0
      ? []
      : searchLocalMemes(query, 24);

  const results = mergeMemes(giphy.results, local, 28);
  const source: CacheEntry["source"] =
    giphy.results.length > 0 && local.length > 0
      ? "mixed"
      : giphy.results.length > 0
        ? "giphy"
        : "local";

  serverCache.set(key, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    results,
    source,
    giphyOk: giphy.ok,
  });

  return NextResponse.json(
    {
      ok: true,
      results,
      cached: false,
      source,
      giphyOk: giphy.ok,
      ...(giphy.ok ? {} : { giphyError: giphy.error }),
    },
    { headers: { "Cache-Control": "private, max-age=60" } },
  );
}
