/**
 * Single source of truth for Supabase connection settings.
 *
 * Only the public URL + publishable key are ever read here — the
 * service-role / secret key must never appear in this repo or the bundle.
 * This module has no server-only imports, so it is safe to use from both
 * Server Components / proxy code and client components (the `NEXT_PUBLIC_`
 * values are inlined into the client bundle at build time).
 */
export function getSupabaseUrl(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
}

export function getSupabasePublishableKey(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
}

/**
 * Whether Supabase credentials are present. Every entry point (proxy,
 * server helpers, callback route, client actions) checks this first so the
 * app degrades gracefully — with a helpful message — instead of throwing
 * when `.env.local` hasn't been filled in yet.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabasePublishableKey());
}