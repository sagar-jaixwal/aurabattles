import { NextResponse } from "next/server";

import { normalizeRpcPayload } from "@/lib/supabase/rpc";
import { getSessionUser } from "@/lib/supabase/route-auth";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await createClient();
  const user = await getSessionUser(supabase);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase.rpc("leave_matchmaking");

  if (error) {
    return NextResponse.json(
      { error: error.message || "Failed to leave matchmaking" },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, ...normalizeRpcPayload(data) });
}
