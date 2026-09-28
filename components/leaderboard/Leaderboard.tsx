"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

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
  Platinum: "#3fb950",
  Diamond: "#58a6ff",
  Heroic: "#ff9ecf",
  Master: "#a371f7",
  Grandmaster: "#f0b72f",
};

/** Wave gradient trio per rank: the hero wave grows in the rank's color. */
const LEVEL_WAVE: Record<string, { from: string; mid: string; to: string }> = {
  Platinum: { from: "#238636", mid: "#3fb950", to: "#1a7f37" },
  Diamond: { from: "#1f6feb", mid: "#58a6ff", to: "#1a4b8f" },
  Heroic: { from: "#c14b8a", mid: "#ff9ecf", to: "#8f2f63" },
  Master: { from: "#6e40c9", mid: "#a371f7", to: "#4c2a9e" },
  Grandmaster: { from: "#9e6a03", mid: "#f0b72f", to: "#7a5200" },
};

/** Premium 3D king crown: metallic gold body, tip orbs, twinkling jewels. */
function KingBadge3D() {
  return (
    <svg viewBox="0 0 64 60" className="kb-badge" role="img" aria-label="Champion king badge">
      <defs>
        <linearGradient id="kbBody" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6b4502" />
          <stop offset="0.28" stopColor="#f0b72f" />
          <stop offset="0.5" stopColor="#ffe9a8" />
          <stop offset="0.72" stopColor="#f0b72f" />
          <stop offset="1" stopColor="#6b4502" />
        </linearGradient>
        <linearGradient id="kbBand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9a8" />
          <stop offset="0.45" stopColor="#c98f1b" />
          <stop offset="1" stopColor="#6b4502" />
        </linearGradient>
        <linearGradient id="kbShine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="kbGemRed" cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#ffb3b3" />
          <stop offset="0.45" stopColor="#e03131" />
          <stop offset="1" stopColor="#5f0d0d" />
        </radialGradient>
        <radialGradient id="kbGemBlue" cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#b3d4ff" />
          <stop offset="0.45" stopColor="#2f7fe0" />
          <stop offset="1" stopColor="#0d2a5f" />
        </radialGradient>
        <radialGradient id="kbGemGreen" cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#b3f0c0" />
          <stop offset="0.45" stopColor="#2fa35f" />
          <stop offset="1" stopColor="#0d4a26" />
        </radialGradient>
        <radialGradient id="kbOrb" cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#fff6c8" />
          <stop offset="0.5" stopColor="#f0b72f" />
          <stop offset="1" stopColor="#7a5200" />
        </radialGradient>
        <filter id="kbBlur" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
        <clipPath id="kbClip">
          <path d="M10,46 L8,22 L17,30 L24,14 L28,26 L32,12 L36,26 L40,14 L47,30 L56,22 L54,46 Z" />
          <rect x="10" y="46" width="44" height="8" rx="2" />
        </clipPath>
      </defs>

      <ellipse cx="32" cy="55" rx="20" ry="3.5" fill="#f0b72f" opacity="0.4" filter="url(#kbBlur)" />

      <path
        d="M10,46 L8,22 L17,30 L24,14 L28,26 L32,12 L36,26 L40,14 L47,30 L56,22 L54,46 Z"
        fill="url(#kbBody)"
        stroke="#5f3d02"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M10,46 L8,22 L14,27 L14,46 Z" fill="#000000" opacity="0.22" />
      <path d="M54,46 L56,22 L50,27 L50,46 Z" fill="#000000" opacity="0.22" />
      <path d="M30,20 L34,20 L33,44 L31,44 Z" fill="#ffffff" opacity="0.18" />

      <g clipPath="url(#kbClip)">
        <rect className="kb-shine" x="-18" y="0" width="16" height="60" fill="url(#kbShine)" />
      </g>

      <circle cx="8" cy="22" r="2.2" fill="url(#kbOrb)" stroke="#5f3d02" strokeWidth="0.8" />
      <circle cx="24" cy="14" r="2.8" fill="url(#kbOrb)" stroke="#5f3d02" strokeWidth="0.8" />
      <circle cx="32" cy="12" r="3" fill="url(#kbOrb)" stroke="#5f3d02" strokeWidth="0.8" />
      <circle cx="40" cy="14" r="2.8" fill="url(#kbOrb)" stroke="#5f3d02" strokeWidth="0.8" />
      <circle cx="56" cy="22" r="2.2" fill="url(#kbOrb)" stroke="#5f3d02" strokeWidth="0.8" />

      <circle cx="22" cy="39" r="3" fill="url(#kbGemBlue)" stroke="#0d2a5f" strokeWidth="0.8" />
      <circle cx="32" cy="38" r="4.5" fill="url(#kbGemRed)" stroke="#5f0d0d" strokeWidth="1" />
      <circle cx="42" cy="39" r="3" fill="url(#kbGemGreen)" stroke="#0d4a26" strokeWidth="0.8" />
      <circle className="kb-gem" cx="21" cy="38" r="0.9" fill="#ffffff" />
      <circle className="kb-gem" cx="30.5" cy="36.2" r="1.2" fill="#ffffff" style={{ animationDelay: "0.7s" }} />
      <circle className="kb-gem" cx="41" cy="38" r="0.9" fill="#ffffff" style={{ animationDelay: "1.4s" }} />

      <rect x="10" y="46" width="44" height="8" rx="2" fill="url(#kbBand)" stroke="#5f3d02" strokeWidth="1.2" />
      <rect x="10" y="46" width="44" height="1.4" fill="#ffe9a8" opacity="0.85" />
      <circle cx="24" cy="50.5" r="1.3" fill="#5f3d02" opacity="0.85" />
      <circle cx="32" cy="50.5" r="1.3" fill="#5f3d02" opacity="0.85" />
      <circle cx="40" cy="50.5" r="1.3" fill="#5f3d02" opacity="0.85" />
    </svg>
  );
}

