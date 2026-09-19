import { createClient } from "./server";

export type UserRole = "hr" | "intern";

/**
 * Returns the signed-in user's role from `profiles`, or `null` when
 * signed out / unconfigured. HR-only pages gate on `role === "hr"`.
 */
export async function getUserRole(): Promise<UserRole | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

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
