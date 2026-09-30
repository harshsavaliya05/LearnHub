"use server";

import { revalidatePath } from "next/cache";

import { dateKey } from "./attendance-utils";
import {
  breakOverlapMinutes,
  formatBreakLabel,
  isInBreak,
  workingMinutes,
} from "./attendance-utils";
import {
  markMyTasksInProgress,
  markMyTasksReported,
  markUserTasksMissing,
} from "./daily_tasks";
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
  repo_url: string | null;
  is_regularized: boolean;
  regularize_reason: string | null;
  is_auto_checkout: boolean;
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
  auto_checkout_time: string;
  break_start: string | null;
  break_end: string | null;
  weekly_off_weekday: number | null;
};

export type Holiday = {
  date: string;
  title: string;
};

export type OfficeClosed = { kind: "weekly-off" | "holiday"; title: string } | null;

export type ActionResult = { ok: true } | { ok: false; message: string };

const LOG_COLUMNS =
  "id,user_id,date,check_in_time,check_out_time,total_minutes,status,work_notes,rating,repo_url,is_regularized,regularize_reason,is_auto_checkout";
/** Pre-migration databases lack repo_url — retry without it instead of failing. */
const LOG_COLUMNS_LEGACY = LOG_COLUMNS.replace(",repo_url", "");
/** Auto-check verdict columns (lib/supabase/auto_check.sql) — optional. */
const LOG_COLUMNS_CHECK = `${LOG_COLUMNS},check_status,check_result,check_updated_at`;

export type CheckState = {
  status: "unchecked" | "checking" | "verified" | "failed" | "unclear";
  result: import("@/lib/auto-check/types").CheckResult | null;
  updatedAt: string | null;
};

function withCheck(row: unknown): CheckState {
  const r = (row ?? {}) as { check_status?: string; check_result?: CheckState["result"]; check_updated_at?: string | null };
  const s = r.check_status;
  return {
    status: s === "verified" || s === "failed" || s === "unclear" || s === "checking" ? s : "unchecked",
    result: r.check_result ?? null,
    updatedAt: r.check_updated_at ?? null,
  };
}

/** Today's auto-check verdict for the signed-in intern (defaults when unset). */
export async function getMyTodayCheck(): Promise<CheckState> {
  const fallback: CheckState = { status: "unchecked", result: null, updatedAt: null };
  try {
    const userId = await getCurrentUserId();
    if (!userId) return fallback;
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("attendance_logs")
      .select("check_status,check_result,check_updated_at")
      .eq("user_id", userId)
      .eq("date", todayKey())
      .maybeSingle();
    if (error || !data) return fallback;
    return withCheck(data);
  } catch {
    return fallback;
  }
}

function withRepoUrl<T>(row: T | null): (T & { repo_url: string | null }) | null {
  if (!row) return null;
  return { repo_url: null, ...row };
}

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

/** IST date key for a given Date (avoids UTC shift issues). */
function istDateKey(d: Date): string {
  const parts = d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  return parts;
}

/** Current IST time as Date. */
function nowIst(): Date {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
}

/**
 * Auto punch-out: closes today's (or yesterday's) open logs at the
 * configured auto_checkout_time. Runs on every page load — no cron needed.
 * Silent: never throws, never blocks the page.
 */
