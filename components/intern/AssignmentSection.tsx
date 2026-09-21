"use client";

import { useRef, useState } from "react";

import type { Submission } from "@/lib/supabase/courses";
import type { Assignment } from "@/lib/supabase/courses";
import {
  getSubmissionFileUrl,
  submitAssignmentPdf,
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
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file || busy) return;
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.append("file", file);
    const res = await submitAssignmentPdf(assignment.id, topicId, courseSlug, form);
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setFileName(null);
    if (fileRef.current) fileRef.current.value = "";
    onSubmitted();
  };

  const openPdf = async () => {
    if (!submission || opening) return;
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
          <span className="t-muted max-w-full truncate font-mono">
            📄 {submission.file_name}
          </span>
          <button
            type="button"
            onClick={openPdf}
            disabled={opening}
            className="btn-mini"
          >
            {opening ? "Opening…" : "View PDF"}
          </button>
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
          ✓ Approved by HR — no further upload needed.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            aria-label={`PDF file for ${assignment.title}`}
            onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
            className="t-muted max-w-full text-xs file:mr-2 file:rounded-md file:border file:t-border file:bg-[var(--gh-active)] file:px-2.5 file:py-1.5 file:text-xs file:font-bold file:t-text hover:file:bg-[var(--gh-active-hover)]"
          />
          <button
            type="button"
            onClick={upload}
            disabled={busy || !fileName}
            className="btn-primer-primary w-auto px-4 !h-9 text-[13px] disabled:opacity-50"
          >
            {busy ? "Uploading…" : submission ? "Resubmit PDF" : "Upload & submit PDF"}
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
          Complete the task, export as PDF (max 10 MB), upload here. HR reviews it
          on their side.
        </p>
      )}
    </div>
  );
}

/**
 * Assignment brief + PDF submission: intern uploads the finished work as PDF,
 * HR sees it in /admin/submissions and reviews it there.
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
