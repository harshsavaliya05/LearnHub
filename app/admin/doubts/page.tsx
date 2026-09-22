import { DoubtsPanel } from "@/components/doubts/DoubtsPanel";
import { listAllConversations } from "@/lib/supabase/doubts";
import { getServerUser } from "@/lib/supabase/server";

/** HR doubt inbox: every intern thread with unread badges + live replies. */
export default async function AdminDoubtsPage() {
  const user = await getServerUser();
  const threads = await listAllConversations();
  return <DoubtsPanel initial={threads} mode="hr" userId={user?.id ?? ""} />;
}
