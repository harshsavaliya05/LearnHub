import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { adminNav, internNav, PortalShell } from "@/components/portal";
import { ScreenShareProvider } from "@/components/monitoring/ScreenShareProvider";
import { getMyUnreadCount } from "@/lib/supabase/doubts";
import { getUserRole } from "@/lib/supabase/roles";
import { getServerUser } from "@/lib/supabase/server";

/** Shared shell: interns get LEARN nav, HR gets the admin nav. */
export default async function LeaderboardLayout({ children }: { children: ReactNode }) {
  const user = await getServerUser();
  if (!user) redirect("/");
  const isHrUser = (await getUserRole()) === "hr";
  const unread = await getMyUnreadCount();

  return (
    <PortalShell
      badge={isHrUser ? "HR ADMIN" : "LEARN"}
      badgeClassName={isHrUser ? undefined : "primer-label"}
      nav={isHrUser ? adminNav : internNav}
      badges={unread > 0 ? (isHrUser ? { "/admin/doubts": `${unread}` } : { "/doubts": `${unread}` }) : undefined}
      email={user.email}
      displayName={user.name}
      avatarUrl={user.avatarUrl}
      profileHref={isHrUser ? "/admin/profile" : "/profile"}
    >
      <ScreenShareProvider userId={user.id} displayName={user.name ?? user.githubUsername ?? user.email?.split("@")[0]} enabled={!isHrUser} />
      {children}
    </PortalShell>
  );
}
