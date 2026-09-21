import { cookies } from "next/headers";
import { cache } from "react";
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
  githubUsername: string | undefined;
  githubId: string | undefined;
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
 * SPEED DESIGN: reads the session from cookies via `getSession()` — fully
 * local, zero Auth API roundtrips (~0.5s saved per call). Token freshness is
 * handled by `proxy.ts` (`getClaims()` refreshes on every authed request),
 * and every database query/mutation is still enforced by RLS using the
 * request JWT — so a stale or forged session can never read or write data
 * it shouldn't. Never trust this for key material, only for identity/UX.
 *
 * Wrapped in React `cache()`: one render = one session read no matter how
 * many layouts/pages call it.
 */
export const getServerUser = cache(async (): Promise<ServerUser | null> => {
  if (!isSupabaseConfigured()) return null;
  if (!(await hasSessionCookie())) return null;

  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user;

  if (!user) return null;

  const result: ServerUser = {
    id: user.id,
    email: user.email,
    name: user.user_metadata?.name ?? user.user_metadata?.full_name ?? undefined,
    avatarUrl: user.user_metadata?.avatar_url ?? undefined,
    githubUsername:
      user.user_metadata?.user_name ?? user.user_metadata?.preferred_username ?? undefined,
    githubId:
      user.user_metadata?.provider_id != null
        ? String(user.user_metadata.provider_id)
        : undefined,
  };

  // Permanent self-healing (50-intern safe): every authenticated page load
  // ensures the profiles row exists, so a login always shows up in the
  // database — even if the signup trigger never ran. Lazy import avoids a
  // roles<->server module cycle. Never throws (see ensureProfileRow).
  const { ensureProfileRow } = await import("./roles");
  await ensureProfileRow(result);

  return result;
});