"use server";

import { revalidatePath } from "next/cache";

import { isHr } from "./roles";
import { createClient, getServerUser } from "./server";

export type DailyTaskStatus = "assigned" | "in_progress" | "reported" | "missing";

export type DailyTask = {
  id: string;
  user_id: string;
  date: string;
  title: string;
  description: string | null;
  status: DailyTaskStatus;
  progress: number;
  issues: string | null;
  pdf_path: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

/** One row of the punch-out report: slider value + problem faced. */
export type TaskReport = {
  id: string;
  progress: number;
  issues: string;
};

export type ActionResult = { ok: true } | { ok: false; message: string };

/** Private bucket for HR task PDFs + client-side validation limit. */
export const TASK_PDF_BUCKET = "task-pdfs";
export const MAX_PDF_BYTES = 10 * 1024 * 1024;

/** HR list row with intern identity (no profile join needed client-side). */
export type DailyTaskRow = DailyTask & {
  intern_name: string | null;
  intern_email: string | null;
};

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function taskError(message: string): string {
  console.error(`[learnhub] daily task write failed: ${message}`);
  if (/row-level security|policy/i.test(message)) {
    return "Database blocked this action. Run lib/supabase/daily_tasks.sql in Supabase SQL Editor.";
  }
  if (/relation .* does not exist|Could not find the table/i.test(message)) {
    return "Daily Tasks table missing. Run lib/supabase/daily_tasks.sql in Supabase SQL Editor.";
  }
  return "Something went wrong. Please try again.";
}

/* ---------- Intern: today's tasks ---------- */

/** Today's tasks for the signed-in intern. Empty when signed out or table missing. */
export async function getMyTodayTasks(): Promise<DailyTask[]> {
  const user = await getServerUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("daily_tasks")
    .select("*")
    .eq("user_id", user.id)
    .eq("date", todayKey())
    .order("created_at", { ascending: true });
  if (error) return [];
  return (data ?? []) as DailyTask[];
}

/** Punch-in hook: assigned → in_progress (reveal). Silent, best-effort. */
export async function markMyTasksInProgress(): Promise<void> {
  try {
    const user = await getServerUser();
    if (!user) return;
    const supabase = await createClient();
    await supabase
      .from("daily_tasks")
      .update({ status: "in_progress", updated_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .eq("date", todayKey())
      .eq("status", "assigned");
  } catch {
    /* silent — punch-in must never fail because of tasks */
  }
}

/** Punch-out: save the intern's per-task slider + issues (→ reported). */
export async function submitMyTaskReports(reports: TaskReport[]): Promise<void> {
  try {
    const user = await getServerUser();
    if (!user) return;
    const supabase = await createClient();
    for (const r of reports) {
      const progress = Math.max(0, Math.min(100, Math.round(r.progress || 0)));
      await supabase
        .from("daily_tasks")
        .update({
          progress,
          issues: r.issues.trim() || null,
          status: "reported",
          updated_at: new Date().toISOString(),
        })
        .eq("id", r.id)
        .eq("user_id", user.id)
        .eq("date", todayKey())
        .in("status", ["assigned", "in_progress"]);
    }
  } catch {
    /* silent — attendance punch-out already succeeded */
  }
}

/**
 * Anything still open at punch-out / auto-checkout → missing (forgotten
 * report). Progress stays as-is so partial work isn't lost.
 */
export async function markMyTasksMissing(): Promise<void> {
  try {
    const user = await getServerUser();
    if (!user) return;
    const supabase = await createClient();
    await supabase
      .from("daily_tasks")
      .update({ status: "missing", updated_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .eq("date", todayKey())
      .in("status", ["assigned", "in_progress"]);
  } catch {
    /* silent */
  }
}

/** Auto-checkout hook: mark one intern's open tasks missing for a date. */
export async function markUserTasksMissing(userId: string, date: string): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase
      .from("daily_tasks")
      .update({ status: "missing", updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("date", date)
      .in("status", ["assigned", "in_progress"]);
  } catch {
    /* silent — auto-checkout is best-effort */
  }
}

/* ---------- HR: assign + review ---------- */

/** HR assigns one task to one intern (individual assignment). */
export async function createDailyTask(input: {
  intern_id: string;
  title: string;
  description?: string;
  date?: string;
  pdfPath?: string;
}): Promise<ActionResult> {
  if (!(await isHr())) return { ok: false, message: "Only HR admins can do this." };
  const title = input.title.trim().slice(0, 200);
  if (!title) return { ok: false, message: "Task title is required." };
  if (!input.intern_id) return { ok: false, message: "Pick an intern first." };
  const date = input.date?.trim() || todayKey();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, message: "Pick a valid date." };
  const pdfPath = input.pdfPath?.trim() || null;

  const me = await getServerUser();
  const supabase = await createClient();
  const { error } = await supabase.from("daily_tasks").insert({
    user_id: input.intern_id,
    date,
    title,
    description: input.description?.trim() || null,
    status: "assigned",
    pdf_path: pdfPath,
    created_by: me?.id ?? null,
  });
  if (error) return { ok: false, message: taskError(error.message) };
  revalidatePath("/admin/daily-tasks");
  revalidatePath("/daily-tasks");
  return { ok: true };
}

/** Short-lived private link so interns (and HR) can open a task PDF. */
export async function getTaskPdfUrl(
  pdfPath: string,
): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const me = await getServerUser();
  if (!me) return { ok: false, message: "Sign in first." };
  const path = pdfPath.trim();
  if (!path) return { ok: false, message: "No PDF attached." };
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(TASK_PDF_BUCKET)
    .createSignedUrl(path, 3600);
  if (error || !data) {
    console.error(`[learnhub] task pdf url failed: ${error?.message ?? "No URL"}`);
    return { ok: false, message: "PDF unavailable." };
  }
  return { ok: true, url: data.signedUrl };
}

/** HR date-wise view: every task on a date with intern identity. */
export async function listDailyTasksByDate(date: string): Promise<DailyTaskRow[]> {
  if (!(await isHr())) return [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const supabase = await createClient();
  const { data: tasks, error } = await supabase
    .from("daily_tasks")
    .select("*")
    .eq("date", date)
    .order("created_at", { ascending: true });
  if (error || !tasks) return [];
  const rows = tasks as DailyTask[];
  const ids = [...new Set(rows.map((t) => t.user_id))];
  const names = new Map<string, { full_name: string | null; email: string | null }>();
  if (ids.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id,full_name,email")
      .in("id", ids);
    for (const p of (profiles ?? []) as { id: string; full_name: string | null; email: string | null }[]) {
      names.set(p.id, { full_name: p.full_name, email: p.email });
    }
  }
  return rows.map((t) => ({
    ...t,
    intern_name: names.get(t.user_id)?.full_name ?? null,
    intern_email: names.get(t.user_id)?.email ?? null,
  }));
}

/** HR removes a task (wrong intern / typo). Attached PDF cleaned up best-effort. */
export async function deleteDailyTask(id: string): Promise<ActionResult> {
  if (!(await isHr())) return { ok: false, message: "Only HR admins can do this." };
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("daily_tasks")
    .select("pdf_path")
    .eq("id", id)
    .maybeSingle();
  const { error } = await supabase.from("daily_tasks").delete().eq("id", id);
  if (error) return { ok: false, message: taskError(error.message) };
  const pdfPath = (row as { pdf_path?: string | null } | null)?.pdf_path;
  if (pdfPath) {
    const { error: storageError } = await supabase.storage
      .from(TASK_PDF_BUCKET)
      .remove([pdfPath]);
    if (storageError) {
      console.error(`[learnhub] task pdf cleanup failed: ${storageError.message}`);
    }
  }
  revalidatePath("/admin/daily-tasks");
  revalidatePath("/daily-tasks");
  return { ok: true };
}
