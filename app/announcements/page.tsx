import { redirect } from "next/navigation";

import { AnnouncementsView } from "@/components/announcements/AnnouncementsView";
import { listAnnouncements } from "@/lib/supabase/announcements";
import { getUserRole } from "@/lib/supabase/roles";

/** Intern broadcast feed: view + listen only (no composer). */
export default async function InternAnnouncementsPage() {
  if ((await getUserRole()) === "hr") redirect("/admin/announcements");
  const items = await listAnnouncements();
  return <AnnouncementsView initial={items} canPublish={false} />;
}
