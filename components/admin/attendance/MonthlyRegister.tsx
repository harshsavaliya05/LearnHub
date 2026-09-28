"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";

import { dateKey, dayKind, formatTime, weekdayOf } from "@/lib/supabase/attendance-utils";
import { PremiumSelect } from "@/components/portal/PremiumSelect";
import type { AttendanceLog, AttendanceSettings, Holiday, InternMember, LeaveRequest } from "@/lib/supabase/attendance";

type RegisterProps = {
  interns: InternMember[];
  logs: AttendanceLog[];
  leaves: LeaveRequest[];
  settings: AttendanceSettings | null;
  holidays: Holiday[];
  weeklyOff: number;
  year: number;
  month: number;
};

const DOW = ["S", "M", "T", "W", "T", "F", "S"];

const STATUS_WORD: Record<string, { word: string; cls: string }> = {
  present: { word: "Present", cls: "mx-present" },
  late: { word: "Late", cls: "mx-late" },
  half_day: { word: "Half", cls: "mx-half" },
  leave: { word: "Leave", cls: "mx-leave" },
  holiday: { word: "Holiday", cls: "mx-holiday" },
  none: { word: "Absent", cls: "mx-absent" },
};

function initials(name: string | null, email: string): string {
  if (name) {
    return name
      .split(" ")
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }
  return email.slice(0, 2).toUpperCase();
}

