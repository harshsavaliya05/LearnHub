import { getAttendanceSettings, getHolidays, getMyMonth, getMyToday } from "@/lib/supabase/attendance";
import { getMyTodayTasks } from "@/lib/supabase/daily_tasks";
import { PunchCard } from "@/components/intern/attendance/PunchCard";
import { AttendanceStats } from "@/components/intern/attendance/AttendanceStats";
import { AttHeader } from "@/components/intern/attendance/AttHeader";

export default async function AttendancePage() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const key = `${year}-${String(month).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const [settings, today, monthData, tasks, holidays] = await Promise.all([
    getAttendanceSettings(),
    getMyToday(),
    getMyMonth(year, month),
    getMyTodayTasks(),
    getHolidays(key, key),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <AttHeader
        kicker="Attendance"
        title="Punch In / Out"
        sub="Paste today's repo link in Daily Tasks, then punch out here."
      />

      <PunchCard today={today} settings={settings} tasks={tasks} holidays={holidays} />

      <AttendanceStats monthData={monthData} year={year} month={month} />
    </div>
  );
}