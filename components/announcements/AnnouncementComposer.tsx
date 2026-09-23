"use client";

import { useEffect, useRef, useState } from "react";

import { createClient } from "@/lib/supabase/client";
import {
  publishTextAnnouncement,
  publishVoiceAnnouncement,
} from "@/lib/supabase/announcements";

const ANNOUNCEMENT_BUCKET = "announcement-audio";
const MAX_VOICE_SECS = 180;

function fmt(s: number): string {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function blobDuration(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const el = document.createElement("audio");
    const href = URL.createObjectURL(blob);
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      const d = el.duration;
      URL.revokeObjectURL(href);
      resolve(Number.isFinite(d) ? d : 0);
    };
    el.onerror = () => {
      URL.revokeObjectURL(href);
      resolve(0);
    };
    el.src = href;
  });
}

/**
 * HR composer: text broadcast + mic voice-note recorder.
 * Voice uploads straight from the browser to the private bucket
 * (RLS: HR-only) — the server action only writes the feed row.
 */
export function AnnouncementComposer({ onPublished }: { onPublished: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recSecs, setRecSecs] = useState<number | null>(null);
  const [clip, setClip] = useState<{ blob: Blob; href: string; secs: number } | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(
    () => () => {
      stopTimer();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (clip) URL.revokeObjectURL(clip.href);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const startRecording = async () => {
    setError(null);
    if (recRef.current || busy) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream, { mimeType: "audio/webm" });
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stopTimer();
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        recRef.current = null;
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const secs = await blobDuration(blob);
        if (clip) URL.revokeObjectURL(clip.href);
        setClip({ blob, href: URL.createObjectURL(blob), secs });
        setRecSecs(null);
      };
      recRef.current = rec;
      rec.start();
      setRecSecs(0);
      timerRef.current = window.setInterval(() => {
        setRecSecs((s) => {
          if (s === null) return s;
          if (s + 1 >= MAX_VOICE_SECS) {
            rec.stop();
            return s;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setError("Mic blocked. Allow microphone access, then try again.");
    }
  };

  const stopRecording = () => {
    const rec = recRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
  };

  const discardClip = () => {
    if (clip) URL.revokeObjectURL(clip.href);
    setClip(null);
  };

  const publishText = async () => {
    if (busy || !text.trim()) return;
    setBusy(true);
    setError(null);
    const res = await publishTextAnnouncement(text, "NOTICE");
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setText("");
    onPublished();
  };

  const publishVoice = async () => {
    if (busy || !clip) return;
    setBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in first.");
      const path = `${user.id}/${Date.now()}.webm`;
      const { error: upError } = await supabase.storage
        .from(ANNOUNCEMENT_BUCKET)
        .upload(path, clip.blob, { contentType: "audio/webm", upsert: false });
      if (upError) throw new Error(upError.message);
      const res = await publishVoiceAnnouncement({
        audioPath: path,
        durationSecs: clip.secs,
        label: "VOICE NOTE",
      });
      if (!res.ok) throw new Error(res.message);
      discardClip();
      onPublished();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not publish voice note.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="t-card rounded-xl border t-border p-4">
      {error ? <p role="alert" className="flash flash-error mb-3">{error}</p> : null}

      {clip ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <span className="att-pill att-pill-accent shrink-0">VOICE NOTE</span>
            <audio src={clip.href} controls preload="metadata" className="h-9 min-w-0 flex-1" />
            <span className="t-faint shrink-0 font-mono text-xs tabular-nums">{fmt(clip.secs)}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={publishVoice}
              disabled={busy}
              className="btn-primer-primary flex-1 disabled:opacity-60"
            >
              {busy ? "Publishing…" : "Publish voice note"}
            </button>
            <button
              type="button"
              onClick={discardClip}
              disabled={busy}
              className="btn-primer-secondary !w-auto px-5 disabled:opacity-60"
            >
              Discard
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void publishText();
            }}
            placeholder="Type an announcement to all interns…"
            maxLength={2000}
            disabled={busy || recSecs !== null}
            className="primer-input min-w-0 flex-1"
            aria-label="Announcement text"
          />
          {recSecs !== null ? (
            <button
              type="button"
              onClick={stopRecording}
              aria-label="Stop recording"
              title="Stop recording"
              className="ann-mic is-rec"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M6 6h12v12H6z" />
              </svg>
            </button>
          ) : (
            <button
              type="button"
              onClick={startRecording}
              disabled={busy}
              aria-label="Record voice note"
              title="Record voice note"
              className="ann-mic disabled:opacity-60"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3z" />
                <path d="M17 11a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z" />
              </svg>
            </button>
          )}
          {recSecs !== null ? (
            <span className="t-red shrink-0 font-mono text-sm font-bold tabular-nums" aria-live="polite">
              ● {fmt(recSecs)}
            </span>
          ) : (
            <button
              type="button"
              onClick={publishText}
              disabled={busy || !text.trim()}
              className="btn-primer-primary shrink-0 !w-auto px-6 disabled:opacity-60"
            >
              {busy ? "Publishing…" : "Publish"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