export function MonthlyRegister({ interns, logs, leaves, settings, holidays, weeklyOff, year, month }: RegisterProps) {
  void settings;
  const [selectedIntern, setSelectedIntern] = useState<string>("all");

  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  const isCurrent = year === curYear && month === curMonth;

  const prev = month === 1 ? { y: year - 1, m: 12 } : { y: year, m: month - 1 };
  const next = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };

  const daysInMonth = new Date(year, month, 0).getDate();

  const leaveKeysByUser = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const l of leaves) {
      if (l.status !== "approved") continue;
      const cursor = new Date(`${l.start_date}T00:00:00`);
      const end = new Date(`${l.end_date}T00:00:00`);
      while (cursor <= end) {
        const key = dateKey(cursor);
        if (!map.has(l.user_id)) map.set(l.user_id, new Set());
        map.get(l.user_id)!.add(key);
        cursor.setDate(cursor.getDate() + 1);
      }
    }
    return map;
  }, [leaves]);

  const logByUserDate = useMemo(() => {
    const map = new Map<string, Map<string, AttendanceLog>>();
    for (const log of logs) {
      if (!map.has(log.user_id)) map.set(log.user_id, new Map());
      map.get(log.user_id)!.set(log.date, log);
    }
    return map;
  }, [logs]);

  const visibleInterns = useMemo(
    () => (selectedIntern === "all" ? interns : interns.filter((i) => i.id === selectedIntern)),
    [interns, selectedIntern],
  );

  const holidayKeys = useMemo(
    () => new Set((holidays ?? []).map((h) => h.date)),
    [holidays],
  );

  const statusFor = useCallback(
    (internId: string, date: string): string => {
      const log = logByUserDate.get(internId)?.get(date);
      if (log) return log.status;
      if (leaveKeysByUser.get(internId)?.has(date)) return "leave";
      if (dayKind(date, weeklyOff, holidayKeys) !== "work") return "holiday";
      return "none";
    },
    [logByUserDate, leaveKeysByUser, holidayKeys, weeklyOff],
  );

  const hoursFor = (internId: string, date: string): string => {
    const log = logByUserDate.get(internId)?.get(date);
    if (!log) return "–";
    const mins = log.total_minutes ?? 0;
    if (mins <= 0) return "–";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}m`;
    return m === 0 ? `${h}h` : `${h}h ${m}m`;
  };

  const csv = useMemo(() => {
    const rows: string[][] = [];
    rows.push(["Intern", "Email", ...Array.from({ length: daysInMonth }, (_, i) => `${i + 1}`)]);
    for (const intern of interns) {
      const cells: string[] = [];
      for (let d = 1; d <= daysInMonth; d++) {
        const date = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const status = statusFor(intern.id, date);
        cells.push(statusToWord(status));
      }
      rows.push([intern.full_name || "", intern.email, ...cells]);
    }
    return rows.map((r) => r.map(escapeCsv).join(",")).join("\n");
  }, [interns, daysInMonth, year, month, statusFor]);

  const downloadCsv = () => {
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${year}-${String(month).padStart(2, "0")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="t-kicker text-xs font-semibold tracking-[0.14em] uppercase">HR workspace</p>
          <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">Monthly Register</h1>
          <p className="t-muted mt-1 text-sm">
            {monthLabel} · {interns.length} interns
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PremiumSelect
            label="Filter by intern"
            value={selectedIntern}
            onChange={setSelectedIntern}
            className="!w-auto min-w-40"
            options={[
              { value: "all", label: "All interns" },
              ...interns.map((i) => ({ value: i.id, label: i.full_name || i.email })),
            ]}
          />
          <button type="button" onClick={downloadCsv} className="btn-primer-primary btn-auto px-4">
            Export CSV
          </button>
        </div>
      </div>

      <section className="att-glass overflow-hidden">
        <div className="relative">
          <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.10)] px-4 py-3 sm:px-5">
            <h2 className="t-text text-base font-extrabold tracking-tight">Calendar</h2>
            <div className="flex items-center gap-2">
              <Link
                href={`/admin/attendance/register?y=${prev.y}&m=${prev.m}`}
                prefetch
                aria-label="Previous month"
                className="att-pill-btn"
                style={{ width: 34, height: 32, padding: 0 }}
              >
                ‹
              </Link>
              {isCurrent ? (
                <span className="att-pill att-pill-accent">Today</span>
              ) : (
                <Link href="/admin/attendance/register" prefetch className="att-pill-btn" style={{ height: 32 }}>
                  Today
                </Link>
              )}
              {isCurrent ? (
                <span
                  aria-hidden="true"
                  className="att-pill-btn opacity-40"
                  style={{ width: 34, height: 32, padding: 0 }}
                >
                  ›
                </span>
              ) : (
                <Link
                  href={`/admin/attendance/register?y=${next.y}&m=${next.m}`}
                  prefetch
                  aria-label="Next month"
                  className="att-pill-btn"
                  style={{ width: 34, height: 32, padding: 0 }}
                >
                  ›
                </Link>
              )}
            </div>
          </div>

          <div className="overflow-auto">
            <div className="min-w-[900px]">
              <div className="flex border-b border-[rgba(255,255,255,0.10)] bg-[rgba(0,0,0,0.22)]">
                <div className="t-muted w-48 shrink-0 px-4 py-3 text-xs font-bold tracking-wider uppercase">
                  Employee
                </div>
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const dow = weekdayOf(`${year}-${String(month).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`);
                  const isWeekend = dow === weeklyOff;
                  return (
                    <div key={i} className={`mx-head ${isWeekend ? "mx-dim" : ""}`}>
                      <span className="mx-dow">{DOW[dow]}</span>
                      <span className="mx-date">{i + 1}</span>
                    </div>
                  );
                })}
              </div>

              {visibleInterns.length === 0 ? (
                <p className="t-faint p-6 text-center text-sm">No interns yet.</p>
              ) : (
                visibleInterns.map((intern, ri) => (
                  <div
                    key={intern.id}
                    className={`flex ${
                      ri > 0 ? "border-t border-[rgba(255,255,255,0.07)]" : ""
                    } hover:bg-[rgba(255,255,255,0.03)]`}
                  >
                    <div className="flex w-48 shrink-0 items-center gap-2.5 px-4 py-2.5">
                      <span className="t-active t-accent flex h-8 w-8 shrink-0 items-center justify-center rounded-full avatar-3d text-[11px] font-extrabold">
                        {initials(intern.full_name ?? null, intern.email)}
                      </span>
                      <div className="min-w-0">
                        <p className="t-text truncate text-[13px] font-bold">
                          {intern.full_name || "—"}
                        </p>
                        <p className="t-faint truncate text-[11px]">{intern.email}</p>
                      </div>
                    </div>
                    {Array.from({ length: daysInMonth }, (_, di) => {
                      const d = di + 1;
                      const date = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                      const s = statusFor(intern.id, date);
                      const meta = STATUS_WORD[s] ?? STATUS_WORD.none;
                      const log = logByUserDate.get(intern.id)?.get(date);
                      const dow = weekdayOf(date);
                      const isWeekend = dow === weeklyOff && s === "none";
                      return (
                        <div
                          key={di}
                          className={`mx-cell ${isWeekend && s === "none" ? "mx-dim" : ""}`}
                          title={
                            log
                              ? `${date}\n${formatTime(log.check_in_time)} → ${formatTime(
                                  log.check_out_time,
                                )} · ${hoursFor(intern.id, date)}`
                              : `${date} · ${statusToWord(s)}`
                          }
                        >
                          <span className={`mx-word ${meta.cls}`}>{meta.word}</span>
                          <span className="mx-hours">{hoursFor(intern.id, date)}</span>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <LegendSquare dot="dot-green" label="Present" />
        <LegendSquare dot="dot-amber" label="Late" />
        <LegendSquare dot="dot-orange" label="Half Day" />
        <LegendSquare dot="dot-red" label="Leave" />
        <LegendSquare dot="dot-muted" label="Absent" />
        <LegendSquare dot="dot-blue" label="Holiday / Off" />
      </div>
    </div>
  );
}

function escapeCsv(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

function statusToWord(s: string): string {
  switch (s) {
    case "present":
      return "Present";
    case "late":
      return "Late";
    case "half_day":
      return "Half Day";
    case "leave":
      return "Leave";
    case "holiday":
      return "Holiday";
    default:
      return "Absent";
  }
}

function LegendSquare({ dot, label }: { dot: string; label: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-[rgba(255,255,255,0.12)] bg-[rgba(255,255,255,0.04)] px-4 py-3">
      <span className={`day-dot ${dot}`} style={{ width: 10, height: 10 }} />
      <span className="t-muted text-xs font-semibold">{label}</span>
    </div>
  );
}
