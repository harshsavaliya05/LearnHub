"use client";

import { useEffect, useId, useRef, useState } from "react";

const WAVE =
  "M8 42 C 55 42, 68 12, 118 16 S 178 54, 228 46 S 288 10, 338 18 S 398 56, 448 44 S 518 12, 592 28";

/**
 * Wavy "learning journey" progress: a zig-zag path that fills along its
 * length with a flowing shimmer (process feel) + glowing head dot.
 * Pure SVG + CSS, responsive (viewBox scales), reduced-motion safe.
 *
 * Default gradient follows the customizer accent (CSS vars, resolved live).
 * Leaderboard passes explicit rank colors, which always win.
 */
export function JourneyBar({
  pct,
  from = "var(--lh-acc)",
  mid = "var(--lh-acc-bright)",
  to = "var(--lh-acc)",
}: {
  pct: number;
  from?: string;
  mid?: string;
  to?: string;
}) {
  const v = Math.max(0, Math.min(100, Math.round(pct)));
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const trackRef = useRef<SVGPathElement>(null);
  const [head, setHead] = useState({ x: 8, y: 42 });
  // Hex colors (leaderboard ranks) get a matching glow; the default accent
  // vars fall back to the CSS .journey-head glow so nothing hardcodes green.
  const customGlow = mid.startsWith("#")
    ? { filter: `drop-shadow(0 0 6px ${mid}E6)` }
    : undefined;

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    try {
      const len = el.getTotalLength();
      const p = el.getPointAtLength((len * v) / 100);
      setHead({ x: p.x, y: p.y });
    } catch {
      /* non-visual browsers: keep start point */
    }
  }, [v]);

  return (
    <svg
      viewBox="0 0 600 64"
      className="h-12 w-full sm:h-14"
      role="img"
      aria-label={`Progress ${v} percent`}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={`${uid}-g`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style={{ stopColor: from }} />
          <stop offset="0.55" style={{ stopColor: mid }} />
          <stop offset="1" style={{ stopColor: to }} />
        </linearGradient>
        <mask id={`${uid}-m`}>
          <path
            d={WAVE}
            fill="none"
            stroke="#fff"
            strokeWidth="11"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={100 - v}
          />
        </mask>
      </defs>

      {/* dim full track */}
      <path
        ref={trackRef}
        d={WAVE}
        fill="none"
        strokeWidth="11"
        strokeLinecap="round"
        className="journey-track"
      />

      {/* filled portion (masked) + flowing shimmer dashes */}
      <g mask={`url(#${uid}-m)`}>
        <path d={WAVE} fill="none" stroke={`url(#${uid}-g)`} strokeWidth="11" strokeLinecap="round" />
        <path
          d={WAVE}
          fill="none"
          stroke="rgba(255,255,255,0.5)"
          strokeWidth="11"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="2.5 17.5"
          className="journey-flow"
        />
      </g>

      {/* glowing head at progress tip (glow follows the wave color) */}
      {v > 0 && v < 100 ? (
        <circle
          cx={head.x}
          cy={head.y}
          r="7"
          style={{ fill: mid, ...customGlow }}
          className="journey-head"
        />
      ) : null}
      {v >= 100 ? (
        <circle
          cx={head.x}
          cy={head.y}
          r="7"
          style={{ fill: mid, ...customGlow }}
          opacity="0.9"
          className="journey-head"
        />
      ) : null}
    </svg>
  );
}
