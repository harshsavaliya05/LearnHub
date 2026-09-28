"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { SlidingTabs } from "@/components/attendance/SlidingTabs";
import { useTabParam } from "@/components/portal/useTabParam";
import { createClient } from "@/lib/supabase/client";
import {
  askDoubt,
  listAllConversations,
  listMessages,
  listMyConversations,
  markThreadRead,
  sendMessage,
  setThreadStatus,
  type Conversation,
  type DoubtMessage,
  type DoubtStatus,
} from "@/lib/supabase/doubts";

export type DoubtPrefill = { topicId?: string; courseSlug?: string; topicTitle?: string };

function fmtTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "";
  return d
    .toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    .replace(" am", " AM")
    .replace(" pm", " PM");
}

function statusPill(status: DoubtStatus) {
  if (status === "answered")
    return (
      <span className="att-pill att-pill-green shrink-0">
        <span className="dot" /> Answered
      </span>
    );
  if (status === "closed") return <span className="att-pill att-pill-muted shrink-0">Closed</span>;
  return (
    <span className="att-pill att-pill-amber shrink-0">
      <span className="dot" /> Open
    </span>
  );
}

function accentFor(status: DoubtStatus): string {
  if (status === "answered") return "#3fb950";
  if (status === "closed") return "#8b949e";
  return "#d29922";
}

/**
 * Two-pane 1:1 doubt inbox. Interns ask + follow up, HR replies.
 * Realtime message inserts append instantly (polling fallback).
 */
