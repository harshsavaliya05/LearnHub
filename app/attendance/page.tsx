import { getAttendanceSettings, getMyMonth, getMyToday } from "@/lib/supabase/attendance";
import { getMyTodayTasks, getTaskPdfUrl } from "@/lib/supabase/daily_tasks";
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

  const pdfUrls: Record<string, string> = {};
  await Promise.all(
    tasks
      .filter((t) => t.pdf_path)
      .map(async (t) => {
        const res = await getTaskPdfUrl(t.pdf_path!);
        if (res.ok) pdfUrls[t.id] = res.url;
      }),
  );

  return (
    <div className="flex flex-col gap-6">
      <AttHeader
        kicker="Attendance"
        title="Punch In / Out"
        sub="Punch in the moment you start, punch out when you finish work."
      />

      <PunchCard today={today} settings={settings} tasks={tasks} pdfUrls={pdfUrls} />

      <AttendanceStats monthData={monthData} year={year} month={month} />
    </div>
  );
}