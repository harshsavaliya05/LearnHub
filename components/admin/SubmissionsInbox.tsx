"use client";

import { useMemo, useState } from "react";

import type { SubmissionReviewRow } from "@/lib/supabase/courses";
import { PremiumSelect } from "@/components/portal/PremiumSelect";
import { EmptyState, StatTile } from "@/components/profile/cards";
import { SlidingTabs } from "@/components/attendance/SlidingTabs";
import {
  getSubmissionFileUrl,
  listAssignmentSubmissions,
  reviewSubmission,
} from "@/lib/supabase/courses";

type StatusFilter = "all" | "submitted" | "reviewed" | "needs_changes";

function statusPill(status: SubmissionReviewRow["status"]) {
  if (status === "reviewed")
    return (
      <span className="att-pill att-pill-green">
        <span className="dot" /> Reviewed
      </span>
    );
  if (status === "needs_changes")
    return (
      <span className="att-pill att-pill-red">
        <span className="dot" /> Needs changes
      </span>
    );
  return (
    <span className="att-pill att-pill-amber">
      <span className="dot" /> Submitted
    </span>
  );
}

function initials(name: string | null | undefined, email: string | null | undefined): string {
  if (name) {
    return name
      .split(" ")
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }
  return (email ?? "?").slice(0, 2).toUpperCase();
}

function Row({
  row,
  onChanged,
}: {
  row: SubmissionReviewRow;
  onChanged: () => void;
}) {
  const [feedback, setFeedback] = useState(row.feedback ?? "");
  const [busy, setBusy] = useState<"reviewed" | "needs_changes" | null>(null);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const review = async (status: "reviewed" | "needs_changes") => {
    if (busy) return;
    setBusy(status);
    setError(null);
    const res = await reviewSubmission(row.id, status, feedback);
    setBusy(null);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onChanged();
  };

  const openPdf = async () => {
    if (opening) return;
    setOpening(true);
    setError(null);
    const res = await getSubmissionFileUrl(row.id);
    setOpening(false);
    if (res.ok) {
      window.open(res.url, "_blank", "noopener,noreferrer");
    } else {
      setError(res.message);
    }
  };

  return (
    <article className="att-tile p-4 transition duration-200 hover:-translate-y-0.5 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="t-active t-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-extrabold">
          {initials(row.intern_name, row.intern_email)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="t-text truncate text-sm font-extrabold tracking-tight">
            {row.assignment_title}
          </p>
          <p className="t-faint mt-0.5 truncate text-xs">
            {row.course_title} · {row.topic_title}
          </p>
          <p className="t-muted mt-1 truncate text-xs">
            {row.intern_name}
            {row.intern_email ? (
              <span className="t-faint"> · {row.intern_email}</span>
            ) : null}
          </p>
        </div>
        {statusPill(row.status)}
      </div>

      <div className="t-border-muted mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <span className="t-muted min-w-0 max-w-full truncate font-mono text-xs">
          📄 {row.file_name}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="t-faint att-monitor text-[11px] font-bold whitespace-nowrap">
            {new Date(row.submitted_at).toLocaleString("en-IN", {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
          <button type="button" onClick={openPdf} disabled={opening} className="btn-mini">
            {opening ? "Opening…" : "View PDF"}
          </button>
        </span>
      </div>

      <label className="mt-3 flex flex-col gap-1.5">
        <span className="t-faint text-[11px] font-bold tracking-wider uppercase">
          Feedback
        </span>
        <textarea
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          rows={2}
          placeholder="Good work, or what to fix…"
          className="primer-input w-full rounded-lg p-2.5 text-sm"
        />
      </label>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => review("reviewed")}
          disabled={busy !== null}
          className="btn-primer-primary w-auto px-4 h-9! text-[13px] disabled:opacity-50"
        >
          {busy === "reviewed" ? "Saving…" : "✓ Approve"}
        </button>
        <button
          type="button"
          onClick={() => review("needs_changes")}
          disabled={busy !== null}
          className="att-pill-btn att-pill-btn-danger w-auto disabled:opacity-50"
        >
          {busy === "needs_changes" ? "Saving…" : "Ask for changes"}
        </button>
      </div>
      {error ? (
        <p role="alert" className="t-red mt-2 text-xs font-semibold">
          {error}
        </p>
      ) : null}
    </article>
  );
}

/** HR inbox: every intern PDF submission with approve / ask-changes review. */
export function SubmissionsInbox({ initial }: { initial: SubmissionReviewRow[] }) {
  const [rows, setRows] = useState(initial);
  const [course, setCourse] = useState("all");
  const [status, setStatus] = useState<StatusFilter>("all");

  const courses = useMemo(
    () => [...new Set(rows.map((r) => r.course_title).filter(Boolean))].sort(),
    [rows],
  );

  const awaiting = rows.filter((r) => r.status === "submitted").length;
  const reviewed = rows.filter((r) => r.status === "reviewed").length;
  const changes = rows.filter((r) => r.status === "needs_changes").length;

  const visible = rows.filter(
    (r) =>
      (course === "all" || r.course_title === course) &&
      (status === "all" || r.status === status),
  );

  const refresh = async () => {
    const fresh = await listAssignmentSubmissions();
    setRows(fresh);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* premium stat strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Awaiting review" value={String(awaiting)} sub="needs your eyes" accent="amber" />
        <StatTile label="Reviewed" value={String(reviewed)} sub="approved" accent="green" />
        <StatTile label="Needs changes" value={String(changes)} sub="sent back" accent="red" />
        <StatTile label="Total" value={String(rows.length)} sub="all submissions" accent="muted" />
      </div>

      {/* filters: sliding status tabs + course select */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SlidingTabs
          label="Filter by status"
          activeId={status}
          onSelect={(id) => setStatus(id as StatusFilter)}
          tabs={[
            { id: "all", label: `All (${rows.length})` },
            { id: "submitted", label: `Awaiting (${awaiting})` },
            { id: "reviewed", label: `Reviewed (${reviewed})` },
            { id: "needs_changes", label: `Changes (${changes})` },
          ]}
        />
        <PremiumSelect
          label="Filter by course"
          value={course}
          onChange={setCourse}
          className="w-auto! h-9 text-sm!"
          options={[
            { value: "all", label: "All courses" },
            ...courses.map((c) => ({ value: c, label: c })),
          ]}
        />
      </div>

      {visible.length === 0 ? (
        <section className="att-glass">
          <div className="relative p-6 sm:p-8">
            <EmptyState
              title={rows.length === 0 ? "No submissions yet" : "Nothing matches these filters"}
              sub={
                rows.length === 0
                  ? "Intern PDFs appear here as soon as they upload an assignment."
                  : "Try a different status or course filter."
              }
            />
          </div>
        </section>
      ) : (
        <div className="grid items-start gap-3 xl:grid-cols-2">
          {visible.map((r) => (
            <Row key={r.id} row={r} onChanged={refresh} />
          ))}
        </div>
      )}
    </div>
  );
}
