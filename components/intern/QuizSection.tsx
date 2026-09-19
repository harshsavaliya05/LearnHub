"use client";

import { useState } from "react";

import type { Quiz } from "@/lib/supabase/courses";

/** Interactive MCQ viewer: pick an option, check it, get instant feedback. */
export function QuizSection({ quizzes }: { quizzes: Quiz[] }) {
  const [picked, setPicked] = useState<Record<string, number | null>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  if (quizzes.length === 0) {
    return <p className="t-faint text-sm">No quiz tasks for this topic yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {quizzes.map((quiz, qi) => {
        const choice = picked[quiz.id] ?? null;
        const done = checked[quiz.id] ?? false;
        const correct = done && choice === quiz.correct_option;

        return (
          <div key={quiz.id} className="t-card rounded-lg border t-border-muted p-4">
            <p className="t-text text-sm leading-6">
              <span className="t-faint mr-2 font-mono text-sm">Q{qi + 1}</span>
              {quiz.question}
            </p>
            <div className="mt-3 flex flex-col gap-2" role="radiogroup" aria-label={quiz.question}>
              {quiz.options.map((opt) => {
                const selected = choice === opt.id;
                const isAnswer = done && opt.id === quiz.correct_option;
                const isWrongPick = done && selected && opt.id !== quiz.correct_option;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={done}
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
              {!done ? (
                <button
                  type="button"
                  disabled={choice === null}
                  onClick={() => setChecked((c) => ({ ...c, [quiz.id]: true }))}
                  className="btn-primer-primary w-auto px-4 !h-9 text-[13px] disabled:opacity-50"
                >
                  Check answer
                </button>
              ) : (
                <>
                  <span
                    role="status"
                    className={`text-sm font-semibold ${correct ? "t-green" : "t-red"}`}
                  >
                    {correct ? "✓ Correct — nice!" : "✗ Not quite — review and retry."}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPicked((p) => ({ ...p, [quiz.id]: null }));
                      setChecked((c) => ({ ...c, [quiz.id]: false }));
                    }}
                    className="t-accent text-xs font-semibold hover:underline"
                  >
                    Try again
                  </button>
                </>
              )}
            </div>
            {done && quiz.explanation ? (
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
