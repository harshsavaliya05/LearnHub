import Link from "next/link";
import type { CSSProperties } from "react";

import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { CourseChart } from "@/components/intern/dashboard/GraphsCard";
import { LivePunchRing } from "@/components/intern/dashboard/LivePunchRing";
import { Pie3D } from "@/components/intern/dashboard/Pie3D";
import { getMyMonth, getMyToday, getAttendanceSettings } from "@/lib/supabase/attendance";
import { formatMinutes, formatTime, workingMinutes } from "@/lib/supabase/attendance-utils";
import { getMyRecentTasks } from "@/lib/supabase/daily_tasks";
import { getMyProfile, listMyEnrollments } from "@/lib/supabase/profiles";
import { listCourses } from "@/lib/supabase/courses";
import { getServerUser } from "@/lib/supabase/server";

function greeting(d: Date): string {
  const h = d.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function Bar({ pct }: { pct: number }) {
  return (
    <div
      className="h-2 min-w-0 flex-1 overflow-hidden rounded-full"
      style={{ background: "var(--gh-active)" }}
      role="img"
      aria-label={`${pct} percent`}
    >
      <div
        className="h-full rounded-full"
        style={{
          width: `${Math.max(0, Math.min(100, pct))}%`,
          background: "var(--lh-acc-bright)",
          boxShadow: "0 0 10px color-mix(in srgb, var(--lh-acc-bright) 60%, transparent)",
        }}
      />
    </div>
  );
}

function initials(name: string): string {
  return name.trim().slice(0, 2).toUpperCase() || "IN";
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="t-faint text-xs">{label}</p>
      <p className="t-text truncate text-sm font-bold" title={value}>{value}</p>
    </div>
  );
}

/** Month attendance as a 3D pie — instant hover chip version (see Pie3D). */
function MonthDonut({
  present,
  late,
  leave,
  pct,
}: {
  present: number;
  late: number;
  leave: number;
  pct: number | null;
}) {
  return <Pie3D present={present} late={late} leave={leave} pct={pct} />;
}

/** Today's punch ring: round 3D premium gauge — tick dial, layered
 *  gradient band with mount sweep, bevel highlight, glow, and a slow
 *  comet orbiting the track. */
function PunchRing({ minutes, target = 480 }: { minutes: number; target?: number }) {
  const frac = Math.max(0, Math.min(1, minutes / target));
  const v = Math.round(frac * 100);
  const R = 58;
  return (
    <div className="flex items-center gap-5">
      <div className="relative shrink-0">
        <svg width="168" height="168" viewBox="0 0 150 150" role="img" aria-label={`Today ${formatMinutes(minutes)}`}>
          <defs>
            <linearGradient id="ring3d-band" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" style={{ stopColor: "var(--lh-acc-bright)" }} />
              <stop offset="0.55" style={{ stopColor: "var(--lh-acc-bright)" }} />
              <stop offset="1" style={{ stopColor: "var(--lh-acc)" }} />
            </linearGradient>
            <radialGradient id="ring3d-well" cx="0.5" cy="0.36" r="0.85">
              <stop offset="0" style={{ stopColor: "var(--ring-well-hi)" }} />
              <stop offset="0.6" style={{ stopColor: "var(--ring-well-mid)" }} />
              <stop offset="1" style={{ stopColor: "var(--ring-well-lo)" }} />
            </radialGradient>
            <filter id="ring3d-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.6" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* embossed well */}
          <circle cx="75" cy="75" r="60" fill="url(#ring3d-well)" />
          <circle cx="75" cy="75" r="60" fill="none" stroke="var(--ring-edge)" strokeWidth="1.2" />
          {/* track */}
          <circle cx="75" cy="75" r={R} fill="none" stroke="var(--gh-active)" strokeWidth="12" />
          <circle cx="75" cy="75" r={R} fill="none" stroke="var(--ring-tick)" strokeWidth="12" strokeDasharray="2 5" opacity="0.6" />
          {/* 3D depth: soft underlay beneath the band */}
          <circle
            cx="75"
            cy="75"
            r={R}
            fill="none"
            stroke="var(--ring-under)"
            strokeWidth="15"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100 100"
            transform="rotate(-90 75 75)"
            opacity="0.55"
          />
          {/* progress band with mount sweep */}
          <circle
            cx="75"
            cy="75"
            r={R}
            fill="none"
            stroke="url(#ring3d-band)"
            strokeWidth="12"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100 100"
            transform="rotate(-90 75 75)"
            filter="url(#ring3d-glow)"
            className="ring3d-fill"
            style={{ "--off": 100 - v } as CSSProperties}
          />
          {/* bevel highlight along the band */}
          <circle
            cx="75"
            cy="75"
            r={R}
            fill="none"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100 100"
            transform="rotate(-90 75 75)"
            opacity="0.22"
            className="ring3d-fill"
            style={{ "--off": 100 - v } as CSSProperties}
          />
          {/* orbiting comet */}
          <g className="ring3d-spin" style={{ transformOrigin: "75px 75px" }}>
            <circle cx="75" cy={75 - R} r="4.5" style={{ fill: "var(--lh-acc-bright)" }} filter="url(#ring3d-glow)" />
            <circle cx="75" cy={75 - R} r="2" fill="#fff" opacity="0.9" />
          </g>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
          <p className="t-faint text-[10px] font-bold uppercase">Today</p>
          <p className="t-text text-lg leading-tight font-extrabold tabular-nums">{formatMinutes(minutes)}</p>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <p className="t-muted text-[13px]">
          of {formatMinutes(target)} target ·{" "}
          <span className="t-text font-extrabold">{v}%</span>
        </p>
      </div>
    </div>
  );
}

