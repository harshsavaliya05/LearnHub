"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { ConfirmDialog } from "@/components/portal";
import { lockBodyScroll } from "@/components/portal/lockBodyScroll";
import { formatMinutes, formatTime } from "@/lib/supabase/attendance-utils";
import { FlipClock } from "./FlipClock";
import {
  deleteTodayLog,
  punchIn,
  punchOut,
  type AttendanceLog,
  type AttendanceSettings,
} from "@/lib/supabase/attendance";
import type { DailyTask, TaskReport } from "@/lib/supabase/daily_tasks";

type PunchCardProps = {
  today: AttendanceLog | null;
  settings: AttendanceSettings | null;
  tasks: DailyTask[];
  pdfUrls: Record<string, string>;
};

export function PunchCard({ today, settings, tasks, pdfUrls }: PunchCardProps) {
  const router = useRouter();
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showNotes, setShowNotes] = useState(false);
  const [showUndo, setShowUndo] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const activeMinutes = useMemo(() => {
    if (!today?.check_in_time || today.check_out_time) return 0;
    return Math.max(
      0,
      Math.round((now.getTime() - new Date(today.check_in_time).getTime()) / 60000),
    );
  }, [today, now]);

  const cutoffLabel = useMemo(() => {
    if (!settings) return "09:15 AM";
    const [h, m] = settings.start_time.split(":").map(Number);
    const d = new Date();
    d.setHours(h, m + settings.late_grace_minutes, 0, 0);
    return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  }, [settings]);

  const indianDate = now.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  const statusText = today?.status ?? "not_punched";
  const onLeave = today?.status === "leave";
  const checkedIn = Boolean(today?.check_in_time && !today.check_out_time);
  const completed = Boolean(today?.check_in_time && today.check_out_time);

  const handlePunchIn = async () => {
    setBusy(true);
    setError(null);
    const res = await punchIn();
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    router.refresh();
  };

  const handlePunchOut = async (notes: string, rating: "productive" | "normal" | "blocked", reports: TaskReport[]) => {
    setBusy(true);
    setError(null);
    const res = await punchOut({ work_notes: notes, rating, tasks: reports });
    setBusy(false);
    setShowNotes(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    router.refresh();
  };

  const handleUndo = async () => {
    setBusy(true);
    setError(null);
    const res = await deleteTodayLog();
    setBusy(false);
    setShowUndo(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6">
    <section className="att-glass">
      <div className="relative flex flex-col items-center gap-6 px-6 py-10 sm:px-10">
        <div className="flex flex-col items-center gap-1 text-center">
          <p className="att-monitor text-xs font-semibold tracking-[0.18em] t-muted uppercase">
            {indianDate}
          </p>
          <FlipClock now={now} />
        </div>

        {error ? (
          <p className="flash flash-error w-full max-w-md">{error}</p>
        ) : null}

        <div className="flex flex-col items-center gap-4">
          {onLeave ? (
            <>
              <span className="att-pill att-pill-red">
                <span className="dot" /> On Leave
              </span>
              <p className="att-monitor text-sm t-muted max-w-md text-center">
                You&apos;re on approved leave today — punch is disabled. To work
                today, ask HR to reject the leave first.
              </p>
            </>
          ) : completed ? (
            <>
              <span className={`att-pill ${today?.is_auto_checkout ? "att-pill-amber" : "att-pill-accent"}`}>
                <span className="dot" /> {today?.is_auto_checkout ? "Auto Punch-Out" : "Completed Today"}
              </span>
              <p className="att-monitor text-sm t-muted">
                {today?.check_in_time && today.check_out_time ? (
                  <>
                    <span className="t-text font-bold">
                      {new Date(today.check_in_time).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })}
                    </span>
                    {" – "}
                    <span className="t-text font-bold">
                      {new Date(today.check_out_time).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })}
                    </span>
                    <span className="t-faint"> · {formatMinutes(today.total_minutes ?? 0)} logged</span>
                  </>
                ) : null}
              </p>
              {today?.is_auto_checkout ? (
                <p className="att-monitor text-xs t-faint">
                  Auto closed at configured time — you forgot to punch out
                </p>
              ) : null}
            </>
          ) : checkedIn ? (
            <>
              <div className="flex items-center gap-2">
                <span
                  className={`att-pill ${
                    statusText === "late" ? "att-pill-amber" : "att-pill-green"
                  }`}
                >
                  <span className="dot" /> {statusText === "late" ? "Late Arrival" : "On Time"}
                </span>
                <span className={`att-pill ${statusText === "late" ? "att-pill-amber" : "att-pill-green"}`}>
                  <span className="dot" /> Active now
                </span>
              </div>
              <p className="att-monitor text-sm t-muted">
                Working for{" "}
                <span className="t-text text-base font-extrabold tabular-nums">
                  {formatMinutes(activeMinutes)}
                </span>
              </p>
              {settings?.auto_checkout_time && settings.auto_checkout_time !== "00:00:00" ? (
                <p className="att-monitor text-xs t-faint">
                  Auto punch-out at{" "}
                  {new Date(`1970-01-01T${settings.auto_checkout_time}`).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: true,
                  })}
                </p>
              ) : null}
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <span className="att-pill att-pill-muted">
                  <span className="dot" /> Not punched in yet
                </span>
              </div>
              <p className="att-monitor text-sm t-muted">
                On time before <span className="t-text font-extrabold">{cutoffLabel}</span>. Punch
                in after that marks you late.
              </p>
            </>
          )}

          <div className={checkedIn ? "att-punch-ring ring-amber" : "att-punch-ring"}>
            <button
              type="button"
              disabled={busy || completed || onLeave}
              onClick={() => (checkedIn ? setShowNotes(true) : handlePunchIn())}
              className={`att-punch-capsule ${checkedIn ? "att-punch-capsule-out" : ""}`}
            >
              <span className="att-punch-cap">
                {onLeave
                  ? "On Leave"
                  : completed
                    ? "Punch Complete"
                    : checkedIn
                      ? "Punch Out"
                      : "Punch In"}
              </span>
            </button>
          </div>

          {checkedIn || completed ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowUndo(true)}
              className="att-pill-btn att-pill-btn-danger"
            >
              <span aria-hidden="true">↺</span> Undo today&apos;s punch
            </button>
          ) : null}

          {checkedIn && tasks.length > 0 ? (
            <Link
              href="/daily-tasks"
              prefetch
              className="att-pill-btn att-pill-btn-accent"
            >
              ✓ Today&apos;s {tasks.length} task{tasks.length === 1 ? "" : "s"} → report at punch-out
            </Link>
          ) : null}
        </div>
      </div>

      {showNotes ? (
        <WorkNotesModal
          busy={busy}
          today={today}
          tasks={tasks}
          pdfUrls={pdfUrls}
          onCancel={() => setShowNotes(false)}
          onConfirm={handlePunchOut}
        />
      ) : null}

      {showUndo ? (
        <ConfirmDialog
          title="Undo today's punch?"
          message="This will remove today's attendance record. You have to punch in again."
          confirmLabel="Undo"
          busy={busy}
          onCancel={() => setShowUndo(false)}
          onConfirm={handleUndo}
        />
      ) : null}
    </section>

      <div>
        <h2 className="t-text text-base font-extrabold tracking-tight">Today at a glance</h2>
        <div className="mt-3 grid grid-cols-3 gap-3">
          <GlanceTile
            label="Check In"
            value={today?.check_in_time ? formatTime(today.check_in_time) : "—"}
            icon={<GlanceIcon d="M12 4v11M7 11l5 5 5-5M4 20h16" />}
          />
          <GlanceTile
            label="Check Out"
            value={today?.check_out_time ? formatTime(today.check_out_time) : checkedIn ? "Active" : "—"}
            icon={<GlanceIcon d="M12 13V2M7 6l5-5 5 5M4 20h16" />}
          />
          <GlanceTile
            label="Hours"
            value={
              onLeave
                ? "Leave"
                : completed
                  ? formatMinutes(today?.total_minutes ?? 0)
                  : checkedIn
                    ? formatMinutes(activeMinutes)
                    : "—"
            }
            icon={<GlanceIcon d="M6 3.5h12M6 20.5h12M7.5 3.5c0 4.5 4.5 4.5 4.5 8.5s-4.5 4-4.5 8.5M16.5 3.5c0 4.5-4.5 4.5-4.5 8.5s4.5 4 4.5 8.5" />}
          />
        </div>
      </div>
    </div>
  );
}

