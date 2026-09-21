import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { internNav, PortalShell } from "@/components/portal";
import { AttendanceTabs } from "@/components/attendance/AttendanceTabs";
import { getServerUser } from "@/lib/supabase/server";

export default async function AttendanceLayout({ children }: { children: ReactNode }) {
  const user = await getServerUser();
  if (!user) redirect("/");

  return (
    <PortalShell badge="LEARN" badgeClassName="primer-label" nav={internNav} email={user.email} displayName={user.name} avatarUrl={user.avatarUrl} profileHref="/profile">
      <div className="flex flex-col gap-6">
        <AttendanceTabs />
        {children}
      </div>
    </PortalShell>
  );
}