import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { ApprovalIsland } from "@/components/admin/dashboard/ApprovalIsland";
import { ExportButton } from "@/components/admin/dashboard/ExportButton";
import { RosterIsland, type RosterRow } from "@/components/admin/dashboard/RosterIsland";
import {
  getAdminDaySummary,
  getAdminLiveBoard,
  getHolidays,
  getPendingLeaves,
  getPendingRegularizations,
  type AttendanceLog,
} from "@/lib/supabase/attendance";
import { dayKind, formatMinutes, formatTime } from "@/lib/supabase/attendance-utils";
import { getTodayKey, listDailyTasksByDate } from "@/lib/supabase/daily_tasks";
import { listInternsDetailed } from "@/lib/supabase/profiles";
import { getSubmissionQueue } from "@/lib/supabase/courses";
import { listAllConversations } from "@/lib/supabase/doubts";
import { getServerUser } from "@/lib/supabase/server";

function statusOf(
  log: AttendanceLog | undefined,
  onLeave: boolean,
  closed = false,
): { label: string; cls: string } {
  if (onLeave) return { label: "On Leave", cls: "att-pill att-pill-red" };
  if (!log && closed) return { label: "Holiday", cls: "att-pill att-pill-muted" };
  if (!log) return { label: "Absent", cls: "att-pill att-pill-muted" };
  if (!log.check_in_time) return { label: "Not punched", cls: "att-pill att-pill-muted" };
  if (log.check_in_time && !log.check_out_time)
    return { label: "Active", cls: "att-pill att-pill-accent" };
  switch (log.status) {
    case "present":
      return { label: "Present", cls: "att-pill att-pill-accent" };
    case "late":
      return { label: "Late", cls: "att-pill att-pill-amber" };
    case "half_day":
      return { label: "Half Day", cls: "att-pill att-pill-orange" };
    case "leave":
      return { label: "On Leave", cls: "att-pill att-pill-red" };
    default:
      return { label: "Absent", cls: "att-pill att-pill-muted" };
  }
}

function displayName(fullName: string | null, email: string | null): string {
  if (fullName?.trim()) return fullName.trim();
  if (email) return email.split("@")[0];
  return "Intern";
}

function lateMinutes(checkInIso: string, startTime: string, grace: number): number | null {
  const d = new Date(checkInIso);
  if (Number.isNaN(d.getTime())) return null;
  const [h, m] = startTime.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  const mins = d.getHours() * 60 + d.getMinutes() - (h * 60 + m + grace);
  return mins > 0 ? mins : 0;
}

