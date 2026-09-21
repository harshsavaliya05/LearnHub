"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { DirectoryRow } from "@/lib/supabase/profiles";
import { DialogPortal, PremiumSelect, SearchBar } from "@/components/portal";

import { Avatar, EmptyState, StatusPill } from "./cards";

const uniq = (rows: DirectoryRow[], pick: (r: DirectoryRow) => string | null) =>
  [...new Set(rows.map(pick).filter((v): v is string => Boolean(v)))].sort();

export function DirectoryClient({ rows }: { rows: DirectoryRow[] }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [batch, setBatch] = useState("");
  const [dept, setDept] = useState("");
  const [mentor, setMentor] = useState("");
  const [att, setAtt] = useState("");
  const [invite, setInvite] = useState(false);

  const batches = useMemo(() => uniq(rows, (r) => r.profile.batch), [rows]);
  const depts = useMemo(() => uniq(rows, (r) => r.profile.department), [rows]);
  const mentors = useMemo(() => uniq(rows, (r) => r.profile.mentor), [rows]);

  const filtered = rows.filter((r) => {
    const p = r.profile;
    if (status && p.status !== status) return false;
    if (batch && p.batch !== batch) return false;
    if (dept && p.department !== dept) return false;
    if (mentor && p.mentor !== mentor) return false;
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
    all: rows.length,
    active: rows.filter((r) => r.profile.status === "active").length,
    pending: rows.filter((r) => r.profile.status === "pending").length,
    completed: rows.filter((r) => r.profile.status === "completed").length,
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Stat pills */}
      <div className="flex flex-wrap gap-2">
        <span className="att-pill att-pill-green"><span className="dot" /> {counts.all} total</span>
        <span className="att-pill att-pill-blue"><span className="dot" /> {counts.active} active</span>
        <span className="att-pill att-pill-amber"><span className="dot" /> {counts.pending} pending</span>
        <span className="att-pill att-pill-muted"><span className="dot" /> {counts.completed} completed</span>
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
        <PremiumSelect label="Batch filter" value={batch} onChange={setBatch} className="!w-auto min-w-36" options={[
          { value: "", label: "Batch: All" },
          ...batches.map((b) => ({ value: b, label: b })),
        ]} />
        <PremiumSelect label="Department filter" value={dept} onChange={setDept} className="!w-auto min-w-36" options={[
          { value: "", label: "Department: All" },
          ...depts.map((d) => ({ value: d, label: d })),
        ]} />
        <PremiumSelect label="Mentor filter" value={mentor} onChange={setMentor} className="!w-auto min-w-36" options={[
          { value: "", label: "Mentor: All" },
          ...mentors.map((m) => ({ value: m, label: m })),
        ]} />
        <PremiumSelect label="Attendance filter" value={att} onChange={setAtt} className="!w-auto min-w-36" options={[
          { value: "", label: "Attendance: All" },
          { value: "high", label: "85% and above" },
          { value: "mid", label: "60–84%" },
          { value: "low", label: "Below 60%" },
          { value: "none", label: "No punches yet" },
        ]} />
        {(q || status || batch || dept || mentor || att) ? (
          <button
            type="button"
            onClick={() => { setQ(""); setStatus(""); setBatch(""); setDept(""); setMentor(""); setAtt(""); }}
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
          {filtered.map(({ profile: p, attendancePct, markedDays, projectsCount, enrolledCount }, i) => (
            <article
              key={p.id}
              className="dir-card"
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
                  <span className="dir-v">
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
      <p className="t-faint text-xs">Showing {filtered.length} of {rows.length} interns · {markedDaysNote(filtered)}</p>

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
