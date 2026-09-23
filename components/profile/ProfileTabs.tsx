"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { useTabParam } from "../portal/useTabParam";

export type TabDef = {
  id: string;
  label: string;
  content: ReactNode;
};

/**
 * Liquid-glass tab bar with a sliding 3D pill: a glossy green capsule
 * glides behind the active tab (measured position, spring transition),
 * tabs lift + glow on hover.
 *
 * Active tab persists in `?tab=<id>` (or a custom `param` key), so hard
 * refresh, Back button and shared links land on the same tab.
 */
export function ProfileTabs({ tabs, initial = 0, param = "tab" }: { tabs: TabDef[]; initial?: number; param?: string }) {
  const [urlTab, setUrlTab] = useTabParam(param, tabs[initial]?.id ?? tabs[0]?.id ?? "");
  const active = Math.max(
    0,
    tabs.findIndex((t) => t.id === urlTab),
  );
  const current = tabs[Math.min(active, tabs.length - 1)];
  const barRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [pill, setPill] = useState({ left: 0, width: 0, ready: false });

  useLayoutEffect(() => {
    const place = () => {
      const btn = btnRefs.current[active];
      const bar = barRef.current;
      if (!btn || !bar) return;
      const barRect = bar.getBoundingClientRect();
      const r = btn.getBoundingClientRect();
      setPill({
        left: r.left - barRect.left + bar.scrollLeft,
        width: r.width,
        ready: true,
      });
      btn.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [active, tabs.length]);

  return (
    <div className="flex flex-col gap-5">
      <div
        ref={barRef}
        role="tablist"
        aria-label="Profile sections"
        className="att-glass relative flex gap-1 overflow-x-auto p-1.5"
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
          const on = i === active;
          return (
            <button
              key={t.id}
              ref={(el) => {
                btnRefs.current[i] = el;
              }}
              role="tab"
              aria-selected={on}
              type="button"
              onClick={() => setUrlTab(t.id)}
              className={`tabs-3d-tab shrink-0 rounded-xl px-4 py-2 text-sm font-bold whitespace-nowrap ${
                on ? "is-active" : "t-muted"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" key={current.id} className="flex flex-col gap-5">
        {current.content}
      </div>
    </div>
  );
}
