"use client";

import { useMemo, useState } from "react";

import type { SubmissionReviewRow } from "@/lib/supabase/courses";
import { PremiumSelect } from "@/components/portal/PremiumSelect";
import { EmptyState, StatTile } from "@/components/profile/cards";
import { SlidingTabs } from "@/components/attendance/SlidingTabs";
import { useTabParam } from "@/components/portal/useTabParam";
import {
  getSubmissionFileUrl,
  listAssignmentSubmissions,
  reviewSubmission,
} from "@/lib/supabase/courses";

type StatusFilter = "all" | "submitted" | "reviewed" | "needs_changes";

function statusPill(status: SubmissionReviewRow["status"]) {
  if (status === "reviewed")
    return (
      <span className="att-pill att-pill-accent">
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
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isReviewed = row.status === "reviewed";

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
    setEditing(false);
    onChanged();
  };

  const openSubmission = async () => {
    if (opening) return;
    // Repo-link rows open directly; legacy PDF rows go through a signed URL.
    if (row.repo_url) {
      window.open(row.repo_url, "_blank", "noopener,noreferrer");
      return;
    }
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

  const accent =
    row.status === "reviewed" ? "var(--lh-acc-bright)" : row.status === "needs_changes" ? "#f85149" : "#d29922";

  return (
    <article
      className="att-tile p-4 transition-colors duration-200 hover:border-[color-mix(in_srgb,var(--lh-acc-bright)_45%,transparent)] sm:p-5"
      style={{ borderLeft: `3px solid ${accent}` }}
    >
      {/* header: who + what + status */}
      <div className="flex items-start gap-3">
        <span className="t-active t-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-full avatar-3d text-xs font-extrabold">
          {initials(row.intern_name, row.intern_email)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="t-text text-[15px] leading-5 font-extrabold tracking-tight">
            {row.assignment_title}
          </p>
          <p className="t-faint mt-1 truncate text-xs">
            {row.course_title} · {row.topic_title}
          </p>
        </div>
        {statusPill(row.status)}
      </div>
      <p className="t-muted mt-2 truncate text-xs">
        <span className="t-text-2 font-semibold">{row.intern_name}</span>
        {row.intern_email ? <span className="t-faint"> · {row.intern_email}</span> : null}
      </p>

      {/* submission zone */}
      <p className="t-faint mt-4 text-[10px] font-bold tracking-[0.14em] uppercase">
        Submission
      </p>
      <div className="t-border-muted mt-1.5 flex items-center gap-3 rounded-xl border bg-[var(--gh-canvas)] p-3">
        <span
          aria-hidden="true"
          className="t-active t-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold"
          style={{ border: "1.5px solid color-mix(in srgb, var(--lh-acc-bright) 55%, transparent)" }}
        >
          ⌥
        </span>
        <div className="min-w-0 flex-1">
          {row.repo_url ? (
            <a
              href={row.repo_url}
              target="_blank"
              rel="noopener noreferrer"
              className="t-accent block text-xs font-bold break-all !no-underline hover:underline"
              title={row.repo_url}
            >
              {row.repo_url} ↗
            </a>
          ) : (
            <p className="t-muted truncate font-mono text-xs" title={row.file_name ?? ""}>
              {row.file_name}
            </p>
          )}
          <p className="t-faint mt-0.5 text-[11px] font-semibold">
            {new Date(row.submitted_at).toLocaleString("en-IN", {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
        <button type="button" onClick={openSubmission} disabled={opening} className="btn-mini shrink-0 disabled:opacity-60">
          {opening ? "Opening…" : row.repo_url ? "Open repo" : "View PDF"}
        </button>
      </div>

      {/* review zone */}
      <p className="t-faint mt-4 text-[10px] font-bold tracking-[0.14em] uppercase">
        Review
      </p>
      {isReviewed && !editing ? (
        <div className="t-border-muted mt-1.5 flex flex-wrap items-center gap-2 rounded-xl border bg-[var(--gh-canvas)] p-3">
          <p className="t-green min-w-0 flex-1 text-xs font-semibold">
            ✓ Approved{row.feedback ? ` — “${row.feedback}”` : " — no feedback left."}
          </p>
          <button
            type="button"
            onClick={() => {
              setFeedback(row.feedback ?? "");
              setEditing(true);
            }}
            className="btn-mini shrink-0"
          >
            Change review
          </button>
        </div>
      ) : (
        <>
          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={2}
            placeholder="Good work, or what to fix…"
            aria-label="Review feedback"
            className="primer-input mt-1.5 w-full rounded-xl p-3 text-sm"
          />

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => review("reviewed")}
              disabled={busy !== null}
              className="btn-primer-primary btn-auto px-4 h-9! text-[13px] disabled:opacity-50"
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
            {isReviewed ? (
              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={busy !== null}
                className="btn-mini disabled:opacity-50"
              >
                Cancel
              </button>
            ) : null}
          </div>
        </>
      )}
      {error ? (
        <p role="alert" className="t-red mt-2 text-xs font-semibold">
          {error}
        </p>
      ) : null}
    </article>
  );
}

/** HR inbox: every intern repo submission with approve / ask-changes review. */
export function SubmissionsInbox({ initial }: { initial: SubmissionReviewRow[] }) {
  const [rows, setRows] = useState(initial);
  const [courseParam, setCourseParam] = useTabParam("course", "all");
  const [statusParam, setStatusParam] = useTabParam("f", "all");

  const courses = useMemo(
    () => [...new Set(rows.map((r) => r.course_title).filter(Boolean))].sort(),
    [rows],
  );

  const course = courseParam && courses.includes(courseParam) ? courseParam : "all";
  const status = (["submitted", "reviewed", "needs_changes"].includes(statusParam)
    ? statusParam
    : "all") as StatusFilter;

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
        <StatTile label="Awaiting review" value={String(awaiting)} sub="needs your eyes" accent="theme" />
        <StatTile label="Reviewed" value={String(reviewed)} sub="approved" accent="theme" />
        <StatTile label="Needs changes" value={String(changes)} sub="sent back" accent="theme" />
        <StatTile label="Total" value={String(rows.length)} sub="all submissions" accent="theme" />
      </div>

      {/* filters: sliding status tabs + course select */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SlidingTabs
          label="Filter by status"
          activeId={status}
          onSelect={(id) => setStatusParam(id)}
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
          onChange={setCourseParam}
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
                  ? "Intern repo links appear here as soon as they submit an assignment."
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
