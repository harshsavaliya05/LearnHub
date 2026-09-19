import { createClient, hasSessionCookie } from "./server";

export type UserRole = "hr" | "intern";

/**
 * HR allowlist: these emails are always treated as HR admins.
 * Set via `HR_ADMIN_EMAILS` (comma-separated) in `.env.local`; falls back
 * to the project owner so the portal works with zero manual SQL.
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
 * unconfigured. HR-allowlisted emails are auto-promoted: their `profiles`
 * row is created/repaired to `role = 'hr'` so RLS write policies pass and
 * no dashboard SQL is ever needed for them.
 */
export async function getUserRole(): Promise<UserRole | null> {
  if (!(await hasSessionCookie())) return null;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const email = user.email?.toLowerCase() ?? "";
  if (email && getHrEmails().includes(email)) {
    // Best-effort self-repair: the signup trigger may have created this row
    // as 'intern' (or never, if the user predates the trigger). Own-row
    // UPDATE is allowed by RLS; INSERT has no policy, so it is attempted
    // only as a fallback and may fail gracefully.
    const meta = {
      email: user.email,
      full_name:
        user.user_metadata?.name ?? user.user_metadata?.full_name ?? null,
      avatar_url: user.user_metadata?.avatar_url ?? null,
      role: "hr",
    };
    await supabase.from("profiles").update(meta).eq("id", user.id);
    const { data: repaired } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    if (repaired?.role !== "hr") {
      await supabase.from("profiles").insert({ id: user.id, ...meta });
    }
    return "hr";
  }

  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  return data?.role === "hr" ? "hr" : data?.role === "intern" ? "intern" : null;
}

/** True when the current session belongs to an HR / admin user. */
export async function isHr(): Promise<boolean> {
  return (await getUserRole()) === "hr";
}
