"use client";

import { useState } from "react";

import type { Quiz } from "@/lib/supabase/courses";

/** Interactive MCQ viewer: pick an option, check it, get instant feedback. */
export function QuizSection({ quizzes }: { quizzes: Quiz[] }) {
  const [picked, setPicked] = useState<Record<string, number | null>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  if (quizzes.length === 0) {
    return <p className="text-sm text-[#6e7681]">No quiz tasks for this topic yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {quizzes.map((quiz, qi) => {
        const choice = picked[quiz.id] ?? null;
        const done = checked[quiz.id] ?? false;
        const correct = done && choice === quiz.correct_option;

        return (
          <div key={quiz.id} className="rounded-lg border border-[#21262d] bg-[#161b22] p-4">
            <p className="text-sm leading-6 text-[#f0f6fc]">
              <span className="mr-2 font-mono text-xs text-[#6e7681]">Q{qi + 1}</span>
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
                        ? "border-[rgba(63,185,80,0.5)] bg-[rgba(63,185,80,0.1)] text-[#3fb950]"
                        : isWrongPick
                          ? "border-[rgba(248,81,73,0.5)] bg-[rgba(248,81,73,0.1)] text-[#ff7b72]"
                          : selected
                            ? "border-[#58a6ff] bg-[rgba(88,166,255,0.1)] text-[#f0f6fc]"
                            : "border-[#30363d] bg-[#0d1117] text-[#c9d1d9] hover:border-[#8b949e]"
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
                    className={`text-sm font-semibold ${correct ? "text-[#3fb950]" : "text-[#ff7b72]"}`}
                  >
                    {correct ? "✓ Correct — nice!" : "✗ Not quite — review and retry."}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPicked((p) => ({ ...p, [quiz.id]: null }));
                      setChecked((c) => ({ ...c, [quiz.id]: false }));
                    }}
                    className="text-xs font-semibold text-[#58a6ff] hover:underline"
                  >
                    Try again
                  </button>
                </>
              )}
            </div>
            {done && quiz.explanation ? (
              <p className="mt-2 rounded-md bg-[#0d1117] p-3 text-xs leading-5 text-[#8b949e]">
                {quiz.explanation}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
