import { LeaveApprovals } from "@/components/admin/attendance/LeaveApprovals";
import { getPendingLeaves, getRecentLeaves, listInterns } from "@/lib/supabase/attendance";

export default async function LeaveApprovalsPage() {
  const [pending, recent, interns] = await Promise.all([
    getPendingLeaves(),
    getRecentLeaves(),
    listInterns(),
  ]);

  return <LeaveApprovals pending={pending} allInternal={interns} allLeaves={recent} />;
}