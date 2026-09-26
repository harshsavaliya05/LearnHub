"use client";

import type { Meeting } from "@/lib/supabase/meetings";

function fmtWhen(iso: string): { date: string; day: string; mon: string; live: boolean } {
  const d = new Date(iso);
  if (Number.isNaN(+d)) return { date: "", day: "—", mon: "", live: false };
  return {
    date: d.toLocaleString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
    }),
    day: String(d.getDate()).padStart(2, "0"),
    mon: d.toLocaleString("en-IN", { month: "short" }).toUpperCase(),
    // Join opens 15 min early; meetings stay joinable after start.
    live: Date.now() >= d.getTime() - 15 * 60 * 1000,
  };
}

/** Intern view: upcoming video meetings with one-click join. */
export function InternMeetings({ initial }: { initial: Meeting[] }) {
  const list = initial;

  if (list.length === 0) {
    return (
      <section className="dt-hero dt-rise">
        <div className="relative z-[1] flex flex-col items-center gap-4 px-6 py-14 text-center">
          <span className="dt-orb" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <rect x="2.5" y="6" width="13" height="12" rx="2.5" />
              <path d="m15.5 10.5 6-3.5v10l-6-3.5" />
            </svg>
          </span>
          <span className="att-pill att-pill-accent">
            <span className="dot" /> All clear
          </span>
          <h2 className="t-text text-2xl font-extrabold tracking-tight text-balance">
            No meetings scheduled
          </h2>
          <p className="att-monitor t-muted max-w-md text-sm">
            HR schedules video calls here — check back before your sessions.
          </p>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {list.map((m, i) => {
        const { date, day, mon, live } = fmtWhen(m.scheduled_at);
        return (
          <section
            key={m.id}
            className="dt-card dt-rise"
            style={{ animationDelay: `${Math.min(i * 90, 450)}ms` } as React.CSSProperties}
          >
            <div className="flex items-center gap-4 px-5 py-4 sm:gap-5 sm:px-6">
              <div
                aria-hidden="true"
                className="flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border t-border-muted bg-[var(--gh-canvas)]"
              >
                <span className="t-text text-xl leading-none font-extrabold tabular-nums">{day}</span>
                <span className="t-faint mt-1 text-[10px] font-bold tracking-[0.18em]">{mon}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="t-faint text-[11px] font-bold uppercase tracking-[0.14em]">
                  Video session · {date}
                </p>
                <h2 className="t-text mt-0.5 truncate text-base font-extrabold tracking-tight">
                  {m.title}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {live ? (
                    <span className="att-pill att-pill-accent">
                      <span className="dot" /> Live now
                    </span>
                  ) : (
                    <span className="att-pill att-pill-muted">
                      <span className="dot" /> Upcoming
                    </span>
                  )}
                  {!m.meet_url ? (
                    <span className="t-faint text-xs">Link coming soon — HR will attach it shortly.</span>
                  ) : null}
                </div>
              </div>
              {m.meet_url ? (
                <a
                  href={m.meet_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primer-primary btn-auto shrink-0 px-5 !no-underline"
                >
                  Join call →
                </a>
              ) : null}
            </div>
          </section>
        );
      })}
    </div>
  );
}
