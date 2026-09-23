"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type CSSProperties } from "react";

import { SlidingTabs } from "@/components/attendance/SlidingTabs";
import { useTabParam } from "@/components/portal/useTabParam";
import { StatTile } from "@/components/profile/cards";
import { JourneyBar } from "@/components/profile/JourneyBar";
import { createClient } from "@/lib/supabase/client";
import {
  getLeaderboardBundle,
  type LeaderboardRow,
  type LeaderboardScope,
  type MyXp,
} from "@/lib/supabase/gamification";
import { LEVELS, levelFor, nextLevel } from "@/lib/supabase/gamification-shared";

const LEVEL_COLORS: Record<string, string> = {
  Rookie: "#3fb950",
  Explorer: "#58a6ff",
  Builder: "#ff9ecf",
  Pro: "#a371f7",
  Master: "#f0b72f",
};

/** Wave gradient trio per rank: the hero wave grows in the rank's color. */
const LEVEL_WAVE: Record<string, { from: string; mid: string; to: string }> = {
  Rookie: { from: "#238636", mid: "#3fb950", to: "#1a7f37" },
  Explorer: { from: "#1f6feb", mid: "#58a6ff", to: "#1a4b8f" },
  Builder: { from: "#c14b8a", mid: "#ff9ecf", to: "#8f2f63" },
  Pro: { from: "#6e40c9", mid: "#a371f7", to: "#4c2a9e" },
  Master: { from: "#9e6a03", mid: "#f0b72f", to: "#7a5200" },
};

function medal(rank: number): { bg: string; fg: string; label: string; coin: string } {
  if (rank === 1) return { bg: "lb-coin-gold", fg: "text-black", label: "1", coin: "gold" };
  if (rank === 2) return { bg: "lb-coin-silver", fg: "text-black", label: "2", coin: "silver" };
  if (rank === 3) return { bg: "lb-coin-bronze", fg: "text-black", label: "3", coin: "bronze" };
  return { bg: "lb-coin-plain", fg: "t-muted", label: `${rank}`, coin: "plain" };
}

function CrownMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="lb-crown"
      fill="currentColor"
    >
      <path d="M2.5 7.5 6 11l3-4 3 5 3-5 3 4 3.5-3.5L19 18H5L2.5 7.5Z" />
      <rect x="5" y="19" width="14" height="1.6" rx="0.8" />
    </svg>
  );
}

function initialOf(name: string): string {
  // Board shows intern IDs (e.g. H0001) — first char is the avatar letter.
  return (name.trim().charAt(0) || "I").toUpperCase();
}

/**
 * Live XP leaderboard: own hero card (rank, level progress, streak),
 * All-time / This-week tabs and a ranked board. Realtime refresh when
 * any XP lands (polling fallback when the socket drops).
 */
