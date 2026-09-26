import { useId } from "react";

/** Lighten/darken a hex color by -1..1. */
function shade(hex: string, amt: number): string {
  const n = hex.replace("#", "");
  const full = n.length === 3 ? n.split("").map((c) => c + c).join("") : n;
  const num = parseInt(full, 16);
  const mix = (c: number) =>
    Math.max(0, Math.min(255, Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt))));
  const r = mix((num >> 16) & 255);
  const g = mix((num >> 8) & 255);
  const b = mix(num & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

// Rounded diamond, drawn directly (no rotate transform). Path starts just
// after the top vertex and runs clockwise: top -> right -> bottom -> left.
// Because the four sides + corners are symmetric, pathLength=100 maps exactly:
// 25% = right vertex, 50% = bottom vertex, 100% = full loop with no seam gap.
// Dot pattern 1.7 + 0.8 = 2.5 divides 100 evenly (40 dots), so the seam is
// seamless and any v% shows exactly v% of the track.
const DIAMOND =
  "M69.9 29.9 L90.1 50.1 Q100 60 90.1 69.9 L69.9 90.1 Q60 100 50.1 90.1 L29.9 69.9 Q20 60 29.9 50.1 L50.1 29.9 Q60 20 69.9 29.9 Z";

/**
 * Rounded-diamond 3D meter (reference: 3D percentage-meter set): gray
 * diamond track, gradient progress band with glow + sheen, embossed inner
 * panel with the % value. Shared by intern stats + HR live board.
 */
export function StatRing({
  pct,
  color,
  label,
  sub,
}: {
  pct: number;
  color: string;
  label: string;
  sub: string;
}) {
  const v = Math.max(0, Math.min(100, Math.round(pct)));
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const isCssVar = color.startsWith("var(") || color.startsWith("color-mix");
  const light = isCssVar ? `color-mix(in srgb, ${color} 45%, #fff)` : shade(color, 0.45);
  const dark = isCssVar ? `color-mix(in srgb, ${color} 60%, #000)` : shade(color, -0.35);

  return (
    <div className="flex min-w-[110px] flex-col items-center gap-1.5">
      <svg
        width="104"
        height="104"
        viewBox="0 0 120 120"
        role="img"
        aria-label={`${label} ${v} percent`}
        className="ring-3d"
      >
        <defs>
          <linearGradient id={`${uid}-band`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={light} />
            <stop offset="0.5" stopColor={color} />
            <stop offset="1" stopColor={dark} />
          </linearGradient>
          <radialGradient id={`${uid}-panel`} cx="0.5" cy="0.32" r="0.9">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.16" />
            <stop offset="0.55" stopColor="#ffffff" stopOpacity="0.03" />
            <stop offset="1" stopColor="#000000" stopOpacity="0.18" />
          </radialGradient>
          <filter id={`${uid}-glow`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id={`${uid}-pop`} x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#000000" floodOpacity="0.45" />
          </filter>
          {/* progress clip: first v% of the diamond path, measured from the
              top vertex. No dash offset: v=100 gives "100 100" = fully closed,
              v=50 ends exactly at the bottom vertex. */}
          <mask id={`${uid}-seg`}>
            <path
              d={DIAMOND}
              fill="none"
              stroke="#fff"
              strokeWidth="11"
              strokeLinejoin="round"
              pathLength={100}
              style={{ strokeDasharray: `${v} 100` }}
              className="ring-3d-arc"
            />
          </mask>
        </defs>

        <g>
          {/* dim dots: full diamond */}
          <path
            d={DIAMOND}
            fill="none"
            stroke="var(--gh-border)"
            strokeWidth="10"
            strokeLinejoin="round"
            pathLength={100}
            strokeDasharray="1.7 0.8"
            opacity="0.9"
          />
          {/* lit dots: same pattern, clipped to progress */}
          <g mask={`url(#${uid}-seg)`}>
            <path
              d={DIAMOND}
              fill="none"
              stroke={`url(#${uid}-band)`}
              strokeWidth="10"
              strokeLinejoin="round"
              pathLength={100}
              strokeDasharray="1.7 0.8"
              filter={`url(#${uid}-glow)`}
            />
            <path
              d={DIAMOND}
              fill="none"
              stroke="rgba(255,255,255,0.4)"
              strokeWidth="2.2"
              strokeLinejoin="round"
              pathLength={100}
              strokeDasharray="1.7 0.8"
              opacity={v > 0 ? 0.7 : 0}
            />
          </g>
        </g>

        {/* embossed inner panel */}
        <g transform="rotate(45 60 60)" filter={`url(#${uid}-pop)`}>
          <rect x="37" y="37" width="46" height="46" rx="13" fill={`url(#${uid}-panel)`} />
          <rect
            x="37"
            y="37"
            width="46"
            height="46"
            rx="13"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.2"
          />
        </g>

        <text x="60" y="68" textAnchor="middle" fontSize="21" fontWeight="800" fill="var(--gh-ink)">
          {v}%
        </text>
      </svg>
      <p className="t-text text-xs font-bold">{label}</p>
      <p className="t-faint text-[11px]">{sub}</p>
    </div>
  );
}
