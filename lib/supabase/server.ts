import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

import { getSupabasePublishableKey, getSupabaseUrl, isSupabaseConfigured } from "./env";

/**
 * Supabase client for code running on the server: Server Components, Server
 * Actions and Route Handlers. Auth session is persisted via HTTP cookies.
 *
 * Mirrors the official Supabase Next.js App Router setup.
 * @see https://supabase.com/docs/guides/auth/server-side/nextjs
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    getSupabaseUrl(),
    getSupabasePublishableKey(),
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // `cookies().set()` is unavailable while rendering a Server
            // Component; token refresh happens in proxy / route handlers.
          }
        },
      },
    },
  );
}

export type ServerUser = {
  id: string;
  email: string | undefined;
  name: string | undefined;
  avatarUrl: string | undefined;
};

/**
 * Fast-path check: Supabase SSR stores the session in `sb-*-auth-token`
 * cookies. When none exist there is no session to validate — callers return
 * early and skip the Auth API roundtrip entirely (saves ~0.5–2s for
 * logged-out visitors on every page load).
 */
export async function hasSessionCookie(): Promise<boolean> {
  const cookieStore = await cookies();
  return cookieStore
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
}

/**
 * Returns the authenticated user for the current request, or `null`.
 *
 * Prefer `getUser()` over `getSession()` server-side: it validates the token
 * against the Auth API rather than trusting the (spoofable) cookie payload.
 */
export async function getServerUser(): Promise<ServerUser | null> {
  if (!isSupabaseConfigured()) return null;
  if (!(await hasSessionCookie())) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.user_metadata?.name ?? user.user_metadata?.full_name ?? undefined,
    avatarUrl: user.user_metadata?.avatar_url ?? undefined,
  };
}