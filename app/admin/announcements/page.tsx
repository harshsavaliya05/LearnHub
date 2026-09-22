import { AnnouncementsView } from "@/components/announcements/AnnouncementsView";
import { listAnnouncements } from "@/lib/supabase/announcements";

/** HR broadcast room: publish text + voice notes to every intern. */
export default async function AdminAnnouncementsPage() {
  const items = await listAnnouncements();
  return <AnnouncementsView initial={items} canPublish />;
}
