"use server";

import { revalidatePath } from "next/cache";

import { isHr } from "./roles";
import { createClient } from "./server";
import { getServerUser } from "./server";

export type AttendanceStatus = "present" | "late" | "half_day" | "absent" | "leave";

export type AttendanceLog = {
  id: string;
  user_id: string;
  date: string;
  check_in_time: string | null;
  check_out_time: string | null;
  total_minutes: number;
  status: AttendanceStatus;
  work_notes: string | null;
  rating: "productive" | "normal" | "blocked" | null;
  is_regularized: boolean;
  regularize_reason: string | null;
};

export type LeaveRequest = {
  id: string;
  user_id: string;
  leave_type: "casual" | "sick" | "academic" | "other";
  start_date: string;
  end_date: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  reviewed_by: string | null;
  review_comment: string | null;
  created_at: string;
};

export type AttendanceSettings = {
  id: number;
  start_time: string;
  late_grace_minutes: number;
  min_half_day_hours: number;
  min_full_day_hours: number;
};

export type ActionResult = { ok: true } | { ok: false; message: string };

export type InternMember = {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
};

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function friendlyError(message: string): string {
  console.error(`[learnhub] attendance write failed: ${message}`);
  if (/unique|duplicate/i.test(message)) {
    return "Attendance for today already exists.";
  }
  if (/row-level security|policy/i.test(message)) {
    return "Database blocked this action. Run lib/supabase/attendance.sql in Supabase SQL Editor.";
  }
  if (/relation .* does not exist|Could not find the table/i.test(message)) {
    return "Tables missing. Run lib/supabase/attendance.sql in Supabase SQL Editor.";
  }
  return "Something went wrong. Please try again.";
}

async function requireHr() {
  if (!(await isHr())) return { ok: false, message: "Only HR admins can do this." } as const;
  return null;
}

/* ---------- Shared reads ---------- */

export async function getAttendanceSettings(): Promise<AttendanceSettings | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("attendance_settings").select("*").eq("id", 1).single();
  return (data ?? null) as AttendanceSettings | null;
}

/** Current signed-in user's profile id, or null when signed out. */
export async function getCurrentUserId(): Promise<string | null> {
  const user = await getServerUser();
  return user?.id ?? null;
}

/** HR roster: every intern profile (order by name). */
export async function listInterns(): Promise<InternMember[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id,email,full_name,avatar_url")
    .eq("role", "intern")
    .order("full_name", { ascending: true, nullsFirst: false });
  return (data ?? []) as InternMember[];
}

/* ---------- Intern: punch in / out ---------- */

export async function punchIn(): Promise<ActionResult> {
  const userId = await getCurrentUserId();
  if (!userId) return { ok: false, message: "Sign in first." };

  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("attendance_logs")
    .select("id")
    .eq("user_id", userId)
    .eq("date", todayKey())
    .maybeSingle();
  if (existing) return { ok: false, message: "You already punched in today." };

  const settings = await getAttendanceSettings();
  const now = new Date();
  let status: AttendanceStatus = "present";
  if (settings) {
    const [h, m] = settings.start_time.split(":").map(Number);
    const cutoff = new Date(now);
    cutoff.setHours(h, m + settings.late_grace_minutes, 0, 0);
    if (now > cutoff) status = "late";
  }

  const { error } = await supabase.from("attendance_logs").insert({
    user_id: userId,
    date: todayKey(),
    check_in_time: now.toISOString(),
    status,
  });
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath("/attendance");
  return { ok: true };
}

export async function punchOut(input: {
  work_notes?: string;
  rating?: "productive" | "normal" | "blocked";
}): Promise<ActionResult> {
  const userId = await getCurrentUserId();
  if (!userId) return { ok: false, message: "Sign in first." };

  const supabase = await createClient();
  const { data: log } = await supabase
    .from("attendance_logs")
    .select("id, check_in_time")
    .eq("user_id", userId)
    .eq("date", todayKey())
    .maybeSingle();

  if (!log) return { ok: false, message: "Punch in first, then punch out." };
  if (!log.check_in_time) return { ok: false, message: "Missing check-in time." };

  const now = new Date();
  const checkIn = new Date(log.check_in_time);
  const totalMinutes = Math.max(0, Math.round((now.getTime() - checkIn.getTime()) / 60000));

  const settings = await getAttendanceSettings();
  let status: AttendanceStatus = "present";
  if (settings) {
    const halfDayMinutes = Math.round(settings.min_half_day_hours * 60);
    if (totalMinutes < halfDayMinutes) status = "half_day";
    else {
      const [h, m] = settings.start_time.split(":").map(Number);
      const cutoff = new Date(now);
      cutoff.setHours(h, m + settings.late_grace_minutes, 0, 0);
      status = checkIn > cutoff ? "late" : "present";
    }
  }

  const workNotes = input.work_notes?.trim() || null;
  const { error } = await supabase
    .from("attendance_logs")
    .update({
      check_out_time: now.toISOString(),
      total_minutes: totalMinutes,
      status,
      work_notes: workNotes,
      rating: input.rating ?? null,
    })
    .eq("id", log.id);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath("/attendance");
  return { ok: true };
}

