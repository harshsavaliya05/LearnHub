import { redirect } from "next/navigation";
import Link from "next/link";

import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { Avatar, EmptyState, GlassCard, ProgressBar, SectionHead, StatTile, StatusPill } from "@/components/profile/cards";
import { CertificateCard } from "@/components/profile/CertificateCard";
import { EditProfileForm } from "@/components/profile/EditProfileForm";
import { EnrollBox } from "@/components/profile/EnrollBox";
import { ChipRow, FieldRow, FieldValue, Timeline, VerifiedBadge } from "@/components/profile/fields";
import { GithubCard } from "@/components/profile/GithubCard";
import { JourneyBar } from "@/components/profile/JourneyBar";
import { PasswordForm } from "@/components/profile/PasswordForm";
import { ProfileTabs } from "@/components/profile/ProfileTabs";
import { ProjectManager } from "@/components/profile/ProjectManager";
import { getMyMonth } from "@/lib/supabase/attendance";
import {
  getMyProfile,
  listCoursesBrief,
  listMyCertificates,
  listMyEnrollments,
  listMyProjects,
} from "@/lib/supabase/profiles";
import { getUserRole } from "@/lib/supabase/roles";

export default async function MyProfilePage() {
  if ((await getUserRole()) === "hr") redirect("/admin/profile");

  const data = await getMyProfile();
  if (!data || !data.profile) redirect("/courses");
  const { profile: p, identity, stats } = data;
  const [projects, enrollments, certificates, courses] = await Promise.all([
    listMyProjects(),
    listMyEnrollments(),
    listMyCertificates(),
    listCoursesBrief(),
  ]);

  const now = new Date();
  const monthData = await getMyMonth(now.getFullYear(), now.getMonth() + 1);
  const recentLogs = Object.entries(monthData.logs)
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 10);

  const displayName = p.full_name ?? identity?.displayName ?? "Intern";
  const username = identity?.username ?? p.github_username;

  const timeline = [
    ...(p.created_at
      ? [{ date: p.created_at, label: "Joined LearnHub", detail: "Intern profile created" }]
      : []),
    ...enrollments.map((e) => ({
      date: e.enrolled_at,
      label: `Enrolled in ${e.course_title ?? "a course"}`,
      detail: null as string | null,
    })),
    ...projects.map((pr) => ({
      date: pr.created_at,
      label: `Added project ${pr.name}`,
      detail: pr.status.replace("_", " "),
    })),
    ...certificates.map((c) => ({
      date: c.completion_date,
      label: "Earned certificate",
      detail: c.course_name,
    })),
  ].sort((a, b) => +new Date(b.date) - +new Date(a.date));

  return (
    <div className="flex flex-col gap-6">
      <AttHeader kicker="My Profile" title={displayName} sub={username ? `@${username}` : p.email} />

      {/* Identity header */}
      <GlassCard>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar src={identity?.avatarUrl ?? p.avatar_url} name={displayName} size={76} />
          <div className="min-w-0 flex-1">
            <p className="t-text text-xl font-extrabold tracking-tight">
              {displayName}
              <VerifiedBadge />
            </p>
            <p className="t-muted mt-0.5 text-sm">
              {username ? `@${username} · ` : ""}
              {p.email}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <StatusPill status={p.status} />
              {p.department ? <span className="att-pill att-pill-blue">{p.department}</span> : null}
              {p.batch ? <span className="att-pill att-pill-muted">Batch {p.batch}</span> : null}
            </div>
          </div>
          <div className="t-faint text-right text-xs leading-5">
            <p>
              Intern ID <span className="t-text font-mono font-bold">{p.employee_id ?? p.id.slice(0, 8)}</span>
            </p>
            <p>
              Joined{" "}
              {p.created_at
                ? new Date(p.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                : "—"}
            </p>
          </div>
        </div>
      </GlassCard>

      <ProfileTabs
        tabs={[
          {
            id: "overview",
            label: "Overview",
            content: (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <StatTile label="Attendance" value={stats?.attendancePct != null ? `${stats.attendancePct}%` : "—"} sub={`${stats?.markedDays ?? 0} marked days`} accent="green" />
                  <StatTile label="Courses" value={`${stats?.completedCourses ?? 0}/${stats?.enrolledCourses ?? 0}`} sub={`${stats?.totalCourses ?? 0} available`} accent="blue" />
                  <StatTile label="Projects" value={String(stats?.projectsCount ?? 0)} sub={`${stats?.completedProjects ?? 0} completed`} accent="amber" />
                  <StatTile label="Certificates" value={String(stats?.certificatesCount ?? 0)} sub="earned" accent="muted" />
                </div>
                {p.bio ? (
                  <GlassCard>
                    <SectionHead title="About" />
                    <p className="t-text text-sm leading-6">{p.bio}</p>
                    <div className="mt-3"><ChipRow items={p.skills ?? []} /></div>
                  </GlassCard>
                ) : null}
                {username ? <GithubCard username={username} profileUrl={identity?.profileUrl ?? p.github_url ?? `https://github.com/${username}`} /> : null}
              </>
            ),
          },
          {
            id: "personal",
            label: "Personal Information",
            content: (
              <>
                <GlassCard>
                  <SectionHead title="GitHub Identity" sub="Synced from GitHub OAuth — read only" />
                  <div className="t-border-muted divide-y divide-[var(--gh-border-muted)]">
                    <FieldRow label="Username"><FieldValue value={username ? `@${username}` : null} href={identity?.profileUrl ?? p.github_url} /><VerifiedBadge /></FieldRow>
                    <FieldRow label="Email"><FieldValue value={identity?.email ?? p.email} /><VerifiedBadge /></FieldRow>
                    <FieldRow label="GitHub ID"><FieldValue value={identity?.githubId ?? p.github_id} /><VerifiedBadge /></FieldRow>
                    <FieldRow label="Profile"><FieldValue value={identity?.profileUrl ?? p.github_url} href={identity?.profileUrl ?? p.github_url} /><VerifiedBadge /></FieldRow>
                  </div>
                </GlassCard>
                <GlassCard>
                  <SectionHead title="LearnHub Information" sub="Editable by you" />
                  {!p.full_name ? (
                    <p className="flash flash-error mb-4">Please enter your full name below — it shows on your profile instead of the GitHub name.</p>
                  ) : null}
                  <EditProfileForm profile={p} />
                  <div className="t-border-muted divide-y divide-[var(--gh-border-muted)]">
                    <FieldRow label="Phone"><FieldValue value={p.phone} /></FieldRow>
                    <FieldRow label="Location"><FieldValue value={p.location} /></FieldRow>
                    <FieldRow label="Bio"><FieldValue value={p.bio} /></FieldRow>
                    <FieldRow label="Skills"><ChipRow items={p.skills ?? []} /></FieldRow>
                    <FieldRow label="Learning goals"><FieldValue value={p.learning_goals} /></FieldRow>
                    <FieldRow label="Preferred tech"><ChipRow items={p.preferred_tech ?? []} /></FieldRow>
                    <FieldRow label="Education"><FieldValue value={p.education} /></FieldRow>
                    <FieldRow label="College"><FieldValue value={p.college} /></FieldRow>
                    <FieldRow label="Degree"><FieldValue value={p.degree} /></FieldRow>
                    <FieldRow label="Graduation"><FieldValue value={p.grad_year != null ? String(p.grad_year) : null} /></FieldRow>
                    <FieldRow label="LinkedIn"><FieldValue value={p.linkedin_url} href={p.linkedin_url} /></FieldRow>
                    <FieldRow label="Portfolio"><FieldValue value={p.portfolio_url} href={p.portfolio_url} /></FieldRow>
                    <FieldRow label="Resume"><FieldValue value={p.resume_url} href={p.resume_url} /></FieldRow>
                    <FieldRow label="Emergency"><FieldValue value={p.emergency_contact} /></FieldRow>
                  </div>
                </GlassCard>
                <GlassCard>
                  <SectionHead title="CRM Record" sub="Managed by HR — read only" />
                  <div className="t-border-muted divide-y divide-[var(--gh-border-muted)]">
                    <FieldRow label="Intern ID"><span className="font-mono text-xs">{p.employee_id ?? p.id.slice(0, 8)}</span></FieldRow>
                    <FieldRow label="Status"><StatusPill status={p.status} /></FieldRow>
                    <FieldRow label="Department"><FieldValue value={p.department} /></FieldRow>
                    <FieldRow label="Batch"><FieldValue value={p.batch} /></FieldRow>
                    <FieldRow label="Mentor"><FieldValue value={p.mentor} /></FieldRow>
                  </div>
                </GlassCard>
              </>
            ),
          },
          {
            id: "learning",
            label: "Learning Progress",
            content: (
              <GlassCard>
                <SectionHead title="My Courses" sub={`${stats?.completedCourses ?? 0} of ${stats?.enrolledCourses ?? 0} enrolled completed`} />
                <div className="flex flex-col gap-3">
                  {enrollments.length === 0 ? (
                    <EmptyState title="No enrollments yet" sub="Enroll in a course below to start tracking progress." />
                  ) : (
                    enrollments.map((e) => (
                      <div key={e.id} className="att-tile p-4">
                        <div className="flex items-center justify-between gap-3">
                          <p className="t-text text-sm font-extrabold">{e.course_title}</p>
                          {e.completed ? <StatusPill status="completed" /> : <span className="t-faint text-xs font-bold tabular-nums">{Math.round(e.progress)}%</span>}
                        </div>
                        <div className="mt-2"><JourneyBar pct={e.completed ? 100 : e.progress} /></div>
                      </div>
                    ))
                  )}
                  <EnrollBox courses={courses} enrolledIds={enrollments.map((e) => e.course_id)} />
                </div>
              </GlassCard>
            ),
          },
          {
            id: "attendance",
            label: "Attendance",
            content: (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <StatTile label="Overall" value={stats?.attendancePct != null ? `${stats.attendancePct}%` : "—"} sub="of marked days" accent="green" />
                  <StatTile label="Present" value={String(stats?.presentDays ?? 0)} accent="green" />
                  <StatTile label="Late" value={String(stats?.lateDays ?? 0)} sub="after cut-off" accent="amber" />
                  <StatTile label="On Leave" value={String(stats?.leaveDays ?? 0)} accent="red" />
                </div>
                <GlassCard>
                  <SectionHead title="Recent Attendance" sub="This month" action={<Link href="/attendance/calendar" className="btn-primer-secondary !w-auto px-4">Full Calendar</Link>} />
                  {recentLogs.length === 0 ? (
                    <EmptyState title="No punches this month" sub="Punch in from the Attendance page to start your record." />
                  ) : (
                    <div className="flex flex-col gap-2">
                      {recentLogs.map(([date, log]) => (
                        <div key={date} className="att-tile flex items-center justify-between gap-3 px-4 py-2.5">
                          <span className="t-text text-sm font-bold">{new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</span>
                          <StatusPill status={log.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </GlassCard>
              </>
            ),
          },
          {
            id: "projects",
            label: "Projects",
            content: (
              <GlassCard>
                <SectionHead title="My Projects" sub={`${stats?.completedProjects ?? 0} of ${stats?.projectsCount ?? 0} completed`} />
                <ProjectManager initial={projects} editable />
              </GlassCard>
            ),
          },
          {
            id: "certificates",
            label: "Certificates",
            content: (
              <GlassCard>
                <SectionHead title="Certificates" sub="Awarded by HR on course completion" />
                {certificates.length === 0 ? (
                  <EmptyState title="No certificates yet" sub="Complete a course and HR will award your certificate here." />
                ) : (
                  <div className="flex flex-col gap-2">
                    {certificates.map((c) => (
                      <CertificateCard
                        key={c.id}
                        c={c}
                        actions={
                          <>
                            <span className="att-pill att-pill-green"><span className="dot" /> Earned</span>
                            <Link href={`/certificates/${c.id}`} target="_blank" rel="noopener noreferrer" className="btn-mini">
                              View / PDF
                            </Link>
                          </>
                        }
                      />
                    ))}
                  </div>
                )}
              </GlassCard>
            ),
          },
          {
            id: "activity",
            label: "Activity",
            content: (
              <GlassCard>
                <SectionHead title="Activity Timeline" sub="Your LearnHub journey" />
                <Timeline events={timeline} />
              </GlassCard>
            ),
          },
          {
            id: "settings",
            label: "Settings",
            content: (
              <>
                <GlassCard>
                  <SectionHead title="Security" sub={identity?.provider === "github" ? "Signed in with GitHub OAuth" : "Password sign-in"} />
                  <PasswordForm />
                </GlassCard>
                <GlassCard>
                  <SectionHead title="Account" />
                  <div className="t-border-muted divide-y divide-[var(--gh-border-muted)]">
                    <FieldRow label="Email"><FieldValue value={p.email} /></FieldRow>
                    <FieldRow label="Role"><FieldValue value="Intern" /></FieldRow>
                    <FieldRow label="Last active"><FieldValue value={p.last_seen_at ? new Date(p.last_seen_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null} /></FieldRow>
                  </div>
                </GlassCard>
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
