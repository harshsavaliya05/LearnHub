import { AttendanceStats } from "@/components/intern/attendance/AttendanceStats";
import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { getMyMonth } from "@/lib/supabase/attendance";

export default async function StatsPage() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const monthData = await getMyMonth(year, month);

  return (
    <div className="flex flex-col gap-6">
      <AttHeader
        kicker="Attendance"
        title="My Stats"
        sub="How consistent you've been this month — on-time, late, half-days and total hours."
      />
      <AttendanceStats monthData={monthData} year={year} month={month} />
    </div>
  );
}