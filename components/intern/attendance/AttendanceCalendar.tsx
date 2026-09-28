"use client";

import { useMemo, useState } from "react";

import { dateKey, dayKind, formatMinutes, formatTime, weekdayOf } from "@/lib/supabase/attendance-utils";
import { DialogPortal } from "@/components/portal";
import type { AttendanceLog, Holiday, LeaveRequest } from "@/lib/supabase/attendance";

type MonthData = {
  logs: Record<string, AttendanceLog>;
  leaves: LeaveRequest[];
  holidays: Holiday[];
  weeklyOff: number;
  stats: { presentCount: number; lateCount: number; halfDayCount: number; totalMinutes: number; avgIn: string | null };
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const STATUS_WORD: Record<string, { word: string; cls: string }> = {
  present: { word: "Present", cls: "mx-present" },
  late: { word: "Late", cls: "mx-late" },
  half_day: { word: "Half", cls: "mx-half" },
  leave: { word: "Leave", cls: "mx-leave" },
  holiday: { word: "Holiday", cls: "mx-holiday" },
  none: { word: "Absent", cls: "mx-absent" },
};

function dayStatus(
  dateKey: string,
  logs: Record<string, AttendanceLog>,
  leaveKeys: Set<string>,
  holidayKeys: Set<string>,
  weeklyOff: number,
): string {
  if (logs[dateKey]) return logs[dateKey].status;
  if (leaveKeys.has(dateKey)) return "leave";
  if (dayKind(dateKey, weeklyOff, holidayKeys) !== "work") return "holiday";
  return "none";
}

function hoursFor(log: AttendanceLog | undefined): string {
  if (!log) return "–";
  const mins = log.total_minutes ?? 0;
  if (mins <= 0) return "–";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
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
    const keys: string[] = [];
    for (const l of monthData.leaves) {
      if (l.status !== "approved") continue;
      const cursor = new Date(`${l.start_date}T00:00:00`);
      const end = new Date(`${l.end_date}T00:00:00`);
      for (let guard = 0; cursor <= end && guard < 366; guard++) {
        keys.push(dateKey(cursor));
        cursor.setDate(cursor.getDate() + 1);
      }
    }
    return new Set(keys);
  }, [monthData.leaves]);

  const holidayKeys = useMemo(
    () => new Set((monthData.holidays ?? []).map((h) => h.date)),
    [monthData.holidays],
  );
  const weeklyOff = monthData.weeklyOff ?? 0;
  const holidayTitle = useMemo(
    () => new Map((monthData.holidays ?? []).map((h) => [h.date, h.title] as const)),
    [monthData.holidays],
  );

  const selectedLog = selected ? monthData.logs[selected] : null;
  const selectedLeave = selected
    ? monthData.leaves.find(
        (l) => l.status === "approved" && l.start_date <= selected && l.end_date >= selected,
      )
    : null;

  const todayKeyStr = dateKey(new Date());

  return (
    <div className="flex flex-col gap-6">
      <section className="att-glass overflow-hidden">
        <div className="relative">
          <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.10)] px-4 py-3 sm:px-5">
            <h2 className="t-text text-base font-extrabold tracking-tight">Calendar</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMonthOffset((o) => o - 1)}
                className="att-pill-btn"
                style={{ width: 34, height: 32, padding: 0 }}
                aria-label="Previous month"
              >
                ‹
              </button>
              {monthOffset === 0 ? (
                <span className="att-pill att-pill-accent">Today</span>
              ) : (
                <button
                  type="button"
                  onClick={() => setMonthOffset(0)}
                  className="att-pill-btn"
                  style={{ height: 32 }}
                >
                  Today
                </button>
              )}
              <button
                type="button"
                onClick={() => setMonthOffset((o) => o + 1)}
                className="att-pill-btn"
                style={{ width: 34, height: 32, padding: 0 }}
                aria-label="Next month"
              >
                ›
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <p className="t-muted mb-3 text-center text-sm font-bold tabular-nums">
              {cur.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
            </p>
            <div className="grid grid-cols-7 gap-1.5">
              {DAY_NAMES.map((d) => (
                <div key={d} className="att-monitor t-faint pb-1 text-center text-[11px] font-bold uppercase">
                  {d}
                </div>
              ))}
              {cells.map((cell, i) => {
                const status = dayStatus(cell.dateKey, monthData.logs, leaveKeys, holidayKeys, weeklyOff);
                const meta = STATUS_WORD[status] ?? STATUS_WORD.none;
                const log = monthData.logs[cell.dateKey];
                const dow = weekdayOf(cell.dateKey);
                const isWeekend = dow === 0 || dow === 6;
                const isToday = cell.dateKey === todayKeyStr;
                const isSelected = cell.dateKey === selected;
                if (cell.outside) {
                  return (
                    <span key={i} className="att-cal-cell outside" aria-hidden="true">
                      <span className="day-num">{cell.day}</span>
                    </span>
                  );
                }
                const tint =
                  status === "present"
                    ? "cell-present"
                    : status === "late"
                      ? "cell-late"
                      : status === "half_day"
                        ? "cell-half"
                        : status === "leave"
                          ? "cell-leave"
                          : status === "holiday"
                            ? "cell-holiday"
                            : "";
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelected(cell.dateKey)}
                    title={`${cell.dateKey} · ${meta.word}`}
                    className={`att-cal-cell ${tint} ${isWeekend && status === "none" ? "weekend" : ""} ${
                      isToday ? "is-today" : ""
                    } ${isSelected ? "is-selected" : ""}`}
                  >
                    <span className="day-num">{cell.day}</span>
                    <span className={`mx-word ${meta.cls}`}>{meta.word}</span>
                    <span className="mx-hours">{hoursFor(log)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <LegendSquare dot="dot-accent" label="Present" />
        <LegendSquare dot="dot-amber" label="Late" />
        <LegendSquare dot="dot-orange" label="Half Day" />
        <LegendSquare dot="dot-red" label="Leave" />
        <LegendSquare dot="dot-muted" label="Absent" />
        <LegendSquare dot="dot-blue" label="Holiday / Off" />
      </div>

      {selected ? (
        <Dialog
          dateKey={selected}
          log={selectedLog}
          leave={selectedLeave}
          holidayTitle={holidayTitle.get(selected) ?? null}
          isOff={dayKind(selected, weeklyOff, holidayKeys) !== "work"}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </div>
  );
}

function LegendSquare({ dot, label }: { dot: string; label: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-[rgba(255,255,255,0.12)] bg-[rgba(255,255,255,0.04)] px-4 py-3">
      <span className={`day-dot ${dot}`} style={{ width: 10, height: 10 }} />
      <span className="t-muted text-xs font-semibold">{label}</span>
    </div>
  );
}

function Dialog({
  dateKey,
  log,
  leave,
  holidayTitle,
  isOff,
  onClose,
}: {
  dateKey: string;
  log?: AttendanceLog | null;
  leave?: LeaveRequest | null;
  holidayTitle?: string | null;
  isOff?: boolean;
  onClose: () => void;
}) {
  const d = new Date(`${dateKey}T00:00:00`);
  return (
    <DialogPortal>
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
                {log
                  ? `Status: ${statusLabel(log.status)}`
                  : leave
                    ? `Status: ${statusLabel("leave")} (approved leave)`
                    : isOff
                      ? `Office closed${holidayTitle ? ` — ${holidayTitle}` : " (weekly off)"}. No punch, no absent.`
                      : "No record — absent."}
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
    </DialogPortal>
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
      return "On Time";
    case "late":
      return "Late";
    case "half_day":
      return "Half Day";
    case "leave":
      return "On Leave";
    case "absent":
      return "Absent";
    default:
      return status;
  }
}
