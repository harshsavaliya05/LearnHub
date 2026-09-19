"use client";

import Link from "next/link";
import { useState } from "react";

import type { Course } from "@/lib/supabase/courses";
import type { getCourseTree } from "@/lib/supabase/courses";

import { AssignmentSection } from "./AssignmentSection";
import { QuizSection } from "./QuizSection";

type Tree = Awaited<ReturnType<typeof getCourseTree>>;

/** 1 → I, 2 → II, 3 → III … (topic numbering inside a chapter). */
function toRoman(n: number): string {
  const table: Array<[number, string]> = [
    [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"],
    [100, "C"], [90, "XC"], [50, "L"], [40, "XL"],
    [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let out = "";
  for (const [value, symbol] of table) {
    while (n >= value) {
      out += symbol;
      n -= value;
    }
  }
  return out;
}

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
        <Link href="/courses" className="text-xs font-semibold text-[#58a6ff] hover:underline">
          ← All courses
        </Link>
        <h1 className="text-3xl font-extrabold tracking-[-0.02em] text-white">
          {course.title}
        </h1>
        <p className="text-sm text-[#8b949e]">
          <span className="primer-label mr-2">{course.slug}</span>
          {course.description || "No description yet."}
        </p>
      </div>

      {tree.length === 0 ? (
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-8 text-center">
          <p className="text-sm font-semibold text-[#f0f6fc]">Content coming soon</p>
          <p className="mt-1 text-sm text-[#8b949e]">
            Your HR admin hasn&apos;t published chapters for this track yet.
          </p>
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          <nav
            aria-label="Chapters and topics"
            className="flex flex-col gap-4 rounded-xl border border-[#30363d] bg-[#161b22] p-4 lg:sticky lg:top-6"
          >
            {tree.map((chapter, ci) => (
              <div key={chapter.id} className="flex flex-col gap-1">
                <p className="px-1 text-xs font-bold tracking-wider text-[#6e7681] uppercase">
                  {ci + 1}. {chapter.title}
                </p>
                {chapter.topics.length === 0 ? (
                  <p className="px-1 py-1 text-xs text-[#6e7681]">No topics yet.</p>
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
                          active_
                            ? "bg-[#21262d] font-semibold text-[#f0f6fc]"
                            : "text-[#8b949e] hover:bg-[#21262d] hover:text-[#f0f6fc]"
                        }`}
                      >
                        <span className="mr-2 font-mono text-xs text-[#6e7681]">
                          {toRoman(ti + 1)}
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
              <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-8 text-center">
                <p className="text-sm text-[#8b949e]">Select a topic from the sidebar.</p>
              </div>
            ) : (
              <>
                <section className="rounded-xl border border-[#30363d] bg-[#161b22] p-5 sm:p-6">
                  <p className="text-xs font-semibold tracking-wider text-[#6e7681] uppercase">
                    {active.chapter.title}
                  </p>
                  <h2 className="mt-1 text-2xl font-extrabold tracking-[-0.02em] text-white">
                    {active.topic.title}
                  </h2>
                  <div className="mt-4 rounded-lg bg-[#0d1117] p-4">
                    {active.topic.content ? (
                      <p className="text-sm leading-7 whitespace-pre-wrap text-[#c9d1d9]">
                        {active.topic.content}
                      </p>
                    ) : (
                      <p className="text-sm text-[#6e7681]">No theory notes for this topic yet.</p>
                    )}
                  </div>
                </section>

                <section className="flex flex-col gap-3">
                  <h3 className="text-sm font-bold tracking-wider text-[#f0f6fc] uppercase">
                    Quiz tasks
                  </h3>
                  <QuizSection quizzes={active.topic.quizzes} />
                </section>

                <section className="flex flex-col gap-3">
                  <h3 className="text-sm font-bold tracking-wider text-[#f0f6fc] uppercase">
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
