"use client";

import { formatMinutes } from "@/lib/supabase/attendance-utils";
import type { AttendanceLog, LeaveRequest } from "@/lib/supabase/attendance";

type MonthData = {
  logs: Record<string, AttendanceLog>;
  leaves: LeaveRequest[];
  stats: { presentCount: number; lateCount: number; halfDayCount: number; totalMinutes: number; avgIn: string | null };
};

export function AttendanceStats({
  monthData,
  year,
  month,
}: {
  monthData: MonthData;
  year: number;
  month: number;
}) {
  const { logs, stats, leaves } = monthData;

  const totalWorkingDays = new Date(year, month, 0).getDate();
  const leaveDays = leaves
    .filter((l) => l.status === "approved")
    .reduce((sum, l) => {
      const start = new Date(`${l.start_date}T00:00:00`);
      const end = new Date(`${l.end_date}T00:00:00`);
      let count = 0;
      const cursor = new Date(start);
      while (cursor <= end) {
        const y = cursor.getFullYear();
        const m = cursor.getMonth();
        const d = cursor.getDate();
        const dow = new Date(y, m, d).getDay();
        if (dow !== 0 && dow !== 6) count++;
        cursor.setDate(cursor.getDate() + 1);
      }
      return sum + count;
    }, 0);

  const presentCount = Object.values(logs).filter((l) =>
    ["present", "late", "half_day"].includes(l.status),
  ).length;

  const attendanceRate = totalWorkingDays
    ? Math.round((Math.min(presentCount + leaveDays, totalWorkingDays) / totalWorkingDays) * 100)
    : 0;

  const cards = [
    {
      label: "Attendance",
      value: `${attendanceRate}%`,
      sub: `${presentCount} days logged`,
      el: "text-[#3fb950]",
    },
    {
      label: "Total Hours",
      value: formatMinutes(stats.totalMinutes),
      sub: "this month",
      el: "text-[#58a6ff]",
    },
    {
      label: "On Time",
      value: String(stats.presentCount),
      sub: "before 09:15",
      el: "text-[#3fb950]",
    },
    {
      label: "Late",
      value: String(stats.lateCount),
      sub: "after 09:15",
      el: "text-[#d29922]",
    },
    {
      label: "Avg Punch In",
      value: stats.avgIn || "—",
      sub: `${year} · ${String(month).padStart(2, "0")}`,
      el: "text-[#58a6ff]",
    },
  ];

  return (
    <section className="att-glass">
      <div className="relative p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="admin-dialog-kicker">This month</p>
            <h2 className="t-text text-xl font-extrabold tracking-tight">My Stats</h2>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {cards.map((c) => (
            <div key={c.label} className="att-tile p-4">
              <p className={`att-stat-num text-2xl font-extrabold tracking-tight tabular-nums ${c.el}`}>
                {c.value}
              </p>
              <p className="t-text mt-2 text-xs font-bold">{c.label}</p>
              <p className="t-faint mt-0.5 text-[11px]">{c.sub}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}