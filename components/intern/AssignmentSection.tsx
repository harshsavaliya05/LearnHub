"use client";

import { useState } from "react";

import type { Submission } from "@/lib/supabase/courses";
import type { Assignment } from "@/lib/supabase/courses";
import {
  getSubmissionFileUrl,
  submitAssignmentRepo,
} from "@/lib/supabase/courses";

function statusPill(status: Submission["status"]) {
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
      <span className="dot" /> Submitted — waiting for HR
    </span>
  );
}

function AssignmentUploader({
  assignment,
  topicId,
  courseSlug,
  submission,
  onSubmitted,
}: {
  assignment: Assignment;
  topicId: string;
  courseSlug: string;
  submission: Submission | undefined;
  onSubmitted: () => void;
}) {
  const [url, setUrl] = useState(submission?.repo_url ?? "");
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await submitAssignmentRepo(assignment.id, topicId, courseSlug, url);
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onSubmitted();
  };

  const openPrevious = async () => {
    if (!submission || opening) return;
    // Repo-link rows open directly; legacy PDF rows go through a signed URL.
    if (submission.repo_url) {
      window.open(submission.repo_url, "_blank", "noopener,noreferrer");
      return;
    }
    setOpening(true);
    const res = await getSubmissionFileUrl(submission.id);
    setOpening(false);
    if (res.ok) {
      window.open(res.url, "_blank", "noopener,noreferrer");
    } else {
      setError(res.message);
    }
  };

  const reviewed = submission?.status === "reviewed";

  return (
    <div className="mt-3 flex flex-col gap-2.5 rounded-lg border t-border-muted bg-[var(--gh-canvas)] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="t-text text-xs font-extrabold tracking-wider uppercase">
          Your submission
        </p>
        {submission ? statusPill(submission.status) : null}
      </div>

      {submission ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {submission.repo_url ? (
            <a
              href={submission.repo_url}
              target="_blank"
              rel="noopener noreferrer"
              className="t-accent max-w-full truncate font-mono !no-underline hover:underline"
              title={submission.repo_url}
            >
              ⌥ {submission.repo_url} ↗
            </a>
          ) : (
            <>
              <span className="t-muted max-w-full truncate font-mono">
                📄 {submission.file_name}
              </span>
              <button
                type="button"
                onClick={openPrevious}
                disabled={opening}
                className="btn-mini"
              >
                {opening ? "Opening…" : "View PDF"}
              </button>
            </>
          )}
        </div>
      ) : null}

      {submission?.feedback ? (
        <p className="t-text-2 rounded-md border t-border-muted p-2.5 text-xs leading-5">
          <span className="t-faint font-bold">HR feedback: </span>
          {submission.feedback}
        </p>
      ) : null}

      {reviewed ? (
        <p className="t-green text-xs font-semibold">
          ✓ Approved by HR — nothing more needed.
        </p>
      ) : (
        <div className="flex flex-col gap-2.5">
          <label className="admin-dialog-field">
            GitHub repo link
            <input
              type="url"
              value={url}
              disabled={busy}
              onChange={(e) => {
                setUrl(e.target.value);
                setError(null);
              }}
              placeholder="https://github.com/username/assignment-1"
              aria-label={`GitHub repo link for ${assignment.title}`}
              className="primer-input"
            />
          </label>
          <button
            type="button"
            onClick={submit}
            disabled={busy || !url.trim()}
            className="btn-primer-primary disabled:opacity-50"
          >
            {busy ? "Submitting…" : submission ? "Update repo link" : "Submit repo link"}
          </button>
        </div>
      )}
      {error ? (
        <p role="alert" className="t-red text-xs font-semibold">
          {error}
        </p>
      ) : null}
      {reviewed ? null : (
        <p className="t-faint text-[11px]">
          Push your code to GitHub and paste the repo link here. HR reviews it
          on their side — no file upload needed.
        </p>
      )}
    </div>
  );
}

/**
 * Assignment brief + repo-link submission: intern pastes the finished work's
 * GitHub link, HR sees it in /admin/submissions and reviews it there.
 */
export function AssignmentSection({
  assignments,
  topicId,
  courseSlug,
  subs,
  onChanged,
}: {
  assignments: Assignment[];
  topicId: string;
  courseSlug: string;
  subs: Record<string, Submission>;
  onChanged: () => void;
}) {
  if (assignments.length === 0) {
    return <p className="t-faint text-sm">No code assignments for this topic yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {assignments.map((a) => (
        <div key={a.id} className="t-card rounded-lg border t-border-muted p-4">
          <p className="t-text text-sm font-bold">{a.title}</p>
          <p className="t-muted mt-1 text-sm leading-6 whitespace-pre-wrap">
            {a.description}
          </p>
          {a.starter_code ? (
            <pre className="code-block mt-3 overflow-x-auto rounded-lg p-4 font-mono text-[13px] leading-6">
              {a.starter_code}
            </pre>
          ) : null}
          {a.reference_links ? (
            <p className="t-accent mt-2 font-mono text-xs leading-5 break-all">
              {a.reference_links}
            </p>
          ) : null}
          <AssignmentUploader
            assignment={a}
            topicId={topicId}
            courseSlug={courseSlug}
            submission={subs[a.id]}
            onSubmitted={onChanged}
          />
        </div>
      ))}
    </div>
  );
}
