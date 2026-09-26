"use client";

import Link from "next/link";
import { useState } from "react";

import { ConfirmDialog } from "@/components/portal/ConfirmDialog";
import { createMeeting, deleteMeeting, updateMeetingUrl, type Meeting } from "@/lib/supabase/meetings";

function fmtParts(iso: string): { date: string; day: string; mon: string } {
  const d = new Date(iso);
  if (Number.isNaN(+d)) return { date: "", day: "—", mon: "" };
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
  };
}

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Premium Meet link box: label, clickable link, copy + open actions. */
function MeetLinkBox({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked — link itself is still clickable */
    }
  };

  return (
    <div className="rounded-xl border t-border-muted bg-[var(--gh-canvas)] p-3">
      <p className="t-faint text-[10px] font-bold tracking-[0.14em] uppercase">Meet link</p>
      <div className="mt-1.5 flex items-center gap-2">
        <span
          aria-hidden="true"
          className="t-active t-accent flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <rect x="2.5" y="6" width="13" height="12" rx="2.5" />
            <path d="m15.5 10.5 6-3.5v10l-6-3.5" />
          </svg>
        </span>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="t-accent min-w-0 flex-1 truncate font-mono text-xs !no-underline hover:underline"
          title={url}
        >
          {url}
        </a>
        <button
          type="button"
          onClick={copy}
          aria-label="Copy meeting link"
          className="att-pill-btn shrink-0"
        >
          {copied ? "✓ Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

/** HR console: schedule a video meeting, share the join link, remove old ones. */
export function MeetingsManager({ initial }: { initial: Meeting[] }) {
  const [rows, setRows] = useState(initial);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [meetUrl, setMeetUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [savingLink, setSavingLink] = useState<string | null>(null);
  const [linkDrafts, setLinkDrafts] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState<Meeting | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const schedule = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await createMeeting({ title, scheduledAt: when, meetUrl });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setTitle("");
    setWhen("");
    setMeetUrl("");
    setNotice("Meeting scheduled — interns can join from Meetings.");
  };

  const remove = async (id: string) => {    if (deleting) return;
    setDeleting(id);
    const res = await deleteMeeting(id);
    setDeleting(null);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setConfirmDelete(null);
    setRows((prev) => prev.filter((m) => m.id !== id));
  };

  const attachLink = async (id: string) => {
    if (savingLink) return;
    setSavingLink(id);
    setError(null);
    setNotice(null);
    const res = await updateMeetingUrl({ id, meetUrl: linkDrafts[id] ?? "" });
    setSavingLink(null);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setRows((prev) =>
      prev.map((m) => (m.id === id ? { ...m, meet_url: (linkDrafts[id] ?? "").trim() } : m)),
    );
    setLinkDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setNotice("Meet link attached — interns can join now.");
  };

  return (
    <div className="flex flex-col gap-6">
      {error ? <p className="flash flash-error">{error}</p> : null}
      {notice ? <p className="flash flash-success">{notice}</p> : null}

      <section className="att-glass dt-panel dt-rise">
        <div className="relative flex flex-col gap-4 px-5 py-5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="dt-orb dt-orb-sm" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <rect x="2.5" y="6" width="13" height="12" rx="2.5" />
                <path d="m15.5 10.5 6-3.5v10l-6-3.5" />
              </svg>
            </span>
            <div>
              <h2 className="t-text text-base font-extrabold tracking-tight">Schedule a meeting</h2>
              <p className="t-faint text-xs">Plan a video session for your interns</p>
            </div>
          </div>
          <p className="t-muted text-sm">
            Create the call on{" "}
            <a
              href="https://meet.google.com"
              target="_blank"
              rel="noopener noreferrer"
              className="t-accent font-bold !no-underline hover:underline"
            >
              meet.google.com ↗
            </a>{" "}
            first, then paste its link below.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="admin-dialog-field">
              Title
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Daily standup, doubt session…"
                className="primer-input"
                maxLength={120}
              />
            </label>
            <label className="admin-dialog-field">
              Date &amp; time
              <input
                type="datetime-local"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
                className="primer-input"
              />
            </label>
          </div>
          <label className="admin-dialog-field">
            Google Meet link
            <input
              type="url"
              value={meetUrl}
              onChange={(e) => setMeetUrl(e.target.value)}
              placeholder="https://meet.google.com/xxx-xxxx-xxx"
              className="primer-input"
            />
          </label>
          <div>
            <button
              type="button"
              disabled={busy || !title.trim() || !when || !meetUrl.trim()}
              onClick={schedule}
              className="btn-primer-primary btn-auto px-5"
            >
              {busy ? "Scheduling…" : "Schedule meeting"}
            </button>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="t-text text-base font-extrabold tracking-tight">
          All meetings{" "}
          <span className="att-pill att-pill-muted">
            {rows.length} meeting{rows.length === 1 ? "" : "s"}
          </span>
        </h2>
        {rows.length === 0 ? (
          <div className="att-glass dt-rise">
            <p className="att-monitor t-muted px-5 py-8 text-center text-sm">
              No meetings scheduled yet.
            </p>
          </div>
        ) : null}
        {rows.map((m, i) => {
          const { date, day, mon } = fmtParts(m.scheduled_at);
          return (
          <div
            key={m.id}
            className="dt-card dt-rise"
            style={{ animationDelay: `${Math.min(i * 80, 400)}ms` } as React.CSSProperties}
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
                <h3 className="t-text mt-0.5 truncate text-base font-extrabold tracking-tight">{m.title}</h3>
                <div className="mt-1.5">
                  {m.meet_url ? (
                    <span className="att-pill att-pill-accent">
                      <span className="dot" /> Link live
                    </span>
                  ) : (
                    <span className="att-pill att-pill-amber">
                      <span className="dot" /> Link pending
                    </span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href={m.meet_url ?? "/admin/meetings"}
                  target={m.meet_url ? "_blank" : undefined}
                  rel={m.meet_url ? "noopener noreferrer" : undefined}
                  prefetch={false}
                  aria-disabled={!m.meet_url}
                  onClick={(e) => {
                    if (!m.meet_url) e.preventDefault();
                  }}
                  className={`att-pill-btn att-pill-btn-accent !no-underline${m.meet_url ? "" : " opacity-50"}`}
                >
                  Join →
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(m)}
                  aria-label={`Delete meeting ${m.title}`}
                  className="att-pill-btn att-pill-btn-danger"
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="px-5 pb-4 sm:px-6">
              {!m.meet_url ? (
                <div className="flex flex-col gap-2 rounded-xl border border-dashed t-border-muted p-3">
                  <p className="t-faint text-xs font-semibold">
                    No Meet link yet — Join stays disabled for interns until you attach one.
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="url"
                      value={linkDrafts[m.id] ?? ""}
                      disabled={savingLink === m.id}
                      onChange={(e) =>
                        setLinkDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))
                      }
                      placeholder="https://meet.google.com/xxx-xxxx-xxx"
                      aria-label={`Google Meet link for ${m.title}`}
                      className="primer-input min-w-0 flex-1"
                    />
                    <button
                      type="button"
                      disabled={savingLink === m.id || !(linkDrafts[m.id] ?? "").trim()}
                      onClick={() => attachLink(m.id)}
                      className="btn-primer-primary btn-auto shrink-0 px-5"
                    >
                      {savingLink === m.id ? "Saving…" : "Attach link"}
                    </button>
                  </div>
                </div>
              ) : (
                <MeetLinkBox url={m.meet_url} />
              )}
            </div>
          </div>
          );
        })}
      </section>

      {confirmDelete ? (
        <ConfirmDialog
          title="Delete this meeting?"
          message={`"${confirmDelete.title}" (${toLocalInput(confirmDelete.scheduled_at).replace("T", " ")}) will be removed — interns will no longer see it.`}
          confirmLabel="Delete"
          busy={deleting === confirmDelete.id}
          onCancel={() => (deleting ? null : setConfirmDelete(null))}
          onConfirm={() => remove(confirmDelete.id)}
        />
      ) : null}
    </div>
  );
}
