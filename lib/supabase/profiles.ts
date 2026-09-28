"use server";

import { revalidatePath } from "next/cache";

import { createClient, getServerUser } from "./server";
import { isHr } from "./roles";
import { CERTIFICATE_COMPANIES, type CertificateCompany } from "./certificates";

/* ---------- Types ---------- */

export type ProfileStatus = "pending" | "active" | "completed" | "inactive";

export type ProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: "hr" | "intern";
  avatar_url: string | null;
  created_at: string | null;
  phone: string | null;
  location: string | null;
  bio: string | null;
  skills: string[];
  learning_goals: string | null;
  preferred_tech: string[];
  education: string | null;
  college: string | null;
  degree: string | null;
  grad_year: number | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  resume_url: string | null;
  emergency_contact: string | null;
  status: ProfileStatus;
  department: string | null;
  batch: string | null;
  mentor: string | null;
  assigned_hr: string | null;
  employee_id: string | null;
  designation: string | null;
  last_seen_at: string | null;
  github_username: string | null;
  github_id: string | null;
  github_url: string | null;
};

export type GithubIdentity = {
  username: string | null;
  displayName: string | null;
  email: string | null;
  avatarUrl: string | null;
  githubId: string | null;
  profileUrl: string | null;
  provider: string | null;
};

export type ProfileStats = {
  attendancePct: number | null;
  markedDays: number;
  presentDays: number;
  lateDays: number;
  halfDays: number;
  leaveDays: number;
  totalCourses: number;
  enrolledCourses: number;
  completedCourses: number;
  projectsCount: number;
  completedProjects: number;
  assignmentsTotal: number;
  certificatesCount: number;
  pendingLeaves: number;
};

export type ProjectRow = {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  technologies: string[];
  status: "planned" | "in_progress" | "completed";
  start_date: string | null;
  end_date: string | null;
  repo_url: string | null;
  created_at: string;
};

export type CertificateRow = {
  id: string;
  user_id: string;
  course_name: string;
  completion_date: string;
  certificate_id: string;
  awarded_by: string | null;
  created_at: string;
  company: CertificateCompany;
  date_from: string | null;
  date_to: string | null;
  signed_by: string | null;
};

export type EnrollmentRow = {
  id: string;
  user_id: string;
  course_id: string;
  progress: number;
  completed: boolean;
  enrolled_at: string;
  completed_at: string | null;
  course_title?: string;
  course_icon?: string | null;
};

export type TimelineEvent = {
  date: string;
  label: string;
  detail: string | null;
  kind:
    | "joined"
    | "enrolled"
    | "completed"
    | "attendance"
    | "leave"
    | "project"
    | "certificate";
};

export type ActionResult = { ok: true } | { ok: false; message: string };

/* ---------- Helpers ---------- */

function profileError(message: string): string {
  console.error(`[learnhub] profile write failed: ${message}`);
  if (/row-level security|policy/i.test(message)) {
    return "Database blocked this action. Run lib/supabase/profiles_crm.sql in Supabase SQL Editor.";
  }
  if (/relation .* does not exist|Could not find the table|column .* does not exist/i.test(message)) {
    return "Profile tables missing. Run lib/supabase/profiles_crm.sql in Supabase SQL Editor.";
  }
  return "Something went wrong. Please try again.";
}

async function requireUserId(): Promise<string | null> {
  const user = await getServerUser();
  return user?.id ?? null;
}

/** Attendance % over marked days (leave excluded from denominator). */
function calcAttendancePct(logs: { status: string }[]): {
  pct: number | null;
  marked: number;
  present: number;
  late: number;
  half: number;
  leave: number;
} {
  let present = 0;
  let late = 0;
  let half = 0;
  let leave = 0;
  let absent = 0;
  for (const l of logs) {
    if (l.status === "present") present++;
    else if (l.status === "late") late++;
    else if (l.status === "half_day") half++;
    else if (l.status === "leave") leave++;
    else if (l.status === "absent") absent++;
  }
  const marked = present + late + half + absent;
  if (marked === 0) return { pct: null, marked, present, late, half, leave };
  const pct = Math.round(((present + late + half * 0.5) / marked) * 100);
  return { pct, marked, present, late, half, leave };
}

