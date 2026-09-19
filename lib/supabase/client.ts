import { createBrowserClient } from "@supabase/ssr";

import { getSupabasePublishableKey, getSupabaseUrl } from "./env";

/**
 * Supabase client for code running in the browser.
 *
 * Only the publishable key is used here; the service-role / secret key is
 * never exposed to the client bundle.
 *
 * Callers must check `isSupabaseConfigured()` first — creating the client
 * without credentials throws.
 *
 * @see https://supabase.com/docs/guides/auth/server-side/nextjs
 */
export function createClient() {
  return createBrowserClient(getSupabaseUrl(), getSupabasePublishableKey());
}