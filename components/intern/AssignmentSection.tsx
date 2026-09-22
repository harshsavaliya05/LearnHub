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
  const [file, setFile] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = (f: File | undefined | null) => {
    setError(null);
    if (!f) {
      setFile(null);
      return;
    }
    const isPdf = f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setFile(null);
      setError("Only PDF files are accepted.");
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setFile(null);
      setError("PDF must be under 10 MB.");
      return;
    }
    setFile(f);
  };

  const clearFile = () => {
    setFile(null);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const fmtSize = (bytes: number) => {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  };

  const upload = async () => {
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
    clearFile();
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
        <div className="flex flex-col gap-2.5">
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            aria-label={`PDF file for ${assignment.title}`}
            onChange={(e) => pick(e.target.files?.[0])}
            className="hidden"
          />
          <div
            role="button"
            tabIndex={0}
            aria-label={file ? `Selected file ${file.name}. Press Enter to change.` : "Choose a PDF file to upload"}
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              pick(e.dataTransfer.files?.[0]);
            }}
            className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
              drag
                ? "border-[var(--gh-accent-strong)] bg-[var(--gh-active)]"
                : "t-border-muted bg-[var(--gh-canvas)] hover:border-[var(--gh-accent-strong)]"
            }`}
          >
            {file ? (
              <div className="flex w-full items-center gap-3 text-left">
                <span
                  aria-hidden="true"
                  className="t-active t-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
                >
                  PDF
                </span>
                <div className="min-w-0 flex-1">
                  <p className="t-text truncate text-sm font-bold" title={file.name}>
                    {file.name}
                  </p>
                  <p className="t-faint mt-0.5 font-mono text-xs">
                    {fmtSize(file.size)} · ready to upload
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Remove selected file"
                  onClick={(e) => {
                    e.stopPropagation();
                    clearFile();
                  }}
                  className="btn-mini shrink-0"
                >
                  Remove
                </button>
              </div>
            ) : (
              <>
                <span
                  aria-hidden="true"
                  className="flex h-12 w-12 items-center justify-center rounded-full border t-border-muted bg-[var(--gh-active)]"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="t-accent">
                    <path d="M12 16V4m0 0 4 4m-4-4-4 4" />
                    <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
                  </svg>
                </span>
                <p className="t-text text-sm font-bold">
                  Drag &amp; drop your PDF here
                </p>
                <p className="t-faint text-xs">
                  or <span className="t-accent font-bold">browse files</span> · max 10 MB
                </p>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={upload}
            disabled={busy || !file}
            className="btn-primer-primary disabled:opacity-50"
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
