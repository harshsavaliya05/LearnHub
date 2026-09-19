import type { AuthError } from "@supabase/supabase-js";

import { createClient } from "./client";
import { isSupabaseConfigured } from "./env";

/** Friendly result shape shared by every auth action in the app. */
export type AuthResult =
  | { ok: true; message?: undefined }
  | { ok: false; message: string };

export type SignedInUser = {
  email: string | undefined;
  name: string | undefined;
  avatarUrl: string | undefined;
};

/**
 * Intern flow: start a GitHub OAuth (PKCE) sign-in.
 *
 * The user is redirected away to GitHub; Supabase finishes the flow through
 * `app/auth/callback/route.ts`. Returns `{ ok: true }` when the redirect was
 * initiated successfully (the call resolves with no error and no URL — the
 * browser is already navigating to the provider).
 */
export async function signInWithGitHub(): Promise<AuthResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: MISSING_CONFIG_MESSAGE };
  }

  const supabase = createClient();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "github",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
    },
  });

  if (error) return { ok: false, message: getAuthErrorMessage(error) };
  return { ok: true };
}

/**
 * HR / Admin flow: sign in with email + password.
 *
 * On success the session is stored in cookies (by `@supabase/ssr`) and a
 * `SIGNED_IN` event fires on the client the page can react to.
 */
export async function signInWithPassword(
  email: string,
  password: string,
): Promise<AuthResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: MISSING_CONFIG_MESSAGE };
  }

  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) return { ok: false, message: getAuthErrorMessage(error) };
  return { ok: true };
}

/** Sign the current user out (both provider session and cookies). */
export async function signOut(): Promise<AuthResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: MISSING_CONFIG_MESSAGE };
  }

  const supabase = createClient();
  const { error } = await supabase.auth.signOut();
  if (error) return { ok: false, message: getAuthErrorMessage(error) };
  return { ok: true };
}

/** Returns the currently signed-in user from the browser session, if any. */
export async function getCurrentUser(): Promise<SignedInUser | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const user = session?.user;
  if (!user) return null;

  return {
    email: user.email,
    name: user.user_metadata?.name ?? user.user_metadata?.full_name ?? undefined,
    avatarUrl: user.user_metadata?.avatar_url ?? undefined,
  };
}

const MISSING_CONFIG_MESSAGE =
  "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local.";

/** Re-exported from `./env` so client components have a single import. */
export { isSupabaseConfigured };

/**
 * Maps raw Supabase errors to user-friendly, non-technical messages.
 *
 * Deliberately vague on wrong credentials (no account enumeration) and
 * explicit on connectivity problems and common HR onboarding issues.
 */
export function getAuthErrorMessage(error: AuthError | Error): string {
  const message = error.message ?? "";

  if (/failed to fetch|network|offline/i.test(message)) {
    return "We couldn't reach the sign-in service. Check your internet connection and try again.";
  }
  if (/invalid login credentials/i.test(message)) {
    return "The email or password you entered is incorrect. Please try again.";
  }
  if (/email not confirmed/i.test(message)) {
    return "This email hasn't been confirmed yet. Check your inbox for the confirmation link, then try again.";
  }
  if (/account.*(locked|disabled|suspended)/i.test(message)) {
    return "This account can't be signed in right now. Please contact your administrator.";
  }
  if (/user (already|not) /i.test(message)) {
    return "We couldn't find that account. Double-check the email, or ask your administrator to invite you.";
  }
  if (/too many|rate limit/i.test(message)) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  if (/provider|oauth|github/i.test(message)) {
    return "The GitHub sign-in didn't complete. This usually means GitHub OAuth isn't enabled for the project, or the sign-in was cancelled. Try again or contact your administrator.";
  }

  return "Something went wrong signing you in. Please try again.";
}