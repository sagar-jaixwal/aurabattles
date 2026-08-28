import { NextResponse } from "next/server";

import { normalizeRpcPayload } from "@/lib/supabase/rpc";
import { getVerifiedUser } from "@/lib/supabase/route-auth";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await createClient();
  const user = await getVerifiedUser(supabase);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase.rpc("join_matchmaking");

  if (error) {
    return NextResponse.json(
      { error: error.message || "Failed to join matchmaking" },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, ...normalizeRpcPayload(data) });
}