export function Leaderboard({
  initialBoard,
  initialWeekBoard,
  initialMine,
  userId,
  readOnly = false,
}: {
  initialBoard: LeaderboardRow[];
  initialWeekBoard: LeaderboardRow[];
  initialMine: MyXp;
  userId: string;
  /** HR view-only: HR accounts see the board but never participate. */
  readOnly?: boolean;
}) {
  const [scopeParam, setScopeParam] = useTabParam("scope", "all");
  const scope: LeaderboardScope = scopeParam === "week" ? "week" : "all";
  // Both scopes cached — tab switches render instantly, refresh is silent.
  const [boards, setBoards] = useState<Record<LeaderboardScope, LeaderboardRow[]>>({
    all: initialBoard,
    week: initialWeekBoard,
  });
  const [mine, setMine] = useState<MyXp>(initialMine);
  const [live, setLive] = useState(false);

  const refreshSilent = useCallback(async () => {
    try {
      const bundle = await getLeaderboardBundle();
      setBoards({ all: bundle.all, week: bundle.week });
      setMine(bundle.mine);
    } catch {
      /* keep stale board on network blips */
    }
  }, []);

  const changeScope = (id: string) => {
    // Instant: cached data renders immediately, fresh data follows silently.
    setScopeParam(id === "week" ? "week" : "all");
    void refreshSilent();
  };

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("leaderboard-live")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "xp_events" },
        () => {
          void refreshSilent();
        },
      )
      .subscribe((status) => {
        setLive(status === "SUBSCRIBED");
      });
    const timer = window.setInterval(() => {
      void refreshSilent();
    }, 30000);
    return () => {
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSilent]);

  const board = boards[scope];

  const level = levelFor(mine.total);  const upcoming = nextLevel(mine.total);
  const wave = LEVEL_WAVE[level.name] ?? LEVEL_WAVE.Rookie;
  const levelColor = LEVEL_COLORS[level.name] ?? LEVEL_COLORS.Rookie;
  const toNext = upcoming ? Math.max(0, upcoming.min - mine.total) : 0;
  const span = upcoming ? Math.max(1, upcoming.min - level.min) : 1;
  const levelPct = upcoming ? Math.min(100, Math.round(((mine.total - level.min) / span) * 100)) : 100;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">Leaderboard</h1>
        <span className={`att-pill shrink-0 ${live ? "att-pill-accent" : "att-pill-muted"}`}>
          <span className="dot" /> {live ? "Realtime Active" : "Connecting…"}
        </span>
      </div>

      {/* own hero card (edge follows the rank color) — hidden for HR view-only */}
      {readOnly ? (
        <p className="t-faint rounded-xl border t-border-muted bg-[var(--gh-canvas)] px-4 py-3 text-xs font-semibold">
          HR view — HR accounts don&apos;t participate in rankings, they only follow intern progress here.
        </p>
      ) : (
      <section
        className="att-tile p-4 sm:p-5"
        style={{ borderLeft: `3px solid ${levelColor}` }}
      >
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div className="min-w-0">
            <p className="t-faint text-[10px] font-bold tracking-[0.14em] uppercase">
              Your rank
            </p>
            <p className="t-text mt-1 text-4xl font-extrabold tracking-tight tabular-nums">
              {mine.rank ? `#${mine.rank}` : "—"}
            </p>
            <p className="t-faint mt-1.5 text-xs font-semibold">
              {mine.rank
                ? `${mine.total} XP earned`
                : "Finish a topic, quiz or assignment to enter the board."}
            </p>
          </div>
          <div className="flex flex-row flex-wrap items-center gap-2 sm:flex-col sm:items-end">
            <p className="t-text text-2xl font-extrabold tracking-tight tabular-nums">
              {mine.total}{" "}
              <span className="t-faint text-xs font-bold">XP</span>
            </p>
            <span className={`att-pill level-${level.name.toLowerCase()} shrink-0`}>
              <span className="dot" /> {level.name}
            </span>
          </div>
        </div>
        <div className="t-border-muted mt-4 rounded-xl border bg-[var(--gh-canvas)] px-3 pt-1">
          <div
            role="progressbar"
            aria-valuenow={levelPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progress to next level"
          >
            <JourneyBar pct={levelPct} from={wave.from} mid={wave.mid} to={wave.to} />
          </div>
        </div>
        <p className="t-faint mt-1.5 text-[11px] font-semibold">
          {upcoming
            ? `${toNext} XP to ${upcoming.name}`
            : "Max level reached — Master."}
        </p>
      </section>
      )}

      {/* level guide: what every rank means (+ where you stand, interns only) */}
      <section className="att-tile p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="t-faint text-[10px] font-bold tracking-[0.14em] uppercase">
            Levels
          </p>
          <p className="t-faint text-[11px]">
            Levels climb automatically as you earn XP.
          </p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {LEVELS.map((l) => {
            const isCurrent = !readOnly && level.name === l.name;
            const reached = !readOnly && mine.total >= l.min;
            return (
              <div
                key={l.name}
                className={`rounded-xl border p-3 text-center transition-colors ${
                  isCurrent ? "" : "t-border-muted bg-[var(--gh-canvas)]"
                }`}
                style={
                  isCurrent
                    ? {
                        borderColor: LEVEL_COLORS[l.name],
                        boxShadow: `0 0 16px ${LEVEL_COLORS[l.name]}33`,
                      }
                    : undefined
                }
              >
                <span className={`att-pill level-${l.name.toLowerCase()}`}>
                  <span className="dot" /> {l.name}
                </span>
                <p className="t-text-2 mt-2 text-sm font-extrabold tabular-nums">
                  {l.min}+ XP
                </p>
                <p className="t-faint mt-0.5 text-[10px] font-bold tracking-wider uppercase">
                  {readOnly ? "Level" : isCurrent ? "Current" : reached ? "Unlocked" : "Locked"}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {!readOnly && (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Total XP" value={`${mine.total}`} accent="green" sub={`Level: ${level.name}`} />
        <StatTile label="Topics done" value={`${mine.counts.topic_complete}`} accent="blue" sub="+10 XP each" />
        <StatTile label="Quizzes cracked" value={`${mine.counts.quiz_correct}`} accent="amber" sub="+5 XP each" />
        <StatTile label="Approvals" value={`${mine.counts.approval_bonus}`} accent="muted" sub="+25 XP bonus each" />
      </div>
      )}

      <SlidingTabs
        tabs={[
          { id: "all", label: "All time" },
          { id: "week", label: "This week" },
        ]}
        activeId={scope}
        onSelect={changeScope}
        label="Leaderboard scope"
      />

      {board.length === 0 ? (
        <div className="t-card flex flex-col items-center gap-2 rounded-xl border t-border p-10 text-center">
          <span
            aria-hidden="true"
            className="t-active t-accent flex h-14 w-14 items-center justify-center rounded-full avatar-3d text-xl font-extrabold"
          >
            #
          </span>
          <p className="t-text mt-1 text-base font-extrabold">No XP on the board yet</p>
          <p className="t-muted max-w-md text-sm">
            Complete a topic, crack a quiz or submit an assignment to earn the first points.
          </p>
          <Link href="/courses" prefetch className="btn-primer-auto mt-3">
            Start earning XP →
          </Link>
        </div>
      ) : (
        <ol className="lb-board flex flex-col gap-3">
          {board.map((row, i) => {
            const m = medal(row.rank);
            const isMe = row.user_id === userId;
            const isChamp = row.rank === 1;
            const idLabel = row.employee_id ?? row.name;
            return (
              <li
                key={row.user_id}
                className={`lb-row ${isChamp ? "lb-champ" : row.rank === 2 ? "lb-second" : row.rank === 3 ? "lb-third" : ""}${isMe ? " lb-me" : ""}`}
                style={{ animationDelay: `${Math.min(i, 12) * 70}ms` }}
              >
                {isChamp ? (
                  <span aria-hidden="true" className="lb-champ-shine" />
                ) : null}
                <span className="lb-row-inner flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
                  {/* RANK zone */}
                  <span className="lb-rank">
                    {isChamp ? <CrownMark /> : null}
                    <span
                      aria-label={row.rank <= 3 ? `${m.label} place` : `Rank ${row.rank}`}
                      className={`lb-coin flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold tabular-nums ${m.bg} ${m.fg}`}
                    >
                      #{m.label}
                    </span>
                    <span className="lb-rank-cap">Rank</span>
                  </span>

                  <span aria-hidden="true" className="lb-sep" />

                  {/* PROFILE zone */}
                  <span className="lb-profile min-w-0">
                    <span
                      aria-hidden="true"
                      className={`lb-avatarslot${isChamp ? " lb-inferno" : ""}`}
                      style={
                        {
                          "--lb-ring": isChamp
                            ? "#f0b72f"
                            : (LEVEL_COLORS[levelFor(row.total).name] ?? "#58a6ff"),
                        } as CSSProperties
                      }
                    >
                      {isChamp ? (
                        <span className="lb-flames">
                          <i />
                          <i />
                          <i />
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : (
                        <span className="lb-orbit">
                          <span className="lb-orbit-dot" />
                        </span>
                      )}
                      <span className="lb-idavatar">
                        <span className="lb-idavatar-in">{initialOf(idLabel)}</span>
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="lb-id block truncate">{idLabel}</span>
                      <span className="lb-subrow">
                        <span className={`lb-rankpill${isChamp ? " lb-rankpill-gold" : ""}`}>
                          #{row.rank}
                          <span className="lb-rankpill-cap">Rank</span>
                        </span>
                        <span
                          className="lb-levelpill"
                          style={
                            {
                              "--lb-lvl": LEVEL_COLORS[levelFor(row.total).name] ?? "#58a6ff",
                            } as CSSProperties
                          }
                        >
                          <span aria-hidden="true" className="lb-levelpill-dot" />
                          {levelFor(row.total).name}
                        </span>
                      </span>
                    </span>
                  </span>

                  <span className="flex-1" />

                  {/* BADGES + SCORE zone */}
                  {isMe ? (
                    <span className="lb-you shrink-0">
                      <span aria-hidden="true" className="lb-you-dot" />
                      You
                    </span>
                  ) : null}
                  <span className="lb-xp shrink-0 text-sm font-extrabold tabular-nums">
                    {row.total} <span className="text-[11px] font-bold opacity-70">XP</span>
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
