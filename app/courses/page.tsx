import { CourseCard3D } from "@/components/courses/CourseCard3D";
import { listCourses } from "@/lib/supabase/courses";

/**
 * Intern course catalog (server, read-only): every published course as a
 * premium 3D card. Deliberately zero admin controls — no Add/Edit/Delete.
 */
export default async function CoursesPage() {
  const courses = await listCourses();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="t-kicker text-xs font-semibold tracking-[0.14em] uppercase">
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
        <div className="att-glass">
          <div className="relative p-8 text-center">
            <p className="t-text text-sm font-semibold">No courses published yet</p>
            <p className="t-muted mt-1 text-sm">
              Ask your HR admin to add language tracks — they will appear here.
            </p>
          </div>
        </div>
      ) : (
        <div className="course3d-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course, i) => (
            <CourseCard3D
              key={course.id}
              title={course.title}
              slug={course.slug}
              description={course.description}
              icon={course.icon}
              index={i}
              href={`/courses/${course.slug}`}
              animateLaunch
              actions={
                <span className="btn-primer-secondary mt-auto w-full">
                  Start learning
                  <span aria-hidden="true" className="t-accent leading-none">
                    →
                  </span>
                </span>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