function shiftKey(key: string, delta: number): string {
  const d = new Date(`${key}T00:00:00`);
  d.setDate(d.getDate() + delta);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Premium stat card: colored icon tile, big value, footer button. */
function StatCard({
  icon,
  tint,
  label,
  value,
  sub,
  href,
  action,
  delay = "0ms",
}: {
  icon: ReactNode;
  tint: string;
  label: string;
  value: string;
  sub?: string;
  href: string;
  action: string;
  delay?: string;
}) {
  return (
    <section className="att-glass dt-rise hr-stat h-full" style={{ animationDelay: delay }}>
      <div className="relative flex h-full min-h-[168px] flex-col gap-2 px-5 py-4">
        <span
          className="dash-ico"
          aria-hidden="true"
          style={{
            color: tint,
            background: `color-mix(in srgb, ${tint} 15%, transparent)`,
            boxShadow: `0 0 18px -6px ${tint}`,
          }}
        >
          {icon}
        </span>
        <p className="t-muted text-[13px] font-semibold">{label}</p>
        <p className="t-text text-[26px] leading-none font-extrabold tracking-tight tabular-nums">
          {value}
        </p>
        {sub ? <p className="t-faint text-xs">{sub}</p> : null}
        <div className="mt-auto pt-2">
          <Link
            href={href}
            className="att-pill-btn att-pill-btn-accent w-full"
            style={{ height: 34, fontSize: 12 }}
          >
            {action}
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Semicircle attendance gauge, 3D premium: tick dial, embossed well,
 *  gradient band with mount sweep + bevel highlight + traveling comet. */
function AttendanceGauge({ present, total }: { present: number; total: number }) {
  const pct = total > 0 ? Math.round((present / total) * 100) : 0;
  const D = "M28 108 A72 72 0 0 1 172 108";
  const TICKS = 25;
  const lit = Math.round((pct / 100) * TICKS);
  const tick = (i: number, r1: number, r2: number) => {
    const a = Math.PI * (1 - i / (TICKS - 1));
    return {
      x1: 100 + r1 * Math.cos(a),
      y1: 108 - r1 * Math.sin(a),
      x2: 100 + r2 * Math.cos(a),
      y2: 108 - r2 * Math.sin(a),
    };
  };
  return (
    <div className="flex flex-col items-center gap-1">
      <svg viewBox="0 0 200 122" className="h-auto w-full max-w-[260px]" role="img" aria-label={`Attendance ${pct} percent`}>
        <defs>
          <linearGradient id="hr-gauge" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" style={{ stopColor: "var(--lh-acc)" }} />
            <stop offset="1" style={{ stopColor: "var(--lh-acc-bright)" }} />
          </linearGradient>
          <filter id="hr-gauge-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {/* tick dial */}
        {Array.from({ length: TICKS }, (_, i) => {
          const on = i < lit;
          const p = tick(i, 80, on ? 87 : 84.5);
          return (
            <line
              key={i}
              {...p}
              stroke={on ? "var(--lh-acc-bright)" : "var(--gh-border)"}
              strokeWidth={on ? 2.4 : 1.6}
              strokeLinecap="round"
              opacity={on ? 1 : 0.6}
              style={on ? { filter: "drop-shadow(0 0 3px var(--lh-acc-bright))" } : undefined}
            />
          );
        })}
        {/* embossed well */}
        <path d={D} fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth="30" strokeLinecap="round" opacity="0.7" />
        {/* track */}
        <path d={D} fill="none" stroke="var(--gh-active)" strokeWidth="22" strokeLinecap="round" />
        {/* progress band with mount sweep */}
        <path
          d={D}
          fill="none"
          stroke="url(#hr-gauge)"
          strokeWidth="22"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${pct} 100`}
          filter="url(#hr-gauge-glow)"
          className="ring3d-fill"
          style={{ "--off": 100 - pct } as CSSProperties}
        />
        {/* bevel highlight */}
        <path
          d={D}
          fill="none"
          stroke="#ffffff"
          strokeWidth="5"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${pct} 100`}
          opacity="0.22"
          className="ring3d-fill"
          style={{ "--off": 100 - pct } as CSSProperties}
        />
        {/* traveling comet */}
        <g className="gauge-comet" filter="url(#hr-gauge-glow)">
          <circle cx="0" cy="0" r="4.5" style={{ fill: "var(--lh-acc-bright)" }}>
            <animateMotion dur="5s" repeatCount="indefinite" path={D} />
          </circle>
          <circle cx="0" cy="0" r="1.8" fill="#fff" opacity="0.9">
            <animateMotion dur="5s" repeatCount="indefinite" path={D} />
          </circle>
        </g>
        <text x="100" y="88" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--gh-faint)">
          Total Attendance
        </text>
        <text x="100" y="108" textAnchor="middle" fontSize="22" fontWeight="800" fill="var(--gh-ink)">
          {present}/{total}
        </text>
      </svg>
    </div>
  );
}

const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ width: 20, height: 20 }}>
    {d}
  </svg>
);

const ICO = {
  pulse: svg(<path d="M3 12h4l2.5-6 4 12L16 12h5" />),
  gauge: svg(<><path d="M4 15a8 8 0 1 1 16 0" /><path d="m12 15 3.5-4.5" /><path d="M4 19h16" /></>),
  tasks: svg(<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1.3" fill="currentColor" stroke="none" /><circle cx="4.5" cy="12" r="1.3" fill="currentColor" stroke="none" /><circle cx="4.5" cy="18" r="1.3" fill="currentColor" stroke="none" /></>),
  inbox: svg(<><path d="M4 13l2.5-8h11L20 13v6H4v-6Z" /><path d="M4 13h5l1.5 2h3L15 13h5" /></>),
};

const btnIco = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ width: 15, height: 15 }}>
    {d}
  </svg>
);

/**
 * HR ops home: executive hero, KPI cards, at-risk strip, action center,
 * live roster, attendance gauge, departments. One parallel fetch round.
 */
