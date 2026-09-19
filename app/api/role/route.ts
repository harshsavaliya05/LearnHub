import { NextResponse } from "next/server";

import { getUserRole } from "@/lib/supabase/roles";

/** Returns the signed-in user's role (`hr` | `intern`) or `null`. */
export async function GET() {
  const role = await getUserRole();
  return NextResponse.json({ role });
}
