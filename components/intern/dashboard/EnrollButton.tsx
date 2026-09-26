"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { enrollInCourse } from "@/lib/supabase/profiles";

export function EnrollButton({ courseId, title }: { courseId: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enroll = async () => {
    setBusy(true);
    setError(null);
    const res = await enrollInCourse(courseId);
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setDone(true);
    router.refresh();
  };

  if (done) {
    return (
      <span className="att-pill att-pill-accent shrink-0">
        <span className="dot" /> Enrolled
      </span>
    );
  }

  return (
    <span className="flex shrink-0 flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={enroll}
        aria-label={`Enroll in ${title}`}
        className="btn-primer-primary btn-auto px-5"
        style={{ height: 36, fontSize: 13 }}
      >
        {busy ? "Enrolling…" : "Enroll"}
      </button>
      {error ? <span className="t-faint text-xs">{error}</span> : null}
    </span>
  );
}
