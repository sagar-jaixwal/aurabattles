import { NextResponse, type NextRequest } from "next/server";

import { getVerifiedUser } from "@/lib/supabase/route-auth";
import { createClient } from "@/lib/supabase/server";

const MAX_NAME_LENGTH = 40;

function normalizeDisplayName(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (trimmed.length < 2 || trimmed.length > MAX_NAME_LENGTH) {
    return null;
  }
  return trimmed;
}

export async function GET() {
  const supabase = await createClient();
  const user = await getVerifiedUser(supabase);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to load profile" },
      { status: 400 },
    );
  }

  const displayName =
    profile?.display_name?.trim() ||
    (typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name.trim()
      : "") ||
    user.email?.split("@")[0] ||
    "Player";

  return NextResponse.json({
    ok: true,
    display_name: displayName,
    email: user.email ?? null,
  });
}

export async function PATCH(request: NextRequest) {
  const supabase = await createClient();
  const user = await getVerifiedUser(supabase);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const displayName = normalizeDisplayName(
    typeof body === "object" && body !== null && "display_name" in body
      ? (body as { display_name?: unknown }).display_name
      : undefined,
  );

  if (!displayName) {
    return NextResponse.json(
      { error: "Display name must be 2–40 characters" },
      { status: 400 },
    );
  }

  const { error: profileError } = await supabase.from("profiles").upsert({
    id: user.id,
    display_name: displayName,
  });

  if (profileError) {
    return NextResponse.json(
      { error: profileError.message || "Failed to update profile" },
      { status: 400 },
    );
  }

  await supabase.auth.updateUser({
    data: { display_name: displayName },
  });

  return NextResponse.json({ ok: true, display_name: displayName });
}
