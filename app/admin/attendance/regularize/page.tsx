import { RegularizeQueue } from "@/components/admin/attendance/RegularizeQueue";
import { getPendingRegularizations } from "@/lib/supabase/attendance";

export default async function AdminRegularizePage() {
  const requests = await getPendingRegularizations();
  return <RegularizeQueue requests={requests} />;
}