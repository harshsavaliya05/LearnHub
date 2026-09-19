"use client";

import Link from "next/link";
import { useState } from "react";

import type { Course } from "@/lib/supabase/courses";
import type { getCourseTree } from "@/lib/supabase/courses";

import { AssignmentSection } from "./AssignmentSection";
import { MaterialSection } from "./MaterialSection";
import { QuizSection } from "./QuizSection";

type Tree = Awaited<ReturnType<typeof getCourseTree>>;

/**
 * Intern learning room: chapter → topic sidebar + theory reader + quiz
 * solver + assignment viewer. Strictly read-only — zero admin controls.
 */
export function LearningRoom({
  course,
  tree,
  initialTopicId,
}: {
  course: Course;
  tree: Tree;
  initialTopicId: string | null;
}) {
  const firstTopic = tree[0]?.topics[0]?.id ?? null;
  const [activeTopicId, setActiveTopicId] = useState<string | null>(
    initialTopicId ?? firstTopic,
  );

  const active = (() => {
    for (const chapter of tree) {
      for (const topic of chapter.topics) {
        if (topic.id === activeTopicId) return { chapter, topic };
      }
    }
    return null;
  })();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <Link href="/courses" className="t-accent text-xs font-semibold hover:underline">
          ← All courses
        </Link>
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
        <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          <nav
            aria-label="Chapters and topics"
            className="t-card flex flex-col gap-4 rounded-xl border t-border p-4 lg:sticky lg:top-6"
          >
            {tree.map((chapter, ci) => (
              <div key={chapter.id} className="flex flex-col gap-1">
                <p className="t-faint px-1 text-xs font-bold tracking-wider uppercase">
                  <span className="mr-1 font-mono text-sm">{ci + 1}.</span> {chapter.title}
                </p>
                {chapter.topics.length === 0 ? (
                  <p className="t-faint px-1 py-1 text-xs">No topics yet.</p>
                ) : (
                  chapter.topics.map((topic, ti) => {
                    const active_ = topic.id === activeTopicId;
                    return (
                      <button
                        key={topic.id}
                        type="button"
                        aria-current={active_ ? "true" : undefined}
                        onClick={() => setActiveTopicId(topic.id)}
                        className={`min-h-11 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                          active_ ? "t-active t-text font-semibold" : "t-muted t-hover-bg t-hover-text"
                        }`}
                      >
                        <span className="t-faint mr-2 font-mono text-sm">
                          {ti + 1}
                        </span>
                        {topic.title}
                      </button>
                    );
                  })
                )}
              </div>
            ))}
          </nav>

          <div className="flex min-w-0 flex-col gap-6">
            {!active ? (
              <div className="t-card rounded-xl border t-border p-8 text-center">
                <p className="t-muted text-sm">Select a topic from the sidebar.</p>
              </div>
            ) : (
              <>
                <section className="t-card rounded-xl border t-border p-5 sm:p-6">
                  <p className="t-faint text-xs font-semibold tracking-wider uppercase">
                    {active.chapter.title}
                  </p>
                  <h2 className="t-text mt-1 text-2xl font-extrabold tracking-[-0.02em]">
                    {active.topic.title}
                  </h2>
                  <div className="t-panel mt-4 rounded-lg p-4">
                    {active.topic.content ? (
                      <p className="t-text-2 text-sm leading-7 whitespace-pre-wrap">
                        {active.topic.content}
                      </p>
                    ) : (
                      <p className="t-faint text-sm">No theory notes for this topic yet.</p>
                    )}
                  </div>
                </section>

                <section className="flex flex-col gap-3">
                  <h3 className="t-text text-sm font-bold tracking-wider uppercase">
                    Study materials
                  </h3>
                  <MaterialSection materials={active.topic.materials} />
                </section>

                <section className="flex flex-col gap-3">
                  <h3 className="t-text text-sm font-bold tracking-wider uppercase">
                    Quiz tasks
                  </h3>
                  <QuizSection quizzes={active.topic.quizzes} />
                </section>

                <section className="flex flex-col gap-3">
                  <h3 className="t-text text-sm font-bold tracking-wider uppercase">
                    Code assignments
                  </h3>
                  <AssignmentSection assignments={active.topic.assignments} />
                </section>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