async function getStatsFor(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
): Promise<ProfileStats> {
  const [logsRes, leavesRes, enrollRes, projRes, certRes, coursesRes, assignRes] =
    await Promise.all([
      supabase.from("attendance_logs").select("status").eq("user_id", userId),
      supabase
        .from("leave_requests")
        .select("id,status")
        .eq("user_id", userId)
        .eq("status", "pending"),
      supabase.from("enrollments").select("id,completed").eq("user_id", userId),
      supabase.from("projects").select("id,status").eq("user_id", userId),
      supabase.from("certificates").select("id").eq("user_id", userId),
      supabase.from("courses").select("id", { count: "exact", head: true }),
      supabase.from("assignments").select("id", { count: "exact", head: true }),
    ]);

  const logs = (logsRes.data ?? []) as { status: string }[];
  const att = calcAttendancePct(logs);
  const enrolls = (enrollRes.data ?? []) as { id: string; completed: boolean }[];
  const projects = (projRes.data ?? []) as { id: string; status: string }[];

  return {
    attendancePct: att.pct,
    markedDays: att.marked,
    presentDays: att.present,
    lateDays: att.late,
    halfDays: att.half,
    leaveDays: att.leave,
    totalCourses: coursesRes.count ?? 0,
    enrolledCourses: enrolls.length,
    completedCourses: enrolls.filter((e) => e.completed).length,
    projectsCount: projects.length,
    completedProjects: projects.filter((p) => p.status === "completed").length,
    assignmentsTotal: assignRes.count ?? 0,
    certificatesCount: (certRes.data ?? []).length,
    pendingLeaves: (leavesRes.data ?? []).length,
  };
}

/* ---------- Intern: own profile ---------- */

/** GitHub OAuth identity (read-only source of truth for identity fields). */
export async function getAuthIdentity(): Promise<GithubIdentity | null> {
  const userId = await requireUserId();
  if (!userId) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const identities = (user.identities ?? []) as {
    provider?: string;
    identity_data?: Record<string, unknown>;
  }[];
  const gh = identities.find((i) => i.provider === "github");
  const ghData = (gh?.identity_data ?? {}) as Record<string, unknown>;
  const str = (v: unknown): string | null =>
    typeof v === "string" && v.length > 0 ? v : null;

  const username =
    str(meta.user_name) ?? str(meta.preferred_username) ?? str(ghData.user_name);
  const githubId =
    str(ghData.id) ?? (meta.provider_id != null ? String(meta.provider_id) : null);

  return {
    username,
    displayName: str(meta.name) ?? str(meta.full_name),
    email: user.email ?? null,
    avatarUrl: str(meta.avatar_url),
    githubId,
    profileUrl: username ? `https://github.com/${username}` : null,
    provider: gh?.provider ?? (user.app_metadata?.provider as string | undefined) ?? null,
  };
}

export async function getMyProfile(): Promise<{
  profile: ProfileRow | null;
  identity: GithubIdentity | null;
  stats: ProfileStats | null;
} | null> {
  const userId = await requireUserId();
  if (!userId) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").eq("id", userId).single();
  if (!data) return null;
  const [identity, stats] = await Promise.all([
    getAuthIdentity(),
    getStatsFor(supabase, userId),
  ]);
  return { profile: data as ProfileRow, identity, stats };
}

const LEARNHUB_EDITABLE = [
  "full_name",
  "phone",
  "location",
  "bio",
  "skills",
  "learning_goals",
  "preferred_tech",
  "education",
  "college",
  "degree",
  "grad_year",
  "linkedin_url",
  "portfolio_url",
  "resume_url",
  "emergency_contact",
] as const;