async function autoCheckoutOlderLogs(): Promise<void> {
  try {
    const supabase = await createClient();
    const { data: settings } = await supabase
      .from("attendance_settings")
      .select("auto_checkout_time,break_start,break_end")
      .eq("id", 1)
      .maybeSingle();

    const autoTime = settings?.auto_checkout_time || "18:30:00";
    const [acH, acM] = autoTime.split(":").map(Number);

    const ist = nowIst();
    const todayStr = istDateKey(ist);

    // Build the auto-checkout datetime for today in IST, then convert to UTC
    const checkoutToday = new Date(ist);
    checkoutToday.setHours(acH, acM, 0, 0);
    const checkoutUtcMs = checkoutToday.getTime() - ist.getTime() + Date.now();

    // Also handle yesterday (user never came back)
    const yesterday = new Date(ist);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = istDateKey(yesterday);

    const checkoutYesterday = new Date(yesterday);
    checkoutYesterday.setHours(acH, acM, 0, 0);
    const checkoutYesterdayUtcMs = checkoutYesterday.getTime() - ist.getTime() + Date.now();

    // Find open logs for today and yesterday
    const { data: openLogs } = await supabase
      .from("attendance_logs")
      .select("id,user_id,date,check_in_time")
      .is("check_out_time", null)
      .not("check_in_time", "is", null)
      .in("date", [todayStr, yesterdayStr]);

    if (!openLogs || openLogs.length === 0) return;

    // One settings read for the whole batch (was N+1 inside the loop).
    const settingsData = await getAttendanceSettings();
    const halfDayMinutes = settingsData ? Math.round(settingsData.min_half_day_hours * 60) : 0;

    for (const log of openLogs) {
      const logDateStr = log.date as string;
      const checkoutMs = logDateStr === todayStr ? checkoutUtcMs : checkoutYesterdayUtcMs;

      // Only auto-checkout if we're past the auto_checkout_time (cheap check first).
      if (Date.now() < checkoutMs) continue;

      const checkInMs = new Date(log.check_in_time!).getTime();
      const grossMinutes = Math.max(0, Math.round((checkoutMs - checkInMs) / 60000));
      const breakMins = breakOverlapMinutes(
        new Date(checkInMs),
        new Date(checkoutMs),
        (settings as { break_start?: string | null } | null)?.break_start ?? null,
        (settings as { break_end?: string | null } | null)?.break_end ?? null,
      );
      const totalMinutes = Math.max(0, grossMinutes - breakMins);

      let status: AttendanceStatus = "present";
      if (settingsData) {
        if (totalMinutes < halfDayMinutes) status = "half_day";
        else {
          const [h, m] = settingsData.start_time.split(":").map(Number);
          const cutoff = new Date(log.check_in_time!);
          const checkInIst = new Date(
            new Date(log.check_in_time!).toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
          );
          checkInIst.setHours(h, m + settingsData.late_grace_minutes, 0, 0);
          const checkInReal = new Date(log.check_in_time!);
          status = checkInReal > cutoff ? "late" : "present";
        }
      }

      await supabase
        .from("attendance_logs")
        .update({
          check_out_time: new Date(checkoutMs).toISOString(),
          total_minutes: totalMinutes,
          status,
          is_auto_checkout: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", log.id);

      // Day ended without a report — open tasks become missing, not silent.
      await markUserTasksMissing(log.user_id as string, logDateStr);
    }
  } catch {
    // Silent — auto-checkout is best-effort, never blocks the page
  }
}

function friendlyError(message: string): string {
  console.error(`[learnhub] attendance write failed: ${message}`);
  if (/unique|duplicate/i.test(message)) {
    return "Attendance for today already exists.";
  }
  if (/row-level security|policy/i.test(message)) {
    return "Database blocked this action. Run lib/supabase/attendance.sql in Supabase SQL Editor.";
  }
  if (/foreign key/i.test(message)) {
    return "Profile record missing. Ask HR to run lib/supabase/hr_role_fix.sql in Supabase SQL Editor, then try again.";
  }
  if (/relation .* does not exist|Could not find the table/i.test(message)) {
    return "Tables missing. Run lib/supabase/attendance.sql in Supabase SQL Editor.";
  }
  if (/repo_url|column .* does not exist|Could not find .* column/i.test(message)) {
    return "Database needs an update. Run lib/supabase/attendance.sql in Supabase SQL Editor, then try again.";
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

/* ---------- Holidays + weekly off (office closed) ---------- */

/** Festival holidays between two dates (inclusive), oldest first. */
export async function getHolidays(from: string, to: string): Promise<Holiday[]> {
  const userId = await getCurrentUserId();
  if (!userId) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("holidays")
    .select("date,title")
    .gte("date", from)
    .lte("date", to)
    .order("date", { ascending: true });
  if (!data) return [];
  return (data as Holiday[]).slice();
}

/** Is a date the weekly off or a festival holiday? Null when open. */
export async function getOfficeClosed(dateKeyStr: string): Promise<OfficeClosed> {
  const userId = await getCurrentUserId();
  if (!userId) return null;
  const supabase = await createClient();
  const [settingsRes, holidayRes] = await Promise.all([
    supabase.from("attendance_settings").select("weekly_off_weekday").eq("id", 1).maybeSingle(),
    supabase.from("holidays").select("title").eq("date", dateKeyStr).maybeSingle(),
  ]);
  if (holidayRes.data) {
    return { kind: "holiday", title: (holidayRes.data as { title: string }).title };
  }
  const off = (settingsRes.data as { weekly_off_weekday?: number | null } | null)?.weekly_off_weekday;
  const weekday = Number.isInteger(off) ? (off as number) : 0;
  if (new Date(`${dateKeyStr}T00:00:00`).getDay() === weekday) {
    return { kind: "weekly-off", title: "" };
  }
  return null;
}

/** HR adds a festival holiday (office closed that day). */
export async function addHoliday(date: string, title: string): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const day = date.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { ok: false, message: "Pick a valid date." };
  const name = title.trim().slice(0, 80) || "Holiday";
  const me = await getServerUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("holidays")
    .upsert({ date: day, title: name, created_by: me?.id ?? null }, { onConflict: "date" });
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath("/admin/attendance");
  revalidatePath("/attendance");
  return { ok: true };
}

/** HR removes a festival holiday. */
export async function deleteHoliday(date: string): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.from("holidays").delete().eq("date", date.trim());
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath("/admin/attendance");
  revalidatePath("/attendance");
  return { ok: true };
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
    .select("id,status")
    .eq("user_id", userId)
    .eq("date", todayKey())
    .maybeSingle();
  if (existing?.status === "leave") {
    return { ok: false, message: "You're on approved leave today — punch is disabled." };
  }
  if (existing) return { ok: false, message: "You already punched in today." };

  const settings = await getAttendanceSettings();
  const now = new Date();
  const closed = await getOfficeClosed(todayKey());
  if (closed) {
    return {
      ok: false,
      message:
        closed.kind === "holiday"
          ? `Office is closed today (${closed.title}) — punch is disabled.`
          : "Office is closed today (weekly off) — punch is disabled.",
    };
  }
  if (settings && isInBreak(now, settings.break_start, settings.break_end)) {
    const label = formatBreakLabel(settings.break_start, settings.break_end);
    return { ok: false, message: `Lunch break is on${label ? ` (${label})` : ""} — punch is paused.` };
  }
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
  // Reveal: today's assigned tasks become in-progress at punch-in.
  await markMyTasksInProgress();
  revalidatePath("/attendance");
  revalidatePath("/daily-tasks");
  return { ok: true };
}

export async function punchOut(): Promise<ActionResult> {
  const userId = await getCurrentUserId();
  if (!userId) return { ok: false, message: "Sign in first." };

  const supabase = await createClient();
  const guard = await supabase
    .from("attendance_logs")
    .select("id,status,check_in_time,repo_url")
    .eq("user_id", userId)
    .eq("date", todayKey())
    .maybeSingle();
  if (guard.error && /repo_url/i.test(guard.error.message)) {
    return { ok: false, message: "Database needs an update. Ask HR to run lib/supabase/attendance.sql in Supabase SQL Editor, then try again." };
  }
  const log = guard.data;

  if (!log) return { ok: false, message: "Punch in first, then punch out." };
  if (log.status === "leave") {
    return { ok: false, message: "You're on approved leave today — punch is disabled." };
  }
  if (!log.check_in_time) return { ok: false, message: "Missing check-in time." };
  const now = new Date();
  const earlySettings = await getAttendanceSettings();
  const closedOut = await getOfficeClosed(todayKey());
  if (closedOut) {
    return {
      ok: false,
      message:
        closedOut.kind === "holiday"
          ? `Office is closed today (${closedOut.title}) — punch is disabled.`
          : "Office is closed today (weekly off) — punch is disabled.",
    };
  }
  if (earlySettings && isInBreak(now, earlySettings.break_start, earlySettings.break_end)) {
    const label = formatBreakLabel(earlySettings.break_start, earlySettings.break_end);
    return { ok: false, message: `Lunch break is on${label ? ` (${label})` : ""} — punch out after the break.` };
  }
  if (!(log.repo_url as string | null)?.trim()) {
    return { ok: false, message: "Add your GitHub repo link in Daily Tasks first, then punch out." };
  }

  // Punch-out needs only the repo link — per-task reporting is gone.
  // (HR assigns the task, intern delivers the repo.)
  const checkIn = new Date(log.check_in_time);
  const settings = earlySettings;
  const totalMinutes = settings
    ? workingMinutes(checkIn, now, settings.break_start, settings.break_end)
    : Math.max(0, Math.round((now.getTime() - checkIn.getTime()) / 60000));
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

  const { error } = await supabase
    .from("attendance_logs")
    .update({
      check_out_time: now.toISOString(),
      total_minutes: totalMinutes,
      status,
    })
    .eq("id", log.id);
  if (error) return { ok: false, message: friendlyError(error.message) };
  // Repo link = work delivered → today's open tasks become reported.
  // (No punch-out without it, so auto-checkout stays the only missing path.)
  await markMyTasksReported();
  revalidatePath("/attendance");
  revalidatePath("/daily-tasks");
  return { ok: true };
}

/** Day-level GitHub repo link: intern pastes it in Daily Tasks. Punch-out requires it. */
export async function saveMyRepoUrl(url: string): Promise<ActionResult> {
  const userId = await getCurrentUserId();
  if (!userId) return { ok: false, message: "Sign in first." };
  const cleaned = url.trim().slice(0, 500);
  if (!cleaned) return { ok: false, message: "Paste your GitHub repo link." };
  if (!/^https:\/\/github\.com\/[^/\s]+\/[^/\s]+/.test(cleaned)) {
    return { ok: false, message: "That doesn't look like a GitHub repo link (https://github.com/user/repo)." };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("attendance_logs")
    .update({ repo_url: cleaned, updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("date", todayKey())
    .not("check_in_time", "is", null);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath("/attendance");
  revalidatePath("/daily-tasks");
  revalidatePath("/admin/daily-tasks");
  return { ok: true };
}

/** Intern history: own repo links for the last `days` days (date → url). */
export async function getMyRepoUrls(days = 20): Promise<Record<string, string>> {
  const userId = await getCurrentUserId();
  if (!userId) return {};
  const n = Math.max(1, Math.min(60, Math.floor(days) || 20));
  const to = todayKey();
  const d = new Date();
  d.setDate(d.getDate() - (n - 1));
  const from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const supabase = await createClient();
  const first = await supabase
    .from("attendance_logs")
    .select("date,repo_url")
    .eq("user_id", userId)
    .gte("date", from)
    .lte("date", to)
    .not("repo_url", "is", null);
  // Migration not run yet (no repo_url column) — nothing to show.
  if (first.error) return {};
  const rows = first.data;
  const out: Record<string, string> = {};
  for (const r of (rows ?? []) as { date: string; repo_url: string | null }[]) {
    if (r.repo_url?.trim()) out[r.date] = r.repo_url.trim();
  }
  return out;
}

/** HR: auto-check verdicts for every intern on a date (user_id → state). */
export async function listCheckStatesByDate(date: string): Promise<Record<string, CheckState>> {
  const out: Record<string, CheckState> = {};
  try {
    if (!(await isHr())) return out;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return out;
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("attendance_logs")
      .select("user_id,check_status,check_result,check_updated_at")
      .eq("date", date);
    if (error || !data) return out;
    for (const r of data as { user_id: string; check_status?: string; check_result?: CheckState["result"]; check_updated_at?: string | null }[]) {
      out[r.user_id] = withCheck(r);
    }
  } catch {
    /* pre-migration or RLS — HR sees no pills, nothing breaks */
  }
  return out;
}

/** HR: repo links for every intern on a date (user_id → url). */
export async function listRepoUrlsByDate(date: string): Promise<Record<string, string>> {
  if (!(await isHr())) return {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return {};
  const supabase = await createClient();
  const { data } = await supabase
    .from("attendance_logs")
    .select("user_id,repo_url")
    .eq("date", date)
    .not("repo_url", "is", null);
  const out: Record<string, string> = {};
  for (const r of (data ?? []) as { user_id: string; repo_url: string | null }[]) {
    if (r.repo_url?.trim()) out[r.user_id] = r.repo_url.trim();
  }
  return out;
}

export async function deleteTodayLog(): Promise<ActionResult> {  const userId = await getCurrentUserId();
  if (!userId) return { ok: false, message: "Sign in first." };

  const supabase = await createClient();
  const { data: log } = await supabase
    .from("attendance_logs")
    .select("id,status")
    .eq("user_id", userId)
    .eq("date", todayKey())
    .maybeSingle();
  if (!log) return { ok: false, message: "No punch to undo." };
  if (log.status === "leave") {
    return { ok: false, message: "Leave day can't be undone here — ask HR to review the leave." };
  }

  const { error } = await supabase.from("attendance_logs").delete().eq("id", log.id);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath("/attendance");
  return { ok: true };
}

/* ---------- Intern: month data (own) ---------- */

export async function getMyMonth(year: number, month: number): Promise<{
  logs: Record<string, AttendanceLog>;
  leaves: LeaveRequest[];
  holidays: Holiday[];
  weeklyOff: number;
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

  const leavesReq = supabase
    .from("leave_requests")
    .select("id,user_id,leave_type,start_date,end_date,reason,status,reviewed_by,review_comment,created_at")
    .eq("user_id", userId);

  const firstLogs = await supabase
    .from("attendance_logs")
    .select(LOG_COLUMNS)
    .eq("user_id", userId)
    .gte("date", start)
    .lte("date", end);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let logRows: Array<Record<string, any>> | null = (firstLogs.data ?? null) as Array<
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Record<string, any>
  > | null;
  // Migration not run yet (no repo_url column) — retry without it.
  if (firstLogs.error && /repo_url/i.test(firstLogs.error.message)) {
    const retry = await supabase
      .from("attendance_logs")
      .select(LOG_COLUMNS_LEGACY)
      .eq("user_id", userId)
      .gte("date", start)
      .lte("date", end);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    logRows = (retry.data ?? null) as Array<Record<string, any>> | null;
  }
  const leavesRes = await leavesReq;

  // Holidays + weekly off for the month (calendar skips them as absent).
  const [holidayRows, settingsRow] = await Promise.all([
    supabase.from("holidays").select("date,title").gte("date", start).lte("date", end),
    supabase.from("attendance_settings").select("weekly_off_weekday").eq("id", 1).maybeSingle(),
  ]);
  const holidays = ((holidayRows.data ?? []) as Holiday[]).slice();
  const weeklyOffRaw = (settingsRow.data as { weekly_off_weekday?: number | null } | null)?.weekly_off_weekday;
  const weeklyOff = Number.isInteger(weeklyOffRaw) ? (weeklyOffRaw as number) : 0;

  const logs: Record<string, AttendanceLog> = {};
  for (const log of logRows ?? []) {
    const row = ("repo_url" in log ? log : withRepoUrl(log)) as AttendanceLog;
    logs[row.date] = row;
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
    holidays,
    weeklyOff,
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

  // Auto-checkout any open logs before fetching (silent, best-effort)
  await autoCheckoutOlderLogs();

  const supabase = await createClient();
  const first = await supabase
    .from("attendance_logs")
    .select(LOG_COLUMNS)
    .eq("user_id", userId)
    .eq("date", todayKey())
    .maybeSingle();
  if (!first.error) return (first.data ?? null) as AttendanceLog | null;
  // Migration not run yet (no repo_url column) — retry without it.
  if (!/repo_url/i.test(first.error.message)) return null;
  const retry = await supabase
    .from("attendance_logs")
    .select(LOG_COLUMNS_LEGACY)
    .eq("user_id", userId)
    .eq("date", todayKey())
    .maybeSingle();
  if (retry.error) return null;
  return withRepoUrl(retry.data) as AttendanceLog | null;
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
  closed: OfficeClosed;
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
    supabase.from("attendance_logs").select(LOG_COLUMNS).eq("date", key),
    supabase
      .from("leave_requests")
      .select("id,user_id,leave_type,start_date,end_date,reason,status,reviewed_by,review_comment,created_at")
      .eq("status", "approved"),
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

  const closed = await getOfficeClosed(key);

  return { interns, todayLogs, todayLeaves, settings, closed, errors };
}

export async function getAdminMonth(year: number, month: number): Promise<{
  interns: InternMember[];
  logs: AttendanceLog[];
  leaves: LeaveRequest[];
  settings: AttendanceSettings | null;
  holidays: Holiday[];
  weeklyOff: number;
}> {
  const supabase = await createClient();
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = new Date(year, month, 0);
  const end = `${year}-${String(month).padStart(2, "0")}-${String(endDate.getDate()).padStart(2, "0")}`;

  const [interns, logsRes, leavesRes, settings] = await Promise.all([
    listInterns(),
    supabase
      .from("attendance_logs")
      .select(LOG_COLUMNS)
      .gte("date", start)
      .lte("date", end),
    supabase
      .from("leave_requests")
      .select("id,user_id,leave_type,start_date,end_date,reason,status,reviewed_by,review_comment,created_at")
      .eq("status", "approved"),
    getAttendanceSettings(),
  ]);

  const { data: holidayRows } = await supabase
    .from("holidays")
    .select("date,title")
    .gte("date", start)
    .lte("date", end);
  const weeklyOffRaw = settings?.weekly_off_weekday;
  const weeklyOff = Number.isInteger(weeklyOffRaw) ? (weeklyOffRaw as number) : 0;

  return {
    interns,
    logs: (logsRes.data ?? []) as AttendanceLog[],
    leaves: (leavesRes.data ?? []) as LeaveRequest[],
    settings,
    holidays: ((holidayRows ?? []) as Holiday[]).slice(),
    weeklyOff,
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
    supabase.from("attendance_logs").select(LOG_COLUMNS).eq("date", dateKey),
    supabase
      .from("leave_requests")
      .select("id,user_id,leave_type,start_date,end_date,reason,status,reviewed_by,review_comment,created_at")
      .eq("status", "approved"),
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

  // Fail-closed ordering: fix the attendance rows FIRST, flip the request
  // status only after. Otherwise a blocked write leaves a ghost state
  // (approved request but punch still on, or vice versa).
  if (approve) {
    const days: { user_id: string; date: string; status: "leave" }[] = [];
    const cursor = new Date(`${leave.start_date}T00:00:00`);
    const end = new Date(`${leave.end_date}T00:00:00`);
    while (cursor <= end) {
      days.push({
        user_id: leave.user_id,
        date: dateKey(cursor),
        status: "leave",
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    const wanted = days.map((d) => d.date);
    const { data: have, error: haveError } = await supabase
      .from("attendance_logs")
      .select("date")
      .eq("user_id", leave.user_id)
      .in("date", wanted);
    if (haveError) return { ok: false, message: friendlyError(haveError.message) };
    const haveSet = new Set((have ?? []).map((r) => (r as { date: string }).date));
    const missing = days.filter((d) => !haveSet.has(d.date));
    if (missing.length > 0) {
      const { error: logError } = await supabase.from("attendance_logs").insert(missing);
      if (logError) return { ok: false, message: friendlyError(logError.message) };
    }
  } else {
    // Remove the auto-created empty leave rows so the intern can punch again.
    // Lower bound extends one day back: rows written before the timezone fix
    // landed one day early and must be cleaned too. Real punches (with
    // check-in times) are never touched.
    const rangeStart = new Date(`${leave.start_date}T00:00:00`);
    rangeStart.setDate(rangeStart.getDate() - 1);
    const { error: cleanupError } = await supabase
      .from("attendance_logs")
      .delete()
      .eq("user_id", leave.user_id)
      .eq("status", "leave")
      .is("check_in_time", null)
      .gte("date", dateKey(rangeStart))
      .lte("date", leave.end_date);
    if (cleanupError) return { ok: false, message: friendlyError(cleanupError.message) };
  }

  const { error } = await supabase
    .from("leave_requests")
    .update({
      status: approve ? "approved" : "rejected",
      reviewed_by: reviewer,
      review_comment: comment?.trim() || null,
    })
    .eq("id", id);
  if (error) return { ok: false, message: friendlyError(error.message) };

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
  auto_checkout_time?: string;
  break_start?: string;
  break_end?: string;
  weekly_off_weekday?: number;
}): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  if (input.break_start && input.break_end && input.break_end <= input.break_start) {
    return { ok: false, message: "Break end must be after break start." };
  }
  if (
    input.weekly_off_weekday !== undefined &&
    (!Number.isInteger(input.weekly_off_weekday) || input.weekly_off_weekday < 0 || input.weekly_off_weekday > 6)
  ) {
    return { ok: false, message: "Pick a valid weekly off day." };
  }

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
    ? workingMinutes(checkIn, checkOut, settings?.break_start ?? null, settings?.break_end ?? null)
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
    .select("id,user_id,date,check_in_time,check_out_time,total_minutes,status,work_notes,rating,repo_url,is_regularized,regularize_reason,is_auto_checkout")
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
      .select("id,user_id,date,check_in_time,check_out_time,total_minutes,status,work_notes,rating,repo_url,is_regularized,regularize_reason,is_auto_checkout")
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
    .select("id,status")
    .eq("id", id)
    .single();
  if (!log) return { ok: false, message: "Request not found." };

  if (approve) {
    const { error } = await supabase
      .from("attendance_logs")
      .update({
        is_regularized: true,
        ...(log.status === "late" ? { status: "present" } : {}),
      })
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