/**
 * Intern home, premium dark: profile card, attendance donut,
 * leave summary, punch ring, tasks, 3D learning chart.
 */
export default async function InternDashboardPage() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const [user, today, tasks, enrollments, monthData, courses, myProfile, settings] =
    await Promise.all([
      getServerUser(),
      getMyToday(),
      getMyRecentTasks(1),
      listMyEnrollments(),
      getMyMonth(year, month),
      listCourses(),
      getMyProfile(),
      getAttendanceSettings(),
    ]);

  const profile = myProfile?.profile ?? null;
  const name =
    profile?.full_name?.trim() ||
    user?.name?.trim() ||
    user?.githubUsername?.trim() ||
    user?.email?.split("@")[0] ||
    "there";
  const email = profile?.email || user?.email || "—";
  const dateLabel = now.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const memberSince = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

  const checkedIn = Boolean(today?.check_in_time);
  const checkedOut = Boolean(today?.check_out_time);
  const onLeave = today?.status === "leave";
  // total_minutes is only written at punch-out — while active, show live
  // elapsed (lunch break excluded, same as the punch card timer).
  const liveMinutes =
    checkedIn && !checkedOut && today?.check_in_time
      ? Math.max(
          today?.total_minutes ?? 0,
          workingMinutes(
            new Date(today.check_in_time),
            now,
            settings?.break_start ?? null,
            settings?.break_end ?? null,
          ),
        )
      : (today?.total_minutes ?? 0);
  const todayMinutes = liveMinutes;
  const todayTasks = tasks;
  const doneTasks = todayTasks.filter((t) => t.status === "reported").length;

  const approvedLeaves = monthData.leaves.filter((l) => l.status === "approved");
  const pendingLeaves = monthData.leaves.filter((l) => l.status === "pending");
  const leaveDays = approvedLeaves.reduce((sum, l) => {
    const s = new Date(`${l.start_date}T00:00:00`).getTime();
    const e = new Date(`${l.end_date}T00:00:00`).getTime();
    return sum + (Number.isNaN(s) || Number.isNaN(e) || e < s ? 1 : Math.round((e - s) / 86400000) + 1);
  }, 0);
  const presentDays = monthData.stats.presentCount + monthData.stats.lateCount;

  const slugById = new Map(courses.map((c) => [c.id, c.slug]));
  const activeCourses = enrollments
    .filter((e) => !e.completed)
    .sort((a, b) => b.progress - a.progress)
    .slice(0, 6);
  const chartCourses = activeCourses.map((e) => ({
    title: (e.course_title ?? "Course").replace(/[_-]+/g, " "),
    progress: e.progress,
    href: slugById.get(e.course_id) ? `/courses/${slugById.get(e.course_id)}` : null,
  }));
  const resumeSlug = activeCourses[0] ? slugById.get(activeCourses[0].course_id) : undefined;

  return (
    <div className="flex flex-col gap-4">
      <AttHeader
        kicker="My Day"
        title={`${greeting(now)}, ${name.split(" ")[0]}`}
        sub={`${dateLabel} — here's your day at a glance.`}
      />

      <div className="grid gap-4 xl:grid-cols-3">
        {/* Profile card */}
        <section className="att-glass dt-rise h-full overflow-hidden">
          <div className="relative">
            <div className="flex items-center gap-3 px-5 pt-5 sm:px-6" style={{ background: "linear-gradient(180deg, color-mix(in srgb, var(--lh-acc) 22%, transparent), transparent)" }}>
              <span
                className="t-text flex h-14 w-14 shrink-0 items-center justify-center rounded-full avatar-3d bg-gradient-to-br from-[var(--lh-acc)] to-[#0d419d] text-lg font-extrabold"
                aria-hidden="true"
              >
                {initials(name)}
              </span>
              <div className="min-w-0 py-1">
                <p className="t-text truncate text-base font-extrabold tracking-tight">{name}</p>
                <p className="t-muted truncate text-[13px]">
                  {[profile?.designation, profile?.department].filter(Boolean).join(" · ") || "Intern"}
                </p>
              </div>
            </div>
            <div className="flex h-full flex-col gap-2.5 px-5 py-4 sm:px-6">
              <ProfileRow label="Email address" value={email} />
              <ProfileRow label="Phone number" value={profile?.phone || "—"} />
              <ProfileRow
                label={profile?.mentor ? "Mentor" : "Department"}
                value={profile?.mentor || profile?.department || "—"}
              />
              <ProfileRow label="Member since" value={memberSince} />
              <Link href="/profile" prefetch className="att-pill-btn att-pill-btn-accent mt-auto w-full" style={{ height: 36 }}>
                View Profile →
              </Link>
            </div>
          </div>
        </section>

        {/* Attendance donut */}
        <section className="att-glass dt-rise h-full" style={{ animationDelay: "70ms" }}>
          <div className="relative flex h-full flex-col gap-4 px-5 py-5 sm:px-6">
            <h2 className="t-text text-base font-extrabold tracking-tight">Attendance</h2>
            <MonthDonut
              present={monthData.stats.presentCount}
              late={monthData.stats.lateCount}
              leave={leaveDays}
              pct={myProfile?.stats?.attendancePct ?? null}
            />
            <Link href="/attendance/stats" prefetch className="att-pill-btn mt-auto w-full" style={{ height: 36 }}>
              View Stats →
            </Link>
          </div>
        </section>

        {/* Leave summary */}
        <section className="att-glass dt-rise h-full" style={{ animationDelay: "140ms" }}>
          <div className="relative flex h-full flex-col gap-3 px-5 py-5 sm:px-6">
            <h2 className="t-text text-base font-extrabold tracking-tight">Leave details</h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <div>
                <p className="t-faint text-xs">Present days</p>
                <p className="t-text text-xl font-extrabold tabular-nums">{presentDays}</p>
              </div>
              <div>
                <p className="t-faint text-xs">Taken (days)</p>
                <p className="t-text text-xl font-extrabold tabular-nums">{leaveDays}</p>
              </div>
              <div>
                <p className="t-faint text-xs">Pending</p>
                <p className="t-text text-xl font-extrabold tabular-nums">{pendingLeaves.length}</p>
              </div>
              <div>
                <p className="t-faint text-xs">Approved</p>
                <p className="t-text text-xl font-extrabold tabular-nums">{approvedLeaves.length}</p>
              </div>
            </div>
            <Link href="/attendance/leave" prefetch className="btn-primer-primary mt-auto">
              Apply New Leave
            </Link>
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Today punch ring */}
        <section className="att-glass dt-rise h-full">
          <div className="relative flex h-full flex-col gap-4 px-5 py-5 sm:px-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="t-text text-base font-extrabold tracking-tight">Attendance</h2>
              {checkedIn && !checkedOut ? (
                <span className="att-pill att-pill-accent"><span className="dot" /> Active now</span>
              ) : onLeave ? (
                <span className="att-pill att-pill-red"><span className="dot" /> On Leave</span>
              ) : (
                <span className="att-pill att-pill-muted"><span className="dot" /> {checkedIn ? "Done" : "Not punched"}</span>
              )}
            </div>
            {checkedIn && !checkedOut && today?.check_in_time ? (
              <LivePunchRing
                checkInTime={today.check_in_time}
                breakStart={settings?.break_start ?? null}
                breakEnd={settings?.break_end ?? null}
                initialMinutes={todayMinutes}
              />
            ) : (
              <PunchRing minutes={todayMinutes} />
            )}
            <p className="t-muted text-center text-[13px]">
              {checkedIn && today?.check_in_time ? (
                <>Punch in at {formatTime(today.check_in_time)}{checkedOut && today.check_out_time ? ` · out ${formatTime(today.check_out_time)}` : ""}</>
              ) : onLeave ? (
                "You're on approved leave today."
              ) : (
                "Punch in to start today's ring."
              )}
            </p>
            <Link href="/attendance" prefetch className="btn-primer-primary mt-auto">
              {checkedIn && !checkedOut ? "Punch Out" : "Punch In / Out"}
            </Link>
          </div>
        </section>

        {/* Today's tasks */}
        <section className="att-glass dt-rise h-full" style={{ animationDelay: "70ms" }}>
          <div className="relative flex h-full flex-col gap-3 px-5 py-5 sm:px-6">
            <h2 className="t-text text-base font-extrabold tracking-tight">
              Today&apos;s tasks
              <span className="t-faint ml-2 text-[13px] font-semibold">
                {doneTasks}/{todayTasks.length}
              </span>
            </h2>
            {todayTasks.length === 0 ? (
              <p className="t-faint text-sm">
                {checkedIn ? "Nothing assigned today." : "Punch in to reveal today's work."}
              </p>
            ) : (
              todayTasks.slice(0, 5).map((t) => (
                <div key={t.id} className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <p className="t-text min-w-0 flex-1 truncate text-sm font-bold" title={t.title}>
                      {t.title.replace(/[_-]+/g, " ")}
                    </p>
                    <span className="t-text shrink-0 text-xs font-extrabold tabular-nums">{t.progress}%</span>
                  </div>
                  <Bar pct={t.progress} />
                </div>
              ))
            )}
            <Link href="/daily-tasks" prefetch className="att-pill-btn att-pill-btn-accent mt-auto w-full" style={{ height: 36 }}>
              Open Daily Tasks →
            </Link>
          </div>
        </section>
      </div>

      {/* Learning progress · 3D chart */}
      <CourseChart courses={chartCourses} resumeHref={resumeSlug ? `/courses/${resumeSlug}` : "/courses"} />
    </div>
  );
}
