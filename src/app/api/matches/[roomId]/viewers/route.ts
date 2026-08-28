import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/supabase/route-auth";
import { createClient } from "@/lib/supabase/server";

type RouteContext = {
  params: Promise<{ roomId: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const { roomId } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    count?: number;
  } | null;

  const count = body?.count;
  if (typeof count !== "number" || count < 0) {
    return NextResponse.json(
      { error: "Body must include count: number >= 0" },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const user = await getSessionUser(supabase);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { error } = await supabase.rpc("update_room_viewer_count", {
    p_room_code: roomId.trim(),
    p_count: Math.floor(count),
  });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Failed to update viewer count" },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true });
}
