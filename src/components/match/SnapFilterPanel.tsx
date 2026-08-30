"use client";

import { isSnapFiltersConfigured, type SnapLensOption } from "@/lib/snap/config";

type SnapFilterPanelProps = {
  enabled: boolean;
  snapEnabled: boolean;
  lenses: SnapLensOption[];
  activeLensId: string | null;
  error: string | null;
  onSelect: (lensId: string | null) => void;
};

export function SnapFilterPanel({
  enabled,
  snapEnabled,
  lenses,
  activeLensId,
  error,
  onSelect,
}: SnapFilterPanelProps) {
  if (!enabled) {
    return null;
  }

  const configured = isSnapFiltersConfigured();

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-surface/70 p-3">
      <div>
        <h2 className="text-sm font-semibold tracking-tight">Snap filters</h2>
        <p className="text-xs text-muted">
          Pick a Snap Lens — opponent and spectators see it on your live video.
        </p>
      </div>

      {!configured ? (
        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-xs text-amber-900 dark:text-amber-100">
          Add{" "}
          <code className="font-mono">NEXT_PUBLIC_SNAP_API_TOKEN</code> and{" "}
          <code className="font-mono">NEXT_PUBLIC_SNAP_LENS_GROUP_ID</code> from{" "}
          <a
            href="https://camera-kit.snapchat.com/"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            Snap Camera Kit
          </a>
          , then restart the app.
        </p>
      ) : null}

      {configured && !snapEnabled ? (
        <p className="text-xs text-muted">
          {error
            ? `Snap unavailable: ${error}`
            : "Waiting for camera… Snap starts when you join as a player."}
        </p>
      ) : null}

      {snapEnabled ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => onSelect(null)}
            className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl border text-[10px] font-medium transition-colors ${
              activeLensId === null
                ? "border-accent bg-accent/10 text-foreground"
                : "border-border bg-background text-muted hover:border-accent/40"
            }`}
          >
            None
          </button>
          {lenses.map((lens) => {
            const selected = activeLensId === lens.id;
            return (
              <button
                key={lens.id}
                type="button"
                onClick={() => onSelect(lens.id)}
                title={lens.name}
                className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center overflow-hidden rounded-xl border transition-colors ${
                  selected
                    ? "border-accent ring-2 ring-accent/40"
                    : "border-border bg-background hover:border-accent/40"
                }`}
              >
                {lens.iconUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={lens.iconUrl}
                    alt={lens.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="px-1 text-center text-[10px] text-muted">
                    {lens.name}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : null}

      {snapEnabled && lenses.length === 0 ? (
        <p className="text-xs text-muted">
          No lenses in this Lens Group. Add Lenses in Lens Scheduler, then
          refresh.
        </p>
      ) : null}

      {error && snapEnabled ? (
        <p className="text-xs text-red-600">{error}</p>
      ) : null}
    </div>
  );
}
