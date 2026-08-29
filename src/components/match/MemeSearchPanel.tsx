"use client";

import type { MemeEntry } from "@/lib/meme/catalog";
import { useMemeSearch } from "@/hooks/useMemeSearch";

type MemeSearchPanelProps = {
  enabled: boolean;
  onPick: (meme: MemeEntry) => void;
};

export function MemeSearchPanel({ enabled, onPick }: MemeSearchPanelProps) {
  const { query, setQuery, results, isLoading, error, giphyOk, giphyError } =
    useMemeSearch(enabled);

  if (!enabled) {
    return null;
  }

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-surface/70 p-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">Send a meme</h2>
          <p className="text-xs text-muted">
            Powered by GIPHY. Everyone in the match sees it on your screen for a
            few seconds.
          </p>
        </div>
      </div>

      {giphyOk === false ? (
        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-xs text-amber-900 dark:text-amber-100">
          GIPHY API key missing/invalid — showing backup GIFs only. Create a
          key at{" "}
          <a
            href="https://developers.giphy.com/"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            developers.giphy.com
          </a>
          , set <code className="font-mono">GIPHY_API_KEY</code> in{" "}
          <code className="font-mono">.env</code>, then restart{" "}
          <code className="font-mono">npm run dev</code>.
          {giphyError ? (
            <span className="mt-1 block opacity-80">{giphyError}</span>
          ) : null}
        </p>
      ) : null}

      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search GIPHY… e.g. 67, drake, cry, sigma"
        className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none ring-accent focus:ring-2"
      />

      {error ? <p className="text-xs text-red-600">{error}</p> : null}

      {isLoading ? (
        <p className="text-xs text-muted">Searching memes…</p>
      ) : null}

      <div className="grid max-h-48 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
        {results.map((meme) => (
          <button
            key={meme.id}
            type="button"
            onClick={() => onPick(meme)}
            className="group overflow-hidden rounded-xl border border-border bg-background text-left transition-colors hover:border-accent/50"
            title={meme.displayName}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={meme.gifUrl}
              alt={meme.displayName}
              loading="lazy"
              className="aspect-square w-full object-cover"
            />
            <span className="block truncate px-1.5 py-1 text-[10px] text-muted group-hover:text-foreground">
              {meme.displayName}
            </span>
          </button>
        ))}
      </div>

      {!isLoading && results.length === 0 ? (
        <p className="text-xs text-muted">No memes found. Try another word.</p>
      ) : null}
    </div>
  );
}
