"use client";

import { useState } from "react";

type Theme = "dark" | "light";

/** Reads the live theme (set pre-paint by the layout init script). */
function currentTheme(): Theme {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/**
 * Day/Night morph toggle (dribbble style): sky pill track with twinkling
 * stars + drifting clouds, sliding knob where the sun's rays spin out and
 * the cratered moon spins in. Persists to localStorage, flips `data-theme`.
 */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(currentTheme);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("learnhub-theme", next);
    } catch {
      // Private mode: theme just won't persist.
    }
  };

  const light = theme === "light";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={light}
      title={light ? "Switch to dark mode" : "Switch to light mode"}
      aria-label={light ? "Switch to dark mode" : "Switch to light mode"}
      className={`dl-toggle${light ? " is-light" : ""}`}
    >
      <span className="dl-stars" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="dl-cloud c1" aria-hidden="true" />
      <span className="dl-cloud c2" aria-hidden="true" />
      <span className="dl-knob" aria-hidden="true">
        <svg className="dl-sun" viewBox="0 0 24 24">
          <g stroke="currentColor" strokeWidth={2} strokeLinecap="round">
            <path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7" />
          </g>
          <circle cx="12" cy="12" r="5" fill="currentColor" />
          <circle cx="10.4" cy="10.6" r="1.6" fill="#fff" opacity="0.55" />
        </svg>
        <svg className="dl-moon" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="9.2" fill="currentColor" />
          <circle cx="9" cy="9.5" r="2.1" fill="#b9c2d4" />
          <circle cx="14.5" cy="13.5" r="1.5" fill="#b9c2d4" />
          <circle cx="10.5" cy="15.5" r="1" fill="#cdd4e2" />
        </svg>
      </span>
    </button>
  );
}
