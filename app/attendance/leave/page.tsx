import { LeavePanel } from "@/components/intern/attendance/LeavePanel";
import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { getMyMonth } from "@/lib/supabase/attendance";

export default async function LeavePage() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const monthData = await getMyMonth(year, month);
  const leaves = monthData.leaves;

  return (
    <div className="flex flex-col gap-6">
      <AttHeader
        kicker="Attendance"
        title="Leave Requests"
        sub="Plan a day off ahead of time — once approved it shows in red on your calendar."
      />
      <LeavePanel leaves={leaves} />
    </div>
  );
}