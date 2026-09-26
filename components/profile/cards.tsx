import type { ReactNode } from "react";

/** Translucent liquid-glass section card (theme-aware via att-tokens). */
export function GlassCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`att-glass p-5 sm:p-6 ${className}`}>{children}</section>;
}

export function SectionHead({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <div className="pf-sec mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="t-text text-base font-extrabold tracking-tight">{title}</h2>
        {sub ? <p className="t-faint mt-0.5 text-xs">{sub}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function StatTile({
  label,
  value,
  sub,
  accent = "green",
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: "green" | "blue" | "amber" | "red" | "muted" | "theme";
}) {
  const colors: Record<string, string> = {
    green: "text-[#3fb950]",
    blue: "text-[#58a6ff]",
    amber: "text-[#d29922]",
    red: "text-[#f85149]",
    muted: "t-text",
    theme: "text-[var(--lh-acc-bright)]",
  };
  return (
    <div className="att-tile p-4">
      <p className={`text-2xl font-extrabold tracking-tight tabular-nums ${colors[accent]}`}>{value}</p>
      <p className="t-text mt-1 text-xs font-bold">{label}</p>
      {sub ? <p className="t-faint mt-0.5 text-[11px]">{sub}</p> : null}
    </div>
  );
}

export function ProgressBar({ pct }: { pct: number }) {
  const v = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <div className="t-border-muted h-2 overflow-hidden rounded-full border">
      <div
        className="h-full rounded-full bg-gradient-to-r from-[#238636] to-[#3fb950]"
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

export function EmptyState({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="t-border-muted flex flex-col items-center gap-1 rounded-2xl border border-dashed px-4 py-8 text-center">
      <p className="t-text text-sm font-bold">{title}</p>
      {sub ? <p className="t-faint max-w-sm text-xs leading-5">{sub}</p> : null}
    </div>
  );
}

export function Avatar({
  src,
  name,
  size = 72,
}: {
  src: string | null | undefined;
  name: string | null | undefined;
  size?: number;
}) {
  const initial = (name ?? "?").trim().charAt(0).toUpperCase() || "?";
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <span className="avatar-3d inline-block shrink-0" style={{ width: size, height: size }}>
        <img
          src={src}
          alt={name ?? "Profile"}
          width={size}
          height={size}
          className="h-full w-full rounded-full border border-white/20 object-cover"
        />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="t-text flex shrink-0 items-center justify-center rounded-full avatar-3d bg-gradient-to-br from-[var(--lh-acc)] to-[#0d419d] font-extrabold"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initial}
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    active: "att-pill-accent",
    pending: "att-pill-amber",
    completed: "att-pill-blue",
    inactive: "att-pill-muted",
    present: "att-pill-green",
    late: "att-pill-amber",
    half_day: "att-pill-amber",
    absent: "att-pill-red",
    leave: "att-pill-red",
    approved: "att-pill-green",
    rejected: "att-pill-red",
    in_progress: "att-pill-blue",
    planned: "att-pill-muted",
  };
  const cls = map[status] ?? "att-pill-muted";
  return (
    <span className={`att-pill ${cls}`}>
      <span className="dot" />
      {status.replace(/_/g, " ")}
    </span>
  );
}