export async function updateMyProfile(input: {
  full_name?: string | null;
  phone?: string | null;
  location?: string | null;
  bio?: string | null;
  skills?: string[];
  learning_goals?: string | null;
  preferred_tech?: string[];
  education?: string | null;
  college?: string | null;
  degree?: string | null;
  grad_year?: number | null;
  linkedin_url?: string | null;
  portfolio_url?: string | null;
  resume_url?: string | null;
  emergency_contact?: string | null;
}): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return { ok: false, message: "Sign in first." };

  const patch: Record<string, unknown> = {};
  for (const key of LEARNHUB_EDITABLE) {
    if (key in input) {
      const v = input[key as keyof typeof input];
      patch[key] = typeof v === "string" ? (v.trim() === "" ? null : v.trim()) : (v ?? null);
    }
  }
  if (Object.keys(patch).length === 0) return { ok: true };

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update(patch).eq("id", userId);
  if (error) return { ok: false, message: profileError(error.message) };
  revalidatePath("/profile");
  return { ok: true };
}

export async function updateMyPassword(newPassword: string): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return { ok: false, message: "Sign in first." };
  if (!newPassword || newPassword.length < 6) {
    return { ok: false, message: "Password must be at least 6 characters." };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, message: profileError(error.message) };
  return { ok: true };
}

/* ---------- Intern: projects (own) ---------- */

export async function listMyProjects(): Promise<ProjectRow[]> {
  const userId = await requireUserId();
  if (!userId) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return (data ?? []) as ProjectRow[];
}

export async function saveProject(input: {
  id?: string;
  name: string;
  description?: string | null;
  technologies?: string[];
  status?: "planned" | "in_progress" | "completed";
  start_date?: string | null;
  end_date?: string | null;
  repo_url?: string | null;
}): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return { ok: false, message: "Sign in first." };
  const name = input.name.trim();
  if (!name) return { ok: false, message: "Project name is required." };
  const supabase = await createClient();
  const row = {
    name,
    description: input.description?.trim() || null,
    technologies: input.technologies ?? [],
    status: input.status ?? "in_progress",
    start_date: input.start_date || null,
    end_date: input.end_date || null,
    repo_url: input.repo_url?.trim() || null,
  };
  const { error } = input.id
    ? await supabase.from("projects").update(row).eq("id", input.id).eq("user_id", userId)
    : await supabase.from("projects").insert({ ...row, user_id: userId });
  if (error) return { ok: false, message: profileError(error.message) };
  revalidatePath("/profile");
  return { ok: true };
}

export async function deleteProject(id: string): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return { ok: false, message: "Sign in first." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { ok: false, message: profileError(error.message) };
  revalidatePath("/profile");
  return { ok: true };
}

/* ---------- Intern: enrollments + certificates (own read) ---------- */

export async function listMyEnrollments(): Promise<EnrollmentRow[]> {
  const userId = await requireUserId();
  if (!userId) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("enrollments")
    .select("*, courses(title,icon)")
    .eq("user_id", userId)
    .order("enrolled_at", { ascending: false });
  return ((data ?? []) as (EnrollmentRow & { courses: { title: string; icon: string | null } | null })[]).map(
    (e) => ({
      ...e,
      course_title: e.courses?.title,
      course_icon: e.courses?.icon,
    }),
  );
}

export async function listMyCertificates(): Promise<CertificateRow[]> {
  const userId = await requireUserId();
  if (!userId) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("certificates")
    .select("*")
    .eq("user_id", userId)
    .order("completion_date", { ascending: false });
  return (data ?? []) as CertificateRow[];
}

export async function listCoursesBrief(): Promise<
  { id: string; title: string; icon: string | null }[]
> {
  const supabase = await createClient();
  const { data } = await supabase.from("courses").select("id,title,icon").order("title");
  return (data ?? []) as { id: string; title: string; icon: string | null }[];
}

export async function enrollInCourse(courseId: string): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return { ok: false, message: "Sign in first." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("enrollments")
    .upsert({ user_id: userId, course_id: courseId }, { onConflict: "user_id,course_id", ignoreDuplicates: true });
  if (error) return { ok: false, message: profileError(error.message) };
  revalidatePath("/profile");
  return { ok: true };
}

/* ---------- HR: stats + directory ---------- */

