"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { createClient } from "@/lib/supabase/client";
import {
  deleteAnnouncement,
  listAnnouncements,
  type Announcement,
} from "@/lib/supabase/announcements";

import { AnnouncementComposer } from "./AnnouncementComposer";
import { VoicePlayer } from "./VoicePlayer";

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "";
  return d
    .toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
    .replace(" am", " AM")
    .replace(" pm", " PM");
}

function initialOf(name: string): string {
  return (name.trim().charAt(0) || "H").toUpperCase();
}

function FeedItem({
  item,
  canPublish,
  onDeleted,
}: {
  item: Announcement;
  canPublish: boolean;
  onDeleted: (id: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setBusy(true);
    const res = await deleteAnnouncement(item.id);
    setBusy(false);
    setConfirming(false);
    if (res.ok) onDeleted(item.id);
  };

  return (
    <article className="ann-feed-item t-card flex flex-col gap-3 rounded-xl border t-border p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="att-pill att-pill-accent shrink-0">
          {item.label}
        </span>
        {canPublish ? (
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="btn-mini btn-mini-danger ml-auto shrink-0 disabled:opacity-60"
          >
            {busy ? "Deleting…" : confirming ? "Confirm delete?" : "Delete"}
          </button>
        ) : null}
      </div>

      {item.kind === "text" ? (
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full avatar-3d bg-[var(--gh-active)] text-sm font-extrabold t-text"
          >
            {initialOf(item.author_name)}
          </span>
          <div className="min-w-0">
            <p className="t-text text-sm font-bold">
              {item.author_name}{" "}
              <span className="t-faint font-normal">· {fmtDate(item.created_at)}</span>
            </p>
            <p className="t-text mt-1 text-sm leading-6 whitespace-pre-wrap">{item.body}</p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="t-faint text-xs">
            {item.author_name} · {fmtDate(item.created_at)}
          </p>
          {item.audio_path ? (
            <VoicePlayer audioPath={item.audio_path} durationSecs={item.duration_secs} seed={item.id} />
          ) : (
            <p className="t-faint text-sm">Audio unavailable.</p>
          )}
        </div>
      )}
    </article>
  );
}

/**
 * Broadcast feed with Supabase Realtime: new HR announcements slide in
 * instantly on every intern screen (polling fallback when the socket drops).
 * Interns are view/listen-only — the composer renders for HR only.
 */
export function AnnouncementsView({
  initial,
  canPublish,
}: {
  initial: Announcement[];
  canPublish: boolean;
}) {
  const [items, setItems] = useState<Announcement[]>(initial);
  const [live, setLive] = useState(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const liveRef = useRef(false);

  const refresh = useCallback(async () => {
    try {
      setItems(await listAnnouncements());
    } catch {
      /* keep stale feed on network blips */
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("announcements-feed")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "announcements" },
        (payload) => {
          const row = payload.new as Announcement;
          setItems((prev) => (prev.some((a) => a.id === row.id) ? prev : [row, ...prev]));
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "announcements" },
        (payload) => {
          const old = payload.old as { id?: string };
          if (old?.id) setItems((prev) => prev.filter((a) => a.id !== old.id));
        },
      )
      .subscribe((status) => {
        const ok = status === "SUBSCRIBED";
        liveRef.current = ok;
        setLive(ok);
      });

    // Fallback: slow poll only when socket is down or tab visible.
    // No 15s hammering while realtime is healthy.
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      if (liveRef.current) return;
      void refresh();
    }, 60000);

    return () => {
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [refresh]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">
          Broadcast &amp; Notices
        </h1>
        <span className={`att-pill shrink-0 ${live ? "att-pill-accent" : "att-pill-muted"}`}>
          <span className="dot" /> {live ? "Realtime Active" : "Connecting…"}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="t-card rounded-xl border t-border p-8 text-center">
          <p className="t-text text-sm font-semibold">No broadcasts yet</p>
          <p className="t-muted mt-1 text-sm">
            {canPublish
              ? "Publish the first notice below — every intern sees it instantly."
              : "HR announcements will appear here instantly."}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {items.map((a) => (
            <FeedItem
              key={a.id}
              item={a}
              canPublish={canPublish}
              onDeleted={(id) => setItems((prev) => prev.filter((x) => x.id !== id))}
            />
          ))}
        </div>
      )}

      {canPublish ? <AnnouncementComposer onPublished={refresh} /> : null}
    </div>
  );
}
