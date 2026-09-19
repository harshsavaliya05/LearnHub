import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { internNav, PortalShell } from "@/components/portal";
import { createClient, hasSessionCookie } from "@/lib/supabase/server";

/**
 * Intern shell: every `/courses/*` route needs a signed-in session.
 * Signed-out visitors bounce to `/`. Role check is intentionally absent —
 * both interns and HR can read (writes stay blocked by RLS + no admin UI).
 */
export default async function CoursesLayout({ children }: { children: ReactNode }) {
  if (!(await hasSessionCookie())) redirect("/");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  return (
    <PortalShell badge="LEARN" badgeClassName="primer-label" nav={internNav} email={user.email}>
      {children}
    </PortalShell>
  );
}