export async function deleteTodayLog(): Promise<ActionResult> {
  const userId = await getCurrentUserId();
  if (!userId) return { ok: false, message: "Sign in first." };

  const supabase = await createClient();
  const { data: log } = await supabase
    .from("attendance_logs")
    .select("id")
    .eq("user_id", userId)
    .eq("date", todayKey())
    .maybeSingle();
  if (!log) return { ok: false, message: "No punch to undo." };

  const { error } = await supabase.from("attendance_logs").delete().eq("id", log.id);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath("/attendance");
  return { ok: true };
}

/* ---------- Intern: month data (own) ---------- */

export async function getMyMonth(year: number, month: number): Promise<{
  logs: Record<string, AttendanceLog>;
  leaves: LeaveRequest[];
  stats: {
    presentCount: number;
    lateCount: number;
    halfDayCount: number;
    totalMinutes: number;
    avgIn: string | null;
  };
}> {
  const userId = await getCurrentUserId();
  const supabase = await createClient();

  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = new Date(year, month, 0);
  const end = `${year}-${String(month).padStart(2, "0")}-${String(endDate.getDate()).padStart(2, "0")}`;

  const [logsRes, leavesRes] = await Promise.all([
    supabase
      .from("attendance_logs")
      .select("id,user_id,date,check_in_time,check_out_time,total_minutes,status,work_notes,rating,is_regularized,regularize_reason")
      .eq("user_id", userId)
      .gte("date", start)
      .lte("date", end),
    supabase
      .from("leave_requests")
      .select("id,user_id,leave_type,start_date,end_date,reason,status,reviewed_by,review_comment,created_at")
      .eq("user_id", userId),
  ]);

  const logs: Record<string, AttendanceLog> = {};
  for (const log of logsRes.data ?? []) {
    logs[log.date] = log as AttendanceLog;
  }

  const leaves = (leavesRes.data ?? []) as LeaveRequest[];
  let totalMinutes = 0;
  let presentCount = 0;
  let lateCount = 0;
  let halfDayCount = 0;
  const inTimes: number[] = [];
  for (const log of Object.values(logs)) {
    if (log.status === "late") lateCount++;
    else if (log.status === "half_day") halfDayCount++;
    else if (log.status === "present") presentCount++;
    totalMinutes += log.total_minutes;
    if (log.check_in_time) inTimes.push(new Date(log.check_in_time).getTime());
  }
  const avgInTime = inTimes.length
    ? new Date(new Date(inTimes.reduce((a, b) => a + b, 0) / inTimes.length).getTime())
    : null;

  return {
    logs,
    leaves,
    stats: {
      presentCount,
      lateCount,
      halfDayCount,
      totalMinutes,
      avgIn: avgInTime
        ? avgInTime.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
            timeZone: "Asia/Kolkata",
          })
        : null,
    },
  };
}

export async function getMyToday(): Promise<AttendanceLog | null> {
  const userId = await getCurrentUserId();
  if (!userId) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("attendance_logs")
    .select("id,user_id,date,check_in_time,check_out_time,total_minutes,status,work_notes,rating,is_regularized,regularize_reason")
    .eq("user_id", userId)
    .eq("date", todayKey())
    .maybeSingle();
  return (data ?? null) as AttendanceLog | null;
}

/* ---------- Intern: leave ---------- */

