import Link from "next/link";

import { listCourses } from "@/lib/supabase/courses";

/**
 * Intern course catalog (server, read-only): every published course as a
 * Primer repo-card. Deliberately zero admin controls — no Add/Edit/Delete.
 */
export default async function CoursesPage() {
  const courses = await listCourses();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="text-xs font-semibold tracking-[0.14em] text-[#3fb950] uppercase">
          Intern portal
        </p>
        <h1 className="text-3xl font-extrabold tracking-[-0.02em] text-white sm:text-4xl">
          Courses
        </h1>
        <p className="max-w-xl text-sm leading-6 text-[#8b949e]">
          Pick a track to study theory, solve quizzes and view code assignments.
        </p>
      </div>

      {courses.length === 0 ? (
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-8 text-center">
          <p className="text-sm font-semibold text-[#f0f6fc]">No courses published yet</p>
          <p className="mt-1 text-sm text-[#8b949e]">
            Ask your HR admin to add language tracks — they will appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <Link
              key={course.id}
              href={`/courses/${course.slug}`}
              className="group flex min-w-0 flex-col gap-3 rounded-xl border border-[#30363d] bg-[#161b22] p-5 transition-colors hover:border-[#58a6ff]"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#21262d] text-base font-extrabold text-[#58a6ff]">
                  {(course.icon || course.title).slice(0, 2).toUpperCase()}
                </span>
                <span className="primer-label">{course.slug}</span>
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <h2 className="truncate text-lg font-bold text-[#f0f6fc] group-hover:text-[#58a6ff]">
                  {course.title}
                </h2>
                <p className="line-clamp-2 min-h-10 text-sm leading-6 text-[#8b949e]">
                  {course.description || "No description yet."}
                </p>
              </div>
              <span className="mt-auto pt-1 text-sm font-semibold text-[#58a6ff]">
                Start learning →
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
