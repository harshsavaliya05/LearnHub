"use client";

import { useEffect, useRef, useState } from "react";

import { DialogPortal } from "./DialogPortal";

export type PremiumOption = { value: string; label: string };

/**
 * Premium glass dropdown (replaces native <select>): button + floating
 * glass option list rendered in a portal, so it never clips inside dialogs
 * or scrolls out sideways. Same value/onChange contract as <select>.
 */
export function PremiumSelect({
  value,
  onChange,
  options,
  disabled = false,
  label,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  options: PremiumOption[];
  disabled?: boolean;
  label: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 200, up: false, right: false });

  const selected = options.find((o) => o.value === value);

  const measure = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const popH = Math.min(248, options.length * 38 + 12);
    const up = r.bottom + popH + 10 > window.innerHeight && r.top - popH - 10 > 0;
    // Popup is exactly the button's width — same box size, tucked underneath.
    const width = Math.round(r.width);
    // Button on the right half -> right-align popup under the button so it
    // never sticks out past the button/content edge; else left-align.
    const right = r.left + r.width / 2 > window.innerWidth / 2;
    const want = right ? r.right - width : r.left;
    setPos({
      top: up ? r.top - popH - 5 : r.bottom + 5,
      left: Math.max(8, Math.min(want, window.innerWidth - width - 8)),
      width,
      up,
      right,
    });
  };

  useEffect(() => {
    if (!open) return;
    measure();
    const close = () => setOpen(false);
    // Scrolling the option list itself must never close it — only re-anchor
    // the popup when something outside moves.
    const onScroll = (e: Event) => {
      const t = e.target as Node;
      if (popRef.current && popRef.current.contains(t)) return;
      measure();
    };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (
        btnRef.current && !btnRef.current.contains(t) &&
        popRef.current && !popRef.current.contains(t)
      ) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("resize", close);
    window.addEventListener("scroll", onScroll, true);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open ]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        title={selected?.label ?? label}
        onClick={() => (open ? setOpen(false) : (measure(), setOpen(true)))}
        className={`primer-input ps-btn${open ? " ps-open" : ""} ${className}`}
      >
        <span className="ps-value">{selected?.label ?? label}</span>
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`ps-chev${open ? " open" : ""}`}
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>
      {open ? (
        <DialogPortal>
          <div
            ref={popRef}
            role="listbox"
            aria-label={label}
            className={`ps-pop${pos.up ? " up" : ""}`}
            style={{
              top: pos.top,
              left: pos.left,
              width: pos.width,
              transformOrigin: pos.right ? "top right" : "top left",
            }}
          >
            {options.map((o) => {
              const active = o.value === value;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className={`ps-opt${active ? " active" : ""}`}
                  title={o.label}
                >
                  <span className="ps-opt-label">{o.label}</span>
                  {active ? (
                    <span aria-hidden="true" className="ps-check">
                      ✓
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </DialogPortal>
      ) : null}
    </>
  );
}
