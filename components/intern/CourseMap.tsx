"use client";

import Link from "next/link";
import { useState } from "react";

import { BackButton } from "@/components/portal/BackButton";
import type { Course, CourseOutline, TopicProgressState } from "@/lib/supabase/courses";

/**
 * Intern course page: GitHub-style chapter file browser. Each chapter is a
 * folder row; expanding it reveals topic rows with a View button. Clicking a
 * topic opens its own detail page — no sidebar, no sticky topic jumper.
 * Completed topics show a green tick; the header bar fills as you finish.
 */
export function CourseMap({
  course,
  outline,
  progress,
}: {
  course: Course;
  outline: CourseOutline;
  progress: TopicProgressState;
}) {
  const [openChapterId, setOpenChapterId] = useState<string | null>(
    outline[0]?.id ?? null,
  );
  const doneSet = new Set(progress.completedIds);

  const toggle = (id: string) =>
    setOpenChapterId((prev) => (prev === id ? null : id));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <div>
          <BackButton href="/courses" label="All courses" />
        </div>
        <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">
          {course.title}
        </h1>
        <p className="t-muted text-sm">
          <span className="primer-label mr-2">{course.slug}</span>
          {course.description || "No description yet."}
        </p>
        {progress.total > 0 ? (
          <div className="mt-3 flex items-center gap-3">
            <div
              className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-[var(--gh-active)]"
              role="progressbar"
              aria-valuenow={progress.pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Course progress"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#1f6feb] via-[#8957e5] to-[#3fb950]"
                style={{ width: `${progress.pct}%` }}
              />
            </div>
            <span className="t-faint font-mono text-xs whitespace-nowrap tabular-nums">
              {progress.done}/{progress.total} · {progress.pct}%
            </span>
          </div>
        ) : null}
      </div>

      {outline.length === 0 ? (
        <div className="t-card rounded-xl border t-border p-8 text-center">
          <p className="t-text text-sm font-semibold">Content coming soon</p>
          <p className="t-muted mt-1 text-sm">
            Your HR admin hasn&apos;t published chapters for this track yet.
          </p>
        </div>
      ) : (
        <div className="t-card overflow-hidden rounded-xl border t-border">
          {outline.map((chapter, ci) => {
            const open = chapter.id === openChapterId;
            return (
              <div
                key={chapter.id}
                className={ci > 0 ? "border-t t-border-muted" : ""}
              >
                <button
                  type="button"
                  onClick={() => toggle(chapter.id)}
                  aria-expanded={open}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                    open ? "t-active t-text" : "t-text t-hover-bg"
                  }`}
                >
                  <span
                    className={`t-accent text-[10px] transition-transform ${
                      open ? "rotate-90" : ""
                    }`}
                    aria-hidden="true"
                  >
                    ▶
                  </span>
                  <span className="t-faint font-mono text-sm">{ci + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-bold">
                    {chapter.title}
                  </span>
                  <span className="t-faint font-mono text-sm">
                    {chapter.topics.length} topic{chapter.topics.length === 1 ? "" : "s"}
                  </span>
                </button>

                {open ? (
                  <ul className="flex flex-col border-t t-border-muted">
                    {chapter.topics.length === 0 ? (
                      <li className="t-faint px-4 py-3 pl-12 text-xs">
                        No topics yet.
                      </li>
                    ) : (
                      chapter.topics.map((topic, ti) => (
                        <li key={topic.id}>
                          <div className="group flex w-full items-center gap-3 border-b t-border-muted bg-[var(--gh-panel)] px-4 py-2.5 pl-12 transition-colors last:border-b-0 hover:bg-[var(--gh-active)]">
                            <span className="t-faint font-mono text-xs">
                              {ci + 1}.{ti + 1}
                            </span>
                            {doneSet.has(topic.id) ? (
                              <span
                                aria-label="Completed"
                                title="Completed"
                                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[rgba(63,185,80,0.16)] text-[11px] font-extrabold t-green"
                              >
                                ✓
                              </span>
                            ) : null}
                            <Link
                              href={`/courses/${course.slug}/topics/${topic.id}`}
                              className="min-w-0 flex-1 truncate text-sm font-semibold t-text group-hover:text-[var(--gh-accent-strong)]"
                            >
                              {topic.title}
                            </Link>
                            <Link
                              href={`/courses/${course.slug}/topics/${topic.id}`}
                              className="btn-mini shrink-0"
                            >
                              View
                            </Link>
                          </div>
                        </li>
                      ))
                    )}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}