function GlanceTile({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return (
    <div className="dt-stat dt-rise">
      <span className="dt-stat-ico" aria-hidden="true">
        {icon}
      </span>
      <span className="relative min-w-0">
        <span className="t-text block truncate text-lg font-extrabold tracking-tight tabular-nums">{value}</span>
        <span className="dt-stat-label block">{label}</span>
      </span>
    </div>
  );
}

function GlanceIcon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ width: 20, height: 20 }}
    >
      <path d={d} />
    </svg>
  );
}

function WorkNotesModal({
  busy,
  today,
  tasks,
  pdfUrls,
  onCancel,
  onConfirm,
}: {
  busy: boolean;
  today: AttendanceLog | null;
  tasks: DailyTask[];
  pdfUrls: Record<string, string>;
  onCancel: () => void;
  onConfirm: (notes: string, rating: "productive" | "normal" | "blocked", reports: TaskReport[]) => void;
}) {
  const [notes, setNotes] = useState(today?.work_notes ?? "");
  const [rating, setRating] = useState<"productive" | "normal" | "blocked">(
    (today?.rating as "productive" | "normal" | "blocked") ?? "normal",
  );
  const [reports, setReports] = useState<TaskReport[]>(() =>
    tasks
      .filter((t) => t.status === "assigned" || t.status === "in_progress")
      .map((t) => ({ id: t.id, progress: t.progress, issues: "" })),
  );
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  useEffect(() => {
    if (!mounted) return;
    return lockBodyScroll();
  }, [mounted]);

  // Portaled to document.body: the punch card is a glass panel with
  // backdrop-filter + overflow hidden, which traps position:fixed children
  // inside the card. The portal keeps this popup fullscreen-centered.
  if (!mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Daily work summary"
      className="admin-dialog admin-dialog-backdrop"
      onClick={() => !busy && onCancel()}
    >
      <div className="admin-dialog-shell" onClick={(e) => e.stopPropagation()}>
        <div className="admin-dialog-body">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="admin-dialog-kicker">EOD Standup · Punch Out</p>
              <h2 className="admin-dialog-title">What did you learn or build today?</h2>
              <p className="admin-dialog-subtitle">
                Drop a short daily summary — HR gets the report automatically, no email needed.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => !busy && onCancel()}
              aria-label="Close dialog"
              className="admin-dialog-close"
            >
              ×
            </button>
          </div>

          <label className="admin-dialog-field">
            Today&apos;s work notes
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Completed JavaScript Promise quiz, built Assignment 2…"
              className="primer-input"
              disabled={busy}
            />
          </label>

          {reports.length > 0 ? (
            <div className="flex flex-col gap-3">
              <p className="admin-dialog-field">
                Today&apos;s tasks — how much got done, any blockers?
              </p>
              {reports.map((r) => {
                const task = tasks.find((t) => t.id === r.id);
                if (!task) return null;
                return (
                  <div key={r.id} className="flex flex-col gap-2 rounded-xl t-active px-3 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="t-text min-w-0 flex-1 text-sm font-bold">{task.title}</p>
                      {pdfUrls[r.id] ? (
                        <a
                          href={pdfUrls[r.id]}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="t-accent text-xs font-bold !no-underline hover:underline"
                        >
                          View PDF ↗
                        </a>
                      ) : null}
                    </div>
                    <label className="flex items-center gap-3">
                      <span className="t-muted w-12 shrink-0 text-xs font-bold">Done</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={r.progress}
                        disabled={busy}
                        onChange={(e) =>
                          setReports((prev) =>
                            prev.map((p) =>
                              p.id === r.id ? { ...p, progress: Number(e.target.value) } : p,
                            ),
                          )
                        }
                        aria-label={`Progress for ${task.title}`}
                        className="task-slider min-w-0 flex-1"
                      />
                      <span className="t-text w-11 shrink-0 text-right text-sm font-extrabold tabular-nums">
                        {r.progress}%
                      </span>
                    </label>
                    <textarea
                      rows={2}
                      value={r.issues}
                      disabled={busy}
                      onChange={(e) =>
                        setReports((prev) =>
                          prev.map((p) =>
                            p.id === r.id ? { ...p, issues: e.target.value } : p,
                          ),
                        )
                      }
                      placeholder="Any problems faced? (leave empty if all smooth)…"
                      aria-label={`Issues faced in ${task.title}`}
                      className="primer-input"
                    />
                  </div>
                );
              })}
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <p className="admin-dialog-field">How was your day?</p>
            <div className="flex flex-col gap-2">
              {([
                ["productive", "Productive ⭐"],
                ["normal", "Normal"],
                ["blocked", "Need Help"],
              ] as const).map(([value, label]) => (
                <label
                  key={value}
                  className={`admin-dialog-option ${
                    rating === value ? "!border-[rgba(88,166,255,0.55)]" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="rating"
                    value={value}
                    checked={rating === value}
                    onChange={() => setRating(value)}
                  />
                  <span className="text-sm font-semibold t-text">{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="admin-dialog-actions">
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="btn-primer-secondary flex-1"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onConfirm(notes, rating, reports)}
              className="btn-primer-primary flex-1"
            >
              {busy ? "Saving…" : "Punch Out"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}