"use client";

import Link from "next/link";

import { BackButton } from "@/components/portal/BackButton";
import type { Assignment, Chapter, Course, Material, Quiz, Topic } from "@/lib/supabase/courses";

import { AssignmentSection } from "./AssignmentSection";
import { MaterialSection } from "./MaterialSection";
import { QuizSection } from "./QuizSection";

/**
 * Single-topic detail page (intern). Shows only the selected topic's theory,
 * study materials, quiz and assignment, with prev/next navigation across the
 * whole course. No sidebar, no sticky topic jumper.
 *
 * FAST: only this topic's data comes in via props (not the full course tree) —
 * View / Next / Previous par page instant khulta hai.
 */
export function TopicPage({
  course,
  chapter,
  topic,
  prev,
  next,
  ci,
  ti,
}: {
  course: Course;
  chapter: Chapter;
  topic: Topic & { quizzes: Quiz[]; assignments: Assignment[]; materials: Material[] };
  prev: { id: string; title: string } | null;
  next: { id: string; title: string } | null;
  ci: number;
  ti: number;
}) {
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
            <span className="t-faint font-mono text-xs">
              {course.slug} / {ci}.{topic.title}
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
        <QuizSection quizzes={topic.quizzes} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="t-text text-sm font-bold tracking-wider uppercase">
          Code assignments
        </h2>
        <AssignmentSection assignments={topic.assignments} />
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