export default async function HrDashboardPage() {
  const todayKey = await getTodayKey();
  const dayY = shiftKey(todayKey, -1);
  const dayY1 = shiftKey(todayKey, -2);
  const [
    me, board, leaves, regularizations, tasks, directory,
    queue, doubts, sumY, sumY1, tasksY, tasksY1, weekHolidays,
  ] = await Promise.all([
    getServerUser(),
    getAdminLiveBoard(),
    getPendingLeaves(),
    getPendingRegularizations(),
    listDailyTasksByDate(todayKey),
    listInternsDetailed(),
    getSubmissionQueue(1),
    listAllConversations("open"),
    getAdminDaySummary(dayY),
    getAdminDaySummary(dayY1),
    listDailyTasksByDate(dayY),
    listDailyTasksByDate(dayY1),
    getHolidays(dayY1, todayKey),
  ]);

  const hrName = me?.name?.trim() || me?.githubUsername?.trim() || me?.email?.split("@")[0] || "HR";
  const dateLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  const logsByUser = new Map(board.todayLogs.map((l) => [l.user_id, l]));
  const leaveByUser = new Map(board.todayLeaves.map((l) => [l.user_id, l]));
  const nameById = new Map(board.interns.map((i) => [i.id, displayName(i.full_name, i.email)]));

  const closedToday = Boolean(board.closed);
  const rows = board.interns.map((intern) => {
    const log = logsByUser.get(intern.id);
    const onLeave = leaveByUser.has(intern.id);
    return { intern, log, status: statusOf(log, onLeave, closedToday) };
  });
  const active = rows.filter((r) => r.log?.check_in_time && !r.log.check_out_time);
  const doneCount = rows.filter((r) => r.log?.check_in_time && r.log.check_out_time).length;
  const onLeaveCount = rows.filter((r) => leaveByUser.has(r.intern.id)).length;
  const presentCount = rows.filter((r) => r.log?.check_in_time).length;
  const lateCount = rows.filter((r) => r.log?.status === "late").length;
  const absentCount = closedToday ? 0 : Math.max(0, rows.length - presentCount - onLeaveCount);
  const attPct = rows.length > 0 ? Math.round((presentCount / rows.length) * 100) : 0;

  const reported = tasks.filter((t) => t.status === "reported").length;
  const missing = tasks.filter((t) => t.status === "missing").length;
  const cutoff = board.settings
    ? (() => {
        const [h, m] = board.settings!.start_time.split(":").map(Number);
        const d = new Date();
        d.setHours(h, m + board.settings!.late_grace_minutes, 0, 0);
        return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
      })()
    : null;

  const reportedByUser = new Map<string, { rep: number; tot: number }>();
  for (const t of tasks) {
    const e = reportedByUser.get(t.user_id) ?? { rep: 0, tot: 0 };
    e.tot += 1;
    if (t.status === "reported") e.rep += 1;
    reportedByUser.set(t.user_id, e);
  }

  const roster: RosterRow[] = rows.map(({ intern, log, status }) => {
    const mins = log?.check_in_time && board.settings
      ? lateMinutes(log.check_in_time, board.settings.start_time, board.settings.late_grace_minutes)
      : null;
    const key: RosterRow["statusKey"] = leaveByUser.has(intern.id)
      ? "leave"
      : closedToday && !log?.check_in_time
        ? "holiday"
        : !log?.check_in_time
          ? "absent"
          : log.status === "late"
            ? "late"
            : !log.check_out_time
              ? "active"
              : "done";
    const dept = directory.find((d) => d.profile.id === intern.id)?.profile.department ?? "";
    return {
      id: intern.id,
      name: displayName(intern.full_name, intern.email),
      email: intern.email,
      dept,
      inTime: log?.check_in_time ? formatTime(log.check_in_time) : "",
      outTime: log?.check_out_time ? formatTime(log.check_out_time) : "",
      hours: log?.check_in_time && log?.check_out_time && (log.total_minutes ?? 0) > 0 ? formatMinutes(log.total_minutes ?? 0) : "",
      statusKey: key,
      statusLabel: status.label,
      statusCls: status.cls,
      lateMins: mins,
    };
  });

  const csvRows = rows.map(({ intern, log, status }) => {
    const e = reportedByUser.get(intern.id);
    return [
      displayName(intern.full_name, intern.email),
      intern.email,
      status.label,
      log?.check_in_time ? formatTime(log.check_in_time) : "—",
      log?.check_out_time ? formatTime(log.check_out_time) : "—",
      log?.total_minutes ? formatMinutes(log.total_minutes) : "—",
      e ? `${e.rep}/${e.tot}` : "0/0",
    ];
  });

  const inY = new Set(sumY.logs.filter((l) => l.check_in_time).map((l) => l.user_id));
  const inY1 = new Set(sumY1.logs.filter((l) => l.check_in_time).map((l) => l.user_id));
  const missY = new Set(tasksY.filter((t) => t.status === "missing").map((t) => t.user_id));
  const missY1 = new Set(tasksY1.filter((t) => t.status === "missing").map((t) => t.user_id));
  // Closed days never count as absent (weekly off / festival).
  const holidaySet = new Set(weekHolidays.map((h) => h.date));
  const weeklyOffDay = board.settings?.weekly_off_weekday ?? 0;
  const closedY = dayKind(dayY, weeklyOffDay, holidaySet) !== "work";
  const closedY1 = dayKind(dayY1, weeklyOffDay, holidaySet) !== "work";
  const absentDay = (id: string, inSet: Set<string>, closed: boolean) => !closed && !inSet.has(id);
  const atRisk = board.interns
    .filter(
      (i) =>
        (absentDay(i.id, inY, closedY) && absentDay(i.id, inY1, closedY1)) ||
        (missY.has(i.id) && missY1.has(i.id)),
    )
    .slice(0, 6)
    .map((i) => ({
      id: i.id,
      name: displayName(i.full_name, i.email),
      reason:
        absentDay(i.id, inY, closedY) && absentDay(i.id, inY1, closedY1)
          ? "Absent 2 days"
          : "Missing reports",
    }));

  const deptCount = new Map<string, number>();
  for (const d of directory) {
    const dept = d.profile.department?.trim() || "Unassigned";
    deptCount.set(dept, (deptCount.get(dept) ?? 0) + 1);
  }
  const depts = [...deptCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const deptMax = Math.max(1, ...depts.map(([, n]) => n));

  const statusSegs = [
    { v: presentCount - lateCount, c: "var(--lh-acc-bright)", label: "Present" },
    { v: lateCount, c: "#d29922", label: "Late" },
    { v: onLeaveCount, c: "#f85149", label: "On Leave" },
    { v: absentCount, c: "var(--gh-border-strong)", label: "Absent" },
  ];

  const openDoubts = doubts.length;
  const pendingReviews = queue.pending + openDoubts;
  const leaveRows = leaves.map((l) => ({ item: l, name: nameById.get(l.user_id) ?? "Intern" }));

  return (
    <div className="flex flex-col gap-4">
      <AttHeader kicker="Operations" title="Dashboard" sub={dateLabel} />

      {/* Executive hero + quick actions */}
      <section className="att-glass dt-rise">
        <div className="relative flex flex-wrap items-center gap-4 px-5 py-5 sm:px-6">
          <span
            className="t-text flex h-14 w-14 shrink-0 items-center justify-center rounded-full avatar-3d bg-gradient-to-br from-[var(--lh-acc)] to-[#0d419d] text-lg font-extrabold"
            aria-hidden="true"
            style={{ boxShadow: "0 0 0 3px color-mix(in srgb, var(--lh-acc-bright) 30%, transparent), 0 0 28px -4px color-mix(in srgb, var(--lh-acc-bright) 60%, transparent)" }}
          >
            {hrName.slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="t-text flex flex-wrap items-center gap-2 text-xl font-extrabold tracking-tight">
              Welcome back, {hrName}
              <span className="att-pill att-pill-accent !h-6 !text-[11px]">
                <span className="dot" /> Live
              </span>
            </p>
            <p className="t-muted mt-0.5 text-sm">
              {rows.length} intern{rows.length === 1 ? "" : "s"}
              {depts.length > 0 ? ` · ${depts.length} department${depts.length === 1 ? "" : "s"}` : ""}
              {" "}· {active.length} active now
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/daily-tasks" className="btn-primer-primary btn-auto gap-2 px-5">
              {btnIco(<path d="M12 5v14M5 12h14" />)} Assign Task
            </Link>
            <Link href="/admin/announcements" className="att-pill-btn gap-2 px-5" style={{ height: 44 }}>
              {btnIco(<><path d="M4 10v4h3l7 4V6l-7 4H4Z" /><path d="M17 9.5a4 4 0 0 1 0 5" /></>)} Announce
            </Link>
            <Link href="/admin/interns" className="att-pill-btn gap-2 px-5" style={{ height: 44 }}>
              {btnIco(<><circle cx="10" cy="8" r="3.2" /><path d="M4 20c.6-3.2 2.9-5 6-5s5.4 1.8 6 5" /><path d="M18.5 8v6M15.5 11h6" /></>)} Add Intern
            </Link>
            <ExportButton filename={`learnhub-report-${todayKey}.csv`} headers={["Name", "Email", "Status", "Check-in", "Check-out", "Hours", "Tasks"]} rows={csvRows} />
          </div>
        </div>
      </section>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          icon={ICO.pulse}
          tint="#58a6ff"
          label="Active right now"
          value={`${active.length}/${rows.length}`}
          sub={`${doneCount} punched out · live pulse`}
          href="/admin/attendance"
          action="Live Board →"
        />
        <StatCard
          icon={ICO.gauge}
          tint="var(--lh-acc-bright)"
          label="Attendance rate"
          value={`${attPct}%`}
          sub={cutoff ? `${lateCount} late · cut-off ${cutoff}` : `${lateCount} late`}
          href="/admin/attendance/register"
          action="View Register →"
          delay="60ms"
        />
        <StatCard
          icon={ICO.tasks}
          tint="#a371f7"
          label="Task reporting health"
          value={`${reported}/${tasks.length}`}
          sub={missing > 0 ? `${missing} missing` : tasks.length ? "all reported ✓" : "nothing assigned"}
          href="/admin/daily-tasks"
          action="Manage Tasks →"
          delay="120ms"
        />
        <StatCard
          icon={ICO.inbox}
          tint="#f778ba"
          label="Pending reviews"
          value={`${pendingReviews}`}
          sub={`${queue.pending} submissions · ${openDoubts} doubts`}
          href="/admin/submissions"
          action="Review Queue →"
          delay="180ms"
        />
      </div>

      {/* At-risk strip */}
      {atRisk.length > 0 ? (
        <section id="at-risk" className="att-glass dt-rise" style={{ borderColor: "rgba(248,81,73,0.4)" }}>
          <div className="relative flex flex-wrap items-center gap-2 px-5 py-4">
            <span className="text-lg" aria-hidden="true">⚠</span>
            <p className="t-text text-sm font-bold">
              {atRisk.length} intern{atRisk.length === 1 ? "" : "s"} need{atRisk.length === 1 ? "s" : ""} attention:
            </p>
            {atRisk.map((a) => (
              <Link key={a.id} href={`/admin/interns/${a.id}`} prefetch className="att-pill att-pill-red !no-underline">
                {a.name} · {a.reason}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
        {/* Action center */}
        <section className="att-glass">
          <div className="relative flex h-full flex-col gap-3 px-5 py-5 sm:px-6">
            <h2 className="t-text text-base font-extrabold tracking-tight">Action center</h2>
            <ApprovalIsland leaves={leaveRows} regs={regularizations} />
          </div>
        </section>

        {/* Gauge + split */}
        <section className="att-glass">
          <div className="relative flex h-full flex-col gap-3 px-5 py-5 sm:px-6">
            <h2 className="t-text text-center text-base font-extrabold tracking-tight">Today&apos;s attendance</h2>
            <AttendanceGauge present={presentCount} total={rows.length} />
            <ul className="mt-auto grid grid-cols-2 gap-x-4 gap-y-2">
              {statusSegs.map((s) => (
                <li key={s.label} className="flex items-center gap-2 text-[13px]">
                  <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.c }} aria-hidden="true" />
                  <span className="t-muted font-semibold">{s.label}</span>
                  <span className="t-text ml-auto font-extrabold tabular-nums">{s.v}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
        </div>

        {/* Live roster */}
        <section className="att-glass lg:col-span-3">
          <div className="relative flex h-full flex-col gap-3 px-5 py-5 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="t-text text-base font-extrabold tracking-tight">
                Live roster
                <span className="t-faint ml-2 text-[13px] font-semibold tabular-nums">{rows.length}</span>
              </h2>
              <Link href="/admin/monitoring" className="att-pill-btn att-pill-btn-accent shrink-0" style={{ height: 32, fontSize: 12 }}>
                Monitoring →
              </Link>
            </div>
            <RosterIsland rows={roster} />
          </div>
        </section>
      </div>
    </div>
  );
}
