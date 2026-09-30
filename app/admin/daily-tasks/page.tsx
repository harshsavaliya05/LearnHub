import { DailyTasksManager } from "@/components/admin/tasks/DailyTasksManager";
import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { listCheckStatesByDate, listInterns, listRepoUrlsByDate } from "@/lib/supabase/attendance";
import { listDailyTasksByDate } from "@/lib/supabase/daily_tasks";

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** HR console: assign day-work per intern, review date-wise reports. */
export default async function AdminDailyTasksPage() {
  const date = todayKey();
  const [interns, tasks, repoUrls, checkStates] = await Promise.all([
    listInterns(),
    listDailyTasksByDate(date),
    listRepoUrlsByDate(date),
    listCheckStatesByDate(date),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <AttHeader
        kicker="Work"
        title="Daily Tasks"
        sub="Assign today's work per intern — reports + repo links land here."
      />
      <DailyTasksManager interns={interns} initialDate={date} initialTasks={tasks} initialRepoUrls={repoUrls} initialCheckStates={checkStates} />
    </div>
  );
}
