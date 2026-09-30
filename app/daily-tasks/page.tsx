import { DailyTasksView } from "@/components/intern/tasks/DailyTasksView";
import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { getMyRepoUrls, getMyToday, getMyTodayCheck } from "@/lib/supabase/attendance";
import { getMyRecentTasks, getTaskPdfUrl, getTodayKey } from "@/lib/supabase/daily_tasks";

/** Intern day board: today + last 20 days, revealed at punch-in, reported here. */
export default async function DailyTasksPage() {
  const [today, tasks, todayKey, repoUrls, check] = await Promise.all([
    getMyToday(),
    getMyRecentTasks(20),
    getTodayKey(),
    getMyRepoUrls(20),
    getMyTodayCheck(),
  ]);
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
        sub="HR assigns the task, you deliver the repo link — then punch out."
      />
      <DailyTasksView tasks={tasks} todayKey={todayKey} punchedIn={punchedIn} pdfUrls={pdfUrls} repoUrl={today?.repo_url ?? null} repoUrls={repoUrls} check={check} />
    </div>
  );
}
