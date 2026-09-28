import Link from "next/link";
import { redirect } from "next/navigation";

import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { Avatar, EmptyState, GlassCard, SectionHead, StatTile, StatusPill } from "@/components/profile/cards";
import { FieldRow, FieldValue, Timeline } from "@/components/profile/fields";
import { HrEditForm } from "@/components/profile/HrEditForm";
import { PasswordForm } from "@/components/profile/PasswordForm";
import { ProfileTabs } from "@/components/profile/ProfileTabs";
import { getHrStats, getMyProfile } from "@/lib/supabase/profiles";
import { isHr } from "@/lib/supabase/roles";

export default async function HrProfilePage() {
  if (!(await isHr())) redirect("/");
  const data = await getMyProfile();
  if (!data || !data.profile) redirect("/admin");
  const { profile: p } = data;
  const stats = await getHrStats();

  const pendingTotal = (stats?.pendingLeaves ?? 0) + (stats?.pendingRegularizations ?? 0);

  return (
    <div className="flex flex-col gap-6">
      <AttHeader kicker="HR Profile" title={p.full_name ?? "HR Admin"} sub={p.email} />

      <GlassCard>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar src={p.avatar_url} name={p.full_name} size={76} />
          <div className="min-w-0 flex-1">
            <p className="t-text text-xl font-extrabold tracking-tight">{p.full_name ?? "HR Admin"}</p>
            <p className="t-muted mt-0.5 text-sm">
              {p.designation ?? "HR Administrator"}
              {p.department ? ` · ${p.department}` : ""}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="att-pill att-pill-green"><span className="dot" /> HR Admin</span>
              <StatusPill status={p.status} />
            </div>
          </div>
          <div className="flex shrink-0 gap-5 text-right">
            <div>
              <p className="t-faint text-[10px] font-bold tracking-[0.12em] uppercase">Employee ID</p>
              {/* HR accounts have no employee ID by design — show — instead of a confusing id fallback. */}
              <p className="t-text mt-0.5 font-mono text-base font-extrabold">{p.employee_id ?? "—"}</p>
            </div>
            <div>
              <p className="t-faint text-[10px] font-bold tracking-[0.12em] uppercase">Joined</p>
              <p className="t-text mt-0.5 text-sm font-extrabold">
                {p.created_at
                  ? new Date(p.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                  : "—"}
              </p>
            </div>
          </div>
        </div>
      </GlassCard>

      <ProfileTabs
        tabs={[
          {
            id: "overview",
            label: "Overview",
            content: (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatTile label="Total Interns" value={String(stats?.totalInterns ?? 0)} sub={`${stats?.activeInterns ?? 0} active`} accent="green" />
                <StatTile label="Pending Approvals" value={String(pendingTotal)} sub={`${stats?.pendingLeaves ?? 0} leaves · ${stats?.pendingRegularizations ?? 0} regularizations`} accent="amber" />
                <StatTile label="Active Courses" value={String(stats?.activeCourses ?? 0)} sub={`${stats?.totalAssignments ?? 0} assignments`} accent="blue" />
                <StatTile label="Avg Attendance" value={stats?.avgAttendance != null ? `${stats.avgAttendance}%` : "—"} sub="all interns" accent="muted" />
              </div>
            ),
          },
          {
            id: "personal",
            label: "Personal Information",
            content: (
                <GlassCard>
                  <SectionHead title="Profile" sub="Editable by you" />
                  <HrEditForm profile={p} />
                <div className="t-border-muted divide-y divide-[var(--gh-border-muted)]">
                  <FieldRow label="Full name"><FieldValue value={p.full_name} /></FieldRow>
                  <FieldRow label="Email"><FieldValue value={p.email} /></FieldRow>
                  <FieldRow label="Phone"><FieldValue value={p.phone} /></FieldRow>
                  <FieldRow label="Location"><FieldValue value={p.location} /></FieldRow>
                  <FieldRow label="Bio"><FieldValue value={p.bio} /></FieldRow>
                  <FieldRow label="Employee ID"><FieldValue value={p.employee_id} /></FieldRow>
                  <FieldRow label="Designation"><FieldValue value={p.designation} /></FieldRow>
                  <FieldRow label="Department"><FieldValue value={p.department} /></FieldRow>
                </div>
              </GlassCard>
            ),
          },
          {
            id: "security",
            label: "Security",
            content: (
              <>
                <GlassCard>
                  <SectionHead title="Change Password" sub="Email + password sign-in" />
                  <PasswordForm />
                </GlassCard>
                <GlassCard>
                  <SectionHead title="Sessions & Activity" sub="Managed by Supabase Auth" />
                  <div className="t-border-muted divide-y divide-[var(--gh-border-muted)]">
                    <FieldRow label="Account status"><StatusPill status={p.status} /></FieldRow>
                    <FieldRow label="Last active">
                      <FieldValue
                        value={
                          p.last_seen_at
                            ? new Date(p.last_seen_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
                            : null
                        }
                      />
                    </FieldRow>
                    <FieldRow label="Two-factor"><span className="t-faint text-sm">Not enabled — enable in Supabase dashboard for this project.</span></FieldRow>
                    <FieldRow label="Role / Permissions"><span className="t-text text-sm">Full HR access — interns, attendance, courses, reviews.</span></FieldRow>
                  </div>
                </GlassCard>
              </>
            ),
          },
          {
            id: "activity",
            label: "Activity",
            content: (
              <>
                <GlassCard>
                  <SectionHead
                    title="Review Queue"
                    sub="Items waiting for your decision"
                    action={
                      <Link href="/admin/attendance/leave" className="btn-primer-secondary !w-auto px-4">Open Reviews</Link>
                    }
                  />
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <StatTile label="Pending Leaves" value={String(stats?.pendingLeaves ?? 0)} accent="amber" />
                    <StatTile label="Pending Regularizations" value={String(stats?.pendingRegularizations ?? 0)} accent="blue" />
                    <StatTile label="Completed Interns" value={String(stats?.completedInterns ?? 0)} accent="green" />
                  </div>
                </GlassCard>
                <GlassCard>
                  <SectionHead title="Account Timeline" />
                  <Timeline
                    events={
                      p.created_at
                        ? [{ date: p.created_at, label: "HR account created", detail: "Admin access granted", kind: "joined" }]
                        : []
                    }
                  />
                  {pendingTotal === 0 ? (
                    <div className="mt-3"><EmptyState title="All caught up" sub="No pending approvals right now." /></div>
                  ) : null}
                </GlassCard>
              </>
            ),
          },
          {
            id: "settings",
            label: "Settings",
            content: (
              <GlassCard>
                <SectionHead title="Preferences" sub="Workspace defaults" />
                <div className="t-border-muted divide-y divide-[var(--gh-border-muted)]">
                  <FieldRow label="Theme"><span className="t-text text-sm">Toggle dark / light from the sidebar — applies everywhere.</span></FieldRow>
                  <FieldRow label="Intern visibility"><span className="t-text text-sm">You can view and manage every intern profile.</span></FieldRow>
                  <FieldRow label="Certificates"><span className="t-text text-sm">Award from any intern details page.</span></FieldRow>
                </div>
              </GlassCard>
            ),
          },
        ]}
      />
    </div>
  );
}