export async function submitLeaveRequest(input: {
  leave_type: "casual" | "sick" | "academic" | "other";
  start_date: string;
  end_date: string;
  reason: string;
}): Promise<ActionResult> {
  const userId = await getCurrentUserId();
  if (!userId) return { ok: false, message: "Sign in first." };

  const type = input.leave_type;
  if (!["casual", "sick", "academic", "other"].includes(type)) {
    return { ok: false, message: "Unknown leave type." };
  }
  if (!input.start_date || !input.end_date) {
    return { ok: false, message: "Pick a date range." };
  }
  const reason = input.reason.trim();
  if (!reason) return { ok: false, message: "Add a reason." };
  if (input.end_date < input.start_date) {
    return { ok: false, message: "End date must be after start date." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("leave_requests").insert({
    user_id: userId,
    leave_type: type,
    start_date: input.start_date,
    end_date: input.end_date,
    reason,
  });
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath("/attendance");
  return { ok: true };
}

export async function cancelLeaveRequest(id: string): Promise<ActionResult> {
  const userId = await getCurrentUserId();
  if (!userId) return { ok: false, message: "Sign in first." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("leave_requests")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .eq("status", "pending");
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath("/attendance");
  revalidatePath("/admin/attendance");
  return { ok: true };
}

/* ---------- HR: live board ---------- */

export async function getAdminLiveBoard(): Promise<{
  interns: InternMember[];
  todayLogs: AttendanceLog[];
  todayLeaves: LeaveRequest[];
  settings: AttendanceSettings | null;
  errors: string[];
}> {
  const supabase = await createClient();
  const key = todayKey();
  const [rosterRes, logsRes, leavesRes, settings] = await Promise.all([
    supabase
      .from("profiles")
      .select("id,email,full_name,avatar_url")
      .eq("role", "intern")
      .order("full_name", { ascending: true, nullsFirst: false }),
    supabase.from("attendance_logs").select("*").eq("date", key),
    supabase.from("leave_requests").select("*").eq("status", "approved"),
    getAttendanceSettings(),
  ]);

  const errors: string[] = [];
  if (rosterRes.error) errors.push(`Roster read failed: ${rosterRes.error.message}`);
  if (logsRes.error) errors.push(`Today's logs read failed: ${logsRes.error.message}`);
  if (leavesRes.error) errors.push(`Leaves read failed: ${leavesRes.error.message}`);

  const interns = ((rosterRes.data ?? []) as InternMember[]).slice();
  const todayLogs = ((logsRes.data ?? []) as AttendanceLog[]).slice();

  // Resilience: a punch must never be invisible. If a log owner is missing
  // from the roster (profile row created before the signup trigger, or a
  // different role value), fetch their profile and append them.
  const rosterIds = new Set(interns.map((i) => i.id));
  const orphanIds = [...new Set(todayLogs.map((l) => l.user_id))].filter(
    (id) => !rosterIds.has(id),
  );
  if (orphanIds.length > 0) {
    const { data: extra, error: extraError } = await supabase
      .from("profiles")
      .select("id,email,full_name,avatar_url")
      .in("id", orphanIds);
    if (extraError) {
      errors.push(`Extra profiles read failed: ${extraError.message}`);
    }
    const found = new Map(((extra ?? []) as InternMember[]).map((p) => [p.id, p]));
    for (const id of orphanIds) {
      const p = found.get(id);
      interns.push(
        p ?? { id, email: "Unknown member", full_name: "Unknown member", avatar_url: null },
      );
    }
  }

  const todayLeaves = ((leavesRes.data ?? []) as LeaveRequest[]).filter(
    (l) => l.start_date <= key && l.end_date >= key,
  );

  return { interns, todayLogs, todayLeaves, settings, errors };
}

export async function getAdminMonth(year: number, month: number): Promise<{
  interns: InternMember[];
  logs: AttendanceLog[];
  leaves: LeaveRequest[];
  settings: AttendanceSettings | null;
}> {
  const supabase = await createClient();
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = new Date(year, month, 0);
  const end = `${year}-${String(month).padStart(2, "0")}-${String(endDate.getDate()).padStart(2, "0")}`;

  const [interns, logsRes, leavesRes, settings] = await Promise.all([
    listInterns(),
    supabase
      .from("attendance_logs")
      .select("*")
      .gte("date", start)
      .lte("date", end),
    supabase.from("leave_requests").select("*").eq("status", "approved"),
    getAttendanceSettings(),
  ]);

  return {
    interns,
    logs: (logsRes.data ?? []) as AttendanceLog[],
    leaves: (leavesRes.data ?? []) as LeaveRequest[],
    settings,
  };
}

/* ---------- HR: day summary for register ---------- */

export async function getAdminDaySummary(dateKey: string): Promise<{
  interns: InternMember[];
  logs: AttendanceLog[];
  leaves: LeaveRequest[];
  settings: AttendanceSettings | null;
}> {
  const supabase = await createClient();
  const [interns, logsRes, leavesRes, settings] = await Promise.all([
    listInterns(),
    supabase.from("attendance_logs").select("*").eq("date", dateKey),
    supabase.from("leave_requests").select("*").eq("status", "approved"),
    getAttendanceSettings(),
  ]);
  return {
    interns,
    logs: (logsRes.data ?? []) as AttendanceLog[],
    leaves: (leavesRes.data ?? []) as LeaveRequest[],
    settings,
  };
}

export async function getPendingLeaves(): Promise<LeaveRequest[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("leave_requests")
    .select("id,user_id,leave_type,start_date,end_date,reason,status,reviewed_by,review_comment,created_at")
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  return (data ?? []) as LeaveRequest[];
}

export async function getRecentLeaves(): Promise<LeaveRequest[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("leave_requests")
    .select("id,user_id,leave_type,start_date,end_date,reason,status,reviewed_by,review_comment,created_at")
    .order("created_at", { ascending: false })
    .limit(12);
  return (data ?? []) as LeaveRequest[];
}

/* ---------- HR: actions ---------- */

export async function reviewLeave(
  id: string,
  approve: boolean,
  comment?: string,
): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;

  const reviewer = await getCurrentUserId();
  const supabase = await createClient();
  const { data: leave } = await supabase
    .from("leave_requests")
    .select("id,user_id,start_date,end_date")
    .eq("id", id)
    .single();
  if (!leave) return { ok: false, message: "Leave request not found." };

  const { error } = await supabase
    .from("leave_requests")
    .update({
      status: approve ? "approved" : "rejected",
      reviewed_by: reviewer,
      review_comment: comment?.trim() || null,
    })
    .eq("id", id);
  if (error) return { ok: false, message: friendlyError(error.message) };

  if (approve) {
    const days: { user_id: string; date: string; status: "leave" }[] = [];
    const cursor = new Date(`${leave.start_date}T00:00:00`);
    const end = new Date(`${leave.end_date}T00:00:00`);
    while (cursor <= end) {
      days.push({
        user_id: leave.user_id,
        date: cursor.toISOString().slice(0, 10),
        status: "leave",
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    const { error: logError } = await supabase
      .from("attendance_logs")
      .upsert(days, { onConflict: "user_id,date" });
    if (logError) {
      console.error(`[learnhub] leave log upsert failed: ${logError.message}`);
    }
  }

  revalidatePath("/admin/attendance");
  revalidatePath("/attendance");
  return { ok: true };
}

export async function updateAttendanceOverride(
  id: string,
  input: { status?: AttendanceStatus; work_notes?: string | null; rating?: string | null; check_in_time?: string | null; check_out_time?: string | null; total_minutes?: number },
): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  if (!id) return { ok: false, message: "Missing attendance record." };

  const supabase = await createClient();
  const { error } = await supabase.from("attendance_logs").update(input).eq("id", id);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath("/admin/attendance");
  revalidatePath("/attendance");
  return { ok: true };
}

export async function updateAttendanceSettings(input: {
  start_time?: string;
  late_grace_minutes?: number;
  min_half_day_hours?: number;
  min_full_day_hours?: number;
}): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;

  const supabase = await createClient();
  const { error } = await supabase
    .from("attendance_settings")
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath("/admin/attendance");
  revalidatePath("/attendance");
  return { ok: true };
}

/* ---------- Intern: regularization (missed punch) ---------- */

export async function submitRegularization(input: {
  date: string;
  check_in_time: string;
  check_out_time?: string;
  reason: string;
}): Promise<ActionResult> {
  const userId = await getCurrentUserId();
  if (!userId) return { ok: false, message: "Sign in first." };

  const date = input.date.trim();
  const reason = input.reason.trim();
  if (!date || !reason) return { ok: false, message: "Pick a date and add a reason." };
  if (!input.check_in_time) return { ok: false, message: "Add an approximate check-in time." };

  const today = todayKey();
  if (date > today) return { ok: false, message: "You can't regularize a future date." };
  if (date === today) return { ok: false, message: "Use Punch In/Out for today." };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("attendance_logs")
    .select("id,is_regularized,regularize_reason")
    .eq("user_id", userId)
    .eq("date", date)
    .maybeSingle();
  if (existing?.is_regularized) {
    return { ok: false, message: "This date is already regularized." };
  }
  if (existing && !existing.is_regularized && existing.regularize_reason) {
    return { ok: false, message: "A regularization request for this date is already pending." };
  }

  const settings = await getAttendanceSettings();
  const checkIn = new Date(`${date}T${input.check_in_time}:00`);
  const checkOut = input.check_out_time ? new Date(`${date}T${input.check_out_time}:00`) : null;

  let status: AttendanceStatus = "present";
  if (settings) {
    const [h, m] = settings.start_time.split(":").map(Number);
    const cutoff = new Date(checkIn);
    cutoff.setHours(h, m + settings.late_grace_minutes, 0, 0);
    if (checkIn > cutoff) status = "late";
  }
  const totalMinutes = checkOut
    ? Math.max(0, Math.round((checkOut.getTime() - checkIn.getTime()) / 60000))
    : 0;
  if (checkOut && settings) {
    const halfDayMinutes = Math.round(settings.min_half_day_hours * 60);
    if (totalMinutes < halfDayMinutes) status = "half_day";
  }

  if (existing) {
    const { error } = await supabase
      .from("attendance_logs")
      .update({
        check_in_time: checkIn.toISOString(),
        check_out_time: checkOut?.toISOString() ?? null,
        total_minutes: totalMinutes,
        status,
        is_regularized: false,
        regularize_reason: reason,
      })
      .eq("id", existing.id);
    if (error) return { ok: false, message: friendlyError(error.message) };
  } else {
    const { error } = await supabase.from("attendance_logs").insert({
      user_id: userId,
      date,
      check_in_time: checkIn.toISOString(),
      check_out_time: checkOut?.toISOString() ?? null,
      total_minutes: totalMinutes,
      status,
      is_regularized: false,
      regularize_reason: reason,
    });
    if (error) return { ok: false, message: friendlyError(error.message) };
  }

  revalidatePath("/attendance");
  revalidatePath("/admin/attendance");
  return { ok: true };
}

export async function getMyRegularizations(): Promise<AttendanceLog[]> {
  const userId = await getCurrentUserId();
  if (!userId) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("attendance_logs")
    .select("id,user_id,date,check_in_time,check_out_time,total_minutes,status,work_notes,rating,is_regularized,regularize_reason")
    .eq("user_id", userId)
    .not("regularize_reason", "is", null)
    .order("date", { ascending: false })
    .limit(30);
  return (data ?? []) as AttendanceLog[];
}

export async function getPendingRegularizations(): Promise<
  Array<AttendanceLog & { member: InternMember | null }>
> {
  const supabase = await createClient();
  const [logsRes, roster] = await Promise.all([
    supabase
      .from("attendance_logs")
      .select("id,user_id,date,check_in_time,check_out_time,total_minutes,status,work_notes,rating,is_regularized,regularize_reason")
      .eq("is_regularized", false)
      .not("regularize_reason", "is", null)
      .order("date", { ascending: false })
      .limit(100),
    listInterns(),
  ]);
  const byId = new Map(roster.map((r) => [r.id, r]));
  return (logsRes.data ?? []).map(
    (l) => ({ ...(l as AttendanceLog), member: byId.get(l.user_id) ?? null }),
  );
}

export async function reviewRegularization(
  id: string,
  approve: boolean,
): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;

  const supabase = await createClient();
  const { data: log } = await supabase
    .from("attendance_logs")
    .select("id")
    .eq("id", id)
    .single();
  if (!log) return { ok: false, message: "Request not found." };

  if (approve) {
    const { error } = await supabase
      .from("attendance_logs")
      .update({ is_regularized: true })
      .eq("id", id);
    if (error) return { ok: false, message: friendlyError(error.message) };
  } else {
    const { error } = await supabase.from("attendance_logs").delete().eq("id", id);
    if (error) return { ok: false, message: friendlyError(error.message) };
  }

  revalidatePath("/admin/attendance");
  revalidatePath("/attendance");
  return { ok: true };
}

/* ---------- Date helpers live in attendance-utils.ts (shared, non-server) ---------- */