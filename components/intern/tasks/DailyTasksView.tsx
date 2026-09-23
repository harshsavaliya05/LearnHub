import Link from "next/link";

import type { DailyTask } from "@/lib/supabase/daily_tasks";

const STATUS_PILL: Record<DailyTask["status"], string> = {
  assigned: "att-pill att-pill-muted",
  in_progress: "att-pill att-pill-amber",
  reported: "att-pill att-pill-green",
  missing: "att-pill att-pill-red",
};

const STATUS_LABEL: Record<DailyTask["status"], string> = {
  assigned: "Assigned",
  in_progress: "In Progress",
  reported: "Reported",
  missing: "Missing",
};

function TaskProgressBar({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-3">
      <div className="task-bar min-w-0 flex-1" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress ${value} percent`}>
        <i style={{ width: `${value}%` }} />
      </div>
      <span className="t-text text-sm font-extrabold tabular-nums">{value}%</span>
    </div>
  );
}

/**
 * Intern's day board: today's Daily Tasks, revealed at punch-in.
 * Reporting happens in the punch-out popup — this page is the live view.
 */
export function DailyTasksView({
  tasks,
  punchedIn,
}: {
  tasks: DailyTask[];
  punchedIn: boolean;
}) {
  if (!punchedIn) {
    return (
      <section className="att-glass">
        <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="att-pill att-pill-muted">
            <span className="dot" /> Locked
          </span>
          <h2 className="t-text text-xl font-extrabold tracking-tight">Punch in to reveal today&apos;s tasks</h2>
          <p className="att-monitor t-muted max-w-md text-sm">
            HR assigns your day-work every morning. It shows up here the moment you punch in.
          </p>
          <Link href="/attendance" prefetch className="btn-primer-primary">
            Go to Punch In / Out
          </Link>
        </div>
      </section>
    );
  }

  if (tasks.length === 0) {
    return (
      <section className="att-glass">
        <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="att-pill att-pill-green">
            <span className="dot" /> All clear
          </span>
          <h2 className="t-text text-xl font-extrabold tracking-tight">Aaj ke liye koi task nahi hai</h2>
          <p className="att-monitor t-muted max-w-md text-sm">
            HR ne aaj koi task assign nahi kiya. Kuch mile to yahi dikhega — tab tak course work continue karo.
          </p>
          <Link href="/courses" prefetch className="btn-primer-secondary">
            Continue learning
          </Link>
        </div>
      </section>
    );
  }

  const done = tasks.filter((t) => t.status === "reported").length;

  return (
    <div className="flex flex-col gap-4">
      <p className="att-monitor t-muted text-sm">
        {tasks.length} task{tasks.length === 1 ? "" : "s"} today · {done} reported — fill progress + issues in the punch-out popup.
      </p>
      {tasks.map((t) => (
        <section key={t.id} className="att-glass">
          <div className="flex flex-col gap-3 px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="t-text min-w-0 flex-1 text-base font-extrabold tracking-tight">{t.title}</h2>
              <span className={STATUS_PILL[t.status]}>
                <span className="dot" /> {STATUS_LABEL[t.status]}
              </span>
            </div>
            {t.description ? (
              <p className="t-muted text-sm">{t.description}</p>
            ) : null}
            <TaskProgressBar value={t.progress} />
            {t.issues ? (
              <p className="att-monitor rounded-lg t-active px-3 py-2 text-[13px] t-text">
                <span className="font-bold">Issue faced:</span> {t.issues}
              </p>
            ) : null}
          </div>
        </section>
      ))}
    </div>
  );
}
