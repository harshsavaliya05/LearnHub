import { cache } from "react";

import { createClient, hasSessionCookie } from "./server";

export type UserRole = "hr" | "intern";

/**
 * HR allowlist: these emails are always treated as HR admins.
 * Set via `HR_ADMIN_EMAILS` (comma-separated) in `.env.local`; falls back
 * to the project owners so the portal works with zero manual SQL.
 */
function getHrEmails(): string[] {
  const raw =
    process.env.HR_ADMIN_EMAILS ?? "harshsavaliya@gmail.com,uttamlikhiya@gmail.com";
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Returns the signed-in user's role, or `null` when signed out /
 * unconfigured. Cached per request.
 *
 * SPEED DESIGN: identity comes from the local session (zero Auth API calls).
 * Cost per call: exactly ONE database roundtrip — a single
 * `UPDATE…RETURNING role` for allowlisted HR emails (self-repair + read in
 * one shot, INSERT fallback only when the row predates the signup trigger),
 * or a single `profiles` SELECT for everyone else.
 */
export const getUserRole = cache(async (): Promise<UserRole | null> => {
  if (!(await hasSessionCookie())) return null;
  const supabase = await createClient();

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return null;

  const email = user.email?.toLowerCase() ?? "";
  if (email && getHrEmails().includes(email)) {
    const { data: repaired, error: repairError } = await supabase
      .from("profiles")
      .update({
        email: user.email,
        full_name: user.user_metadata?.name ?? user.user_metadata?.full_name ?? null,
        avatar_url: user.user_metadata?.avatar_url ?? null,
        role: "hr",
      })
      .eq("id", user.id)
      .select("role")
      .single();
    // PGRST116 = zero rows updated (row predates the signup trigger) → only
    // then attempt the INSERT. Any other error (e.g. recursion/RLS) must NOT
    // trigger an insert, or it fails with a duplicate-key error.
    if (!repaired && repairError?.code === "PGRST116") {
      const { error: insertError } = await supabase.from("profiles").insert({
        id: user.id,
        email: user.email,
        full_name: user.user_metadata?.name ?? user.user_metadata?.full_name ?? null,
        avatar_url: user.user_metadata?.avatar_url ?? null,
        role: "hr",
      });
      if (insertError) {
        console.warn(`[learnhub] HR profile repair failed: ${insertError.message}`);
      }
    } else if (repairError) {
      console.warn(`[learnhub] HR profile repair failed: ${repairError.message}`);
    }
    return "hr";
  }

  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  return data?.role === "hr" ? "hr" : data?.role === "intern" ? "intern" : null;
});

/** True when the current session belongs to an HR / admin user. */
export async function isHr(): Promise<boolean> {
  return (await getUserRole()) === "hr";
}
