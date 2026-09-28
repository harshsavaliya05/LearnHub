"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { getAnnouncementAudioUrl } from "@/lib/supabase/announcements";

const BARS = 56;

function fmt(totalSecs: number): string {
  const s = Math.max(0, Math.floor(totalSecs || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Stable pseudo-random bar heights per announcement (same every render). */
function waveHeights(seed: string): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const out: number[] = [];
  let x = h >>> 0;
  for (let i = 0; i < BARS; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    out.push(22 + ((x >> 8) % 78));
  }
  return out;
}

export function VoicePlayer({
  audioPath,
  durationSecs,
  seed,
}: {
  audioPath: string;
  durationSecs: number;
  seed: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [cur, setCur] = useState(0);
  const [dur, setDur] = useState(durationSecs || 0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const waveRef = useRef<HTMLDivElement | null>(null);
  const lastCurRef = useRef(0);
  const heights = useMemo(() => waveHeights(seed), [seed]);

  useEffect(() => {
    let live = true;
    setUrl(null);
    setFailed(false);
    getAnnouncementAudioUrl(audioPath).then((r) => {
      if (!live) return;
      if (r.ok) setUrl(r.url);
      else setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [audioPath]);

  const toggle = () => {
    const a = audioRef.current;
    if (!a || !url) return;
    if (playing) a.pause();
    else void a.play().catch(() => setPlaying(false));
  };

  const seek = (clientX: number) => {
    const a = audioRef.current;
    const el = waveRef.current;
    if (!a || !el || !dur) return;
    const r = el.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    a.currentTime = frac * dur;
    setCur(frac * dur);
  };

  const frac = dur > 0 ? Math.min(1, cur / dur) : 0;

  return (
    <div
      className={`ann-voice t-card flex items-center gap-4 rounded-xl border t-border bg-[var(--gh-canvas)] px-4 py-3${playing ? " is-live" : ""}`}
    >
      <button
        type="button"
        onClick={toggle}
        disabled={!url}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className={`ann-play${playing ? " is-live" : ""}`}
      >
        {playing ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M6 5h4v14H6zM14 5h4v14h-4z" />
          </svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>

      <div
        ref={waveRef}
        role="slider"
        aria-label="Seek voice note"
        aria-valuemin={0}
        aria-valuemax={Math.round(dur)}
        aria-valuenow={Math.round(cur)}
        tabIndex={url ? 0 : -1}
        onClick={(e) => seek(e.clientX)}
        onKeyDown={(e) => {
          const a = audioRef.current;
          if (!a || !dur) return;
          if (e.key === "ArrowRight") a.currentTime = Math.min(dur, a.currentTime + 5);
          if (e.key === "ArrowLeft") a.currentTime = Math.max(0, a.currentTime - 5);
        }}
        className="ann-wave"
      >
        {heights.map((h, i) => {
          const played = i / BARS < frac;
          return (
            <span
              key={i}
              style={{
                height: `${h}%`,
                animationDelay: `${(i % 14) * 85}ms`,
              }}
              className={played ? "played" : undefined}
            />
          );
        })}
      </div>

      <span className="t-faint shrink-0 font-mono text-xs tabular-nums">
        {failed ? "unavailable" : `${fmt(cur)} / ${fmt(dur)}`}
      </span>

      {url ? (
        <audio
          ref={audioRef}
          src={url}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setCur(0);
          }}
          onTimeUpdate={(e) => {
            // Throttle: 56-bar wave re-render max ~2Hz, not ~4Hz.
            const t = e.currentTarget.currentTime;
            if (Math.abs(t - lastCurRef.current) > 0.5) {
              lastCurRef.current = t;
              setCur(t);
            }
          }}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDur(d);
          }}
          className="hidden"
        />
      ) : null}
    </div>
  );
}
