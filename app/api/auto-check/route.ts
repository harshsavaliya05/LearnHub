import { NextResponse } from "next/server";

import { runAutoCheck } from "@/lib/auto-check/run";
import type { CheckResult } from "@/lib/auto-check/types";
import { createClient, getServerUser } from "@/lib/supabase/server";

/** Hard ceiling so the UI never hangs (Vercel + local both). */
export const maxDuration = 60;

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function migrationMessage(message: string): boolean {
  return /check_status|column .* does not exist|Could not find .* column|relation .* does not exist/i.test(message);
}

export async function POST() {
  const user = await getServerUser();
  if (!user) return NextResponse.json({ ok: false, message: "Sign in first." }, { status: 401 });

  const supabase = await createClient();
  const date = todayKey();

  const { data: log, error: logError } = await supabase
    .from("attendance_logs")
    .select("id,repo_url,check_status")
    .eq("user_id", user.id)
    .eq("date", date)
    .maybeSingle();
  const row = log as { id: string; repo_url: string | null; check_status?: string } | null;
  if (logError || !row) {
    return NextResponse.json({ ok: false, message: "Punch in first, then link your repo." }, { status: 400 });
  }
  const repoUrl = row.repo_url?.trim();
  if (!repoUrl) {
    return NextResponse.json({ ok: false, message: "Save your repo link first." }, { status: 400 });
  }

  const { data: tasks } = await supabase
    .from("daily_tasks")
    .select("title,description")
    .eq("user_id", user.id)
    .eq("date", date);
  const taskText = ((tasks ?? []) as { title: string; description: string | null }[])
    .map((t) => `${t.title}\n${t.description ?? ""}`)
    .join("\n\n")
    .slice(0, 4000);

  // Mark checking (best-effort — missing migration surfaces below instead).
  await supabase
    .from("attendance_logs")
    .update({ check_status: "checking", check_updated_at: new Date().toISOString() })
    .eq("id", row.id);

  let result: CheckResult;
  try {
    result = await runAutoCheck(repoUrl, taskText);
  } catch (e) {
    console.error(`[learnhub] auto-check crashed: ${e instanceof Error ? e.message : String(e)}`);
    return NextResponse.json({ ok: false, message: "Check crashed — try again in a minute." }, { status: 500 });
  }

  const { error: saveError } = await supabase
    .from("attendance_logs")
    .update({
      check_status: result.verdict,
      check_result: JSON.parse(JSON.stringify(result)),
      check_updated_at: new Date().toISOString(),
    })
    .eq("id", row.id);
  if (saveError) {
    if (migrationMessage(saveError.message)) {
      return NextResponse.json(
        { ok: false, message: "Database not ready. Run lib/supabase/auto_check.sql in Supabase SQL Editor, then check again." },
        { status: 500 },
      );
    }
    return NextResponse.json({ ok: false, message: "Could not save the verdict — try again." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, verdict: result.verdict, result });
}