export type HrStats = {
  totalInterns: number;
  activeInterns: number;
  pendingInterns: number;
  completedInterns: number;
  activeCourses: number;
  pendingLeaves: number;
  pendingRegularizations: number;
  avgAttendance: number | null;
  totalAssignments: number;
};

export async function getHrStats(): Promise<HrStats | null> {
  if (!(await isHr())) return null;
  const supabase = await createClient();
  const [profilesRes, coursesRes, leavesRes, regRes, logsRes, assignRes] = await Promise.all([
    supabase.from("profiles").select("id,status").eq("role", "intern"),
    supabase.from("courses").select("id", { count: "exact", head: true }),
    supabase.from("leave_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase
      .from("attendance_logs")
      .select("id", { count: "exact", head: true })
      .eq("is_regularized", false)
      .not("regularize_reason", "is", null),
    supabase.from("attendance_logs").select("status"),
    supabase.from("assignments").select("id", { count: "exact", head: true }),
  ]);
  const interns = (profilesRes.data ?? []) as { id: string; status: string }[];
  const att = calcAttendancePct((logsRes.data ?? []) as { status: string }[]);
  const by = (s: string) => interns.filter((i) => i.status === s).length;
  return {
    totalInterns: interns.length,
    activeInterns: by("active"),
    pendingInterns: by("pending"),
    completedInterns: by("completed"),
    activeCourses: coursesRes.count ?? 0,
    pendingLeaves: leavesRes.count ?? 0,
    pendingRegularizations: regRes.count ?? 0,
    avgAttendance: att.pct,
    totalAssignments: assignRes.count ?? 0,
  };
}

export type DirectoryRow = {
  profile: ProfileRow;
  attendancePct: number | null;
  markedDays: number;
  projectsCount: number;
  enrolledCount: number;
};

export async function listInternsDetailed(): Promise<DirectoryRow[]> {
  if (!(await isHr())) return [];
  const supabase = await createClient();
  const [profilesRes, logsRes, projRes, enrollRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("role", "intern").order("full_name"),
    supabase.from("attendance_logs").select("user_id,status"),
    supabase.from("projects").select("user_id"),
    supabase.from("enrollments").select("user_id"),
  ]);
  const profiles = (profilesRes.data ?? []) as ProfileRow[];
  const logsBy = new Map<string, { status: string }[]>();
  for (const l of (logsRes.data ?? []) as { user_id: string; status: string }[]) {
    const arr = logsBy.get(l.user_id) ?? [];
    arr.push({ status: l.status });
    logsBy.set(l.user_id, arr);
  }
  const projCount = new Map<string, number>();
  for (const p of (projRes.data ?? []) as { user_id: string }[]) {
    projCount.set(p.user_id, (projCount.get(p.user_id) ?? 0) + 1);
  }
  const enrollCount = new Map<string, number>();
  for (const e of (enrollRes.data ?? []) as { user_id: string }[]) {
    enrollCount.set(e.user_id, (enrollCount.get(e.user_id) ?? 0) + 1);
  }
  return profiles.map((profile) => {
    const att = calcAttendancePct(logsBy.get(profile.id) ?? []);
    return {
      profile,
      attendancePct: att.pct,
      markedDays: att.marked,
      projectsCount: projCount.get(profile.id) ?? 0,
      enrolledCount: enrollCount.get(profile.id) ?? 0,
    };
  });
}

/* ---------- HR: intern details + manage ---------- */

export type InternDetails = {
  profile: ProfileRow;
  stats: ProfileStats;
  logs: { date: string; status: string; check_in_time: string | null; check_out_time: string | null; total_minutes: number }[];
  leaves: { id: string; leave_type: string; start_date: string; end_date: string; status: string; reason: string; created_at: string }[];
  enrollments: EnrollmentRow[];
  projects: ProjectRow[];
  certificates: CertificateRow[];
  timeline: TimelineEvent[];
  hrName: string | null;
  enrolledAssignments: number;
};

