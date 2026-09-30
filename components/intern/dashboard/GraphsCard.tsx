"use client";

import Link from "next/link";
import { useRef, useState } from "react";

const DX = 16;
const DY = 11;

type Course = { title: string; progress: number; href: string | null };

/**
 * Isometric 3D bar chart (pure SVG + CSS): one bar per enrolled course,
 * height = progress. Bars link straight into the course. Hover shows an
 * INSTANT custom chip (no native <title> delay).
 */
export function CourseChart({ courses, resumeHref }: { courses: Course[]; resumeHref?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; c: Course } | null>(null);

  const W = 640;
  const H = 300;
  const baseY = 248;
  const maxH = 168;
  const n = Math.max(1, courses.length);
  const slot = W / n;
  const bw = Math.min(64, slot * 0.42);

  const show = (e: React.MouseEvent, c: Course) => {
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box) return;
    setTip({ x: e.clientX - box.left, y: e.clientY - box.top, c });
  };
  const hide = () => setTip(null);

  return (
    <section className="att-glass">
      <div ref={wrapRef} className="relative flex flex-col gap-2 px-5 py-5 sm:px-6">
        <div className="min-w-0">
          <h2 className="t-text text-base font-extrabold tracking-tight">Learning progress</h2>
          <p className="t-faint text-xs">Tap a bar to open the course</p>
        </div>
        {courses.length === 0 ? (
          <p className="t-faint py-6 text-center text-sm">
            No enrollments yet — pick a course to start climbing.
          </p>
        ) : (
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Course progress 3D chart">
            <defs>
              <linearGradient id="c3d-front" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" style={{ stopColor: "var(--lh-acc-bright)" }} />
                <stop offset="1" style={{ stopColor: "var(--lh-acc)" }} />
              </linearGradient>
            </defs>
            {/* floor */}
            <ellipse cx={W / 2} cy={baseY + 16} rx={W / 2 - 30} ry="12" fill="var(--gh-active)" opacity="0.8" />
            {courses.map((c, i) => {
              const h = Math.max(10, (Math.max(0, Math.min(100, c.progress)) / 100) * maxH);
              const cx = slot * i + slot / 2;
              const x = cx - bw / 2;
              const y = baseY - h;
              const short = c.title.length > 12 ? `${c.title.slice(0, 11)}…` : c.title;
              const bar = (
                <g
                  className="c3d-bar"
                  style={{ animationDelay: `${i * 350}ms` }}
                  onMouseEnter={(e) => show(e, c)}
                  onMouseMove={(e) => show(e, c)}
                  onMouseLeave={hide}
                >
                  {/* shadow */}
                  <ellipse cx={cx + DX / 2} cy={baseY + 4} rx={bw * 0.62} ry="6" fill="#000" style={{ opacity: "var(--svg-floor-op)" }} />
                  {/* side face */}
                  <polygon
                    points={`${x + bw},${y} ${x + bw + DX},${y - DY} ${x + bw + DX},${baseY - DY} ${x + bw},${baseY}`}
                    fill="var(--lh-acc)"
                    opacity="0.55"
                  />
                  {/* top face */}
                  <polygon
                    points={`${x},${y} ${x + DX},${y - DY} ${x + bw + DX},${y - DY} ${x + bw},${y}`}
                    style={{ fill: "var(--lh-acc-bright)" }}
                    opacity="0.9"
                  />
                  {/* front face */}
                  <rect x={x} y={y} width={bw} height={h} rx="5" fill="url(#c3d-front)" />
                  {/* value */}
                  <text x={cx + DX / 2} y={y - DY - 8} textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--gh-ink)">
                    {c.progress}%
                  </text>
                  {/* label */}
                  <text x={cx + DX / 2} y={baseY + 24} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--gh-faint)">
                    {short}
                  </text>
                </g>
              );
              return c.href ? (
                <a key={c.title} href={c.href} aria-label={`Open ${c.title}`} onMouseLeave={hide}>
                  {bar}
                </a>
              ) : (
                <g key={c.title}>{bar}</g>
              );
            })}
          </svg>
        )}
        {tip ? (
          <div
            className="pie3d-tip"
            style={{ left: Math.min(Math.max(tip.x + 14, 4), 320), top: Math.max(tip.y - 14, 4) }}
            aria-hidden="true"
          >
            <span className="t-text font-extrabold">{tip.c.title}</span>
            <span className="t-muted tabular-nums">{tip.c.progress}% complete</span>
          </div>
        ) : null}
        {resumeHref ? (
          <Link href={resumeHref} prefetch className="att-pill-btn att-pill-btn-accent w-full" style={{ height: 36 }}>
            Resume Learning →
          </Link>
        ) : null}
      </div>
    </section>
  );
}
