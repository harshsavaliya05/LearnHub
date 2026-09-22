import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { internNav, PortalShell } from "@/components/portal";
import { ScreenShareProvider } from "@/components/monitoring/ScreenShareProvider";
import { getMyUnreadCount } from "@/lib/supabase/doubts";
import { getUserRole } from "@/lib/supabase/roles";
import { getServerUser } from "@/lib/supabase/server";

/**
 * Intern shell: every `/courses/*` route needs a signed-in session.
 * Signed-out visitors bounce to `/`. Role check is intentionally absent —
 * both interns and HR can read (writes stay blocked by RLS + no admin UI).
 */
export default async function CoursesLayout({ children }: { children: ReactNode }) {
  // Cached + session-local: zero Auth API roundtrips (see server.ts).
  const user = await getServerUser();
  if (!user) redirect("/");
  const role = await getUserRole();
  const unread = role === "intern" ? await getMyUnreadCount() : 0;

  return (
    <PortalShell badge="LEARN" badgeClassName="primer-label" nav={internNav} badges={unread > 0 ? { "/doubts": `${unread}` } : undefined} email={user.email} displayName={user.name} avatarUrl={user.avatarUrl} profileHref="/profile">
      <ScreenShareProvider userId={user.id} displayName={user.name ?? user.githubUsername ?? user.email?.split("@")[0]} enabled={role === "intern"} />
      {children}
    </PortalShell>
  );
}
