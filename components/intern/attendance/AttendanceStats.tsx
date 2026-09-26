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
    { label: "Total Hours", value: formatMinutes(stats.totalMinutes), sub: "this month", color: "#58a6ff", icon: "M12 7v5l3.5 2M12 3.5a8.5 8.5 0 1 0 8.5 8.5" },
    { label: "On Time", value: String(stats.presentCount), sub: "punched in early", color: "var(--lh-acc-bright)", icon: "m8.5 12.2 2.4 2.4 4.6-5.4M12 3.5a8.5 8.5 0 1 0 8.5 8.5" },
    { label: "Late", value: String(stats.lateCount), sub: "after cut-off", color: "#d29922", icon: "M12 4 2.8 20h18.4L12 4ZM12 10v4.5M12 17.4v.3" },
    { label: "Half Days", value: String(stats.halfDayCount), sub: "short days", color: "#db6d28", icon: "M12 12V3.5A8.5 8.5 0 0 1 20.5 12H12ZM12 3.5a8.5 8.5 0 1 0 8.5 8.5" },
    { label: "Avg Punch In", value: stats.avgIn || "—", sub: monthLabel, color: "#58a6ff", icon: "M6 10a6 6 0 0 1 12 0c0 4 1.5 5 1.5 5h-15S6 14 6 10ZM10 19a2.2 2.2 0 0 0 4 0" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section className="att-glass dt-panel dt-rise">
        <div className="relative p-6 sm:p-7">
          <h2 className="t-text text-base font-extrabold tracking-tight">Attendance Stats</h2>
          <p className="t-faint mt-0.5 text-xs">{monthLabel}</p>
          <div className="mt-5 flex flex-wrap items-start justify-around gap-6">
            <StatRing
              pct={attendanceRate}
              color="var(--lh-acc-bright)"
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
        {tiles.map((t, i) => (
          <div key={t.label} className="dt-stat dt-rise" style={{ animationDelay: `${Math.min(i * 70, 280)}ms` }}>
            <span
              className="dt-stat-ico"
              aria-hidden="true"
              style={{ color: t.color, background: `color-mix(in srgb, ${t.color} 14%, transparent)`, boxShadow: `0 0 16px -4px color-mix(in srgb, ${t.color} 55%, transparent)` }}
            >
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
                <path d={t.icon} />
              </svg>
            </span>
            <span className="relative min-w-0">
              <span className="block truncate text-lg font-extrabold tracking-tight tabular-nums" style={{ color: t.color }}>
                {t.value}
              </span>
              <span className="dt-stat-label block">{t.label}</span>
              <span className="t-faint mt-0.5 block text-[11px]">{t.sub}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
