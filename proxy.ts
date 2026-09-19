import type { NextRequest } from "next/server";

import { updateSession } from "./lib/supabase/middleware";

/**
 * Runs before every matched request: refreshes expired Supabase Auth tokens
 * and writes the updated cookies back onto the response, so the login page,
 * the OAuth callback route and future pages always see a valid session.
 *
 * (Next.js 16 calls this file convention `proxy`; `middleware.ts` is
 * deprecated. Functionality is identical.)
 */
export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match every route except static assets, image optimization, and
     * public files — the standard Supabase matcher.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};