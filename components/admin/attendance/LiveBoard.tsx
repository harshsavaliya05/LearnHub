"use client";

import { formatMinutes, formatTime } from "@/lib/supabase/attendance-utils";
import { StatRing } from "@/components/attendance/StatRing";
import { SlidingTabs } from "@/components/attendance/SlidingTabs";
import { useTabParam } from "@/components/portal/useTabParam";
import type { AttendanceLog, AttendanceSettings, InternMember, LeaveRequest, OfficeClosed } from "@/lib/supabase/attendance";

type LiveBoardProps = {
  interns: InternMember[];
  todayLogs: AttendanceLog[];
  todayLeaves: LeaveRequest[];
  settings: AttendanceSettings | null;
  closed: OfficeClosed;
};

const LEAVE_LABEL: Record<string, string> = {
  casual: "Casual",
  sick: "Sick",
  academic: "Academic",
  other: "Other",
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

function statusOf(log: AttendanceLog | undefined, onLeave: boolean, closed: boolean): { label: string; cls: string; color: string } {
  if (onLeave) return { label: "On Leave", cls: "att-pill-red", color: "#f85149" };
  if (!log && closed) return { label: "Holiday", cls: "att-pill-muted", color: "#58a6ff" };
  if (!log) return { label: "Absent", cls: "att-pill-muted", color: "var(--gh-muted)" };
  if (!log.check_in_time) return { label: "Not punched", cls: "att-pill-muted", color: "var(--gh-muted)" };
  if (log.check_in_time && !log.check_out_time) return { label: "Active", cls: "att-pill-green", color: "#3fb950" };
  switch (log.status) {
    case "present":
      return { label: "Present", cls: "att-pill-green", color: "#3fb950" };
    case "late":
      return { label: "Late", cls: "att-pill-amber", color: "#d29922" };
    case "half_day":
      return { label: "Half Day", cls: "att-pill-orange", color: "#db6d28" };
    case "leave":
      return { label: "On Leave", cls: "att-pill-red", color: "#f85149" };
    default:
      return { label: "Absent", cls: "att-pill-muted", color: "var(--gh-muted)" };
  }
}

export function LiveBoard({ interns, todayLogs, todayLeaves, settings, closed }: LiveBoardProps) {
  const [filterParam, setFilterParam] = useTabParam("f", "all");
  const filter = (["present", "leave", "absent"].includes(filterParam) ? filterParam : "all") as "all" | "present" | "leave" | "absent";

  const logsByUser = new Map<string, AttendanceLog>();
  for (const log of todayLogs) logsByUser.set(log.user_id, log);
  const leaveByUser = new Map<string, LeaveRequest>();
  for (const l of todayLeaves) leaveByUser.set(l.user_id, l);

  const merged = interns.map((intern) => {
    const log = logsByUser.get(intern.id);
    const leave = leaveByUser.get(intern.id);
    const onLeave = Boolean(leave);
    const status = statusOf(log, onLeave, Boolean(closed));
    return { intern, log, leave, onLeave, status };
  });

  const total = merged.length;
  const activeCount = merged.filter((m) => m.log?.check_in_time && !m.log.check_out_time).length;
  const onLeaveCount = merged.filter((m) => m.onLeave).length;
  const absentCount = closed ? 0 : merged.filter((m) => !m.log && !m.onLeave).length;
  const presentCount = merged.filter(
    (m) => m.log?.check_in_time && m.log.check_out_time,
  ).length;

  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

  const filtered = merged.filter((m) => {
    if (filter === "present") return Boolean(m.log);
    if (filter === "leave") return m.onLeave;
    if (filter === "absent") return !m.log && !m.onLeave;
    return true;
  });

  const cutoff = settings
    ? (() => {
        const [h, mm] = settings.start_time.split(":").map(Number);
        const d = new Date();
        d.setHours(h, mm + settings.late_grace_minutes, 0, 0);
        return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
      })()
    : "09:15 AM";

  return (
    <div className="flex flex-col gap-6">
      {closed ? (
        <p className="flash flash-success">
          Office closed today{closed.kind === "holiday" && closed.title ? ` — ${closed.title}` : " (weekly off)"} — no punch, no absent.
        </p>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="t-kicker text-xs font-semibold tracking-[0.14em] uppercase">HR workspace</p>
          <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">Live Board</h1>
          <p className="t-muted mt-1 max-w-xl text-sm leading-6">
            Live status — anything after the on-time cut-off <b>{cutoff}</b> counts as late.
          </p>
        </div>
        <SlidingTabs
          label="Filter employees"
          activeId={filter}
          onSelect={(id) => setFilterParam(id)}
          tabs={[
            { id: "all", label: `All (${merged.length})` },
            { id: "present", label: `Present (${presentCount + activeCount})` },
            { id: "leave", label: `On Leave (${onLeaveCount})` },
            { id: "absent", label: `Absent (${absentCount})` },
          ]}
        />
      </div>

      <section className="att-glass">
        <div className="relative p-6 sm:p-7">
          <h2 className="t-text text-base font-extrabold tracking-tight">Attendance Stats</h2>
          <div className="mt-5 flex flex-wrap items-start justify-around gap-6">
            <StatRing
              pct={pct(presentCount + activeCount)}
              color="#3fb950"
              label="Present"
              sub={`${presentCount + activeCount} punched in`}
            />
            <StatRing
              pct={pct(onLeaveCount)}
              color="#d29922"
              label="On Leave"
              sub={`${onLeaveCount} approved`}
            />
            <StatRing
              pct={pct(absentCount)}
              color="var(--gh-faint)"
              label="Absent"
              sub={`${absentCount} no punch`}
            />
          </div>
        </div>
      </section>

      <div className="flex items-center justify-between gap-3">
        <h2 className="t-text text-base font-extrabold tracking-tight">Real-time employee status</h2>
        <span className="att-pill att-pill-green">
          <span className="dot" /> {activeCount} active now
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="att-glass">
          <div className="relative p-8 text-center">
            <p className="t-faint text-sm">No interns match this filter.</p>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map(({ intern, log, leave, status }) => {
            const activity = leave
              ? `${LEAVE_LABEL[leave.leave_type] ?? "Leave"} · till ${leave.end_date}`
              : log?.check_in_time
                ? log.check_out_time
                  ? `${formatTime(log.check_in_time)} → ${formatTime(log.check_out_time)} · ${formatMinutes(log.total_minutes ?? 0)}`
                  : `In ${formatTime(log.check_in_time)} · active`
                : "No punch yet";
            return (
              <article key={intern.id} className="att-tile p-4">
                <div className="flex items-center gap-3">
                  <span className="t-active t-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-full avatar-3d text-xs font-extrabold">
                    {initials(intern.full_name ?? null, intern.email)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="t-text truncate text-sm font-bold">
                      {intern.full_name || intern.email}
                    </p>
                    <p className="t-faint truncate text-[11px]">Intern</p>
                  </div>
                  <span className={`att-pill ${status.cls}`}>
                    <span className="dot" />
                    {status.label}
                  </span>
                </div>
                <div className="t-border-muted mt-3 flex items-center justify-between gap-3 border-t pt-3">
                  <div className="min-w-0">
                    <p className="t-faint text-[11px] font-semibold tracking-wider uppercase">Status</p>
                    <p className="truncate text-[13px] font-bold" style={{ color: status.color }}>
                      {status.label}
                    </p>
                  </div>
                  <div className="min-w-0 text-right">
                    <p className="t-faint text-[11px] font-semibold tracking-wider uppercase">Activity Time</p>
                    <p className="att-monitor t-text truncate text-xs font-bold">{activity}</p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
