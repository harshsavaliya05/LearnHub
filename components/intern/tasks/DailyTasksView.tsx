import Link from "next/link";

import { JourneyBar } from "@/components/profile/JourneyBar";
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

const STATUS_ACCENT: Record<DailyTask["status"], string> = {
  assigned: "#6e7681",
  in_progress: "#d29922",
  reported: "#3fb950",
  missing: "#f85149",
};

function TaskProgressBar({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <JourneyBar pct={value} />
      </div>
      <span className="t-text shrink-0 text-sm font-extrabold tabular-nums">{value}%</span>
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
  pdfUrls,
}: {
  tasks: DailyTask[];
  punchedIn: boolean;
  pdfUrls: Record<string, string>;
}) {
  if (!punchedIn) {
    return (
      <section className="dt-hero dt-rise">
        <div className="relative z-[1] flex flex-col items-center gap-4 px-6 py-14 text-center">
          <span className="dt-orb dt-orb-lock" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
              <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" />
              <circle cx="12" cy="15.2" r="1.4" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <span className="att-pill att-pill-muted">
            <span className="dot" /> Locked
          </span>
          <h2 className="t-text text-2xl font-extrabold tracking-tight text-balance">Punch in to reveal today&apos;s tasks</h2>
          <p className="att-monitor t-muted max-w-md text-sm">
            HR assigns your day-work every morning. It shows up here the moment you punch in.
          </p>
          <div className="mx-auto w-full max-w-xs">
            <Link href="/attendance" prefetch className="btn-primer-primary">
              Go to Punch In / Out
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (tasks.length === 0) {
    return (
      <section className="dt-hero dt-rise">
        <div className="relative z-[1] flex flex-col items-center gap-4 px-6 py-14 text-center">
          <span className="dt-orb" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          </span>
          <span className="att-pill att-pill-green">
            <span className="dot" /> All clear
          </span>
          <h2 className="t-text text-2xl font-extrabold tracking-tight text-balance">No tasks for today</h2>
          <p className="att-monitor t-muted max-w-md text-sm">
            HR hasn&apos;t assigned anything today. Anything new will show up here — continue your course work till then.
          </p>
          <div className="mx-auto w-full max-w-xs">
            <Link href="/courses" prefetch className="btn-primer-secondary">
              Continue learning
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const done = tasks.filter((t) => t.status === "reported").length;
  const avg = Math.round(tasks.reduce((s, t) => s + t.progress, 0) / tasks.length);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        <div
          className="dt-stat dt-rise"
          style={{ "--dt-accent": "#58a6ff", "--dt-accent-soft": "rgba(88,166,255,0.14)" } as React.CSSProperties}
        >
          <span className="dt-stat-ico" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 6h11M9 12h11M9 18h11" />
              <circle cx="4.5" cy="6" r="1.3" fill="currentColor" stroke="none" />
              <circle cx="4.5" cy="12" r="1.3" fill="currentColor" stroke="none" />
              <circle cx="4.5" cy="18" r="1.3" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <span className="relative min-w-0">
            <span className="dt-stat-num t-text block tabular-nums">{tasks.length}</span>
            <span className="dt-stat-label block">Tasks today</span>
          </span>
        </div>
        <div
          className="dt-stat dt-rise"
          style={{ "--dt-accent": "#3fb950", "--dt-accent-soft": "rgba(63,185,80,0.14)", animationDelay: "70ms" } as React.CSSProperties}
        >
          <span className="dt-stat-ico" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="8.5" />
              <path d="m8.5 12.2 2.4 2.4 4.6-5.4" />
            </svg>
          </span>
          <span className="relative min-w-0">
            <span className="dt-stat-num t-text block tabular-nums">{done}</span>
            <span className="dt-stat-label block">Reported</span>
          </span>
        </div>
        <div
          className="dt-stat dt-rise"
          style={{ "--dt-accent": "#d29922", "--dt-accent-soft": "rgba(210,153,34,0.14)", animationDelay: "140ms" } as React.CSSProperties}
        >
          <span className="dt-stat-ico" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12h4l2.5-6 4 12L16 12h5" />
            </svg>
          </span>
          <span className="relative min-w-0">
            <span className="dt-stat-num t-text block tabular-nums">{avg}%</span>
            <span className="dt-stat-label block">Avg progress</span>
          </span>
        </div>
      </div>

      <p className="att-monitor t-muted text-sm">
        Fill progress + issues in the punch-out popup when you finish.
      </p>

      {tasks.map((t, i) => (
        <section
          key={t.id}
          className="dt-card dt-rise"
          style={{ "--dt-accent": STATUS_ACCENT[t.status], animationDelay: `${Math.min(200 + i * 90, 560)}ms` } as React.CSSProperties}
        >
          <div className="flex flex-col gap-3 px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="dt-num" aria-hidden="true">{i + 1}</span>
              <h2 className="t-text min-w-0 flex-1 text-base font-extrabold tracking-tight">{t.title}</h2>
              <span className={`${STATUS_PILL[t.status]}${t.status === "missing" ? " dt-missing" : ""}`}>
                <span className="dot" /> {STATUS_LABEL[t.status]}
              </span>
            </div>
            {t.description ? (
              <p className="t-muted text-sm">{t.description}</p>
            ) : null}
            {t.pdf_path && pdfUrls[t.id] ? (
              <div>
                <a
                  href={pdfUrls[t.id]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="att-pill-btn att-pill-btn-accent !no-underline"
                >
                  <span aria-hidden="true">▤</span> View task PDF
                </a>
              </div>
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
