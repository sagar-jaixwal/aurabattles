"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { MemeEntry } from "@/lib/meme/catalog";

const CACHE_PREFIX = "aurabattles:meme-search:giphy:";
const CACHE_TTL_MS = 30 * 60 * 1000;

type CachePayload = {
  expiresAt: number;
  results: MemeEntry[];
  giphyOk?: boolean;
  giphyError?: string | null;
};

type UseMemeSearchResult = {
  query: string;
  setQuery: (value: string) => void;
  results: MemeEntry[];
  isLoading: boolean;
  error: string | null;
  giphyOk: boolean | null;
  giphyError: string | null;
  search: (value?: string) => Promise<void>;
};

function readCache(key: string): CachePayload | null {
  try {
    const raw = sessionStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachePayload;
    if (!parsed.expiresAt || parsed.expiresAt < Date.now()) {
      sessionStorage.removeItem(CACHE_PREFIX + key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(key: string, payload: Omit<CachePayload, "expiresAt">): void {
  try {
    const next: CachePayload = {
      expiresAt: Date.now() + CACHE_TTL_MS,
      ...payload,
    };
    sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(next));
  } catch {
    // Ignore quota errors.
  }
}

export function useMemeSearch(enabled: boolean): UseMemeSearchResult {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MemeEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [giphyOk, setGiphyOk] = useState<boolean | null>(null);
  const [giphyError, setGiphyError] = useState<string | null>(null);
  const debounceRef = useRef<number | null>(null);
  const loadedDefaultRef = useRef(false);

  const search = useCallback(async (value?: string) => {
    const nextQuery = (value ?? "").trim();
    const cacheKey = nextQuery.toLowerCase() || "__default__";
    const cached = readCache(cacheKey);
    if (cached) {
      setResults(cached.results);
      setGiphyOk(cached.giphyOk ?? null);
      setGiphyError(cached.giphyError ?? null);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/memes/search?q=${encodeURIComponent(nextQuery)}`,
        { credentials: "same-origin", cache: "no-store" },
      );
      const body = (await response.json().catch(() => null)) as {
        results?: MemeEntry[];
        error?: string;
        giphyOk?: boolean;
        giphyError?: string;
      } | null;

      if (!response.ok) {
        setError(body?.error ?? "Meme search failed");
        setResults([]);
        setGiphyOk(false);
        setGiphyError(body?.error ?? null);
        return;
      }

      const next = body?.results ?? [];
      const nextGiphyOk = body?.giphyOk ?? false;
      const nextGiphyError = body?.giphyError ?? null;
      setResults(next);
      setGiphyOk(nextGiphyOk);
      setGiphyError(nextGiphyError);
      writeCache(cacheKey, {
        results: next,
        giphyOk: nextGiphyOk,
        giphyError: nextGiphyError,
      });
    } catch {
      setError("Network error searching memes");
      setGiphyOk(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled || loadedDefaultRef.current) {
      return;
    }
    loadedDefaultRef.current = true;
    void search("");
  }, [enabled, search]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    if (debounceRef.current != null) {
      window.clearTimeout(debounceRef.current);
    }

    debounceRef.current = window.setTimeout(() => {
      void search(query);
    }, 280);

    return () => {
      if (debounceRef.current != null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, [enabled, query, search]);

  return {
    query,
    setQuery,
    results,
    isLoading,
    error,
    giphyOk,
    giphyError,
    search,
  };
}
