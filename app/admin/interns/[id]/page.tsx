import Link from "next/link";
import { notFound } from "next/navigation";

import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { AwardCertButton, RevokeCertButton } from "@/components/profile/AwardCert";
import { Avatar, EmptyState, GlassCard, ProgressBar, SectionHead, StatTile, StatusPill } from "@/components/profile/cards";
import { CertificateCard } from "@/components/profile/CertificateCard";
import { ChipRow, FieldRow, FieldValue, Timeline, VerifiedBadge } from "@/components/profile/fields";
import { GithubCard } from "@/components/profile/GithubCard";
import { JourneyBar } from "@/components/profile/JourneyBar";
import { ManageInternForm } from "@/components/profile/ManageInternForm";
import { ProfileTabs } from "@/components/profile/ProfileTabs";
import { ProjectManager } from "@/components/profile/ProjectManager";
import { getInternDetails, listCoursesBrief } from "@/lib/supabase/profiles";

const TABS = ["overview", "attendance", "learning", "assignments", "projects", "certificates", "activity", "manage"] as const;

export default async function InternDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;
  const [d, courseList] = await Promise.all([getInternDetails(id), listCoursesBrief()]);
  if (!d) notFound();
  const { profile: p, stats } = d;

  const initial = Math.max(0, TABS.indexOf((tab ?? "overview") as (typeof TABS)[number]));

  return (
    <div className="flex flex-col gap-6">
      <AttHeader
        kicker="CRM · Intern Details"
        title={p.full_name ?? "Intern"}
        sub={p.github_username ? `@${p.github_username}` : p.email}
      />

      <GlassCard>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar src={p.avatar_url} name={p.full_name} size={76} />
          <div className="min-w-0 flex-1">
            <p className="t-text text-xl font-extrabold tracking-tight">
              {p.full_name ?? "Unnamed intern"}
              {p.github_username ? <VerifiedBadge /> : null}
            </p>
            <p className="t-muted mt-0.5 truncate text-sm">
              {p.github_username ? `@${p.github_username} · ` : ""}{p.email}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <StatusPill status={p.status} />
              {p.department ? <span className="att-pill att-pill-blue">{p.department}</span> : null}
              {p.batch ? <span className="att-pill att-pill-muted">Batch {p.batch}</span> : null}
            </div>
          </div>
          <div className="flex flex-col items-stretch gap-2">
            {p.github_url ? (
              <a href={p.github_url} target="_blank" rel="noreferrer" className="btn-primer-secondary !w-auto px-4">
                GitHub Profile
              </a>
            ) : null}
            <Link href="/admin/interns" prefetch className="btn-primer-secondary !w-auto px-4 text-center">
              Back to Directory
            </Link>
          </div>
        </div>
        <div className="t-border-muted mt-4 grid grid-cols-2 gap-3 border-t pt-4 sm:grid-cols-4">
          <div>
            <p className="t-faint text-[10px] font-bold tracking-[0.12em] uppercase">Intern ID</p>
            <p className="t-text mt-0.5 font-mono text-base font-extrabold">{p.employee_id ?? p.id.slice(0, 8)}</p>
          </div>
          <div>
            <p className="t-faint text-[10px] font-bold tracking-[0.12em] uppercase">Joined</p>
            <p className="t-text mt-0.5 text-sm font-extrabold">{p.created_at ? new Date(p.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"}</p>
          </div>
          <div>
            <p className="t-faint text-[10px] font-bold tracking-[0.12em] uppercase">Mentor</p>
            <p className="t-text mt-0.5 text-sm font-extrabold">{p.mentor ?? "—"}</p>
          </div>
          <div>
            <p className="t-faint text-[10px] font-bold tracking-[0.12em] uppercase">Last active</p>
            <p className="t-text mt-0.5 text-sm font-extrabold">{p.last_seen_at ? new Date(p.last_seen_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"}</p>
          </div>
        </div>
      </GlassCard>

      <ProfileTabs
        initial={initial}
        tabs={[
          {
            id: "overview",
            label: "Overview",
            content: (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <StatTile label="Attendance" value={stats.attendancePct != null ? `${stats.attendancePct}%` : "—"} sub={`${stats.markedDays} days`} accent="green" />
                  <StatTile label="Courses" value={`${stats.completedCourses}/${stats.enrolledCourses}`} accent="blue" />
                  <StatTile label="Assignments" value={String(d.enrolledAssignments)} sub="in enrolled courses" accent="amber" />
                  <StatTile label="Projects" value={String(stats.projectsCount)} sub={`${stats.completedProjects} done`} accent="muted" />
                  <StatTile label="Certificates" value={String(stats.certificatesCount)} accent="green" />
                </div>
                <GlassCard>
                  <SectionHead title="Personal Snapshot" />
                  <div className="t-border-muted divide-y divide-[var(--gh-border-muted)]">
                    <FieldRow label="Phone"><FieldValue value={p.phone} /></FieldRow>
                    <FieldRow label="Location"><FieldValue value={p.location} /></FieldRow>
                    <FieldRow label="College"><FieldValue value={p.college} /></FieldRow>
                    <FieldRow label="Bio"><FieldValue value={p.bio} /></FieldRow>
                    <FieldRow label="Skills"><ChipRow items={p.skills ?? []} /></FieldRow>
                  </div>
                </GlassCard>
                {p.github_username ? <GithubCard username={p.github_username} profileUrl={p.github_url ?? `https://github.com/${p.github_username}`} /> : null}
              </>
            ),
          },
          {
            id: "attendance",
            label: "Attendance",
            content: (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <StatTile label="Overall" value={stats.attendancePct != null ? `${stats.attendancePct}%` : "—"} accent="green" />
                  <StatTile label="Present" value={String(stats.presentDays)} accent="green" />
                  <StatTile label="Late" value={String(stats.lateDays)} accent="amber" />
                  <StatTile label="On Leave" value={String(stats.leaveDays)} accent="red" />
                </div>
                <GlassCard>
                  <SectionHead title="Recent Attendance" sub="Last 60 records" action={<Link href="/admin/attendance/register" prefetch className="btn-primer-secondary !w-auto px-4">Full Register</Link>} />
                  {d.logs.length === 0 ? (
                    <EmptyState title="No attendance yet" sub="No punches recorded for this intern." />
                  ) : (
                    <div className="flex flex-col gap-2">
                      {d.logs.slice(0, 15).map((l) => (
                        <div key={l.date} className="att-tile flex items-center justify-between gap-3 px-4 py-2.5">
                          <span className="t-text text-sm font-bold">{new Date(`${l.date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</span>
                          <span className="t-faint text-xs tabular-nums">{l.total_minutes > 0 ? `${Math.floor(l.total_minutes / 60)}h ${l.total_minutes % 60}m` : "—"}</span>
                          <StatusPill status={l.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </GlassCard>
              </>
            ),
          },
          {
            id: "learning",
            label: "Learning",
            content: (
              <GlassCard>
                <SectionHead title="Enrolled Courses" sub={`${stats.completedCourses} of ${stats.enrolledCourses} completed`} />
                {d.enrollments.length === 0 ? (
                  <EmptyState title="Not enrolled anywhere" sub="This intern has not enrolled in any course yet." />
                ) : (
                  <div className="flex flex-col gap-3">
                    {d.enrollments.map((e) => (
                      <div key={e.id} className="att-tile p-4">
                        <div className="flex items-center justify-between gap-3">
                          <p className="t-text text-sm font-extrabold">{e.course_title}</p>
                          {e.completed ? <StatusPill status="completed" /> : <span className="t-faint text-xs font-bold tabular-nums">{Math.round(e.progress)}%</span>}
                        </div>
                        <div className="mt-2"><JourneyBar pct={e.completed ? 100 : e.progress} /></div>
                        {e.course_id ? (
                          <Link href={`/admin/courses/${e.course_id}`} prefetch className="mt-2 inline-block text-xs font-bold text-[#58a6ff] hover:underline">
                            Open course workspace
                          </Link>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
                {(p.learning_goals || (p.preferred_tech ?? []).length > 0) ? (
                  <div className="t-border-muted mt-4 divide-y divide-[var(--gh-border-muted)] border-t pt-2">
                    <FieldRow label="Learning goals"><FieldValue value={p.learning_goals} /></FieldRow>
                    <FieldRow label="Preferred tech"><ChipRow items={p.preferred_tech ?? []} /></FieldRow>
                  </div>
                ) : null}
              </GlassCard>
            ),
          },
          {
            id: "assignments",
            label: "Assignments",
            content: (
              <GlassCard>
                <SectionHead title="Assignments" sub="Across enrolled courses" />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <StatTile label="Total" value={String(d.enrolledAssignments)} accent="muted" />
                  <StatTile label="Submitted" value="—" sub="workspace review" accent="blue" />
                  <StatTile label="Pending" value="—" sub="workspace review" accent="amber" />
                  <StatTile label="Reviewed" value="—" sub="workspace review" accent="green" />
                </div>
                <div className="mt-3">
                  <EmptyState title="Submission tracking lives in the course workspace" sub="Open a course to review quizzes and assignment submissions per topic." />
                </div>
              </GlassCard>
            ),
          },
          {
            id: "projects",
            label: "Projects",
            content: (
              <GlassCard>
                <SectionHead title="Projects" sub={`${stats.completedProjects} of ${stats.projectsCount} completed`} />
                <ProjectManager initial={d.projects} editable={false} />
              </GlassCard>
            ),
          },
          {
            id: "certificates",
            label: "Certificates",
            content: (
              <GlassCard>
                <SectionHead title="Certificates" sub="HR-awarded" action={<AwardCertButton userId={p.id} internName={p.full_name ?? p.email ?? "Intern"} courses={courseList} />} />
                {d.certificates.length === 0 ? (
                  <EmptyState title="No certificates" sub="Award one when this intern completes a course." />
                ) : (
                  <div className="flex flex-col gap-2">
                    {d.certificates.map((c) => (
                      <CertificateCard
                        key={c.id}
                        c={c}
                        actions={
                          <>
                            <span className="att-pill att-pill-accent"><span className="dot" /> Earned</span>
                            <Link href={`/certificates/${c.id}`} target="_blank" rel="noopener noreferrer" className="btn-mini">
                              View / PDF
                            </Link>
                            <RevokeCertButton certId={c.id} userId={p.id} courseName={c.course_name} />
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
                <SectionHead title="Activity Timeline" sub="Joins, enrollments, attendance, leaves, projects, certificates" />
                <Timeline events={d.timeline} />
              </GlassCard>
            ),
          },
          {
            id: "manage",
            label: "Manage",
            content: (
              <>
                <GlassCard>
                  <SectionHead title="Intern Record" sub="HR-managed CRM fields" />
                  <ManageInternForm profile={p} />
                </GlassCard>
                <GlassCard>
                  <SectionHead title="GitHub Identity" sub="Read only — owned by OAuth" />
                  <div className="t-border-muted divide-y divide-[var(--gh-border-muted)]">
                    <FieldRow label="Username"><FieldValue value={p.github_username ? `@${p.github_username}` : null} href={p.github_url} /><VerifiedBadge /></FieldRow>
                    <FieldRow label="GitHub ID"><FieldValue value={p.github_id} /><VerifiedBadge /></FieldRow>
                    <FieldRow label="Profile"><FieldValue value={p.github_url} href={p.github_url} /><VerifiedBadge /></FieldRow>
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
