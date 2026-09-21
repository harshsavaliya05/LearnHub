import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { internNav, PortalShell } from "@/components/portal";
import { getServerUser } from "@/lib/supabase/server";

export default async function ProfileLayout({ children }: { children: ReactNode }) {
  const user = await getServerUser();
  if (!user) redirect("/");

  return (
    <PortalShell badge="LEARN" badgeClassName="primer-label" nav={internNav} email={user.email} displayName={user.name} avatarUrl={user.avatarUrl} profileHref="/profile">
      {children}
    </PortalShell>
  );
}
