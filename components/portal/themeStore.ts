"use client";

/**
 * Theme Customizer store: single source of truth for color mode, sidebar
 * size, content width and accent color. Plain pub/sub module (no React) —
 * PortalShell, ThemeToggle and ThemeCustomizer all sync through it.
 * Persists to localStorage; root layout applies saved values pre-paint.
 */

export type ThemeMode = "dark" | "light";
export type NavMode = "rail" | "expanded";
export type WidthMode = "fluid" | "boxed";
export type AccentId = "green" | "blue" | "purple" | "orange" | "pink" | "teal";

export type AccentDef = {
  id: AccentId;
  label: string;
  swatch: string;
  dark: { solid: string; hover: string; bright: string };
  light: { solid: string; hover: string; bright: string };
};

export const ACCENTS: AccentDef[] = [
  {
    id: "green",
    label: "Green",
    swatch: "#3fb950",
    dark: { solid: "#238636", hover: "#2ea043", bright: "#3fb950" },
    light: { solid: "#1f883d", hover: "#1a7f37", bright: "#1a7f37" },
  },
  {
    id: "blue",
    label: "Blue",
    swatch: "#58a6ff",
    dark: { solid: "#1f6feb", hover: "#388bfd", bright: "#58a6ff" },
    light: { solid: "#0969da", hover: "#0757ba", bright: "#0969da" },
  },
  {
    id: "purple",
    label: "Purple",
    swatch: "#a371f7",
    dark: { solid: "#8957e5", hover: "#a371f7", bright: "#bc8cff" },
    light: { solid: "#7c3aed", hover: "#6d28d9", bright: "#7c3aed" },
  },
  {
    id: "orange",
    label: "Orange",
    swatch: "#f0883e",
    dark: { solid: "#c25e0e", hover: "#e8833c", bright: "#f0883e" },
    light: { solid: "#b45309", hover: "#92400e", bright: "#b45309" },
  },
  {
    id: "pink",
    label: "Pink",
    swatch: "#f778ba",
    dark: { solid: "#c93a7b", hover: "#ec6cb9", bright: "#f778ba" },
    light: { solid: "#bf3989", hover: "#a1286c", bright: "#bf3989" },
  },
  {
    id: "teal",
    label: "Teal",
    swatch: "#39c5cf",
    dark: { solid: "#0d8b7a", hover: "#1db9a6", bright: "#39c5cf" },
    light: { solid: "#0e7c6b", hover: "#0a5f52", bright: "#0e7c6b" },
  },
];

const K_THEME = "learnhub-theme";
const K_NAV = "learnhub-nav";
const K_WIDTH = "learnhub-width";
const K_ACCENT = "learnhub-accent";

type Snapshot = { theme: ThemeMode; nav: NavMode; width: WidthMode; accent: AccentId };

let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* private mode — stay in memory */
  }
}

function currentTheme(): ThemeMode {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function readSnapshot(): Snapshot {
  const navRaw = read(K_NAV);
  const widthRaw = read(K_WIDTH);
  const accentRaw = read(K_ACCENT);
  return {
    theme: currentTheme(),
    nav: navRaw === "expanded" ? "expanded" : "rail",
    width: widthRaw === "boxed" ? "boxed" : "fluid",
    accent: ACCENTS.some((a) => a.id === accentRaw) ? (accentRaw as AccentId) : "green",
  };
}

/** Cached snapshot for useSyncExternalStore (same ref until a change). */
export function getSnapshot(): Snapshot {
  if (!snapshot) snapshot = readSnapshot();
  return snapshot;
}

/** Static server snapshot (required 3rd arg of useSyncExternalStore). */
const SERVER_SNAPSHOT: Snapshot = { theme: "dark", nav: "rail", width: "fluid", accent: "green" };

export function getServerSnapshot(): Snapshot {
  return SERVER_SNAPSHOT;
}

function applyAccent(accent: AccentId, theme: ThemeMode) {
  if (typeof document === "undefined") return;
  const def = ACCENTS.find((a) => a.id === accent) ?? ACCENTS[0];
  const v = theme === "light" ? def.light : def.dark;
  const root = document.documentElement.style;
  root.setProperty("--lh-acc", v.solid);
  root.setProperty("--lh-acc-hover", v.hover);
  root.setProperty("--lh-acc-bright", v.bright);
}

export function setTheme(next: ThemeMode) {
  const s = { ...getSnapshot(), theme: next };
  snapshot = s;
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = next;
    applyAccent(s.accent, next);
  }
  write(K_THEME, next);
  emit();
}

export function setNav(next: NavMode) {
  snapshot = { ...getSnapshot(), nav: next };
  write(K_NAV, next);
  emit();
}

export function setWidth(next: WidthMode) {
  snapshot = { ...getSnapshot(), width: next };
  if (typeof document !== "undefined") {
    document.documentElement.dataset.width = next;
  }
  write(K_WIDTH, next);
  emit();
}

export function setAccent(next: AccentId) {
  const s = { ...getSnapshot(), accent: next };
  snapshot = s;
  applyAccent(next, s.theme);
  write(K_ACCENT, next);
  emit();
}

/** Re-apply saved DOM values (accent vars + width attr) after mount. */
export function initCustomizer() {
  const s = getSnapshot();
  if (typeof document !== "undefined") {
    document.documentElement.dataset.width = s.width;
    applyAccent(s.accent, s.theme);
  }
}

export function resetCustomizer() {
  setTheme("dark");
  setNav("rail");
  setWidth("fluid");
  setAccent("green");
}
