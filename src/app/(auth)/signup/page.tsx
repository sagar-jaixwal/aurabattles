"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { routes } from "@/config/routes";
import { createClient } from "@/lib/supabase/client";
import { sanitizeRedirectPath } from "@/lib/utils/auth-redirect";

function authCallbackUrl(nextPath: string): string {
  if (typeof window === "undefined") {
    return routes.authCallback;
  }
  const url = new URL(routes.authCallback, window.location.origin);
  url.searchParams.set("next", nextPath);
  return url.toString();
}

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeRedirectPath(searchParams.get("next"), routes.lobby);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    const supabase = createClient();
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: authCallbackUrl(nextPath),
        data: {
          display_name: displayName.trim() || undefined,
        },
      },
    });

    setLoading(false);

    if (signUpError) {
      setError(signUpError.message);
      return;
    }

    if (data.session) {
      router.push(nextPath);
      router.refresh();
      return;
    }

    setMessage(
      `We sent a verification link to ${email.trim()}. Open your inbox, click the link, and you'll be signed in automatically.`,
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Sign up</h1>
        <p className="text-sm text-muted">
          Create an account to watch live matches and vote.
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Display name</span>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="h-11 w-full rounded-xl border border-border bg-surface px-3 outline-none ring-accent focus:ring-2"
          />
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 w-full rounded-xl border border-border bg-surface px-3 outline-none ring-accent focus:ring-2"
          />
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Password</span>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11 w-full rounded-xl border border-border bg-surface px-3 outline-none ring-accent focus:ring-2"
          />
        </label>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        {message ? <p className="text-sm text-accent">{message}</p> : null}
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-accent text-sm font-semibold text-white disabled:opacity-60"
        >
          {loading ? "Creating…" : "Create account"}
        </button>
      </form>

      <p className="text-sm text-muted">
        Already have an account?{" "}
        <Link
          href={`${routes.login}?next=${encodeURIComponent(nextPath)}`}
          className="font-medium text-accent underline-offset-4 hover:underline"
        >
          Log in
        </Link>
      </p>
    </section>
  );
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <section className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6">
          <h1 className="text-2xl font-semibold tracking-tight">Sign up</h1>
          <p className="text-sm text-muted">Loading…</p>
        </section>
      }
    >
      <SignupForm />
    </Suspense>
  );
}
