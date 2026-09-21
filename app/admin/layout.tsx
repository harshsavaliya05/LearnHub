import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { adminNav, PortalShell } from "@/components/portal";
import { HrAccessBanner } from "@/components/admin/HrAccessBanner";
import { isHr } from "@/lib/supabase/roles";
import { getServerUser } from "@/lib/supabase/server";

/**
 * HR-only shell: every `/admin/*` route renders inside the CRM shell.
 * Non-HR / signed-out visitors bounce to `/` (RLS also blocks writes at
 * the database, so this is defense in depth).
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  if (!(await isHr())) redirect("/");
  const me = await getServerUser();

  return (
    <PortalShell badge="HR ADMIN" nav={adminNav} email={me?.email} displayName={me?.name} avatarUrl={me?.avatarUrl} profileHref="/admin/profile">
      <div className="flex flex-col gap-6">
        <HrAccessBanner />
        {children}
      </div>
    </PortalShell>
  );
}
