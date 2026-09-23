"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { lockBodyScroll } from "./lockBodyScroll";
import {
  ACCENTS,
  getServerSnapshot,
  getSnapshot,
  initCustomizer,
  resetCustomizer,
  setAccent,
  setNav,
  setTheme,
  setWidth,
  subscribe,
  type AccentId,
} from "./themeStore";

function GearIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="tc-gear"
    >
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.89a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.11A1.7 1.7 0 0 0 10.11 3V3a2 2 0 1 1 4 0v.09c0 .68.4 1.3 1 1.55.61.26 1.32.11 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.11c.26.61.88 1 1.55 1H21a2 2 0 1 1 0 4h-.09c-.68 0-1.3.4-1.51 1Z" />
    </svg>
  );
}

/**
 * Floating theme customizer (SmartHR-style): spinning gear on the right
 * edge opens a drawer with color mode, sidebar size, content width and
 * accent color. Everything persists to localStorage.
 */
export function ThemeCustomizer() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Mount guard for the portal (avoids SSR mismatch): flipped in a
    // rAF callback so the effect body itself stays setState-free.
    let raf = 0;
    raf = requestAnimationFrame(() => {
      setMounted(true);
      initCustomizer();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!mounted || !open) return;
    return lockBodyScroll();
  }, [mounted, open]);

  if (!mounted) return null;

  return createPortal(
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open theme customizer"
        title="Theme customizer"
        className="tc-fab"
      >
        <GearIcon />
      </button>

      {open ? (
        <div className="tc-backdrop" onClick={() => setOpen(false)}>
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Theme customizer"
            className="tc-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tc-head">
              <div>
                <h2 className="tc-title">Theme Customizer</h2>
                <p className="tc-sub">Choose your theme, layout & colors.</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close theme customizer"
                className="admin-dialog-close"
              >
                ×
              </button>
            </div>

            <div className="tc-body">
              <section>
                <h3 className="tc-h">Color Mode</h3>
                <div className="tc-grid2">
                  {(["dark", "light"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={snap.theme === m}
                      onClick={() => setTheme(m)}
                      className={`tc-opt${snap.theme === m ? " active" : ""}`}
                    >
                      <span aria-hidden="true" className={`tc-mode-ico${m === "light" ? " sun" : ""}`}>
                        {m === "light" ? "☀" : "☾"}
                      </span>
                      {m === "dark" ? "Dark Mode" : "Light Mode"}
                      {snap.theme === m ? (
                        <span aria-hidden="true" className="tc-check">✓</span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="tc-h">Sidebar Size</h3>
                <div className="tc-grid2">
                  {(["rail", "expanded"] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={snap.nav === n}
                      onClick={() => setNav(n)}
                      className={`tc-opt${snap.nav === n ? " active" : ""}`}
                    >
                      {n === "rail" ? "Icon Rail" : "Expanded"}
                      {snap.nav === n ? (
                        <span aria-hidden="true" className="tc-check">✓</span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="tc-h">Content Width</h3>
                <div className="tc-grid2">
                  {(["fluid", "boxed"] as const).map((w) => (
                    <button
                      key={w}
                      type="button"
                      aria-pressed={snap.width === w}
                      onClick={() => setWidth(w)}
                      className={`tc-opt${snap.width === w ? " active" : ""}`}
                    >
                      {w === "fluid" ? "Fluid Layout" : "Boxed Layout"}
                      {snap.width === w ? (
                        <span aria-hidden="true" className="tc-check">✓</span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="tc-h">Theme Colors</h3>
                <div className="tc-swatches" role="radiogroup" aria-label="Theme color">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      role="radio"
                      aria-checked={snap.accent === a.id}
                      aria-label={a.label}
                      title={a.label}
                      onClick={() => setAccent(a.id as AccentId)}
                      className={`tc-swatch${snap.accent === a.id ? " active" : ""}`}
                      style={{ backgroundColor: a.swatch, color: a.swatch }}
                    >
                      {snap.accent === a.id ? (
                        <span aria-hidden="true" className="tc-swatch-check">✓</span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </section>
            </div>

            <div className="tc-foot">
              <button type="button" onClick={resetCustomizer} className="btn-primer-secondary flex-1">
                ↺ Reset
              </button>
            </div>
          </aside>
        </div>
      ) : null}
    </>,
    document.body,
  );
}
