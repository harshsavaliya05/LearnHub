import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { internNav, PortalShell } from "@/components/portal";
import { AttendanceTabs } from "@/components/attendance/AttendanceTabs";
import { ScreenShareProvider } from "@/components/monitoring/ScreenShareProvider";
import { getMyUnreadCount } from "@/lib/supabase/doubts";
import { getUserRole } from "@/lib/supabase/roles";
import { getServerUser } from "@/lib/supabase/server";

export default async function AttendanceLayout({ children }: { children: ReactNode }) {
  const user = await getServerUser();
  if (!user) redirect("/");
  const role = await getUserRole();
  const unread = role === "intern" ? await getMyUnreadCount() : 0;

  return (
    <PortalShell badge="LEARN" badgeClassName="primer-label" nav={internNav} badges={unread > 0 ? { "/doubts": `${unread}` } : undefined} email={user.email} displayName={user.name} avatarUrl={user.avatarUrl} profileHref="/profile">
      <ScreenShareProvider userId={user.id} displayName={user.name ?? user.githubUsername ?? user.email?.split("@")[0]} enabled={role === "intern"} />
      <div className="flex flex-col gap-6">
        <AttendanceTabs />
        {children}
      </div>
    </PortalShell>
  );
}