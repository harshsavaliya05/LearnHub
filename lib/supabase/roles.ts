import { cache } from "react";

import { createClient, hasSessionCookie } from "./server";

export type UserRole = "hr" | "intern";

/**
 * HR allowlist: these emails are always treated as HR admins.
 * Set via `HR_ADMIN_EMAILS` (comma-separated) in `.env.local`; falls back
 * to the project owners so the portal works with zero manual SQL.
 */
export function getHrEmails(): string[] {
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
 * Cost per call: ONE cheap `profiles` SELECT for everyone; the HR
 * self-repair UPDATE runs only when something actually needs fixing
 * (missing row, wrong role, or an empty field the auth metadata can fill).
 *
 * Never overwrites a manually saved `full_name`/`avatar_url`: OAuth
 * metadata only fills EMPTY fields, so "Edit Profile" saves stick.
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
    const metaName = user.user_metadata?.name ?? user.user_metadata?.full_name ?? null;
    const metaAvatar = user.user_metadata?.avatar_url ?? null;

    const { data: existing } = await supabase
      .from("profiles")
      .select("role,full_name,avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    // Row predates the signup trigger → create it (INSERT fallback).
    if (!existing) {
      const { error: insertError } = await supabase.from("profiles").insert({
        id: user.id,
        email: user.email,
        full_name: metaName,
        avatar_url: metaAvatar,
        role: "hr",
      });
      if (insertError) {
        console.warn(`[learnhub] HR profile repair failed: ${insertError.message}`);
      }
      return "hr";
    }

    // Repair only what is wrong — never touch a saved name/avatar.
    const row = existing as { role?: string; full_name?: string | null; avatar_url?: string | null };
    const patch: Record<string, string | null> = { email: user.email ?? null };
    if (row.role !== "hr") patch.role = "hr";
    if (!row.full_name && metaName) patch.full_name = metaName;
    if (!row.avatar_url && metaAvatar) patch.avatar_url = metaAvatar;
    const needsFix =
      row.role !== "hr" ||
      (!row.full_name && metaName) ||
      (!row.avatar_url && metaAvatar);
    if (needsFix) {
      const { error: repairError } = await supabase
        .from("profiles")
        .update(patch)
        .eq("id", user.id);
      if (repairError) {
        console.warn(`[learnhub] HR profile repair failed: ${repairError.message}`);
      }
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

export type EnsureUser = {
  id: string;
  email: string | undefined;
  name: string | undefined;
  avatarUrl: string | undefined;
  githubUsername?: string | undefined;
  githubId?: string | undefined;
};

/**
 * Letter for intern IDs: first A-Z in GitHub username, else email, else 'X'.
 * Mirrors SQL intern_id_letter() — both must stay in sync.
 */
export function internIdLetter(username?: string | null, email?: string | null): string {
  const m = `${username ?? ""} ${email ?? ""}`.toUpperCase().match(/[A-Z]/);
  return m ? m[0] : "X";
}

/** Ask the DB for the next atomic intern ID (H0001, H0002, ...). Null on failure. */
async function nextInternId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  letter: string,
): Promise<string | null> {
  const { data, error } = await supabase.rpc("next_intern_id", { p_letter: letter });
  if (error || typeof data !== "string") {
    console.warn(`[learnhub] intern id rpc failed: ${error?.message ?? "no id returned"}`);
    return null;
  }
  return data;
}

/**
 * Self-healing profile row: accounts created before the signup trigger
 * existed have NO profiles row, so every punch / leave / regularization
 * INSERT dies on the foreign key. Create the missing row on demand
 * (allowlisted owners become 'hr', everyone else 'intern').
 *
 * Also keeps the CRM fresh on every load: `last_seen_at` (powers "Last
 * active" in the intern directory), the read-only GitHub identity cache
 * (filled only when empty — OAuth owns that data, never overwritten) and
 * the letter-based intern ID (H0001, ...) for interns missing one.
 * Never throws.
 */
export async function ensureProfileRow(user: EnsureUser): Promise<void> {
  try {
    const supabase = await createClient();
    const { data: existing } = await supabase
      .from("profiles")
      .select("id,role,employee_id,github_username,github_id")
      .eq("id", user.id)
      .maybeSingle();
    if (!existing) {
      const email = (user.email ?? "").toLowerCase();
      const role: UserRole = email && getHrEmails().includes(email) ? "hr" : "intern";
      const internId =
        role === "intern"
          ? await nextInternId(supabase, internIdLetter(user.githubUsername, user.email))
          : null;
      const { error } = await supabase.from("profiles").upsert(
        {
          id: user.id,
          email: user.email,
          full_name: user.name ?? null,
          avatar_url: user.avatarUrl ?? null,
          role,
          github_username: user.githubUsername ?? null,
          github_id: user.githubId ?? null,
          github_url: user.githubUsername
            ? `https://github.com/${user.githubUsername}`
            : null,
          employee_id: internId,
          last_seen_at: new Date().toISOString(),
        },
        { onConflict: "id", ignoreDuplicates: true },
      );
      if (error) {
        console.warn(`[learnhub] profile backfill failed: ${error.message}`);
      }
      return;
    }

    const patch: Record<string, string | null> = {
      last_seen_at: new Date().toISOString(),
    };
    if (!existing.github_username && user.githubUsername) {
      patch.github_username = user.githubUsername;
      patch.github_url = `https://github.com/${user.githubUsername}`;
    }
    if (!existing.github_id && user.githubId) patch.github_id = user.githubId;
    if (existing.role === "intern" && !existing.employee_id) {
      const internId = await nextInternId(
        supabase,
        internIdLetter(existing.github_username ?? user.githubUsername, user.email),
      );
      if (internId) patch.employee_id = internId;
    }
    const { error } = await supabase.from("profiles").update(patch).eq("id", user.id);
    if (error) {
      console.warn(`[learnhub] profile touch failed: ${error.message}`);
    }
  } catch (e) {
    console.warn(`[learnhub] profile backfill failed: ${(e as Error)?.message ?? e}`);
  }
}

/**
 * Detects the allowlist-vs-database role mismatch that silently blocks every
 * HR write: app gate says HR (email allowlist) but `profiles.role` in the
 * database is not 'hr', so SQL `is_hr()` is false and RLS rejects HR
 * updates/inserts/deletes.
 *
 * Returns null when everything is fine (or the visitor isn't HR at all);
 * otherwise a code the admin banner translates into a fix-it message.
 */
export async function getHrAccessIssue(): Promise<"role-mismatch" | "profile-unreadable" | null> {
  if ((await getUserRole()) !== "hr") return null;

  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (error || !data) return "profile-unreadable";
  if ((data as { role?: string }).role !== "hr") return "role-mismatch";
  return null;
}
