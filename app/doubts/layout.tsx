import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { internNav, PortalShell } from "@/components/portal";
import { ScreenShareProvider } from "@/components/monitoring/ScreenShareProvider";
import { getMyUnreadCount } from "@/lib/supabase/doubts";
import { getServerUser } from "@/lib/supabase/server";

/** Intern shell for the 1:1 doubt inbox (sidebar shows the unread badge). */
export default async function DoubtsLayout({ children }: { children: ReactNode }) {
  const user = await getServerUser();
  if (!user) redirect("/");

  const unread = await getMyUnreadCount();

  return (
    <PortalShell
      badge="LEARN"
      badgeClassName="primer-label"
      nav={internNav}
      badges={unread > 0 ? { "/doubts": `${unread}` } : undefined}
      email={user.email}
      displayName={user.name}
      avatarUrl={user.avatarUrl}
      profileHref="/profile"
    >
      <ScreenShareProvider userId={user.id} displayName={user.name ?? user.githubUsername ?? user.email?.split("@")[0]} enabled />
      {children}
    </PortalShell>
  );
}
