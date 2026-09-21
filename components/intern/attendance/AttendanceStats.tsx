"use client";

import { StatRing } from "@/components/attendance/StatRing";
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
  const loggedDays = Math.max(1, stats.presentCount + stats.lateCount + stats.halfDayCount);
  const lateRate = Math.round((stats.lateCount / loggedDays) * 100);
  const leaveRate = totalWorkingDays ? Math.round((Math.min(leaveDays, totalWorkingDays) / totalWorkingDays) * 100) : 0;

  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const tiles = [
    { label: "Total Hours", value: formatMinutes(stats.totalMinutes), sub: "this month", color: "#58a6ff" },
    { label: "On Time", value: String(stats.presentCount), sub: "punched in early", color: "#3fb950" },
    { label: "Late", value: String(stats.lateCount), sub: "after cut-off", color: "#d29922" },
    { label: "Half Days", value: String(stats.halfDayCount), sub: "short days", color: "#db6d28" },
    { label: "Avg Punch In", value: stats.avgIn || "—", sub: monthLabel, color: "#58a6ff" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section className="att-glass">
        <div className="relative p-6 sm:p-7">
          <h2 className="t-text text-base font-extrabold tracking-tight">Attendance Stats</h2>
          <p className="t-faint mt-0.5 text-xs">{monthLabel}</p>
          <div className="mt-5 flex flex-wrap items-start justify-around gap-6">
            <StatRing
              pct={attendanceRate}
              color="#3fb950"
              label="Attendance"
              sub={`${presentCount} days logged`}
            />
            <StatRing
              pct={lateRate}
              color="#d29922"
              label="Late"
              sub={`${stats.lateCount} late days`}
            />
            <StatRing
              pct={leaveRate}
              color="#f85149"
              label="On Leave"
              sub={`${leaveDays} leave days`}
            />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <div key={t.label} className="att-tile p-4">
            <p className="truncate text-2xl font-extrabold tracking-tight tabular-nums" style={{ color: t.color }}>
              {t.value}
            </p>
            <p className="t-text mt-2 text-xs font-bold">{t.label}</p>
            <p className="t-faint mt-0.5 text-[11px]">{t.sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
