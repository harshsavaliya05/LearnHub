"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { ConfirmDialog } from "@/components/portal";
import { formatMinutes, formatTime } from "@/lib/supabase/attendance-utils";
import {
  breakRangeFor,
  dayKind,
  formatBreakLabel,
  isInBreak,
  weeklyOffName,
  workingMinutes,
} from "@/lib/supabase/attendance-utils";
import { FlipClock } from "./FlipClock";
import {
  deleteTodayLog,
  punchIn,
  punchOut,
  type AttendanceLog,
  type AttendanceSettings,
  type Holiday,
} from "@/lib/supabase/attendance";
import type { DailyTask } from "@/lib/supabase/daily_tasks";

type PunchCardProps = {
  today: AttendanceLog | null;
  settings: AttendanceSettings | null;
  tasks: DailyTask[];
  holidays: Holiday[];
};

export function PunchCard({ today, settings, tasks, holidays }: PunchCardProps) {
  const router = useRouter();
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showUndo, setShowUndo] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      // No work in background tab — kills CPU/battery drain.
      if (document.hidden) return;
      setNow(new Date());
    }, 30000);
    return () => clearInterval(id);
  }, []);

  const minuteStamp = Math.floor(now.getTime() / 60000);
  const activeMinutes = useMemo(() => {
    if (!today?.check_in_time || today.check_out_time) return 0;
    const checkIn = new Date(today.check_in_time);
    // Lunch break never counts: freeze the timer while the break runs.
    const end =
      settings && isInBreak(now, settings.break_start, settings.break_end)
        ? (breakRangeFor(now, settings.break_start, settings.break_end)?.[0] ?? now)
        : now;
    return workingMinutes(checkIn, end, settings?.break_start, settings?.break_end);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, minuteStamp, settings]);

  const onBreak = useMemo(
    () =>
      Boolean(
        !today?.check_out_time &&
        settings &&
        isInBreak(now, settings.break_start, settings.break_end),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, minuteStamp, settings],
  );
  const breakLabel = useMemo(
    () => formatBreakLabel(settings?.break_start, settings?.break_end),
    [settings],
  );

  // Office closed (weekly off / festival): no absent, no punch.
  const holidaySet = useMemo(() => new Set(holidays.map((h) => h.date)), [holidays]);
  // Day key changes once per day — don't key it on the full `now` object.
  const dayStamp = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const todayKeyStr = useMemo(() => {
    const d = now;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayStamp]);
  const closedKind = useMemo(
    () => dayKind(todayKeyStr, settings?.weekly_off_weekday ?? 0, holidaySet),
    [todayKeyStr, settings, holidaySet],
  );
  const isClosed = closedKind !== "work";
  const closedTitle = useMemo(
    () => holidays.find((h) => h.date === todayKeyStr)?.title ?? "",
    [holidays, todayKeyStr],
  );

  const cutoffLabel = useMemo(() => {
    if (!settings) return "09:15 AM";
    const [h, m] = settings.start_time.split(":").map(Number);
    const d = new Date();
    d.setHours(h, m + settings.late_grace_minutes, 0, 0);
    return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  }, [settings]);

  const indianDate = useMemo(
    () =>
      now.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [minuteStamp],
  );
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

  const handlePunchOut = async () => {
    setBusy(true);
    setError(null);
    const res = await punchOut();
    setBusy(false);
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
          {isClosed ? (
            <>
              <span className="att-pill att-pill-muted">
                <span className="dot" /> Office closed
              </span>
              <p className="att-monitor text-sm t-muted max-w-md text-center">
                {closedKind === "holiday" && closedTitle
                  ? `Today is a holiday (${closedTitle}) — no punch, no absent. Enjoy the day off.`
                  : `Today is the weekly off (${weeklyOffName(settings?.weekly_off_weekday)}) — no punch, no absent.`}
              </p>
            </>
          ) : onLeave ? (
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
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span
                  className={`att-pill ${
                    statusText === "late" ? "att-pill-amber" : "att-pill-accent"
                  }`}
                >
                  <span className="dot" /> {statusText === "late" ? "Late Arrival" : "On Time"}
                </span>
                <span className="att-pill att-pill-accent">
                  <span className="dot" /> Active now
                </span>
                {onBreak ? (
                  <span className="att-pill att-pill-amber">
                    <span className="dot" /> On lunch break
                  </span>
                ) : null}
              </div>
              <div className="flex flex-col items-center gap-1 text-center">
                <p className="att-monitor text-sm t-muted">
                  {onBreak ? "Timer paused at " : "Working for "}
                  <span className="t-text text-base font-extrabold tabular-nums">
                    {formatMinutes(activeMinutes)}
                  </span>
                </p>
                {onBreak && breakLabel ? (
                  <p className="att-monitor text-xs t-faint">
                    Lunch break{` (${breakLabel})`} — punch is disabled till the break ends.
                  </p>
                ) : null}
                {settings?.auto_checkout_time && settings.auto_checkout_time !== "00:00:00" ? (
                  <p className="att-monitor text-xs t-faint flex items-center gap-1.5">
                    <span aria-hidden="true">⏱</span>
                    <span>
                      Auto punch-out at{" "}
                      {new Date(`1970-01-01T${settings.auto_checkout_time}`).toLocaleTimeString(
                        "en-IN",
                        {
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: true,
                        },
                      )}
                    </span>
                  </p>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <span className="att-pill att-pill-muted">
                  <span className="dot" /> Not punched in yet
                </span>
                {onBreak ? (
                  <span className="att-pill att-pill-amber">
                    <span className="dot" /> On lunch break
                  </span>
                ) : null}
              </div>
              <p className="att-monitor text-sm t-muted">
                {onBreak && breakLabel ? (
                  <>Lunch break{` (${breakLabel})`} — punch in after the break ends.</>
                ) : (
                  <>On time before <span className="t-text font-extrabold">{cutoffLabel}</span>. Punch
                  in after that marks you late.</>
                )}
              </p>
            </>
          )}

          <div className={checkedIn ? "att-punch-ring ring-amber" : "att-punch-ring"}>
            <button
              type="button"
              disabled={busy || completed || onLeave || onBreak || isClosed}
              onClick={() => (checkedIn ? handlePunchOut() : handlePunchIn())}
              className={`att-punch-capsule ${checkedIn ? "att-punch-capsule-out" : ""}`}
            >
              <span className="att-punch-cap">
                {onLeave
                  ? "On Leave"
                  : completed
                    ? "Punch Complete"
                    : isClosed
                      ? "Closed"
                      : onBreak
                        ? "On Break"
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
              ✓ Today&apos;s {tasks.length} task{tasks.length === 1 ? "" : "s"} → paste repo link in Daily Tasks, then punch out
            </Link>
          ) : null}
        </div>
      </div>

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