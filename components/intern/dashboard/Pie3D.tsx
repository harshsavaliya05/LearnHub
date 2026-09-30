"use client";

import { useRef, useState } from "react";

type Seg = { v: number; c: string; label: string };

/**
 * Month attendance as a 3D pie: extruded side wall, segmented glossy
 * top face with clean gaps, floating — plus an INSTANT hover chip
 * (custom div, no native <title> delay). Real counts, theme accent.
 */
export function Pie3D({
  present,
  late,
  leave,
  pct,
}: {
  present: number;
  late: number;
  leave: number;
  pct: number | null;
}) {
  const total = Math.max(1, present + late + leave);
  const segs: Seg[] = [
    { v: present, c: "var(--lh-acc-bright)", label: "On time" },
    { v: late, c: "#d29922", label: "Late" },
    { v: leave, c: "#f85149", label: "Leave" },
  ];
  const wrapRef = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; seg: Seg } | null>(null);

  const CX = 100;
  const TOP = 58;
  const DEPTH = 20;
  const RX = 80;
  const RY = 54;
  const BAND = 26;
  const GAP = 1.6;
  const pctOf = (n: number) => Math.round((n / total) * 100);

  const show = (e: React.MouseEvent, seg: Seg) => {
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box) return;
    setTip({ x: e.clientX - box.left, y: e.clientY - box.top, seg });
  };

  let acc = 0;
  return (
    <div className="flex items-center gap-5">
      <div ref={wrapRef} className="relative min-w-0 flex-1">
        <svg viewBox="0 0 200 182" className="c3d-float h-auto w-full" role="img" aria-label="Month attendance 3D pie">
          <defs>
            <linearGradient id="pie3d-side" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: "var(--pie-side-0)" }} />
              <stop offset="0.55" style={{ stopColor: "var(--pie-side-1)" }} />
              <stop offset="1" style={{ stopColor: "var(--pie-side-2)" }} />
            </linearGradient>
            <filter id="pie3d-lift" x="-30%" y="-30%" width="160%" height="170%">
              <feDropShadow dx="0" dy="7" stdDeviation="7" floodColor="#000000" floodOpacity="0.5" />
            </filter>
          </defs>
          {/* floor shadow */}
          <ellipse cx={CX} cy={TOP + DEPTH + 13} rx="66" ry="9" fill="#000" style={{ opacity: "var(--svg-floor-op)" }} />
          {/* extruded side wall */}
          <ellipse
            cx={CX}
            cy={TOP + DEPTH}
            rx={RX}
            ry={RY}
            fill="none"
            stroke="url(#pie3d-side)"
            strokeWidth={BAND}
          />
          {/* segmented top face with clean gaps */}
          <g filter="url(#pie3d-lift)">
            {segs.map((s) => {
              if (s.v <= 0) return null;
              const frac = s.v / total;
              const len = Math.max(frac * 100 - GAP, 1);
              const off = 25 - acc * 100 + GAP / 2;
              acc += frac;
              return (
                <ellipse
                  key={s.label}
                  cx={CX}
                  cy={TOP}
                  rx={RX}
                  ry={RY}
                  fill="none"
                  stroke={s.c}
                  strokeWidth={BAND}
                  pathLength={100}
                  strokeDasharray={`${len} ${100 - len}`}
                  strokeDashoffset={off}
                  className="pie3d-seg"
                  onMouseEnter={(e) => show(e, s)}
                  onMouseMove={(e) => show(e, s)}
                  onMouseLeave={() => setTip(null)}
                />
              );
            })}
          </g>
          {/* punched hole */}
          <ellipse cx={CX} cy={TOP} rx={RX - BAND} ry={RY - BAND} fill="var(--pie-hole)" />
          <ellipse
            cx={CX}
            cy={TOP}
            rx={RX - BAND}
            ry={RY - BAND}
            fill="none"
            stroke="var(--pie-hole-edge)"
            strokeWidth="1.5"
          />
          <text x={CX} y={TOP + 9} textAnchor="middle" fontSize="24" fontWeight="800" fill="var(--gh-ink)">
            {pct != null ? `${pct}%` : "—"}
          </text>
        </svg>
        {tip ? (
          <div
            className="pie3d-tip"
            style={{ left: Math.min(Math.max(tip.x + 14, 4), 150), top: Math.max(tip.y - 14, 4) }}
            aria-hidden="true"
          >
            <span className="pie3d-tip-dot" style={{ background: tip.seg.c }} />
            <span className="t-text font-extrabold">{tip.seg.label}</span>
            <span className="t-muted tabular-nums">
              {tip.seg.v}d · {pctOf(tip.seg.v)}%
            </span>
          </div>
        ) : null}
      </div>
      <ul className="flex w-[112px] shrink-0 flex-col gap-2">
        {segs.map((s) => (
          <li key={s.label} className="flex items-center gap-2 text-[13px]">
            <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.c }} aria-hidden="true" />
            <span className="t-text font-extrabold tabular-nums">{s.v}</span>
            <span className="t-muted truncate font-semibold">{s.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
