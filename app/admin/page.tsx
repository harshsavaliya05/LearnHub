import Link from "next/link";

import { getAdminStats, listCourses } from "@/lib/supabase/courses";

/**
 * HR overview (CRM home): stat cards, quick actions and recent tracks.
 * Baad me naye pages (interns, reports…) yahan cards/links bankar judenge.
 */
export default async function AdminOverviewPage() {
  const [stats, courses] = await Promise.all([getAdminStats(), listCourses()]);
  const recent = courses.slice(0, 5);

  const cards = [
    { label: "Courses", value: stats.courses, href: "/admin/courses" },
    { label: "Chapters", value: stats.chapters, href: "/admin/courses" },
    { label: "Topics", value: stats.topics, href: "/admin/courses" },
    { label: "Quizzes", value: stats.quizzes, href: "/admin/courses" },
    { label: "Assignments", value: stats.assignments, href: "/admin/courses" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="text-xs font-semibold tracking-[0.14em] text-[#3fb950] uppercase">
            HR workspace
          </p>
          <h1 className="text-3xl font-extrabold tracking-[-0.02em] text-white sm:text-4xl">
            Overview
          </h1>
          <p className="max-w-xl text-sm leading-6 text-[#8b949e]">
            The control room for learning content — create tracks, add
            chapters and topics, then publish quizzes and code assignments.
          </p>
        </div>
        <Link href="/admin/courses" className="btn-primer-primary w-auto px-4" style={{ maxWidth: 220 }}>
          + Add New Language
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 transition-colors hover:border-[#58a6ff]"
          >
            <p className="text-3xl font-extrabold tracking-tight text-white">{card.value}</p>
            <p className="mt-1 text-sm text-[#8b949e]">{card.label}</p>
          </Link>
        ))}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
          <h2 className="text-sm font-bold tracking-wider text-[#f0f6fc] uppercase">
            Recent tracks
          </h2>
          {recent.length === 0 ? (
            <p className="mt-3 text-sm text-[#6e7681]">
              No courses yet — add your first language track.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col">
              {recent.map((course) => (
                <li
                  key={course.id}
                  className="flex items-center justify-between gap-3 border-t border-[#21262d] py-2.5 first:border-t-0 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#f0f6fc]">
                      {course.title}
                    </p>
                    <p className="truncate font-mono text-xs text-[#6e7681]">{course.slug}</p>
                  </div>
                  <Link
                    href={`/admin/courses/${course.id}`}
                    className="shrink-0 text-xs font-semibold text-[#58a6ff] hover:underline"
                  >
                    Open →
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/admin/courses"
            className="mt-4 inline-block text-sm font-semibold text-[#58a6ff] hover:underline"
          >
            View all courses →
          </Link>
        </section>

        <section className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
          <h2 className="text-sm font-bold tracking-wider text-[#f0f6fc] uppercase">
            Quick start
          </h2>
          <ol className="mt-3 flex flex-col gap-3 text-sm leading-6 text-[#8b949e]">
            <li>
              <span className="mr-2 font-mono text-xs text-[#3fb950]">01</span>
              Create a language track on the Courses page (title, slug, description).
            </li>
            <li>
              <span className="mr-2 font-mono text-xs text-[#3fb950]">02</span>
              Open the track and add chapters with topics and theory notes inside them.
            </li>
            <li>
              <span className="mr-2 font-mono text-xs text-[#3fb950]">03</span>
              Publish quiz tasks and code assignments per topic — interns see
              them instantly.
            </li>
          </ol>
        </section>
      </div>
    </div>
  );
}
