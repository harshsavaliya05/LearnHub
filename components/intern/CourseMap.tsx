"use client";

import Link from "next/link";
import { useState } from "react";

import { BackButton } from "@/components/portal/BackButton";
import type { Course } from "@/lib/supabase/courses";
import type { getCourseTree } from "@/lib/supabase/courses";

type Tree = Awaited<ReturnType<typeof getCourseTree>>;

function moduleCount(topic: Tree[number]["topics"][number]) {
  const materials = topic.materials.length;
  const quizzes = topic.quizzes.length;
  const assignments = topic.assignments.length;
  return { materials, quizzes, assignments };
}

/**
 * Intern course page: GitHub-style chapter file browser. Each chapter is a
 * folder row; expanding it reveals topic rows. Clicking a topic opens its own
 * detail page — no sidebar, no sticky topic jumper.
 */
export function CourseMap({ course, tree }: { course: Course; tree: Tree }) {
  const [openChapterId, setOpenChapterId] = useState<string | null>(
    tree[0]?.id ?? null,
  );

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
      </div>

      {tree.length === 0 ? (
        <div className="t-card rounded-xl border t-border p-8 text-center">
          <p className="t-text text-sm font-semibold">Content coming soon</p>
          <p className="t-muted mt-1 text-sm">
            Your HR admin hasn&apos;t published chapters for this track yet.
          </p>
        </div>
      ) : (
        <div className="t-card overflow-hidden rounded-xl border t-border">
          {tree.map((chapter, ci) => {
            const open = chapter.id === openChapterId;
            const totals = chapter.topics.reduce(
              (acc, t) => ({
                materials: acc.materials + t.materials.length,
                quizzes: acc.quizzes + t.quizzes.length,
                assignments: acc.assignments + t.assignments.length,
              }),
              { materials: 0, quizzes: 0, assignments: 0 },
            );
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
                  {totals.materials > 0 ? (
                    <span className="primer-label hidden sm:inline-flex">
                      {totals.materials} item
                      {totals.materials === 1 ? "" : "s"}
                    </span>
                  ) : null}
                  {totals.quizzes > 0 ? (
                    <span className="primer-label hidden sm:inline-flex">
                      {totals.quizzes} quiz
                      {totals.quizzes === 1 ? "" : "zes"}
                    </span>
                  ) : null}
                  <span className="t-faint font-mono text-sm">
                    {chapter.topics.length}
                  </span>
                </button>

                {open ? (
                  <ul className="flex flex-col border-t t-border-muted">
                    {chapter.topics.length === 0 ? (
                      <li className="t-faint px-4 py-3 pl-12 text-xs">
                        No topics yet.
                      </li>
                    ) : (
                      chapter.topics.map((topic, ti) => {
                        const counts = moduleCount(topic);
                        return (
                          <li key={topic.id}>
                            <Link
                              href={`/courses/${course.slug}/topics/${topic.id}`}
                              className="group flex w-full items-center gap-3 bg-[var(--gh-panel)] px-4 py-3 pl-12 text-left transition-colors border-b t-border-muted last:border-b-0 hover:bg-[var(--gh-active)]"
                            >
                              <span className="t-faint font-mono text-xs">
                                {ci + 1}.{ti + 1}
                              </span>
                              <span className="min-w-0 flex-1 truncate text-sm font-semibold t-text">
                                {topic.title}
                              </span>
                              {counts.materials > 0 ? (
                                <span className="t-faint shrink-0 font-mono text-xs">
                                  {counts.materials} item
                                  {counts.materials === 1 ? "" : "s"}
                                </span>
                              ) : null}
                              {counts.quizzes > 0 ? (
                                <span className="t-faint shrink-0 font-mono text-xs">
                                  {counts.quizzes} quiz
                                </span>
                              ) : null}
                              {counts.assignments > 0 ? (
                                <span className="t-faint shrink-0 font-mono text-xs">
                                  {counts.assignments} code
                                </span>
                              ) : null}
                            </Link>
                          </li>
                        );
                      })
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