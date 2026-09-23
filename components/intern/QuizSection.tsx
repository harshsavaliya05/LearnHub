"use client";

import { useState } from "react";

import type { Quiz, QuizLock } from "@/lib/supabase/courses";
import { submitQuizAttempt } from "@/lib/supabase/courses";

/**
 * Single-attempt MCQ: pick one option, submit — the answer locks forever.
 * No change, no retry (enforced by UNIQUE(user_id, quiz_id) + no-update RLS).
 */
export function QuizSection({
  quizzes,
  topicId,
  courseSlug,
  locks,
  onLocked,
}: {
  quizzes: Quiz[];
  topicId: string;
  courseSlug: string;
  locks: Record<string, QuizLock>;
  onLocked: (quizId: string, lock: QuizLock) => void;
}) {
  const [picked, setPicked] = useState<Record<string, number | null>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (quizzes.length === 0) {
    return <p className="t-faint text-sm">No quiz tasks for this topic yet.</p>;
  }

  const submit = async (quizId: string) => {
    const choice = picked[quizId] ?? null;
    if (choice === null || busyId) return;
    setBusyId(quizId);
    setErrors((e) => ({ ...e, [quizId]: "" }));
    const res = await submitQuizAttempt(quizId, topicId, courseSlug, choice);
    setBusyId(null);
    if (res.ok) {
      onLocked(quizId, { selected: choice, correct: res.correct });
    } else if (typeof res.correct === "boolean") {
      // Race / double submit: server already has our attempt — sync to locked.
      onLocked(quizId, { selected: choice, correct: res.correct as boolean });
    } else {
      setErrors((e) => ({ ...e, [quizId]: res.message }));
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {quizzes.map((quiz, qi) => {
        const lock = locks[quiz.id];
        const locked = Boolean(lock);
        const choice = lock ? lock.selected : (picked[quiz.id] ?? null);
        const correct = lock ? lock.correct : choice === quiz.correct_option;

        return (
          <div key={quiz.id} className="t-card rounded-lg border t-border-muted p-4">
            <p className="t-text text-sm leading-6">
              <span className="t-faint mr-2 font-mono text-sm">Q{qi + 1}</span>
              {quiz.question}
              {locked ? (
                <span className="t-faint ml-2 rounded-full border t-border px-2 py-0.5 align-middle font-mono text-[10px] font-bold tracking-wider uppercase">
                  🔒 locked
                </span>
              ) : null}
            </p>
            <div className="mt-3 flex flex-col gap-2" role="radiogroup" aria-label={quiz.question}>
              {quiz.options.map((opt) => {
                const selected = choice === opt.id;
                const isAnswer = locked && opt.id === quiz.correct_option;
                const isWrongPick = locked && selected && opt.id !== quiz.correct_option;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={locked}
                    onClick={() => setPicked((p) => ({ ...p, [quiz.id]: opt.id }))}
                    className={`flex min-h-11 items-center gap-2.5 rounded-md border px-3 py-2 text-left font-mono text-[13px] transition-colors disabled:cursor-default ${
                      isAnswer
                        ? "border-[rgba(63,185,80,0.5)] bg-[rgba(63,185,80,0.1)] t-green"
                        : isWrongPick
                          ? "border-[rgba(248,81,73,0.5)] bg-[rgba(248,81,73,0.1)] t-red"
                          : selected
                            ? "t-focus-ring border-[var(--gh-blue-text)] bg-[rgba(88,166,255,0.1)] t-text"
                            : "t-border t-panel t-text-2 t-hover-border"
                    }`}
                  >
                    <span aria-hidden="true">{selected || isAnswer ? "●" : "○"}</span>
                    {opt.text}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {locked ? (
                <span
                  role="status"
                  className={`text-sm font-semibold ${correct ? "t-green" : "t-red"}`}
                >
                  {correct
                    ? "✓ Correct — locked in."
                    : "✗ Not quite — locked in. Review the theory above."}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={choice === null || busyId === quiz.id}
                  onClick={() => submit(quiz.id)}
                  className="btn-primer-primary btn-auto px-4 !h-9 text-[13px] disabled:opacity-50"
                >
                  {busyId === quiz.id ? "Submitting…" : "Submit answer"}
                </button>
              )}
            </div>
            {errors[quiz.id] ? (
              <p role="alert" className="t-red mt-2 text-xs font-semibold">
                {errors[quiz.id]}
              </p>
            ) : null}
            {!locked ? (
              <p className="t-faint mt-2 text-xs">
                One attempt only — your answer locks after submit.
              </p>
            ) : null}
            {locked && quiz.explanation ? (
              <p className="t-panel t-muted mt-2 rounded-md p-3 text-xs leading-5">
                {quiz.explanation}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
