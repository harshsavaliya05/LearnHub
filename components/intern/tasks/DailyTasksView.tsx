"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import type { DailyTask } from "@/lib/supabase/daily_tasks";
import { saveMyRepoUrl, type CheckState } from "@/lib/supabase/attendance";

const STATUS_PILL: Record<DailyTask["status"], string> = {
  assigned: "att-pill att-pill-muted",
  in_progress: "att-pill att-pill-amber",
  reported: "att-pill att-pill-accent",
  missing: "att-pill att-pill-red",
};

const STATUS_LABEL: Record<DailyTask["status"], string> = {
  assigned: "Assigned",
  in_progress: "In Progress",
  reported: "Delivered",
  missing: "Missing",
};

const STATUS_ACCENT: Record<DailyTask["status"], string> = {
  assigned: "#6e7681",
  in_progress: "#d29922",
  reported: "var(--lh-acc-bright)",
  missing: "#f85149",
};

const HISTORY_DAYS = 20;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function fmtKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function shiftKey(key: string, delta: number): string {
  const d = new Date(`${key}T00:00:00`);
  d.setDate(d.getDate() + delta);
  return fmtKey(d);
}

function minKey(today: string): string {
  return shiftKey(today, -(HISTORY_DAYS - 1));
}

function prettyDate(key: string, today: string): string {
  if (key === today) return "Today";
  if (key === shiftKey(today, -1)) return "Yesterday";
  return new Date(`${key}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Today only: push work to GitHub, paste the link. Punch-out needs it. */
function RepoLinkForm({ initialUrl, initialCheck }: { initialUrl: string | null; initialCheck: CheckState }) {
  const [url, setUrl] = useState(initialUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(Boolean(initialUrl));
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<CheckState>(initialCheck);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const res = await saveMyRepoUrl(url);
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setSaved(true);
    void runCheck();
  };

  const runCheck = async () => {
    setChecking(true);
    setError(null);
    try {
      const res = await fetch("/api/auto-check", { method: "POST" });
      const body = (await res.json()) as
        | { ok: true; verdict: CheckState["status"]; result: CheckState["result"] }
        | { ok: false; message: string };
      if (!body.ok) {
        setError(body.message);
        return;
      }
      setCheck({ status: body.verdict, result: body.result, updatedAt: new Date().toISOString() });
    } catch {
      setError("Check failed to start — try again.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="dt-card dt-rise" style={{ "--dt-accent": "var(--lh-acc-bright)" } as React.CSSProperties}>
      <div className="flex flex-col gap-3 px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="dt-num" aria-hidden="true">⌥</span>
          <div className="min-w-0 flex-1">
            <p className="t-faint text-[11px] font-bold uppercase tracking-[0.14em]">
              Today&apos;s delivery
            </p>
            <h2 className="t-text text-base font-extrabold tracking-tight">
              GitHub repo link
            </h2>
          </div>
          {saved ? (
            <span className="att-pill att-pill-accent">
              <span className="dot" /> Linked
            </span>
          ) : (
            <span className="att-pill att-pill-amber">
              <span className="dot" /> Required for punch-out
            </span>
          )}
        </div>
        <p className="t-muted text-sm">
          Push today&apos;s work to a GitHub repo and paste the link here — then punch out from Attendance.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="url"
            value={url}
            disabled={busy}
            onChange={(e) => {
              setUrl(e.target.value);
              setSaved(false);
            }}
            placeholder="https://github.com/username/today-work"
            aria-label="Today's GitHub repo link"
            className="primer-input min-w-0 flex-1"
          />
          <button
            type="button"
            disabled={busy || !url.trim()}
            onClick={submit}
            className="btn-primer-primary btn-auto shrink-0 px-5"
          >
            {busy ? "Saving…" : saved ? "Update link" : "Save link"}
          </button>
        </div>
        {error ? <p className="flash flash-error">{error}</p> : null}
        <AutoCheckVerdict
          check={checking ? { status: "checking", result: null, updatedAt: null } : check}
          saved={saved}
          checking={checking}
          onRecheck={runCheck}
        />
      </div>
    </div>
  );
}

/** Auto-check verdict: Verified / Failed with exact mismatch / Unclear task. */
function AutoCheckVerdict({
  check,
  saved,
  checking,
  onRecheck,
}: {
  check: CheckState;
  saved: boolean;
  checking: boolean;
  onRecheck: () => void;
}) {
  if (!saved) return null;
  if (check.status === "unchecked") {
    return (
      <button
        type="button"
        disabled={checking}
        onClick={onRecheck}
        className="btn-primer-secondary btn-auto self-start px-5"
      >
        {checking ? "Checking…" : "Auto-check my repo"}
      </button>
    );
  }
  if (check.status === "checking") {
    return (
      <p className="flash flash-info">
        <span className="att-pill att-pill-accent">
          <span className="dot" /> Checking…
        </span>
        <span>Fetching your repo and running the day&apos;s checks. This takes under a minute.</span>
      </p>
    );
  }
  const r = check.result;
  const quality = r?.quality ?? [];
  const warns = quality.filter((q) => q.severity === "warn");
  // Noise control: notes stay hidden unless something actually warns.
  // Verified + no warns = one clean line; warns always show.
  const qualityBlock =
    warns.length > 0 ? (
      <div className="flex flex-col gap-1.5 rounded-lg border t-border-muted p-3">
        <p className="t-faint text-[11px] font-bold uppercase tracking-[0.14em]">
          Code quality · advisory
        </p>
        <ul className="flex flex-col gap-1">
          {warns.map((q, i) => (
            <li key={i} className="t-text flex flex-col gap-0.5 text-[13px]">
              <span className="font-bold">
                <span aria-hidden="true">⚠️ </span>
                {q.label}
                <span className="t-faint ml-2 text-[11px] font-semibold">{q.category}</span>
              </span>
              <span className="t-muted">{q.detail}</span>
            </li>
          ))}
        </ul>
        {typeof r?.benchmarkMs === "number" ? (
          <p className="t-muted text-xs tabular-nums">
            Measured speed: {r.benchmarkMs}ms / 300 calls{r.benchmarkMs > 800 ? " — slow, optimize." : " — fast."}
          </p>
        ) : null}
      </div>
    ) : check.status === "verified" ? (
      <p className="t-muted text-xs">Code looks clean ✓{typeof r?.benchmarkMs === "number" ? ` · ${r.benchmarkMs}ms / 300 calls` : ""}</p>
    ) : null;
  if (check.status === "verified") {
    return (
      <div className="flash flash-success flex-col !items-stretch gap-2">
        <p className="font-bold">Verified ✅ — {r?.summary ?? "all checks passed"}</p>
        {r && r.tests.length > 0 ? (
          <ul className="flex flex-col gap-1">
            {r.tests.map((t) => (
              <li key={t.id} className="t-text flex items-center gap-2 text-[13px] font-semibold">
                <span aria-hidden="true" className="t-green">✓</span>
                <span className="font-mono">{t.visible ? t.label : "hidden check"}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {qualityBlock}
        <button
          type="button"
          disabled={checking}
          onClick={onRecheck}
          className="btn-primer-secondary btn-auto self-start px-4"
          style={{ height: 34, fontSize: 12 }}
        >
          Re-check
        </button>
      </div>
    );
  }
  if (check.status === "failed") {
    return (
      <div className="flash flash-error flex-col !items-stretch gap-2">
        <p className="font-bold">Needs work ❌ — {r?.summary ?? "a check failed"}</p>
        {r && r.tests.length > 0 ? (
          <ul className="flex flex-col gap-1.5">
            {r.tests.map((t) => (
              <li key={t.id} className="flex flex-col gap-0.5 text-[13px]">
                <span className="font-bold">
                  <span aria-hidden="true">{t.passed ? "✓ " : "✗ "}</span>
                  <span className="font-mono">{t.visible ? t.label : "hidden check"}</span>
                </span>
                {!t.passed && t.detail ? <span className="opacity-90">{t.detail}</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
        {qualityBlock}
        <button
          type="button"
          disabled={checking}
          onClick={onRecheck}
          className="btn-primer-secondary btn-auto self-start px-4"
          style={{ height: 34, fontSize: 12 }}
        >
          Fix &amp; re-check
        </button>
      </div>
    );
  }
  // unclear — the task itself can't be verified; HR is flagged, not the intern.
  return (
    <div className="flash flash-info flex-col !items-stretch gap-2">
      <p className="font-bold">Can&apos;t auto-verify yet ⚠️</p>
      <p>{r?.summary ?? "The task has no checkable examples — HR has been flagged to add clear requirements. Your repo is still delivered."}</p>
      <button
        type="button"
        disabled={checking}
        onClick={onRecheck}
        className="btn-primer-secondary btn-auto self-start px-4"
        style={{ height: 34, fontSize: 12 }}
      >
        Try again
      </button>
    </div>
  );
}

/** Past dates: the repo link delivered that day (read-only). */
function PastRepoBox({ date, url }: { date: string; url: string | undefined }) {
  return (
    <div className="dt-card dt-rise" style={{ "--dt-accent": "var(--lh-acc-bright)" } as React.CSSProperties}>
      <div className="flex flex-col gap-2 px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="dt-num" aria-hidden="true">⌥</span>
          <div className="min-w-0 flex-1">
            <p className="t-faint text-[11px] font-bold uppercase tracking-[0.14em]">
              Delivery · {date}
            </p>
            <h2 className="t-text text-base font-extrabold tracking-tight">
              GitHub repo link
            </h2>
          </div>
          {url ? (
            <span className="att-pill att-pill-accent">
              <span className="dot" /> Delivered
            </span>
          ) : (
            <span className="att-pill att-pill-muted">
              <span className="dot" /> No link submitted
            </span>
          )}
        </div>
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="t-accent text-sm font-bold break-all !no-underline hover:underline"
          >
            {url} ↗
          </a>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Intern's day board: today + last 20 days. HR assigns the task,
 * the intern delivers a GitHub repo link — that is the whole exchange.
 */
export function DailyTasksView({
  tasks,
  todayKey,
  punchedIn,
  pdfUrls,
  repoUrl,
  repoUrls,
  check,
}: {
  tasks: DailyTask[];
  todayKey: string;
  punchedIn: boolean;
  pdfUrls: Record<string, string>;
  repoUrl: string | null;
  repoUrls: Record<string, string>;
  check: CheckState;
}) {
  const [selected, setSelected] = useState(todayKey);
  const earliest = useMemo(() => minKey(todayKey), [todayKey]);
  const isToday = selected === todayKey;

  const dayTasks = useMemo(
    () => tasks.filter((t) => t.date === selected),
    [tasks, selected],
  );

  const nav = (delta: number) => {
    const next = shiftKey(selected, delta);
    if (next < earliest || next > todayKey) return;
    setSelected(next);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* History navigator */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => nav(-1)}
          disabled={selected <= earliest}
          className="att-pill-btn"
          style={{ width: 36, height: 34, padding: 0 }}
          aria-label="Previous day"
        >
          ‹
        </button>
        <input
          type="date"
          value={selected}
          min={earliest}
          max={todayKey}
          onChange={(e) => e.target.value && setSelected(e.target.value)}
          className="primer-input !w-auto"
          aria-label="Pick a date"
        />
        <button
          type="button"
          onClick={() => nav(1)}
          disabled={selected >= todayKey}
          className="att-pill-btn"
          style={{ width: 36, height: 34, padding: 0 }}
          aria-label="Next day"
        >
          ›
        </button>
        {isToday ? (
          <span className="att-pill att-pill-accent">
            <span className="dot" /> {prettyDate(selected, todayKey)}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setSelected(todayKey)}
            className="att-pill-btn"
            style={{ height: 34 }}
          >
            {prettyDate(selected, todayKey)} · Back to today
          </button>
        )}
      </div>

      {isToday && !punchedIn ? (
        <section className="dt-hero dt-rise">
          <div className="relative z-[1] flex flex-col items-center gap-4 px-6 py-14 text-center">
            <span className="dt-orb dt-orb-lock" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
                <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" />
                <circle cx="12" cy="15.2" r="1.4" fill="currentColor" stroke="none" />
              </svg>
            </span>
            <span className="att-pill att-pill-muted">
              <span className="dot" /> Locked
            </span>
            <h2 className="t-text text-2xl font-extrabold tracking-tight text-balance">Punch in to reveal today&apos;s tasks</h2>
            <p className="att-monitor t-muted max-w-md text-sm">
              HR assigns your day-work every morning. It shows up here the moment you punch in.
            </p>
            <div className="mx-auto w-full max-w-xs">
              <Link href="/attendance" prefetch className="btn-primer-primary">
                Go to Punch In / Out
              </Link>
            </div>
          </div>
        </section>
      ) : dayTasks.length === 0 ? (
        <section className="dt-hero dt-rise">
          <div className="relative z-[1] flex flex-col items-center gap-4 px-6 py-14 text-center">
            <span className="dt-orb" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
            </span>
            <span className="att-pill att-pill-accent">
              <span className="dot" /> All clear
            </span>
            <h2 className="t-text text-2xl font-extrabold tracking-tight text-balance">
              {isToday ? "No tasks for today" : `No tasks on ${prettyDate(selected, todayKey)}`}
            </h2>
            <p className="att-monitor t-muted max-w-md text-sm">
              {isToday
                ? "HR hasn't assigned anything today. Anything new will show up here — continue your course work till then."
                : "Nothing was assigned on this date."}
            </p>
            {isToday ? (
              <div className="mx-auto w-full max-w-xs">
                <Link href="/courses" prefetch className="btn-primer-secondary">
                  Continue learning
                </Link>
              </div>
            ) : null}
          </div>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="dt-stat dt-rise">
              <span className="dt-stat-ico" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 6h11M9 12h11M9 18h11" />
                  <circle cx="4.5" cy="6" r="1.3" fill="currentColor" stroke="none" />
                  <circle cx="4.5" cy="12" r="1.3" fill="currentColor" stroke="none" />
                  <circle cx="4.5" cy="18" r="1.3" fill="currentColor" stroke="none" />
                </svg>
              </span>
              <span className="relative min-w-0">
                <span className="dt-stat-num t-text block tabular-nums">{dayTasks.length}</span>
                <span className="dt-stat-label block">HR task{dayTasks.length === 1 ? "" : "s"}{isToday ? " today" : ""}</span>
              </span>
            </div>
            <div className="dt-stat dt-rise" style={{ animationDelay: "70ms" }}>
              <span className="dt-stat-ico" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 19c-4.5-1-7-3.5-7-8a5 5 0 0 1 5-5c.8 0 1.5.2 2 .5A5.5 5.5 0 0 1 20 8.5c0 1-.3 2-.8 2.7L9 19Z" />
                  <path d="M9 19 20 8.5" />
                </svg>
              </span>
              <span className="relative min-w-0">
                <span className="dt-stat-num t-text block tabular-nums">
                  {(isToday ? repoUrl : repoUrls[selected]) ? "Linked" : "Pending"}
                </span>
                <span className="dt-stat-label block">Repo delivery</span>
              </span>
            </div>
          </div>

          {isToday ? (
            <RepoLinkForm initialUrl={repoUrl} initialCheck={check} />
          ) : (
            <>
              <PastRepoBox date={prettyDate(selected, todayKey)} url={repoUrls[selected]} />
              <p className="att-monitor t-muted text-sm">
                Showing {prettyDate(selected, todayKey)} — past work is read-only.
              </p>
            </>
          )}

          {dayTasks.map((t, i) => (
            <section
              key={t.id}
              className="dt-card dt-rise"
              style={{ "--dt-accent": STATUS_ACCENT[t.status], animationDelay: `${Math.min(200 + i * 90, 560)}ms` } as React.CSSProperties}
            >
              <div className="flex flex-col gap-3 px-5 py-4 sm:px-6">
                <div className="flex flex-wrap items-start gap-2.5">
                  <span className="dt-num" aria-hidden="true">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="t-faint text-[11px] font-bold uppercase tracking-[0.14em]">
                      HR task · {prettyDate(t.date, todayKey)}
                    </p>
                    <h2 className="t-text text-base font-extrabold tracking-tight" title={t.title}>{t.title.replace(/[_-]+/g, " ")}</h2>
                  </div>
                  <span className={`${STATUS_PILL[t.status]}${t.status === "missing" ? " dt-missing" : ""}`}>
                    <span className="dot" /> {STATUS_LABEL[t.status]}
                  </span>
                </div>
                {t.description ? (
                  <p className="t-muted text-sm">{t.description}</p>
                ) : null}
                {t.pdf_path && pdfUrls[t.id] ? (
                  <div>
                    <a
                      href={pdfUrls[t.id]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="att-pill-btn att-pill-btn-accent !no-underline"
                    >
                      <span aria-hidden="true">▤</span> View task PDF
                    </a>
                  </div>
                ) : null}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
