"use client";

import Link from "next/link";
import { useState } from "react";

import { SlidingTabs } from "@/components/attendance/SlidingTabs";
import { useTabParam } from "@/components/portal/useTabParam";
import { EmptyState, StatTile } from "@/components/profile/cards";
import { getSubmissionFileUrl, type MySubmissionRow } from "@/lib/supabase/courses";

type Filter = "all" | "needs_changes" | "submitted" | "reviewed";

function statusPill(status: MySubmissionRow["status"]) {
  if (status === "reviewed")
    return (
      <span className="att-pill att-pill-accent shrink-0">
        <span className="dot" /> Approved
      </span>
    );
  if (status === "needs_changes")
    return (
      <span className="att-pill att-pill-red shrink-0">
        <span className="dot" /> Needs changes
      </span>
    );
  return (
    <span className="att-pill att-pill-amber shrink-0">
      <span className="dot" /> Waiting for HR
    </span>
  );
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Intern submissions inbox — HR-inbox-grade premium: stat strip, sliding
 * 3D filter tabs, lift-on-hover tiles with HR status + feedback.
 * "Needs changes" floats first so action items never hide.
 */
export function MySubmissions({ initial }: { initial: MySubmissionRow[] }) {
  const [filterParam, setFilterParam] = useTabParam("f", "all");
  const filter = (["needs_changes", "submitted", "reviewed"].includes(filterParam)
    ? filterParam
    : "all") as Filter;
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const needs = initial.filter((r) => r.status === "needs_changes").length;
  const waiting = initial.filter((r) => r.status === "submitted").length;
  const approved = initial.filter((r) => r.status === "reviewed").length;

  const rank = (s: MySubmissionRow["status"]) =>
    s === "needs_changes" ? 0 : s === "submitted" ? 1 : 2;
  const rows = initial
    .filter((r) => filter === "all" || r.status === filter)
    .sort((a, b) => rank(a.status) - rank(b.status));

  const openPrevious = async (row: MySubmissionRow) => {
    setOpening(row.id);
    setError(null);
    // Repo-link rows open directly; legacy PDF rows go through a signed URL.
    if (row.repo_url) {
      setOpening(null);
      window.open(row.repo_url, "_blank", "noopener,noreferrer");
      return;
    }
    const res = await getSubmissionFileUrl(row.id);
    setOpening(null);
    if (res.ok) window.open(res.url, "_blank", "noopener,noreferrer");
    else setError(res.message);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* premium stat strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Needs changes" value={String(needs)} sub="fix and resubmit" accent="theme" />
        <StatTile label="Waiting" value={String(waiting)} sub="with HR" accent="theme" />
        <StatTile label="Approved" value={String(approved)} sub="done" accent="theme" />
        <StatTile label="Total" value={String(initial.length)} sub="all submissions" accent="theme" />
      </div>

      {/* sliding 3D filter tabs — same as the HR inbox */}
      <SlidingTabs
        label="Filter by status"
        activeId={filter}
        onSelect={(id) => setFilterParam(id)}
        tabs={[
          { id: "all", label: `All (${initial.length})` },
          { id: "needs_changes", label: `Changes (${needs})` },
          { id: "submitted", label: `Waiting (${waiting})` },
          { id: "reviewed", label: `Approved (${approved})` },
        ]}
      />

      {error ? <p role="alert" className="flash flash-error">{error}</p> : null}

      {rows.length === 0 ? (
        <section className="att-glass">
          <div className="relative p-6 sm:p-8">
            <EmptyState
              title={initial.length === 0 ? "No submissions yet" : "Nothing in this filter"}
              sub={
                initial.length === 0
                  ? "Submit an assignment repo link from any topic — it will appear here with HR feedback."
                  : "Try a different status filter."
              }
            />
          </div>
        </section>
      ) : (
        <div className="grid items-start gap-3 xl:grid-cols-2">
          {rows.map((r) => {
            const accent =
              r.status === "reviewed" ? "var(--lh-acc-bright)" : r.status === "needs_changes" ? "#f85149" : "#d29922";
            return (
            <article
              key={r.id}
              className="att-tile p-4 transition-colors duration-200 hover:border-[color-mix(in_srgb,var(--lh-acc-bright)_45%,transparent)] sm:p-5"
              style={{ borderLeft: `3px solid ${accent}` }}
            >
              {/* header: what + status */}
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="t-active t-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold"
                >
                  ⌥
                </span>
                <div className="min-w-0 flex-1">
                  <p className="t-text text-[15px] leading-5 font-extrabold tracking-tight">
                    {r.assignment_title}
                  </p>
                  <p className="t-faint mt-1 text-xs">{r.course_title}</p>
                </div>
                {statusPill(r.status)}
              </div>

              {/* details zone */}
              <p className="t-faint mt-4 text-[10px] font-bold tracking-[0.14em] uppercase">
                Details
              </p>
              <dl className="t-border-muted mt-1.5 grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-xl border bg-[var(--gh-canvas)] p-3">
                <div className="min-w-0">
                  <dt className="t-faint text-[10px] font-bold tracking-wider uppercase">Topic</dt>
                  <dd className="t-text-2 mt-0.5 truncate text-xs font-semibold" title={r.topic_title}>
                    {r.topic_title || "—"}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="t-faint text-[10px] font-bold tracking-wider uppercase">Submitted</dt>
                  <dd className="t-text-2 mt-0.5 text-xs font-semibold">{fmtDate(r.submitted_at)}</dd>
                </div>
              </dl>

              {/* repo zone — the actual delivery, full width, never truncated */}
              <p className="t-faint mt-4 text-[10px] font-bold tracking-[0.14em] uppercase">
                Repo link
              </p>
              {r.repo_url ? (
                <div className="t-border-muted mt-1.5 flex flex-col gap-2 rounded-xl border bg-[var(--gh-canvas)] p-3">
                  <a
                    href={r.repo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="t-accent text-xs font-bold break-all !no-underline hover:underline"
                  >
                    {r.repo_url} ↗
                  </a>
                  <div>
                    <a
                      href={r.repo_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-mini !no-underline"
                    >
                      Open repo ↗
                    </a>
                  </div>
                </div>
              ) : (
                <div className="t-border-muted mt-1.5 flex items-center gap-3 rounded-xl border border-dashed bg-[var(--gh-canvas)] p-3">
                  <span
                    aria-hidden="true"
                    className="t-faint flex h-10 w-10 shrink-0 items-center justify-center rounded-full border t-border-muted text-sm font-extrabold"
                  >
                    ⌥
                  </span>
                  <div className="min-w-0">
                    <p className="t-text text-xs font-bold">No repo link on file</p>
                    <p className="t-faint mt-0.5 text-[11px]">
                      Submitted under the previous file flow — open it with View PDF below.
                    </p>
                  </div>
                </div>
              )}

              {/* feedback zone */}
              <p className="t-faint mt-4 text-[10px] font-bold tracking-[0.14em] uppercase">
                HR feedback
              </p>
              {r.feedback ? (
                <p className="t-text-2 t-border-muted mt-1.5 rounded-xl border bg-[var(--gh-canvas)] p-3 text-xs leading-5">
                  {r.feedback}
                </p>
              ) : r.status === "submitted" ? (
                <p className="t-faint mt-1.5 text-xs">HR hasn&apos;t reviewed this yet.</p>
              ) : null}

              <div className="t-border-muted mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
                {r.topic_id && r.course_slug ? (
                  <Link
                    href={`/courses/${r.course_slug}/topics/${r.topic_id}`}
                    prefetch
                    className="btn-mini"
                  >
                    Open topic
                  </Link>
                ) : null}
                {!r.repo_url ? (
                  <button
                    type="button"
                    onClick={() => void openPrevious(r)}
                    disabled={opening === r.id}
                    className="btn-mini disabled:opacity-60"
                  >
                    {opening === r.id ? "Opening…" : "View PDF"}
                  </button>
                ) : null}
                {r.status === "needs_changes" && r.topic_id && r.course_slug ? (
                  <Link
                    href={`/courses/${r.course_slug}/topics/${r.topic_id}`}
                    prefetch
                    className="btn-primer-primary w-auto! px-4! h-9! text-[13px]"
                  >
                    Fix &amp; resubmit
                  </Link>
                ) : null}
              </div>
            </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