export function DoubtsPanel({
  initial,
  mode,
  userId,
  prefill,
}: {
  initial: Conversation[];
  mode: "intern" | "hr";
  userId: string;
  prefill?: DoubtPrefill;
}) {
  const [threads, setThreads] = useState<Conversation[]>(initial);
  const [threadParam, setThreadParam] = useTabParam("thread", "");
  const [filterParam, setFilterParam] = useTabParam("f", "all");
  const filter = ["open", "answered", "closed"].includes(filterParam) ? filterParam : "all";
  const [activeId, setActiveId] = useState<string | null>(() => {
    if (threadParam && initial.some((t) => t.id === threadParam)) return threadParam;
    return prefill?.topicId
      ? (initial.find((t) => t.topic_id === prefill.topicId && t.status !== "closed")?.id ?? null)
      : (initial[0]?.id ?? null);
  });
  const [messages, setMessages] = useState<DoubtMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [composerOpen, setComposerOpen] = useState(!!prefill?.topicId);
  const [askSubject, setAskSubject] = useState(prefill?.topicTitle ? `Doubt: ${prefill.topicTitle}` : "");
  const [askBody, setAskBody] = useState("");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const liveRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Refs for the realtime handler (single subscription, no re-sub churn).
  const threadsRef = useRef(threads);
  threadsRef.current = threads;
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;

  const active = useMemo(
    () => threads.find((t) => t.id === activeId) ?? null,
    [threads, activeId],
  );

  // Tabs filter locally: switching All/Open/Answered/Closed is instant,
  // zero server roundtrips. One background refresh keeps every tab fresh.
  const visibleThreads = useMemo(
    () =>
      filter === "all" ? threads : threads.filter((t) => t.status === filter),
    [threads, filter],
  );

  const refreshThreads = useCallback(async () => {
    try {
      const list = mode === "hr" ? await listAllConversations() : await listMyConversations();
      setThreads(list);
    } catch {
      /* keep stale list on network blips */
    }
  }, [mode]);

  const openThread = useCallback(async (id: string) => {
    setActiveId(id);
    activeIdRef.current = id;
    setThreadParam(id);
    setError(null);
    setLoadingMsgs(true);
    // Read-mark runs in the background: it never blocks the message paint.
    void markThreadRead(id);
    try {
      setMessages(await listMessages(id));
      setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, unread: 0 } : t)));
    } catch {
      setError("Could not load messages. Try again.");
    } finally {
      setLoadingMsgs(false);
    }
  }, []);

  // Load the first thread's messages on mount.
  useEffect(() => {
    if (activeId) void openThread(activeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Realtime: messages patch local state only (no heavy list reload on
  // the hot path). Unknown threads (first doubt) trigger one list refresh.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("doubts-live")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "doubt_messages" },
        (payload) => {
          const row = payload.new as DoubtMessage;
          if (!threadsRef.current.some((t) => t.id === row.conversation_id)) {
            void refreshThreads();
            return;
          }
          const isActive = row.conversation_id === activeIdRef.current;
          const fromOther = row.sender_id !== userIdRef.current;
          setThreads((prev) =>
            prev.map((t) =>
              t.id === row.conversation_id
                ? {
                    ...t,
                    // HR reply -> answered, intern follow-up -> open (tabs stay exact).
                    status:
                      t.status === "closed"
                        ? t.status
                        : row.sender_id === t.intern_id
                          ? "open"
                          : "answered",
                    last_body: row.body,
                    last_message_at: row.created_at,
                    unread: isActive || !fromOther ? t.unread : t.unread + 1,
                  }
                : t,
            ),
          );
          if (isActive) {
            setMessages((prev) =>
              prev.some((m) => m.id === row.id)
                ? prev
                : [
                    ...prev.filter(
                      (m) =>
                        !(
                          m.id.startsWith("temp-") &&
                          m.sender_id === row.sender_id &&
                          m.body === row.body
                        ),
                    ),
                    row,
                  ],
            );
            if (fromOther) void markThreadRead(row.conversation_id);
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "doubt_conversations" },
        () => {
          void refreshThreads();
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
      void refreshThreads();
    }, 60000);
    return () => {
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshThreads]);

  // Keep the chat pinned to the newest message.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, activeId]);

  const reply = async () => {
    if (!active || sending || !draft.trim()) return;
    const body = draft.trim();
    // Optimistic: the bubble paints instantly, server confirms after.
    const temp: DoubtMessage = {
      id: `temp-${Date.now()}`,
      conversation_id: active.id,
      sender_id: userId,
      body,
      is_read: false,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, temp]);
    setDraft("");
    setSending(true);
    setError(null);
    const res = await sendMessage(active.id, body);
    setSending(false);
    if (!res.ok) {
      setMessages((prev) => prev.filter((m) => m.id !== temp.id));
      setDraft(body);
      setError(res.message);
      return;
    }
    // Optimistic status: HR reply -> answered, intern follow-up -> open.
    const newStatus: DoubtStatus = mode === "hr" ? "answered" : "open";
    setThreads((prev) =>
      prev.map((t) =>
        t.id === active.id
          ? { ...t, status: newStatus, last_body: body, last_message_at: new Date().toISOString() }
          : t,
      ),
    );
    try {
      // Reconcile: swaps the temp bubble for the confirmed row.
      setMessages(await listMessages(active.id));
    } catch {
      /* realtime will fill the gap */
    }
  };

  const ask = async () => {
    if (asking || !askBody.trim()) return;
    setAsking(true);
    setError(null);
    const res = await askDoubt({
      subject: askSubject,
      body: askBody,
      topicId: prefill?.topicId,
      courseSlug: prefill?.courseSlug,
      topicTitle: prefill?.topicTitle,
    });
    setAsking(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setAskBody("");
    setComposerOpen(false);
    await refreshThreads();
    if (res.id) await openThread(res.id);
  };

  const changeStatus = async (status: DoubtStatus) => {
    if (!active) return;
    const res = await setThreadStatus(active.id, status);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setThreads((prev) => prev.map((t) => (t.id === active.id ? { ...t, status } : t)));
  };

  const changeFilter = (id: string) => {
    // Instant: pure local filter, no fetch.
    setFilterParam(id);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">
          {mode === "hr" ? "Doubt inbox" : "Ask a doubt"}
        </h1>
        <div className="flex items-center gap-2">
          <span className={`att-pill shrink-0 ${live ? "att-pill-accent" : "att-pill-muted"}`}>
            <span className="dot" /> {live ? "Realtime Active" : "Connecting…"}
          </span>
          {mode === "intern" ? (
            <button
              type="button"
              onClick={() => setComposerOpen((o) => !o)}
              className="btn-primer-auto"
            >
              {composerOpen ? "Close" : "+ New doubt"}
            </button>
          ) : null}
        </div>
      </div>

      <SlidingTabs
        tabs={[
          { id: "all", label: "All" },
          { id: "open", label: "Open" },
          { id: "answered", label: "Answered" },
          { id: "closed", label: "Closed" },
        ]}
        activeId={filter}
        onSelect={changeFilter}
        label="Thread status"
      />

      {mode === "intern" && composerOpen ? (
        <section className="att-tile p-4 sm:p-5" style={{ borderLeft: "3px solid #58a6ff" }}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="att-pill att-pill-blue shrink-0">New doubt</span>
            {prefill?.topicTitle ? (
              <span className="t-faint min-w-0 flex-1 truncate text-xs">
                Topic: <span className="t-text-2 font-semibold">{prefill.topicTitle}</span>
              </span>
            ) : (
              <span className="t-faint min-w-0 flex-1 text-xs">
                HR replies here — one open thread per topic.
              </span>
            )}
          </div>
          <input
            value={askSubject}
            onChange={(e) => setAskSubject(e.target.value)}
            placeholder="Subject (e.g. Doubt: Flexbox basics)"
            maxLength={120}
            aria-label="Doubt subject"
            className="primer-input mt-3 w-full"
          />
          <textarea
            value={askBody}
            onChange={(e) => setAskBody(e.target.value)}
            rows={3}
            placeholder="Describe your doubt clearly…"
            maxLength={2000}
            aria-label="Doubt details"
            className="primer-textarea mt-2"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="t-faint min-w-0 flex-1 text-[11px]">
              Follow-ups on the same topic join the same thread.
            </span>
            <button
              type="button"
              onClick={ask}
              disabled={asking || !askBody.trim()}
              className="btn-primer-auto shrink-0"
            >
              {asking ? "Sending…" : "Send to HR"}
            </button>
          </div>
        </section>
      ) : null}

      {error ? (
        <p role="alert" className="t-red text-xs font-semibold">
          {error}
        </p>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* thread list */}
        <section
          aria-label="Threads"
          className={`${activeId ? "hidden lg:flex" : "flex"} flex-col gap-2`}
        >
          {visibleThreads.length === 0 ? (
            <div className="t-card rounded-xl border t-border p-6 text-center">
              <p className="t-text text-sm font-semibold">
                {threads.length === 0 ? "No threads yet" : `No ${filter} threads`}
              </p>
              <p className="t-muted mt-1 text-sm">
                {threads.length === 0
                  ? mode === "hr"
                    ? "Intern doubts will land here instantly."
                    : "Open a doubt above — HR replies here."
                  : "Try another tab."}
              </p>
            </div>
          ) : (
            visibleThreads.map((t) => {
              const on = t.id === activeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void openThread(t.id)}
                  aria-current={on ? "true" : undefined}
                  className={`att-tile p-3 text-left transition-colors duration-200 hover:border-[var(--gh-accent-strong)] ${
                    on ? "border-[var(--gh-accent-strong)]" : ""
                  }`}
                  style={{ borderLeft: `3px solid ${accentFor(t.status)}` }}
                >
                  <span className="flex items-center gap-2">
                    <span className="t-text min-w-0 flex-1 truncate text-[13px] font-extrabold">
                      {mode === "hr" ? `${t.intern_name} · ` : ""}
                      {t.subject}
                    </span>
                    {t.unread > 0 ? (
                      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#f85149] px-1.5 text-[10px] font-extrabold text-white tabular-nums">
                        {t.unread}
                      </span>
                    ) : null}
                  </span>
                  <span className="t-faint mt-1 block truncate text-[11px]">
                    {t.topic_title ? `${t.topic_title} · ` : ""}
                    {t.last_body ?? "Thread opened."}
                  </span>
                  <span className="t-faint mt-1 block text-[11px] font-semibold">
                    {fmtTime(t.last_message_at)}
                  </span>
                </button>
              );
            })
          )}
        </section>

        {/* chat pane */}
        <section
          aria-label="Conversation"
          className={`${activeId ? "flex" : "hidden lg:flex"} att-tile min-h-[420px] flex-col p-4 sm:p-5`}
        >
          {!active ? (
            <div className="flex flex-1 items-center justify-center p-8 text-center">
              <div>
                <p className="t-text text-sm font-semibold">Pick a thread</p>
                <p className="t-muted mt-1 text-sm">The conversation opens here.</p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start gap-3">
                <button
                  type="button"
                  onClick={() => setActiveId(null)}
                  className="btn-mini shrink-0 lg:hidden"
                  aria-label="Back to threads"
                >
                  ← Back
                </button>
                <div className="min-w-0 flex-1">
                  <p className="t-text text-[15px] leading-5 font-extrabold tracking-tight">
                    {active.subject}
                  </p>
                  <p className="t-faint mt-1 text-xs">
                    {mode === "hr" ? `${active.intern_name} · ` : ""}
                    {active.topic_title ? (
                      active.course_slug && active.topic_id ? (
                        <Link
                          className="t-accent font-semibold hover:underline"
                          href={`/courses/${active.course_slug}/topics/${active.topic_id}`}
                        >
                          {active.topic_title}
                        </Link>
                      ) : (
                        active.topic_title
                      )
                    ) : (
                      "General doubt"
                    )}
                  </p>
                </div>
                {statusPill(active.status)}
                {mode === "hr" && active.status !== "closed" ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!confirmClose) {
                        setConfirmClose(true);
                        window.setTimeout(() => setConfirmClose(false), 4000);
                        return;
                      }
                      setConfirmClose(false);
                      void changeStatus("closed");
                    }}
                    className="btn-mini btn-mini-danger shrink-0"
                  >
                    {confirmClose ? "Confirm close?" : "Close chat"}
                  </button>
                ) : null}
              </div>

              <div
                className="t-border-muted mt-3 flex max-h-[46vh] min-h-[240px] flex-1 flex-col gap-2 overflow-y-auto rounded-xl border bg-[var(--gh-canvas)] p-3"
                aria-live="polite"
              >
                {loadingMsgs ? (
                  <p className="t-faint p-4 text-center text-xs">Loading messages…</p>
                ) : messages.length === 0 ? (
                  <p className="t-faint p-4 text-center text-xs">No messages yet.</p>
                ) : (
                  messages.map((m) => {
                    const mineMsg = m.sender_id === userId;
                    return (
                      <div key={m.id} className={`flex ${mineMsg ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[85%] rounded-xl px-3 py-2 text-[13px] leading-5 whitespace-pre-wrap ${
                            mineMsg
                              ? "t-active t-accent rounded-br-sm font-medium"
                              : "t-card t-text-2 rounded-bl-sm border t-border"
                          }`}
                        >
                          {m.body}
                          <span className={`mt-1 block text-[10px] font-semibold ${mineMsg ? "t-faint" : "t-faint"}`}>
                            {fmtTime(m.created_at)}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {active.status === "closed" ? (
                <div className="t-border-muted mt-3 rounded-xl border bg-[var(--gh-canvas)] p-3">
                  <p className="t-faint text-xs">
                    {mode === "hr"
                      ? "Chat closed. The full history stays readable here."
                      : "HR closed this chat. The full history stays readable here — open a new doubt to continue."}
                  </p>
                </div>
              ) : (
                <div className="mt-3 flex items-end gap-2">
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void reply();
                      }
                    }}
                    rows={2}
                    placeholder={mode === "hr" ? "Reply to the intern…" : "Follow up…"}
                    maxLength={2000}
                    aria-label="Message"
                    className="primer-textarea primer-textarea-compact min-w-0 flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => void reply()}
                    disabled={sending || !draft.trim()}
                    className="btn-primer-auto shrink-0 px-6"
                  >
                    {sending ? "…" : "Send"}
                  </button>
                </div>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {mode === "intern" && active.status !== "closed" ? (
                  <button type="button" onClick={() => void changeStatus("closed")} className="btn-mini">
                    Close thread
                  </button>
                ) : null}
                <span className="t-faint text-[11px]">Enter sends · Shift+Enter adds a line</span>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
