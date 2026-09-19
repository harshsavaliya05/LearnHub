"use client";

import { useMemo, useState } from "react";

import { formatTime } from "@/lib/supabase/attendance-utils";
import type { AttendanceLog, AttendanceSettings, InternMember, LeaveRequest } from "@/lib/supabase/attendance";

type RegisterProps = {
  interns: InternMember[];
  logs: AttendanceLog[];
  leaves: LeaveRequest[];
  settings: AttendanceSettings | null;
  year: number;
  month: number;
};

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const STATUS_ORDER: Record<string, number> = {
  present: 0,
  late: 1,
  half_day: 2,
  leave: 3,
  absent: 4,
  none: 5,
};

export function MonthlyRegister({ interns, logs, leaves, settings, year, month }: RegisterProps) {
  const [selectedIntern, setSelectedIntern] = useState<string>("all");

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

  const statusFor = (internId: string, date: string): string => {
    const log = logByUserDate.get(internId)?.get(date);
    if (log) return log.status;
    if (leaveKeysByUser.get(internId)?.has(date)) return "leave";
    return "none";
  };

  const dotFor = (status: string): string => {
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
  }, [interns, daysInMonth, year, month, logByUserDate, leaveKeysByUser]);

  const downloadCsv = () => {
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${year}-${String(month).padStart(2, "0")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="t-green text-xs font-semibold tracking-[0.14em] uppercase">HR workspace</p>
          <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">Monthly Register</h1>
          <p className="t-muted mt-1 text-sm">
            {new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
              month: "long",
              year: "numeric",
            })}{" "}
            · {interns.length} interns
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedIntern}
            onChange={(e) => setSelectedIntern(e.target.value)}
            className="primer-input"
            style={{ width: "auto", minWidth: 180 }}
          >
            <option value="all">All interns</option>
            {interns.map((i) => (
              <option key={i.id} value={i.id}>
                {i.full_name || i.email}
              </option>
            ))}
          </select>
          <button type="button" onClick={downloadCsv} className="btn-primer-primary w-auto px-4">
            ⬇ Export CSV
          </button>
        </div>
      </div>

      <div className="att-glass overflow-hidden">
        <div className="relative max-h-[80vh] overflow-auto">
          <div className="min-w-[760px]">
            <div className="flex border-b border-[rgba(255,255,255,0.10)] bg-[rgba(0,0,0,0.22)]">
              <div className="w-52 shrink-0 px-4 py-3 text-xs font-bold uppercase tracking-wider t-muted">
                Intern
              </div>
              {Array.from({ length: daysInMonth }, (_, i) => {
                const dow = new Date(year, month - 1, i + 1).getDay();
                const isWeekend = dow === 0 || dow === 6;
                return (
                  <div
                    key={i}
                    className={`w-9 shrink-0 text-center text-[10px] font-bold uppercase ${
                      isWeekend ? "t-faint" : "t-muted"
                    }`}
                    style={{ lineHeight: "40px" }}
                  >
                    {i + 1}
                  </div>
                );
              })}
              <div className="w-16 shrink-0 px-2 py-3 text-[10px] font-bold uppercase tracking-wider t-muted">
                Avg
              </div>
            </div>

            {visibleInterns.length === 0 ? (
              <p className="t-faint p-6 text-center text-sm">No interns yet.</p>
            ) : (
              visibleInterns.map((intern, ri) => {
                let statuses: string[] = [];
                for (let d = 1; d <= daysInMonth; d++) {
                  const date = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                  statuses.push(statusFor(intern.id, date));
                }
                const attendable = statuses.filter((s) => s !== "none");
                const avg =
                  attendable.length > 0
                    ? statuses.filter((s) => STATUS_ORDER[s] <= STATUS_ORDER.half_day).length /
                      attendable.length
                    : null;

                return (
                  <div
                    key={intern.id}
                    className={`flex ${
                      ri > 0 ? "border-t border-[rgba(255,255,255,0.07)]" : ""
                    } hover:bg-[rgba(255,255,255,0.03)]`}
                  >
                    <div className="w-52 shrink-0 truncate px-4 py-3">
                      <p className="t-text truncate text-sm font-bold">
                        {intern.full_name || "—"}
                      </p>
                      <p className="t-faint truncate text-[11px]">{intern.email}</p>
                    </div>
                    {statuses.map((s, di) => {
                      const date = `${year}-${String(month).padStart(2, "0")}-${String(di + 1).padStart(2, "0")}`;
                      const log = logByUserDate.get(intern.id)?.get(date);
                      const dow = new Date(year, month - 1, di + 1).getDay();
                      const isWeekend = dow === 0 || dow === 6;
                      return (
                        <div
                          key={di}
                          className="flex w-9 shrink-0 flex-col items-center justify-center py-3"
                          title={
                            log
                              ? `${date}\n${formatTime(log.check_in_time)} → ${formatTime(
                                  log.check_out_time,
                                )} · ${Math.round((log.total_minutes ?? 0) / 60)}h`
                              : s === "none"
                                ? isWeekend
                                  ? `${date} · Weekend`
                                  : `${date} · Absent`
                                : date
                          }
                        >
                          <span
                            className={`day-dot ${dotFor(s)} ${isWeekend && s === "none" ? "opacity-30" : ""}`}
                            style={{ width: 10, height: 10 }}
                          />
                        </div>
                      );
                    })}
                    <div className="flex w-16 shrink-0 items-center justify-center px-2">
                      <span className="t-text text-sm font-bold tabular-nums">
                        {avg === null ? "—" : `${Math.round(avg * 100)}%`}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <LegendSquare dot="dot-green" label="On Time (≤ cutoff)" />
        <LegendSquare dot="dot-amber" label="Late" />
        <LegendSquare dot="dot-orange" label="Half Day" />
        <LegendSquare dot="dot-red" label="Approved Leave" />
        <LegendSquare dot="dot-muted" label="Absent" />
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