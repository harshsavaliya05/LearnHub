"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

export type SlidingTab = {
  id: string;
  label: string;
  icon?: ReactNode;
  href?: string;
};

/**
 * Liquid-glass tab bar with sliding 3D pill — same to same as ProfileTabs
 * (intern details): a glossy green capsule glides behind the active tab
 * (measured position, spring transition), tabs lift + glow on hover.
 * Supports links (href) and buttons (onSelect).
 */
export function SlidingTabs({
  tabs,
  activeId,
  onSelect,
  label = "Sections",
  className = "",
}: {
  tabs: SlidingTab[];
  activeId: string;
  onSelect?: (id: string) => void;
  label?: string;
  className?: string;
}) {
  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === activeId),
  );
  const barRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLElement | null>>([]);
  const [pill, setPill] = useState({ left: 0, width: 0, ready: false });

  useLayoutEffect(() => {
    const place = () => {
      const el = itemRefs.current[activeIndex];
      const bar = barRef.current;
      if (!el || !bar) return;
      const barRect = bar.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      setPill({
        left: r.left - barRect.left + bar.scrollLeft,
        width: r.width,
        ready: true,
      });
      el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [activeIndex, tabs.length]);

  return (
    <div
      ref={barRef}
      role="tablist"
      aria-label={label}
      className={`att-glass relative flex max-w-full gap-1 overflow-x-auto p-1.5 ${className}`}
    >
      {/* sliding 3D pill */}
      <span
        aria-hidden="true"
        className="tabs-3d-pill"
        style={{
          transform: `translateX(${pill.left}px)`,
          width: pill.width,
          opacity: pill.ready ? 1 : 0,
        }}
      />
      {tabs.map((t, i) => {
        const on = i === activeIndex;
        const cls = `tabs-3d-tab inline-flex shrink-0 items-center rounded-xl px-4 py-2 text-sm font-bold whitespace-nowrap ${
          on ? "is-active" : "t-muted"
        }`;
        const content = (
          <>
            {t.icon ? (
              <span aria-hidden="true" className="mr-1.5">
                {t.icon}
              </span>
            ) : null}
            {t.label}
          </>
        );
        if (t.href) {
          return (
            <Link
              key={t.id}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              href={t.href}
              prefetch
              aria-current={on ? "page" : undefined}
              className={cls}
            >
              {content}
            </Link>
          );
        }
        return (
          <button
            key={t.id}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            role="tab"
            aria-selected={on}
            type="button"
            onClick={() => onSelect?.(t.id)}
            className={cls}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}
