"use client";

import { useState } from "react";

import { markTopicDone, unmarkTopicDone } from "@/lib/supabase/courses";

/**
 * Per-topic completion toggle (sits under every topic: 1.1, 1.2, …).
 * Reports the new state up so the parent can refill the progress bar.
 */
export function TopicCompleteButton({
  topicId,
  courseId,
  courseSlug,
  initialDone,
  disabled = false,
  hint = null,
  onChanged,
}: {
  topicId: string;
  courseId: string;
  courseSlug: string;
  initialDone: boolean;
  disabled?: boolean;
  hint?: string | null;
  onChanged: (done: boolean) => void;
}) {
  const [done, setDone] = useState(initialDone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = done
      ? await unmarkTopicDone(topicId, courseId, courseSlug)
      : await markTopicDone(topicId, courseId, courseSlug);
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    const next = !done;
    setDone(next);
    onChanged(next);
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={toggle}
        disabled={busy || (!done && disabled)}
        aria-pressed={done}
        title={!done && disabled ? (hint ?? "Finish the tasks above first") : undefined}
        className={`flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-extrabold transition-all disabled:cursor-wait disabled:opacity-60 ${
          done
            ? "border-[rgba(63,185,80,0.55)] bg-[rgba(63,185,80,0.14)] t-green"
            : "border-[rgba(88,166,255,0.45)] bg-[rgba(88,166,255,0.1)] t-text hover:bg-[rgba(88,166,255,0.18)] active:scale-[0.99]"
        }`}
      >
        {busy ? (
          "Saving…"
        ) : done ? (
          <>
            <span aria-hidden="true">✓</span> Completed — tap to undo
          </>
        ) : (
          <>
            <span aria-hidden="true">○</span> Mark as complete
          </>
        )}
      </button>
      {error ? (
        <p role="alert" className="t-red text-xs font-semibold">
          {error}
        </p>
      ) : null}
      {!done && disabled && hint ? (
        <p className="t-faint text-xs font-semibold">🔒 {hint}</p>
      ) : null}
    </div>
  );
}
