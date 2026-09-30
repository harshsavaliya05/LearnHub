"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { DirectoryRow } from "@/lib/supabase/profiles";
import { DialogPortal, PremiumSelect, SearchBar } from "@/components/portal";

import { Avatar, EmptyState, StatusPill } from "./cards";

const PER_PAGE = 10;


export function DirectoryClient({ rows }: { rows: DirectoryRow[] }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [att, setAtt] = useState("");
  const [invite, setInvite] = useState(false);
  const [page, setPage] = useState(1);

  const allRows = rows;

  const filtered = allRows.filter((r) => {
    const p = r.profile;
    if (status && p.status !== status) return false;
    if (att === "high" && (r.attendancePct ?? 101) < 85) return false;
    if (att === "mid" && ((r.attendancePct ?? -1) < 60 || (r.attendancePct ?? 101) >= 85)) return false;
    if (att === "low" && (r.attendancePct ?? 101) >= 60) return false;
    if (att === "none" && r.attendancePct !== null) return false;
    if (q) {
      const hay = `${p.full_name ?? ""} ${p.email} ${p.github_username ?? ""} ${p.employee_id ?? ""} ${p.id}`.toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  });

  const counts = {
    all: allRows.length,
    active: allRows.filter((r) => r.profile.status === "active").length,
    pending: allRows.filter((r) => r.profile.status === "pending").length,
    completed: allRows.filter((r) => r.profile.status === "completed").length,
  };

  // Pagination: 10 per page, clamps when filters shrink the list.
  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PER_PAGE;
  const pageRows = filtered.slice(start, start + PER_PAGE);

  return (
    <div className="flex flex-col gap-4">
      {/* Stat pills — click to filter by status */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {([
          ["", `att-pill-muted`, `${counts.all} total`, false],
          ["active", `att-pill-accent`, `${counts.active} active`, true],
          ["pending", `att-pill-amber`, `${counts.pending} pending`, true],
          ["completed", `att-pill-muted`, `${counts.completed} completed`, false],
        ] as const).map(([value, cls, label, dot]) => {
          const on = status === value || (value === "" && !status);
          return (
            <button
              key={value || "all"}
              type="button"
              onClick={() => {
                setStatus(status === value ? "" : value);
                setPage(1);
              }}
              aria-pressed={on}
              className={`att-pill ${cls} cursor-pointer`}
              style={on ? { boxShadow: "0 0 0 1.5px currentColor" } : undefined}
            >
              {dot ? <span className="dot" /> : null} {label}
            </button>
          );
        })}
      </div>

      {/* Search + invite */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <SearchBar value={q} onChange={setQ} placeholder="Search name, email, GitHub, ID…" label="Search interns" />
        </div>
        <button type="button" onClick={() => setInvite(true)} className="btn-primer-primary !w-auto px-5 sm:w-auto">
          + Add / Invite Intern
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <PremiumSelect label="Status filter" value={status} onChange={setStatus} className="!w-auto min-w-36" options={[
          { value: "", label: "Status: All" },
          { value: "active", label: "Active" },
          { value: "pending", label: "Pending" },
          { value: "completed", label: "Completed" },
          { value: "inactive", label: "Inactive" },
        ]} />
        <PremiumSelect label="Attendance filter" value={att} onChange={setAtt} className="!w-auto min-w-36" options={[
          { value: "", label: "Attendance: All" },
          { value: "high", label: "85% and above" },
          { value: "mid", label: "60–84%" },
          { value: "low", label: "Below 60%" },
          { value: "none", label: "No punches yet" },
        ]} />
        {(q || status || att) ? (
          <button
            type="button"
            onClick={() => { setQ(""); setStatus(""); setAtt(""); }}
            className="att-pill-btn att-pill-btn-danger"
          >
            Clear
          </button>
        ) : null}
      </div>

      {/* Rows */}
      {filtered.length === 0 ? (
        <EmptyState title="No interns match" sub="Adjust search or filters — or invite a new intern." />
      ) : (
        <div className="flex flex-col gap-3">
          {pageRows.map(({ profile: p, attendancePct, markedDays, projectsCount, enrolledCount }, i) => (
            <article
              key={p.id}
              className="dir-card dir-calm"
                  style={{ animationDelay: `${Math.min(i * 60, 480)}ms` }}
                >
                  <Link
                    href={`/admin/interns/${p.id}`}
                    prefetch
                    className="dir-id"
                    aria-label={`Open ${p.full_name ?? "intern"} details`}
                  >
                    <span className="dir-avatar">
                      <Avatar src={p.avatar_url} name={p.full_name} size={54} />
                      <span
                        className={`dir-presence dir-${p.status}`}
                        aria-hidden="true"
                        title={p.status}
                      />
                    </span>
                    <span className="dir-who">
                      <span className="dir-name">
                        {p.full_name ?? "Unnamed intern"}
                        <span className="dir-go" aria-hidden="true">→</span>
                      </span>
                      <span className="dir-sub">
                        {p.github_username ? `@${p.github_username}` : ""}
                        {p.github_username ? " · " : ""}{p.email}
                      </span>
                    </span>
                  </Link>
                  <div className="dir-stats">
                    <div className="dir-stat">
                      <span className="dir-k">Intern ID</span>
                      <span className="dir-v font-mono">{p.employee_id ?? p.id.slice(0, 8)}</span>
                    </div>
                    <div className="dir-stat">
                      <span className="dir-k">Program</span>
                      <span className="dir-v">{p.department ?? "—"}{p.batch ? <span className="dir-dim"> · {p.batch}</span> : null}</span>
                    </div>
                    <div className="dir-stat">
                      <span className="dir-k">Mentor</span>
                      <span className="dir-v">{p.mentor ?? "—"}</span>
                    </div>
                    <div className="dir-stat">
                      <span className="dir-k">Attendance</span>
                      <span className="dir-v dir-acc-line">
                        {attendancePct != null ? (
                          <>
                            {attendancePct}%
                            <span className="dir-bar" aria-hidden="true">
                              <span style={{ width: `${Math.min(100, Math.max(0, attendancePct))}%` }} />
                            </span>
                          </>
                        ) : "—"}
                      </span>
                    </div>
                    <div className="dir-stat">
                      <span className="dir-k">Work</span>
                      <span className="dir-v">{enrolledCount} courses<span className="dir-dim"> · {projectsCount} projects</span></span>
                    </div>
                  </div>
                  <div className="dir-actions">
                    <StatusPill status={p.status} />
                    <Link href={`/admin/interns/${p.id}`} prefetch className="btn-primer-primary !w-auto px-4 !h-9 text-[13px]">View</Link>
                    {p.github_url ? (
                      <a href={p.github_url} target="_blank" rel="noreferrer" className="att-pill-btn">GitHub</a>
                    ) : null}
                  </div>
                </article>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <p className="t-faint text-xs">
          Showing {filtered.length === 0 ? 0 : start + 1}–{Math.min(start + PER_PAGE, filtered.length)} of {filtered.length} interns · {markedDaysNote(filtered)}
        </p>
        {totalPages > 1 ? (
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="att-pill-btn"
              style={{ height: 32, padding: "0 14px", fontSize: 12 }}
              aria-label="Previous page"
            >
              ‹ Prev
            </button>
            <span className="t-muted text-xs font-bold tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="att-pill-btn"
              style={{ height: 32, padding: "0 14px", fontSize: 12 }}
              aria-label="Next page"
            >
              Next ›
            </button>
          </div>
        ) : null}
      </div>

      {invite ? <InviteDialog onClose={() => setInvite(false)} /> : null}
    </div>
  );
}

function markedDaysNote(rows: DirectoryRow[]): string {
  void rows;
  return "attendance of marked days";
}

function InviteDialog({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const link = typeof window !== "undefined" ? window.location.origin : "";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };
  return (
    <DialogPortal>
    <div role="dialog" aria-modal="true" aria-label="Invite intern" className="admin-dialog admin-dialog-backdrop" onClick={onClose}>
      <div className="admin-dialog-shell" onClick={(e) => e.stopPropagation()}>
        <div className="admin-dialog-body">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="admin-dialog-kicker">CRM · Invite</p>
              <h2 className="admin-dialog-title">Add / Invite Intern</h2>
              <p className="admin-dialog-subtitle">
                Interns join with GitHub OAuth — no manual account creation needed. Share the
                login link; their profile row is created automatically on first sign-in and
                appears in this directory.
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close dialog" className="admin-dialog-close">×</button>
          </div>
          <label className="admin-dialog-field">
            Invite link
            <input className="primer-input font-mono !text-xs" readOnly value={link} onClick={(e) => e.currentTarget.select()} />
          </label>
          <div className="admin-dialog-actions">
            <button type="button" onClick={onClose} className="btn-primer-secondary flex-1">Close</button>
            <button type="button" onClick={copy} className="btn-primer-primary flex-1">{copied ? "Copied" : "Copy Link"}</button>
          </div>
        </div>
      </div>
    </div>
    </DialogPortal>
  );
}
