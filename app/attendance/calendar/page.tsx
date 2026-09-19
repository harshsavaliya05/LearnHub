import { AttendanceCalendar } from "@/components/intern/attendance/AttendanceCalendar";
import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { getMyMonth } from "@/lib/supabase/attendance";

export default async function CalendarPage() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const monthData = await getMyMonth(year, month);

  return (
    <div className="flex flex-col gap-6">
      <AttHeader
        kicker="Attendance"
        title="Monthly Calendar"
        sub="Your month at a glance — tap any date for full details."
      />
      <AttendanceCalendar monthData={monthData} year={year} month={month} />
    </div>
  );
}