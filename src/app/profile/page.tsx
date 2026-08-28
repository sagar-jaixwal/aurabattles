"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { notifyProfileUpdated } from "@/lib/auth/profile-events";
import { loginHref } from "@/lib/utils/auth-redirect";
import { routes } from "@/config/routes";

type ProfilePayload = {
  ok?: boolean;
  display_name?: string;
  email?: string | null;
  error?: string;
};

export default function ProfilePage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUnauthenticated, setIsUnauthenticated] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch("/api/profile", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const body = (await response.json().catch(() => null)) as ProfilePayload | null;

      if (cancelled) {
        return;
      }

      if (response.status === 401) {
        setIsUnauthenticated(true);
        setIsLoading(false);
        return;
      }

      if (!response.ok) {
        setError(body?.error ?? "Failed to load profile");
        setIsLoading(false);
        return;
      }

      setDisplayName(body?.display_name ?? "");
      setEmail(body?.email ?? null);
      setIsLoading(false);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    setMessage(null);

    const response = await fetch("/api/profile", {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ display_name: displayName }),
    });
    const body = (await response.json().catch(() => null)) as ProfilePayload | null;

    setIsSaving(false);

    if (!response.ok) {
      setError(body?.error ?? "Failed to save profile");
      return;
    }

    if (body?.display_name) {
      setDisplayName(body.display_name);
    }
    notifyProfileUpdated();
    router.refresh();
    setMessage("Profile updated.");
  }

  if (isLoading) {
    return (
      <section className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-border/60" />
        <div className="h-11 animate-pulse rounded-xl bg-border/60" />
      </section>
    );
  }

  if (isUnauthenticated) {
    return (
      <section className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-sm text-muted">Sign in to edit your display name.</p>
        <Link
          href={loginHref(routes.profile)}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-white"
        >
          Sign in
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Edit profile</h1>
        <p className="text-sm text-muted">
          This name is shown in the header and on live matches.
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Display name</span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={40}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            className="h-11 w-full rounded-xl border border-border bg-surface px-3 outline-none ring-accent focus:ring-2"
          />
        </label>

        {email ? (
          <p className="text-sm text-muted">
            Email <span className="text-foreground">{email}</span>
          </p>
        ) : null}

        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        {message ? <p className="text-sm text-accent">{message}</p> : null}

        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-accent text-sm font-semibold text-white disabled:opacity-60"
        >
          {isSaving ? "Saving…" : "Save changes"}
        </button>
      </form>
    </section>
  );
}
