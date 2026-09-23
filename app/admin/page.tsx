import Link from "next/link";

import { getAdminStats, listCourses } from "@/lib/supabase/courses";
import { getLeaderboard } from "@/lib/supabase/gamification";

/**
 * HR overview (CRM home): stat cards, quick actions and recent tracks.
 * More sections (interns, reports…) will show up here as cards/links later.
 */
export default async function AdminOverviewPage() {
  const [stats, courses, top] = await Promise.all([
    getAdminStats(),
    listCourses(),
    getLeaderboard("all"),
  ]);
  const recent = courses.slice(0, 5);
  const topFive = top.slice(0, 5);

  const cards = [
    { label: "Courses", value: stats.courses, href: "/admin/courses" },
    { label: "Chapters", value: stats.chapters, href: "/admin/courses" },
    { label: "Topics", value: stats.topics, href: "/admin/courses" },
    { label: "Quizzes", value: stats.quizzes, href: "/admin/courses" },
    { label: "Assignments", value: stats.assignments, href: "/admin/courses" },
    { label: "Materials", value: stats.materials, href: "/admin/courses" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="text-xs font-semibold tracking-[0.14em] t-kicker uppercase">
            HR workspace
          </p>
          <h1 className="text-3xl font-extrabold tracking-[-0.02em] t-text sm:text-4xl">
            Overview
          </h1>
          <p className="max-w-xl text-sm leading-6 t-muted">
            The control room for learning content — create tracks, add
            chapters and topics, then publish quizzes and code assignments.
          </p>
        </div>
        <Link href="/admin/courses" className="btn-primer-primary btn-auto px-4" style={{ maxWidth: 220 }}>
          + Add New Language
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="rounded-xl border t-border t-card p-5 transition-colors hover:border-[#58a6ff]"
          >
            <p className="text-3xl font-extrabold tracking-tight t-text">{card.value}</p>
            <p className="mt-1 text-sm t-muted">{card.label}</p>
          </Link>
        ))}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="rounded-xl border t-border t-card p-5">
          <h2 className="text-sm font-bold tracking-wider t-text uppercase">
            Recent tracks
          </h2>
          {recent.length === 0 ? (
            <p className="mt-3 text-sm t-faint">
              No courses yet — add your first language track.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col">
              {recent.map((course) => (
                <li
                  key={course.id}
                  className="flex items-center justify-between gap-3 border-t t-border-muted py-2.5 first:border-t-0 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold t-text">
                      {course.title}
                    </p>
                    <p className="truncate font-mono text-xs t-faint">{course.slug}</p>
                  </div>
                  <Link
                    href={`/admin/courses/${course.id}`}
                    className="att-pill-btn att-pill-btn-accent shrink-0"
                    style={{ height: 30, padding: "0 12px", fontSize: 12 }}
                  >
                    Open →
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/admin/courses"
            className="att-pill-btn mt-4"
            style={{ height: 36, width: "auto", alignSelf: "flex-start" }}
          >
            View all courses →
          </Link>
        </section>

        <section className="rounded-xl border t-border t-card p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold tracking-wider t-text uppercase">
              Top interns
            </h2>
            <Link href="/leaderboard" className="btn-mini shrink-0">
              Full board →
            </Link>
          </div>
          {topFive.length === 0 ? (
            <p className="mt-3 text-sm t-faint">
              No XP earned yet — interns earn points by completing topics, quizzes and assignments.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col">
              {topFive.map((row) => (
                <li
                  key={row.user_id}
                  className="flex items-center justify-between gap-3 border-t t-border-muted py-2.5 first:border-t-0 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="t-faint w-6 shrink-0 font-mono text-xs font-bold tabular-nums">
                      #{row.rank}
                    </span>
                    <p className="truncate text-sm font-semibold t-text">{row.name}</p>
                  </div>
                  <p className="shrink-0 text-sm font-extrabold t-text tabular-nums">
                    {row.total} <span className="t-faint text-[11px] font-bold">XP</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border t-border t-card p-5">
          <h2 className="text-sm font-bold tracking-wider t-text uppercase">
            Quick start
          </h2>
          <ol className="mt-3 flex flex-col gap-3 text-sm leading-6 t-muted">
            <li>
              <span className="mr-2 font-mono text-xs t-kicker">01</span>
              Create a language track on the Courses page (title, slug, description).
            </li>
            <li>
              <span className="mr-2 font-mono text-xs t-kicker">02</span>
              Open the track and add chapters with topics and theory notes inside them.
            </li>
            <li>
              <span className="mr-2 font-mono text-xs t-kicker">03</span>
              Publish quiz tasks and code assignments per topic — interns see
              them instantly.
            </li>
          </ol>
        </section>
      </div>
    </div>
  );
}
