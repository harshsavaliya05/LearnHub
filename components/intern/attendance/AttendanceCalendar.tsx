"use client";

import { useMemo, useState } from "react";

import { formatMinutes, formatTime } from "@/lib/supabase/attendance-utils";
import type { AttendanceLog, LeaveRequest } from "@/lib/supabase/attendance";

type MonthData = {
  logs: Record<string, AttendanceLog>;
  leaves: LeaveRequest[];
  stats: { presentCount: number; lateCount: number; halfDayCount: number; totalMinutes: number; avgIn: string | null };
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dayStatus(dateKey: string, logs: Record<string, AttendanceLog>, leaveKeys: Set<string>): string {
  if (logs[dateKey]) return logs[dateKey].status;
  if (leaveKeys.has(dateKey)) return "leave";
  return "none";
}

export function AttendanceCalendar({
  monthData,
  year,
  month,
}: {
  monthData: MonthData;
  year: number;
  month: number;
}) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);

  const cur = new Date(year, month - 1 + monthOffset, 1);
  const curYear = cur.getFullYear();
  const curMonth = cur.getMonth() + 1;

  const cells = useMemo(() => {
    const start = new Date(curYear, curMonth - 1, 1);
    const daysInMonth = new Date(curYear, curMonth, 0).getDate();
    const lead = start.getDay();
    const arr: Array<{ day: number; dateKey: string; outside: boolean }> = [];
    for (let i = 0; i < lead; i++) {
      const d = new Date(curYear, curMonth - 1, i - lead + 1);
      arr.push({ day: d.getDate(), dateKey: dateKey(d), outside: true });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      arr.push({
        day: d,
        dateKey: `${curYear}-${String(curMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
        outside: false,
      });
    }
    const total = Math.ceil(arr.length / 7) * 7;
    for (let i = arr.length; i < total; i++) {
      const d = new Date(curYear, curMonth, i - arr.length + 1);
      arr.push({ day: d.getDate(), dateKey: dateKey(d), outside: true });
    }
    return arr;
  }, [curYear, curMonth]);

  const leaveKeys = useMemo(() => {
    const s = new Set<string>();
    for (const l of monthData.leaves) {
      if (l.status !== "approved") continue;
      const cursor = new Date(`${l.start_date}T00:00:00`);
      const end = new Date(`${l.end_date}T00:00:00`);
      while (cursor <= end) {
        s.add(cursor.toISOString().slice(0, 10));
        cursor.setDate(cursor.getDate() + 1);
      }
    }
    return s;
  }, [monthData.leaves]);

  const dotColor = (status: string): string => {
    switch (status) {
      case "present":
        return "dot-green";
      case "late":
        return "dot-amber";
      case "half_day":
        return "dot-orange";
      case "leave":
        return "dot-red";
      default:
        return "dot-muted";
    }
  };

  const selectedLog = selected ? monthData.logs[selected] : null;
  const selectedLeave = selected
    ? monthData.leaves.find(
        (l) => l.status === "approved" && l.start_date <= selected && l.end_date >= selected,
      )
    : null;

  const todayKeyStr = dateKey(new Date());

  return (
    <div className="flex flex-col gap-6">
      <div className="att-tile flex flex-wrap items-center justify-between gap-3 p-3 px-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-1">
          <LegendDot className="dot-green" label="Present" />
          <LegendDot className="dot-amber" label="Late" />
          <LegendDot className="dot-orange" label="Half-day" />
          <LegendDot className="dot-red" label="Leave" />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMonthOffset((o) => o - 1)}
            className="att-pill-btn"
            style={{ width: 40, padding: 0, flex: "0 0 auto" }}
            aria-label="Previous month"
          >
            ←
          </button>
          <span className="t-text min-w-[150px] text-center text-sm font-bold tabular-nums">
            {cur.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
          </span>
          <button
            type="button"
            onClick={() => setMonthOffset((o) => o + 1)}
            className="att-pill-btn"
            style={{ width: 40, padding: 0, flex: "0 0 auto" }}
            aria-label="Next month"
          >
            →
          </button>
        </div>
      </div>

      <section className="att-glass">
        <div className="relative p-4 sm:p-6">
          <div className="grid grid-cols-7 gap-1.5">
            {DAY_NAMES.map((d) => (
              <div key={d} className="att-monitor t-faint pb-1 text-center text-[11px] font-bold uppercase">
                {d}
              </div>
            ))}
            {cells.map((cell, i) => {
              const status = dayStatus(cell.dateKey, monthData.logs, leaveKeys);
              const dow = new Date(`${cell.dateKey}T00:00:00`).getDay();
              const isWeekend = dow === 0 || dow === 6;
              const isToday = cell.dateKey === todayKeyStr;
              const isSelected = cell.dateKey === selected;
              const hasRecord =
                !cell.outside &&
                (status === "present" ||
                  status === "late" ||
                  status === "half_day" ||
                  status === "leave");
              const tint = !cell.outside
                ? status === "present"
                  ? "cell-present"
                  : status === "late"
                    ? "cell-late"
                    : status === "half_day"
                      ? "cell-half"
                      : status === "leave"
                        ? "cell-leave"
                        : ""
                : "";
              if (cell.outside) {
                return (
                  <span key={i} className="att-cal-cell outside" aria-hidden="true">
                    <span className="day-num">{cell.day}</span>
                  </span>
                );
              }
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelected(cell.dateKey)}
                  className={`att-cal-cell ${tint} ${isWeekend && !hasRecord ? "weekend" : ""} ${
                    isToday ? "is-today" : ""
                  } ${isSelected ? "is-selected" : ""}`}
                >
                  <span className="day-num">{cell.day}</span>
                  {hasRecord ? <span className={`day-dot ${dotColor(status)}`} /> : null}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <MiniStat label="On Time" value={String(monthData.stats.presentCount)} color="text-[#3fb950]" />
        <MiniStat label="Late" value={String(monthData.stats.lateCount)} color="text-[#d29922]" />
        <MiniStat label="Half Days" value={String(monthData.stats.halfDayCount)} color="text-[#db6d28]" />
      </div>

      {selected ? (
        <Dialog
          dateKey={selected}
          log={selectedLog}
          leave={selectedLeave}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </div>
  );
}

function MiniStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="att-tile p-5">
      <p className={`text-3xl font-extrabold tracking-tight tabular-nums ${color}`}>{value}</p>
      <p className="t-muted mt-1 text-xs font-bold">{label}</p>
    </div>
  );
}

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] font-bold t-muted">
      <span className={`day-dot legend-dot ${className}`} />
      {label}
    </span>
  );
}

function Dialog({
  dateKey,
  log,
  leave,
  onClose,
}: {
  dateKey: string;
  log?: AttendanceLog | null;
  leave?: LeaveRequest | null;
  onClose: () => void;
}) {
  const d = new Date(`${dateKey}T00:00:00`);
  return (
    <div role="dialog" aria-modal="true" aria-label={`Day ${dateKey}`} className="admin-dialog admin-dialog-backdrop" onClick={onClose}>
      <div className="admin-dialog-shell" onClick={(e) => e.stopPropagation()}>
        <div className="admin-dialog-body">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="admin-dialog-kicker">Day detail</p>
              <h2 className="admin-dialog-title">
                {d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              </h2>
              <p className="admin-dialog-subtitle">
                {log ? `Status: ${statusLabel(log.status)}` : leave ? `Status: ${statusLabel("leave")} (approved leave)` : "No record — absent or weekend."}
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close dialog" className="admin-dialog-close">×</button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Field label="Check In" value={formatTime(log?.check_in_time)} />
            <Field label="Check Out" value={formatTime(log?.check_out_time)} />
            <Field label="Hours" value={log ? formatMinutes(log.total_minutes ?? 0) : "—"} />
          </div>

          {log?.work_notes ? (
            <div className="admin-dialog-field">
              Work notes
              <p className="mt-1 rounded-xl border border-[rgba(255,255,255,0.16)] bg-[rgba(13,17,23,0.35)] p-3 text-sm leading-6 t-body">
                {log.work_notes}
              </p>
            </div>
          ) : null}

          {leave ? (
            <div className="admin-dialog-field">
              Leave reason
              <p className="mt-1 rounded-xl border border-[rgba(248,81,73,0.35)] bg-[rgba(248,81,73,0.12)] p-3 text-sm leading-6 t-body">
                {leave.reason}
              </p>
            </div>
          ) : null}

          <div className="admin-dialog-actions">
            <button type="button" onClick={onClose} className="btn-primer-secondary flex-1">
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[rgba(255,255,255,0.16)] bg-[rgba(255,255,255,0.05)] p-3">
      <p className="t-faint text-[10px] font-bold uppercase tracking-wider">{label}</p>
      <p className="t-text mt-0.5 text-sm font-bold tabular-nums">{value}</p>
    </div>
  );
}

function statusLabel(status: string): string {
  switch (status) {
    case "present":
      return "On Time ✅";
    case "late":
      return "Late ⏰";
    case "half_day":
      return "Half Day 🌗";
    case "leave":
      return "On Leave 🏖️";
    case "absent":
      return "Absent ❌";
    default:
      return status;
  }
}

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}