function PodiumAvatar({ name, color, big, glow }: { name: string; color: string; big?: boolean; glow?: boolean }) {
  const size = big ? "h-16 w-16 text-xl" : "h-12 w-12 text-sm";
  return (
    <span
      aria-hidden="true"
      className={`t-active flex shrink-0 items-center justify-center rounded-full font-extrabold ${size}`}
      style={{
        border: `2px solid ${color}`,
        color,
        boxShadow: glow ? `0 0 24px ${color}66` : `0 0 12px ${color}44`,
      }}
    >
      {initialOf(name)}
    </span>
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
  const liveRef = useRef(false);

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
        const ok = status === "SUBSCRIBED";
        liveRef.current = ok;
        setLive(ok);
      });
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      if (liveRef.current) return;
      void refreshSilent();
    }, 60000);
    return () => {
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [refreshSilent]);

  const board = boards[scope];

  const level = levelFor(mine.total);  const upcoming = nextLevel(mine.total);
  const wave = LEVEL_WAVE[level.name] ?? LEVEL_WAVE.Platinum;
  const levelColor = LEVEL_COLORS[level.name] ?? LEVEL_COLORS.Platinum;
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
          {board.map((row) => {
            const isMe = row.user_id === userId;
            const idLabel = row.employee_id ?? row.name;
            // Rank 1 keeps the classic champion row (3D gold medal, inferno ring).
            if (row.rank === 1) {
              return (
                <li key={row.user_id} className={`lb-row lb-champ${isMe ? " lb-me" : ""}`}>
                  <span aria-hidden="true" className="lb-champ-shine" />
                  <span className="lb-row-inner flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
                    <span className="lb-rank">
                      <KingBadge3D />
                      <span className="lb-rank-cap">Rank</span>
                    </span>
                    <span aria-hidden="true" className="lb-sep" />
                    <span className="lb-profile min-w-0">
                      <span
                        aria-hidden="true"
                        className="lb-avatarslot lb-inferno"
                        style={{ "--lb-ring": "#f0b72f" } as CSSProperties}
                      >
                        <span className="lb-flames">
                          <i />
                          <i />
                          <i />
                          <i />
                          <i />
                          <i />
                        </span>
                        <span className="lb-idavatar">
                          <span className="lb-idavatar-in">{initialOf(idLabel)}</span>
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span className="lb-id block truncate">{idLabel}</span>
                        <span className="lb-subrow">
                          <span className="lb-rankpill lb-rankpill-gold">
                            #1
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
            }
            const lvlColor = LEVEL_COLORS[levelFor(row.total).name] ?? "#58a6ff";
            const leaderTotal = Math.max(1, board[0]?.total ?? 1);
            const barPct = Math.max(2, Math.min(100, Math.round((row.total / leaderTotal) * 100)));
            return (
                <li
                  key={row.user_id}
                  className={`att-tile px-4 py-3 transition-colors duration-200 sm:px-5 hover:border-[color-mix(in_srgb,var(--lh-acc-bright)_45%,transparent)]${isMe ? " lb-me" : ""}`}
                  style={
                    isMe
                      ? { borderColor: "#f0b72f", boxShadow: "0 0 20px rgba(240,183,47,0.25)" }
                      : undefined
                  }
                >
                  <div className="flex items-center gap-3 sm:gap-4">
                    <span className="t-faint w-8 shrink-0 text-center text-sm font-extrabold tabular-nums">
                      #{row.rank}
                    </span>
                    <PodiumAvatar name={idLabel} color={lvlColor} />
                    <span className="min-w-0 flex-1">
                      <span className="t-text block truncate text-sm font-extrabold tracking-tight">
                        {idLabel}
                      </span>
                      <span className="mt-1 flex items-center gap-2">
                        <span
                          className="lb-levelpill"
                          style={{ "--lb-lvl": lvlColor } as CSSProperties}
                        >
                          <span aria-hidden="true" className="lb-levelpill-dot" />
                          {levelFor(row.total).name}
                        </span>
                        {isMe ? (
                          <span className="lb-you shrink-0">
                            <span aria-hidden="true" className="lb-you-dot" />
                            You
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-2 block h-1 overflow-hidden rounded-full bg-[var(--gh-canvas)]">
                        <span
                          className="block h-full rounded-full"
                          style={{ width: `${barPct}%`, background: lvlColor }}
                        />
                      </span>
                    </span>
                    <span className="t-text shrink-0 text-sm font-extrabold tabular-nums">
                      {row.total} <span className="t-faint text-[11px] font-bold">XP</span>
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
      )}
    </div>
  );
}
