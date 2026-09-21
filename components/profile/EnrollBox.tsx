"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { enrollInCourse } from "@/lib/supabase/profiles";

export function EnrollBox({
  courses,
  enrolledIds,
}: {
  courses: { id: string; title: string; icon: string | null }[];
  enrolledIds: string[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  const available = courses.filter((c) => !enrolledIds.includes(c.id));
  if (available.length === 0) return null;

  const enroll = async (id: string) => {
    setBusy(id);
    await enrollInCourse(id);
    setBusy(null);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="t-text text-sm font-extrabold">Available courses</p>
      <div className="flex flex-wrap gap-2">
        {available.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={busy !== null}
            onClick={() => enroll(c.id)}
            className="att-pill-btn"
          >
            {busy === c.id ? "Enrolling…" : `+ Enroll · ${c.title}`}
          </button>
        ))}
      </div>
    </div>
  );
}