export async function getInternDetails(id: string): Promise<InternDetails | null> {
  if (!(await isHr())) return null;
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", id).single();
  if (!profile || (profile as ProfileRow).role !== "intern") return null;
  const p = profile as ProfileRow;

  const [logsRes, leavesRes, enrollRes, projRes, certRes, hrRes, stats] = await Promise.all([
    supabase
      .from("attendance_logs")
      .select("date,status,check_in_time,check_out_time,total_minutes")
      .eq("user_id", id)
      .order("date", { ascending: false })
      .limit(60),
    supabase
      .from("leave_requests")
      .select("id,leave_type,start_date,end_date,status,reason,created_at")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.from("enrollments").select("*, courses(title,icon)").eq("user_id", id),
    supabase.from("projects").select("*").eq("user_id", id).order("created_at", { ascending: false }),
    supabase.from("certificates").select("*").eq("user_id", id).order("completion_date", { ascending: false }),
    p.assigned_hr
      ? supabase.from("profiles").select("full_name").eq("id", p.assigned_hr).maybeSingle()
      : Promise.resolve({ data: null }),
    getStatsFor(supabase, id),
  ]);

  const enrollments = (
    (enrollRes.data ?? []) as (EnrollmentRow & { courses: { title: string; icon: string | null } | null })[]
  ).map((e) => ({ ...e, course_title: e.courses?.title, course_icon: e.courses?.icon }));

  const logs = (logsRes.data ?? []) as InternDetails["logs"];
  const leaves = (leavesRes.data ?? []) as InternDetails["leaves"];
  const projects = (projRes.data ?? []) as ProjectRow[];
  const certificates = (certRes.data ?? []) as CertificateRow[];

  const timeline: TimelineEvent[] = [];
  if (p.created_at) {
    timeline.push({ date: p.created_at, label: "Joined LearnHub", detail: "Intern profile created", kind: "joined" });
  }
  for (const e of enrollments) {
    timeline.push({
      date: e.enrolled_at,
      label: `Enrolled in ${e.course_title ?? "a course"}`,
      detail: null,
      kind: "enrolled",
    });
    if (e.completed && e.completed_at) {
      timeline.push({ date: e.completed_at, label: `Completed ${e.course_title ?? "a course"}`, detail: null, kind: "completed" });
    }
  }
  for (const l of logs.slice(0, 8)) {
    timeline.push({
      date: l.date,
      label: l.status === "leave" ? "On leave" : `Marked ${l.status.replace("_", " ")}`,
      detail: l.check_in_time ? `In ${new Date(l.check_in_time).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}` : null,
      kind: "attendance",
    });
  }
  for (const l of leaves.slice(0, 5)) {
    timeline.push({ date: l.created_at, label: `Applied for ${l.leave_type} leave`, detail: `${l.start_date} → ${l.end_date} · ${l.status}`, kind: "leave" });
  }
  for (const pr of projects) {
    timeline.push({ date: pr.created_at, label: `Added project ${pr.name}`, detail: pr.status.replace("_", " "), kind: "project" });
  }
  for (const c of certificates) {
    timeline.push({ date: c.completion_date, label: `Earned certificate`, detail: c.course_name, kind: "certificate" });
  }
  timeline.sort((a, b) => +new Date(b.date) - +new Date(a.date));

  // Assignments inside enrolled courses (real scope, no submissions table)
  let enrolledAssignments = 0;
  const courseIds = enrollments.map((e) => e.course_id);
  if (courseIds.length > 0) {
    const { data: chapters } = await supabase
      .from("chapters")
      .select("id")
      .in("course_id", courseIds);
    const chapterIds = ((chapters ?? []) as { id: string }[]).map((c) => c.id);
    if (chapterIds.length > 0) {
      const { data: topics } = await supabase
        .from("topics")
        .select("id")
        .in("chapter_id", chapterIds);
      const topicIds = ((topics ?? []) as { id: string }[]).map((t) => t.id);
      if (topicIds.length > 0) {
        const { count } = await supabase
          .from("assignments")
          .select("id", { count: "exact", head: true })
          .in("topic_id", topicIds);
        enrolledAssignments = count ?? 0;
      }
    }
  }

  return {
    profile: p,
    stats,
    logs,
    leaves,
    enrollments,
    projects,
    certificates,
    timeline: timeline.slice(0, 30),
    hrName: ((hrRes.data ?? null) as { full_name: string | null } | null)?.full_name ?? null,
    enrolledAssignments,
  };
}

