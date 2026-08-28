export default function MatchLoading() {
  return (
    <section className="flex flex-1 flex-col gap-4">
      <div className="h-8 w-32 animate-pulse rounded-lg bg-border/80" />
      <div className="grid flex-1 grid-cols-1 gap-3 md:grid-cols-2">
        <div className="min-h-48 animate-pulse rounded-2xl bg-border/60 md:min-h-64" />
        <div className="min-h-48 animate-pulse rounded-2xl bg-border/60 md:min-h-64" />
      </div>
      <p className="text-sm text-muted">Loading match…</p>
    </section>
  );
}
