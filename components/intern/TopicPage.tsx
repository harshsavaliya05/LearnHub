"use client";

import Link from "next/link";
import { useState } from "react";

import { BackButton } from "@/components/portal/BackButton";
import { JourneyBar } from "@/components/profile/JourneyBar";
import type {
  Assignment,
  Chapter,
  Course,
  Material,
  Quiz,
  QuizLock,
  Submission,
  Topic,
  TopicProgressState,
} from "@/lib/supabase/courses";

import { AssignmentSection } from "./AssignmentSection";
import { MaterialSection } from "./MaterialSection";
import { QuizSection } from "./QuizSection";
import { TopicCompleteButton } from "./TopicCompleteButton";

/**
 * Single-topic detail page (intern). Shows only the selected topic's theory,
 * study materials, quiz and assignment, with prev/next navigation across the
 * whole course. No sidebar, no sticky topic jumper.
 *
 * FAST: only this topic's data comes in via props (not the full course tree) —
 * so View / Next / Previous open the page instantly.
 */
export function TopicPage({
  course,
  chapter,
  topic,
  prev,
  next,
  ci,
  ti,
  initialDone,
  initialProgress,
  initialLocks,
  initialSubmissions,
}: {
  course: Course;
  chapter: Chapter;
  topic: Topic & { quizzes: Quiz[]; assignments: Assignment[]; materials: Material[] };
  prev: { id: string; title: string } | null;
  next: { id: string; title: string } | null;
  ci: number;
  ti: number;
  initialDone: boolean;
  initialProgress: TopicProgressState;
  initialLocks: Record<string, QuizLock>;
  initialSubmissions: Submission[];
}) {
  const [doneCount, setDoneCount] = useState(initialProgress.done);
  const [locks, setLocks] = useState<Record<string, QuizLock>>(initialLocks);
  const [subs, setSubs] = useState<Record<string, Submission>>(() =>
    Object.fromEntries(initialSubmissions.map((s) => [s.assignment_id, s])),
  );
  const total = initialProgress.total;
  const pct = total === 0 ? 0 : Math.round((doneCount / total) * 100);

  // Gate: Mark Complete unlocks only when every quiz is attempted and every
  // assignment has a repo link submitted. Theory-only topics stay always open.
  const pendingQuizzes = topic.quizzes.filter((q) => !locks[q.id]).length;
  const pendingAssignments = topic.assignments.filter((a) => !subs[a.id]).length;
  const canComplete = pendingQuizzes === 0 && pendingAssignments === 0;

  const refreshSubmissions = async () => {
    const { getMySubmissions } = await import("@/lib/supabase/courses");
    const fresh = await getMySubmissions(topic.id);
    setSubs(Object.fromEntries(fresh.map((s) => [s.assignment_id, s])));
  };

  const pdfs = topic.materials.filter((m) => m.kind === "pdf").length;
  const videos = topic.materials.filter((m) => m.kind === "video").length;
  const media = topic.materials.filter((m) => m.kind === "youtube" || m.kind === "link").length;

  return (
    <div className="flex flex-col gap-6">
      <section className="t-hero overflow-hidden rounded-2xl">
        <div className="t-hero-bar" />
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <BackButton href={`/courses/${course.slug}`} label={`${course.title} outline`} />
            <span className="flex items-center gap-2">
              <Link
                href={`/doubts?topic=${topic.id}&course=${course.slug}&title=${encodeURIComponent(topic.title)}`}
                prefetch={false}
                className="btn-mini shrink-0"
              >
                Ask doubt
              </Link>
              <span className="t-faint font-mono text-xs">
                {course.slug} / {ci}.{topic.title}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="primer-label primer-label-blue">
              Chapter {ci} · {chapter.title}
            </span>
            {pdfs > 0 ? (
              <span className="primer-label primer-label-green">{pdfs} PDF</span>
            ) : null}
            {videos > 0 ? (
              <span className="primer-label primer-label-green">{videos} Video</span>
            ) : null}
            {media > 0 ? (
              <span className="primer-label">{media} Link</span>
            ) : null}
            {topic.quizzes.length > 0 ? (
              <span className="primer-label">{topic.quizzes.length} Quiz</span>
            ) : null}
            {topic.assignments.length > 0 ? (
              <span className="primer-label">{topic.assignments.length} Assignment</span>
            ) : null}
          </div>

          <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">
            {topic.title}
          </h1>

          <div className="rounded-xl border t-border-muted bg-[var(--gh-canvas)] p-5">
            {topic.content ? (
              <p className="t-text-2 text-sm leading-7 whitespace-pre-wrap">
                {topic.content}
              </p>
            ) : (
              <p className="t-faint text-sm">No theory notes for this topic yet.</p>
            )}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="t-text text-sm font-bold tracking-wider uppercase">
          Study materials
        </h2>
        <MaterialSection materials={topic.materials} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="t-text text-sm font-bold tracking-wider uppercase">
          Quiz tasks
        </h2>
        <QuizSection
          quizzes={topic.quizzes}
          topicId={topic.id}
          courseSlug={course.slug}
          locks={locks}
          onLocked={(quizId, lock) => setLocks((l) => ({ ...l, [quizId]: lock }))}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="t-text text-sm font-bold tracking-wider uppercase">
          Code assignments
        </h2>
        <AssignmentSection
          assignments={topic.assignments}
          topicId={topic.id}
          courseSlug={course.slug}
          subs={subs}
          onChanged={refreshSubmissions}
        />
      </section>

      <section className="t-card flex flex-col gap-3 rounded-xl border t-border p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="t-text text-sm font-extrabold">
            Course progress{" "}
            <span className="t-faint font-mono text-xs font-semibold">
              {doneCount}/{total} topics · {pct}%
            </span>
          </p>
          {pct >= 100 ? (
            <span className="att-pill att-pill-green">
              <span className="dot" /> Course complete
            </span>
          ) : null}
        </div>
        <div
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Course progress"
        >
          <JourneyBar pct={pct} />
        </div>
        <TopicCompleteButton
          topicId={topic.id}
          courseId={course.id}
          courseSlug={course.slug}
          initialDone={initialDone}
          disabled={!canComplete}
          hint={
            canComplete
              ? null
              : `Finish ${pendingQuizzes > 0 ? `${pendingQuizzes} quiz${pendingQuizzes === 1 ? "" : "zes"}` : ""}${pendingQuizzes > 0 && pendingAssignments > 0 ? " + " : ""}${pendingAssignments > 0 ? `${pendingAssignments} assignment repo link${pendingAssignments === 1 ? "" : "s"}` : ""} to unlock`
          }
          onChanged={(nowDone) => setDoneCount((c) => c + (nowDone ? 1 : -1))}
        />
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        {prev ? (
          <Link
            href={`/courses/${course.slug}/topics/${prev.id}`}
            prefetch
            className="t-card group flex items-center justify-between gap-3 rounded-xl border t-border px-4 py-4 transition-colors hover:border-[var(--gh-accent-strong)] hover:bg-[var(--gh-active)]"
          >
            <span className="t-accent text-lg leading-none transition-transform group-hover:-translate-x-0.5">
              ←
            </span>
            <span className="min-w-0 flex-1 text-right">
              <span className="t-faint block text-xs">Previous topic</span>
              <span className="t-text block truncate text-sm font-bold">
                {prev.title}
              </span>
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link
            href={`/courses/${course.slug}/topics/${next.id}`}
            prefetch
            className="t-card group flex items-center justify-between gap-3 rounded-xl border t-border px-4 py-4 transition-colors hover:border-[var(--gh-accent-strong)] hover:bg-[var(--gh-active)]"
          >
            <span className="min-w-0 flex-1 text-left">
              <span className="t-faint block text-xs">Next topic</span>
              <span className="t-text block truncate text-sm font-bold">
                {next.title}
              </span>
            </span>
            <span className="t-accent text-lg leading-none transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </Link>
        ) : null}
      </div>
    </div>
  );
}