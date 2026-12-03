import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { DashboardSnapshot } from "@/lib/dashboard/types";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase.rpc("dashboard_snapshot");
  if (error || !data) {
    console.error("[dashboard/stats GET] snapshot failed:", error);
    return NextResponse.json(
      { error: error?.message ?? "Dashboard statistics are unavailable." },
      { status: 500 }
    );
  }

  return NextResponse.json((data as unknown as DashboardSnapshot).stats);
}
