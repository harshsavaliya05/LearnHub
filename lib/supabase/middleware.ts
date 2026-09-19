import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabasePublishableKey, getSupabaseUrl, isSupabaseConfigured } from "./env";

/**
 * Shared session-refresh logic for `proxy.ts`.
 *
 * Runs before rendering; refreshes an expired Auth token (`getClaims()`) so
 * Server Components and the OAuth callback route always see a valid session,
 * then passes the (possibly refreshed) cookies back on the response.
 */
export async function updateSession(request: NextRequest) {
  // Without credentials there is no session to refresh — pass through so
  // the app still renders (with a "not configured" notice) instead of 500ing.
  if (!isSupabaseConfigured()) {
    return NextResponse.next({ request });
  }

  // Fast path: no session cookies → nothing to refresh. This skips the
  // Auth API roundtrip for logged-out visitors (the common landing case).
  const hasSession = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
  if (!hasSession) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    getSupabaseUrl(),
    getSupabasePublishableKey(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  // Tokens can be revoked server-side; `getClaims()` revalidates + refreshes.
  await supabase.auth.getClaims();

  return supabaseResponse;
}