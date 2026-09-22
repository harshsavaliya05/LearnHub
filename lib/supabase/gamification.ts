"use server";

import { revalidatePath } from "next/cache";

import { XP_POINTS, type XpKind } from "./gamification-shared";
import { createClient, getServerUser } from "./server";
import { isHr } from "./roles";

/**
 * XP ledger: topic completion, correct quizzes, assignment PDFs and HR
 * approvals earn points. UNIQUE(user_id, kind, ref_id) in SQL guarantees
 * no double XP (re-submit, re-approve, re-mark are all free).
 */

/**
 * Silent XP award — never throws, never fails the calling action.
 * Call AFTER the main write succeeds. RLS allows self-inserts and HR
 * bonus inserts; UNIQUE keeps repeats free.
 */
export async function awardXp(userId: string, kind: XpKind, refId: string): Promise<boolean> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("xp_events").insert({
      user_id: userId,
      kind,
      ref_id: refId,
      points: XP_POINTS[kind],
    });
    // 23505 / duplicate = XP already earned for this ref (re-submit etc).
    if (error && !/duplicate|unique|23505/i.test(error.message)) {
      console.warn(`[learnhub] xp award failed: ${error.message}`);
      return false;
    }
    if (!error) revalidatePath("/leaderboard");
    return !error;
  } catch (e) {
    console.warn(`[learnhub] xp award failed: ${(e as Error)?.message ?? e}`);
    return false;
  }
}

export type MyXp = {
  total: number;
  rank: number | null;
  streakDays: number;
  counts: Record<XpKind, number>;
};

/** Own XP total, board rank, current streak and per-kind counts. */
export async function getMyXp(): Promise<MyXp> {
  const me = await getServerUser();
  if (!me) return emptyMyXp();
  // HR accounts don't participate — no rank, no personal total.
  if (await isHr()) return emptyMyXp();
  const supabase = await createClient();

  const { data } = await supabase
    .from("xp_events")
    .select("kind,points,created_at")
    .eq("user_id", me.id)
    .order("created_at", { ascending: false })
    .limit(2000);
  const rows = (data ?? []) as XpEventRow[];

  // Rank: position among EVERY intern (the board function lists 0-XP
  // newcomers too, so a fresh sign-in is ranked last, never unranked).
  const { data: board } = await supabase.rpc("leaderboard_board");
  const totals = ((board ?? []) as Array<{ total: number | string }>).map((r) =>
    Number(r.total) || 0,
  );

  return buildMyXp(rows, totals);
}

export type LeaderboardRow = {
  user_id: string;
  name: string;
  employee_id: string | null;
  total: number;
  rank: number;
};

export type LeaderboardScope = "all" | "week";

/**
 * Ranked XP board (top 100). Lists EVERY intern — including fresh GitHub
 * sign-ins at 0 XP — newest-first by total. Week scope counts the last
 * 7 days only (zeros included, so newcomers stay visible).
 */
export async function getLeaderboard(scope: LeaderboardScope = "all"): Promise<LeaderboardRow[]> {
  const me = await getServerUser();
  if (!me) return [];
  const supabase = await createClient();

  const { data } =
    scope === "week"
      ? await supabase.rpc("leaderboard_board", {
          p_since: new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString(),
        })
      : await supabase.rpc("leaderboard_board");

  return ((data ?? []) as Array<{ user_id: string; name: string; employee_id: string | null; total: number | string }>)
    .slice(0, 100)
    .map((r, i) => (mapBoardRow(r, i)));
}

type BoardRpcRow = { user_id: string; name: string; employee_id: string | null; total: number | string };

/** RPC row -> display row (intern ID only, never full_name / email). */
function mapBoardRow(r: BoardRpcRow, i: number): LeaderboardRow {
  return {
    user_id: r.user_id,
    // `name` already carries the intern ID from SQL (employee_id first,
    // ID-xxxx fallback) — never expose full_name / email on the board.
    name: r.employee_id || r.name || "Intern",
    employee_id: r.employee_id ?? null,
    total: Number(r.total) || 0,
    rank: i + 1,
  };
}

type XpEventRow = { kind: XpKind; points: number; created_at: string };

function emptyMyXp(): MyXp {
  return {
    total: 0,
    rank: null,
    streakDays: 0,
    counts: { topic_complete: 0, quiz_correct: 0, assignment_submit: 0, approval_bonus: 0 },
  };
}

/** Own XP total, streak + counts from ledger rows; rank from board totals. */
function buildMyXp(rows: XpEventRow[], boardTotals: number[]): MyXp {
  const mine = emptyMyXp();
  mine.total = rows.reduce((s, r) => s + (r.points || 0), 0);
  for (const r of rows) {
    if (r.kind in mine.counts) mine.counts[r.kind] += 1;
  }

  // Streak: consecutive active days ending today or yesterday.
  const days = new Set(rows.map((r) => r.created_at.slice(0, 10)));
  const cursor = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  if (!days.has(iso(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(iso(cursor))) {
    mine.streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  mine.rank =
    boardTotals.length === 0 ? null : boardTotals.findIndex((t) => t <= mine.total) + 1 || null;
  return mine;
}

export type LeaderboardBundle = {
  all: LeaderboardRow[];
  week: LeaderboardRow[];
  mine: MyXp;
};

/**
 * Everything the board needs in ONE server round-trip (both scopes +
 * own XP, 3 parallel Supabase calls inside). Tab switches render from
 * cache instantly — no waiting, no loading dim.
 */
export async function getLeaderboardBundle(): Promise<LeaderboardBundle> {
  const fallback: LeaderboardBundle = { all: [], week: [], mine: emptyMyXp() };
  const me = await getServerUser();
  if (!me) return fallback;
  const supabase = await createClient();
  const hr = await isHr();

  const weekSince = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const [allRes, weekRes, xpRes] = await Promise.all([
    supabase.rpc("leaderboard_board"),
    supabase.rpc("leaderboard_board", { p_since: weekSince }),
    supabase
      .from("xp_events")
      .select("kind,points,created_at")
      .eq("user_id", me.id)
      .order("created_at", { ascending: false })
      .limit(2000),
  ]);

  const allRows = (allRes.data ?? []) as BoardRpcRow[];
  const all = allRows.slice(0, 100).map((r, i) => mapBoardRow(r, i));
  const week = ((weekRes.data ?? []) as BoardRpcRow[]).slice(0, 100).map((r, i) => mapBoardRow(r, i));
  const totals = allRows.map((r) => Number(r.total) || 0);
  // HR accounts don't participate — board only, no personal rank/total.
  const mine = hr ? emptyMyXp() : buildMyXp((xpRes.data ?? []) as XpEventRow[], totals);
  return { all, week, mine };
}
