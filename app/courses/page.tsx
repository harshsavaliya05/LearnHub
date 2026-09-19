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
        <p className="t-green text-xs font-semibold tracking-[0.14em] uppercase">
          Intern portal
        </p>
        <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl">
          Courses
        </h1>
        <p className="t-muted max-w-xl text-sm leading-6">
          Pick a track to study theory, solve quizzes and view code assignments.
        </p>
      </div>

      {courses.length === 0 ? (
        <div className="t-card rounded-xl border t-border p-8 text-center">
          <p className="t-text text-sm font-semibold">No courses published yet</p>
          <p className="t-muted mt-1 text-sm">
            Ask your HR admin to add language tracks — they will appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <Link
              key={course.id}
              href={`/courses/${course.slug}`}
              className="group t-card t-hover-accent flex min-w-0 flex-col gap-3 rounded-xl border t-border p-5 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="t-active t-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-base font-extrabold">
                  {(course.icon || course.title).slice(0, 2).toUpperCase()}
                </span>
                <span className="primer-label">{course.slug}</span>
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <h2 className="t-text t-group-accent truncate text-lg font-bold">
                  {course.title}
                </h2>
                <p className="t-muted line-clamp-2 min-h-10 text-sm leading-6">
                  {course.description || "No description yet."}
                </p>
              </div>
              <span className="btn-primer-secondary mt-auto">
                Start learning
                <span aria-hidden="true" className="t-accent leading-none">
                  →
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
