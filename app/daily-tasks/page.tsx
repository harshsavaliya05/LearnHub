import { DailyTasksView } from "@/components/intern/tasks/DailyTasksView";
import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { getMyToday } from "@/lib/supabase/attendance";
import { getMyTodayTasks, getTaskPdfUrl } from "@/lib/supabase/daily_tasks";

/** Intern day board: tasks revealed at punch-in, reported at punch-out. */
export default async function DailyTasksPage() {
  const [today, tasks] = await Promise.all([getMyToday(), getMyTodayTasks()]);
  const punchedIn = Boolean(today?.check_in_time);

  // Private-bucket links resolve server-side (short-lived signed URLs).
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
        kicker="Work"
        title="Daily Tasks"
        sub="HR assigns your day-work — punch in to reveal, punch out to report."
      />
      <DailyTasksView tasks={tasks} punchedIn={punchedIn} pdfUrls={pdfUrls} />
    </div>
  );
}
