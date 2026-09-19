"use client";

import { useState } from "react";

import { formatMinutes, formatTime } from "@/lib/supabase/attendance-utils";
import type { AttendanceLog, AttendanceSettings, InternMember, LeaveRequest } from "@/lib/supabase/attendance";

type LiveBoardProps = {
  interns: InternMember[];
  todayLogs: AttendanceLog[];
  todayLeaves: LeaveRequest[];
  settings: AttendanceSettings | null;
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

function memberOf(log: AttendanceLog, roster: Map<string, InternMember>): InternMember | undefined {
  return roster.get(log.user_id);
}

function statusOf(log: AttendanceLog | undefined, onLeave: boolean): { label: string; cls: string } {
  if (onLeave) return { label: "On Leave", cls: "att-pill-red" };
  if (!log) return { label: "Absent", cls: "att-pill-muted" };
  if (!log.check_in_time) return { label: "Not punched", cls: "att-pill-muted" };
  if (log.check_in_time && !log.check_out_time) return { label: "Active", cls: "att-pill-green" };
  switch (log.status) {
    case "present":
      return { label: "Present ✓", cls: "att-pill-green" };
    case "late":
      return { label: "Late", cls: "att-pill-amber" };
    case "half_day":
      return { label: "Half Day", cls: "att-pill-orange" };
    case "leave":
      return { label: "On Leave", cls: "att-pill-red" };
    default:
      return { label: "Absent", cls: "att-pill-muted" };
  }
}

export function LiveBoard({ interns, todayLogs, todayLeaves, settings }: LiveBoardProps) {
  const [filter, setFilter] = useState<"all" | "present" | "absent">("all");

  const roster = new Map(interns.map((i) => [i.id, i]));
  const logsByUser = new Map<string, AttendanceLog>();
  for (const log of todayLogs) logsByUser.set(log.user_id, log);
  const leaveUserIds = new Set(todayLeaves.map((l) => l.user_id));

  const merged = interns.map((intern) => {
    const log = logsByUser.get(intern.id);
    const onLeave = leaveUserIds.has(intern.id);
    const status = statusOf(log, onLeave);
    return { intern, log, onLeave, status };
  });

  const activeCount = merged.filter((m) => m.log?.check_in_time && !m.log.check_out_time).length;
  const onLeaveCount = merged.filter((m) => m.onLeave).length;
  const absentCount = merged.filter((m) => !m.log && !m.onLeave).length;
  const presentCount = merged.filter(
    (m) => m.log?.check_in_time && m.log.check_out_time,
  ).length;

  const filtered = merged.filter((m) => {
    if (filter === "present") return Boolean(m.log);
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="t-green text-xs font-semibold tracking-[0.14em] uppercase">HR workspace</p>
          <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">Live Board</h1>
          <p className="t-muted mt-1 max-w-xl text-sm leading-6">
            Live status — anything after the on-time cut-off <b>{cutoff}</b> counts as late.
          </p>
        </div>
        <div className="att-tabs">
          {(
            [
              ["all", `All (${merged.length})`],
              ["present", `Present (${presentCount + activeCount})`],
              ["absent", `Absent (${absentCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`att-tab ${filter === key ? "att-tab-active" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <LiveStat label="Active now" value={String(activeCount)} pill="att-pill-green" />
        <LiveStat label="Present / done" value={String(presentCount)} pill="att-pill-green" />
        <LiveStat label="On leave" value={String(onLeaveCount)} pill="att-pill-red" />
        <LiveStat label="Absent" value={String(absentCount)} pill="att-pill-muted" />
      </div>

      <section className="att-glass">
        <div className="relative flex flex-col">
          {filtered.length === 0 ? (
            <p className="t-faint p-6 text-center text-sm">No interns yet.</p>
          ) : (
            filtered.map(({ intern, log, onLeave, status }, i) => {
              const member = memberOf(log as AttendanceLog, roster);
              return (
                <div
                  key={intern.id}
                  className={`flex flex-wrap items-center gap-3 px-5 py-3.5 sm:px-6 ${
                    i > 0 ? "border-t border-[rgba(255,255,255,0.10)]" : ""
                  }`}
                >
                  <span className="t-active t-accent flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold">
                    {initials(member?.full_name ?? null, intern.email)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="t-text truncate text-sm font-bold">
                      {intern.full_name || intern.email}
                    </p>
                    <p className="t-faint truncate text-xs">{intern.email}</p>
                  </div>
                  {log?.check_in_time ? (
                    <div className="hidden text-right sm:block">
                      <p className="att-monitor t-text text-xs font-bold">
                        In {formatTime(log.check_in_time)}
                      </p>
                      <p className="att-monitor t-faint text-xs">
                        {log.check_out_time
                          ? `Out ${formatTime(log.check_out_time)} · ${formatMinutes(log.total_minutes ?? 0)}`
                          : "Active"}
                      </p>
                    </div>
                  ) : null}
                  <span className={`att-pill ${status.cls}`}>
                    <span className="dot" />
                    {status.label}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <LegendRow dot="dot-green" label="On Time / Active" />
        <LegendRow dot="dot-amber" label="Late (after cutoff)" />
        <LegendRow dot="dot-red" label="On Leave" />
        <LegendRow dot="dot-orange" label="Half Day" />
        <LegendRow dot="dot-muted" label="Absent / Logged Out" />
        <LegendRow dot="dot-green" label="Done (punched out)" />
      </div>
    </div>
  );
}

function LiveStat({ label, value, pill }: { label: string; value: string; pill: string }) {
  return (
    <div className="att-glass">
      <div className="relative p-5">
        <p className={`att-stat-num text-3xl font-extrabold tracking-tight tabular-nums`}>{value}</p>
        <p className="t-muted mt-1 text-xs font-bold">{label}</p>
        <span className={`att-pill mt-3 ${pill}`}>
          <span className="dot" /> live
        </span>
      </div>
    </div>
  );
}

function LegendRow({ dot, label }: { dot: string; label: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-[rgba(255,255,255,0.12)] bg-[rgba(255,255,255,0.04)] px-4 py-3">
      <span className={`day-dot ${dot}`} style={{ width: 10, height: 10 }} />
      <span className="t-muted text-xs font-semibold">{label}</span>
    </div>
  );
}