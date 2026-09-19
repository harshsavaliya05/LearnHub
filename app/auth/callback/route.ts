import { NextResponse, type NextRequest } from "next/server";

import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Finishes the OAuth (PKCE) and email-redirect flows: exchanges the one-time
 * `code` in the callback URL for a session (persisted in cookies), then
 * sends the user back to the login page.
 *
 * Success  -> `/?status=signed_in`
 * Failure  -> `/?error=<code>&status=auth_error`
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");

  if (!isSupabaseConfigured()) {
    return redirectToLogin(request, "missing_config");
  }

  if (!code) {
    return redirectToLogin(request, "missing_code");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return redirectToLogin(request, "exchange_failed");
  }

  const successUrl = request.nextUrl.clone();
  successUrl.pathname = "/";
  successUrl.search = "?status=signed_in";
  return NextResponse.redirect(successUrl);
}

function redirectToLogin(request: NextRequest, code: string) {
  const fallbackUrl = request.nextUrl.clone();
  fallbackUrl.pathname = "/";
  fallbackUrl.search = `?status=auth_error&error=${code}`;
  return NextResponse.redirect(fallbackUrl);
}