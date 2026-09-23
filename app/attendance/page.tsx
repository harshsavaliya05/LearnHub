import { getAttendanceSettings, getMyMonth, getMyToday } from "@/lib/supabase/attendance";
import { getMyTodayTasks } from "@/lib/supabase/daily_tasks";
import { PunchCard } from "@/components/intern/attendance/PunchCard";
import { AttendanceStats } from "@/components/intern/attendance/AttendanceStats";
import { AttHeader } from "@/components/intern/attendance/AttHeader";

export default async function AttendancePage() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const [settings, today, monthData, tasks] = await Promise.all([
    getAttendanceSettings(),
    getMyToday(),
    getMyMonth(year, month),
    getMyTodayTasks(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <AttHeader
        kicker="Attendance"
        title="Punch In / Out"
        sub="Punch in the moment you start, punch out when you finish work."
      />

      <PunchCard today={today} settings={settings} tasks={tasks} />

      <AttendanceStats monthData={monthData} year={year} month={month} />
    </div>
  );
}