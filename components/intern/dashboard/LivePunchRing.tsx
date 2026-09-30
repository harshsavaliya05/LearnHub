"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";

import {
  breakRangeFor,
  formatMinutes,
  isInBreak,
  workingMinutes,
} from "@/lib/supabase/attendance-utils";

type LivePunchRingProps = {
  checkInTime: string;
  breakStart?: string | null;
  breakEnd?: string | null;
  initialMinutes: number;
  target?: number;
};

/**
 * Live version of the dashboard punch ring. The dashboard page is a Server
 * Component, so `minutes` computed there freezes until refresh/navigation.
 * This client island re-computes elapsed work minutes (lunch break excluded,
 * same as the punch card timer) on an interval, so the ring keeps moving
 * while the user stays on /dashboard.
 */
export function LivePunchRing({
  checkInTime,
  breakStart,
  breakEnd,
  initialMinutes,
  target = 480,
}: LivePunchRingProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => {
      // No work in background tab — kills CPU/battery drain.
      if (document.hidden) return;
      setNow(new Date());
    }, 15000);
    return () => clearInterval(id);
  }, []);

  // Re-compute only when the minute flips — avoids re-render every render.
  const minuteStamp = Math.floor(now.getTime() / 60000);

  const minutes = useMemo(() => {
    const checkIn = new Date(checkInTime);
    // Lunch break never counts: freeze the timer while the break runs.
    const end =
      isInBreak(now, breakStart, breakEnd)
        ? (breakRangeFor(now, breakStart, breakEnd)?.[0] ?? now)
        : now;
    const live = workingMinutes(checkIn, end, breakStart, breakEnd);
    return Math.max(initialMinutes, live);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkInTime, breakStart, breakEnd, initialMinutes, minuteStamp]);

  const frac = Math.max(0, Math.min(1, minutes / target));
  const v = Math.round(frac * 100);
  const R = 58;

  return (
    <div className="flex items-center gap-5">
      <div className="relative shrink-0">
        <svg width="168" height="168" viewBox="0 0 150 150" role="img" aria-label={`Today ${formatMinutes(minutes)}`}>
          <defs>
            <linearGradient id="ring3d-band" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" style={{ stopColor: "var(--lh-acc-bright)" }} />
              <stop offset="0.55" style={{ stopColor: "var(--lh-acc-bright)" }} />
              <stop offset="1" style={{ stopColor: "var(--lh-acc)" }} />
            </linearGradient>
            <radialGradient id="ring3d-well" cx="0.5" cy="0.36" r="0.85">
              <stop offset="0" style={{ stopColor: "var(--ring-well-hi)" }} />
              <stop offset="0.6" style={{ stopColor: "var(--ring-well-mid)" }} />
              <stop offset="1" style={{ stopColor: "var(--ring-well-lo)" }} />
            </radialGradient>
            <filter id="ring3d-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.6" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* embossed well */}
          <circle cx="75" cy="75" r="60" fill="url(#ring3d-well)" />
          <circle cx="75" cy="75" r="60" fill="none" stroke="var(--ring-edge)" strokeWidth="1.2" />
          {/* track */}
          <circle cx="75" cy="75" r={R} fill="none" stroke="var(--gh-active)" strokeWidth="12" />
          <circle cx="75" cy="75" r={R} fill="none" stroke="var(--ring-tick)" strokeWidth="12" strokeDasharray="2 5" opacity="0.6" />
          {/* 3D depth: soft underlay beneath the band */}
          <circle
            cx="75"
            cy="75"
            r={R}
            fill="none"
            stroke="var(--ring-under)"
            strokeWidth="15"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100 100"
            transform="rotate(-90 75 75)"
            opacity="0.55"
          />
          {/* progress band with mount sweep */}
          <circle
            cx="75"
            cy="75"
            r={R}
            fill="none"
            stroke="url(#ring3d-band)"
            strokeWidth="12"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100 100"
            transform="rotate(-90 75 75)"
            filter="url(#ring3d-glow)"
            className="ring3d-fill"
            style={{ "--off": 100 - v } as CSSProperties}
          />
          {/* bevel highlight along the band */}
          <circle
            cx="75"
            cy="75"
            r={R}
            fill="none"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100 100"
            transform="rotate(-90 75 75)"
            opacity="0.22"
            className="ring3d-fill"
            style={{ "--off": 100 - v } as CSSProperties}
          />
          {/* orbiting comet */}
          <g className="ring3d-spin" style={{ transformOrigin: "75px 75px" }}>
            <circle cx="75" cy={75 - R} r="4.5" style={{ fill: "var(--lh-acc-bright)" }} filter="url(#ring3d-glow)" />
            <circle cx="75" cy={75 - R} r="2" fill="#fff" opacity="0.9" />
          </g>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
          <p className="t-faint text-[10px] font-bold uppercase">Today</p>
          <p className="t-text text-lg leading-tight font-extrabold tabular-nums">{formatMinutes(minutes)}</p>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <p className="t-muted text-[13px]">
          of {formatMinutes(target)} target ·{" "}
          <span className="t-text font-extrabold">{v}%</span>
        </p>
      </div>
    </div>
  );
}
