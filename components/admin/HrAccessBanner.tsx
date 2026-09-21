import { getHrAccessIssue, getHrEmails } from "@/lib/supabase/roles";

/**
 * Shows once at the top of every HR page when the signed-in HR admin's
 * database role is not 'hr' (or the profile can't be read). In that state
 * every HR write — approve/reject leave, overrides, rules — is blocked by
 * RLS, so the banner points at the one SQL fix instead of failing silently.
 */
export async function HrAccessBanner() {
  const issue = await getHrAccessIssue();
  if (!issue) return null;

  const emails = getHrEmails()
    .map((e) => `'${e}'`)
    .join(", ");
  const sql = `-- Missing self-write policies (this is why auto-repair failed)
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- Make owners HR permanently
UPDATE public.profiles SET role = 'hr' WHERE email IN (${emails});`;

  return (
    <section className="rounded-2xl border border-[rgba(210,153,34,0.55)] bg-[rgba(210,153,34,0.10)] p-5">
      <p className="t-text text-sm font-extrabold">HR database access is incomplete</p>
      <p className="t-muted mt-1 text-xs leading-5">
        {issue === "role-mismatch"
          ? "Your login has HR screens, but your database role is still 'intern' — so Approve / Reject / Save are blocked by the database. "
          : "Your HR profile could not be read — so Approve / Reject / Save may be blocked by the database. "}
        Fix (one time, 30 seconds): open Supabase Dashboard → SQL Editor → New query → paste
        this → Run:
      </p>
      <pre className="att-monitor mt-3 overflow-x-auto rounded-xl border border-[rgba(210,153,34,0.4)] bg-[rgba(0,0,0,0.35)] p-3 text-xs leading-5 t-text">
        {sql}
      </pre>
      <p className="t-muted mt-2 text-xs leading-5">
        Then refresh this page — this box disappears on its own. If it stays, also run{" "}
        <span className="font-mono font-bold">lib/supabase/rls_patch.sql</span> from the repo in
        the same SQL Editor and refresh again.
      </p>
    </section>
  );
}
