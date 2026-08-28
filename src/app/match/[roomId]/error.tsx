"use client";

type MatchErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function MatchError({ error, reset }: MatchErrorProps) {
  return (
    <section className="flex flex-1 flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Match error</h1>
      <p className="max-w-md text-sm text-muted">{error.message}</p>
      <button
        type="button"
        onClick={reset}
        className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
      >
        Try again
      </button>
    </section>
  );
}