const HR_MANAGEABLE = [
  "full_name",
  "phone",
  "location",
  "bio",
  "department",
  "batch",
  "mentor",
  "status",
  "assigned_hr",
  "employee_id",
  "designation",
] as const;

export async function updateInternByHr(
  id: string,
  input: Partial<Record<(typeof HR_MANAGEABLE)[number], string | null>>,
): Promise<ActionResult> {
  if (!(await isHr())) return { ok: false, message: "Only HR admins can do this." };
  const patch: Record<string, string | null> = {};
  for (const key of HR_MANAGEABLE) {
    if (key in input) {
      const v = input[key];
      patch[key] = typeof v === "string" ? (v.trim() === "" ? null : v.trim()) : null;
    }
  }
  if (Object.keys(patch).length === 0) return { ok: true };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update(patch).eq("id", id);
  if (error) return { ok: false, message: profileError(error.message) };
  revalidatePath("/admin/interns");
  revalidatePath(`/admin/interns/${id}`);
  revalidatePath("/admin/profile");
  return { ok: true };
}

export async function awardCertificate(input: {
  user_id: string;
  course_name: string;
  completion_date?: string;
  company?: CertificateCompany;
  date_from?: string;
  date_to?: string;
  signed_by?: string;
}): Promise<ActionResult & { id?: string }> {
  if (!(await isHr())) return { ok: false, message: "Only HR admins can do this." };
  const courseName = input.course_name.trim();
  if (!courseName) return { ok: false, message: "Course name is required." };
  const company: CertificateCompany =
    input.company === "peacock" ? "peacock" : "adis";
  const me = await getServerUser();
  const supabase = await createClient();
  const certId = `${CERTIFICATE_COMPANIES[company].prefix}-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const { data, error } = await supabase
    .from("certificates")
    .insert({
      user_id: input.user_id,
      course_name: courseName,
      completion_date: input.completion_date || new Date().toISOString().slice(0, 10),
      certificate_id: certId,
      awarded_by: me?.id ?? null,
      company,
      date_from: input.date_from || null,
      date_to: input.date_to || null,
      signed_by: input.signed_by?.trim() || null,
    })
    .select("id")
    .single();
  if (error) return { ok: false, message: profileError(error.message) };
  revalidatePath(`/admin/interns/${input.user_id}`);
  revalidatePath("/profile");
  return { ok: true, id: (data as { id: string } | null)?.id };
}

export async function deleteCertificate(id: string, userId: string): Promise<ActionResult> {
  if (!(await isHr())) return { ok: false, message: "Only HR admins can do this." };
  const supabase = await createClient();
  const { error } = await supabase.from("certificates").delete().eq("id", id);
  if (error) return { ok: false, message: profileError(error.message) };
  revalidatePath(`/admin/interns/${userId}`);
  revalidatePath("/profile");
  return { ok: true };
}

export type CertificateView = CertificateRow & {
  intern_name: string;
  intern_email: string | null;
};

/**
 * Single certificate with intern name for the printable page.
 * RLS: owner reads own, HR reads all — anyone else gets null.
 */
export async function getCertificateById(id: string): Promise<CertificateView | null> {
  const supabase = await createClient();
  const { data: cert } = await supabase
    .from("certificates")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!cert) return null;
  const row = cert as CertificateRow;
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name,email")
    .eq("id", row.user_id)
    .maybeSingle();
  const p = (profile ?? null) as { full_name: string | null; email: string | null } | null;
  return {
    ...row,
    company: row.company === "peacock" ? "peacock" : "adis",
    intern_name: p?.full_name ?? p?.email ?? "Intern",
    intern_email: p?.email ?? null,
  };
}
