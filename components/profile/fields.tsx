import type { CSSProperties, ReactNode } from "react";

/** Small lock badge marking OAuth-owned identity fields (brand accent). */
export function VerifiedBadge() {
  return (
    <span className="att-pill att-pill-accent ml-2 !py-0.5 !text-[10px] align-middle">
      <span className="dot" /> GitHub Verified
    </span>
  );
}

export function FieldRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-start sm:gap-4">
      <p className="t-faint w-40 shrink-0 text-xs font-bold tracking-wide uppercase">{label}</p>
      <div className="t-text min-w-0 flex-1 text-sm leading-6">{children}</div>
    </div>
  );
}

export function FieldValue({ value, href }: { value: string | null | undefined; href?: string | null }) {
  if (!value) return <span className="t-faint">—</span>;
  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className="text-[#58a6ff] hover:underline break-all">
        {value}
      </a>
    );
  }
  return <span className="break-words">{value}</span>;
}

export function ChipRow({ items }: { items: string[] }) {
  if (items.length === 0) return <span className="t-faint">—</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {items.map((s) => (
        <span key={s} className="att-pill att-pill-blue !text-[11px]">
          {s}
        </span>
      ))}
    </span>
  );
}

const TIMELINE_ACCENTS: Record<string, { color: string; glow: string; tag: string }> = {
  joined: { color: "#58a6ff", glow: "rgba(88,166,255,0.55)", tag: "Joined" },
  enrolled: { color: "#39c5cf", glow: "rgba(57,197,207,0.55)", tag: "Enrolled" },
  completed: { color: "#3fb950", glow: "rgba(63,185,80,0.6)", tag: "Completed" },
  attendance: { color: "#1f6feb", glow: "rgba(31,111,235,0.55)", tag: "Attendance" },
  leave: { color: "#d29922", glow: "rgba(210,153,34,0.55)", tag: "Leave" },
  project: { color: "#bc8cff", glow: "rgba(188,140,255,0.55)", tag: "Project" },
  certificate: { color: "#e3b341", glow: "rgba(227,179,65,0.6)", tag: "Certificate" },
};

function timelineAccent(kind: string | undefined) {
  return TIMELINE_ACCENTS[kind ?? ""] ?? { color: "#8b949e", glow: "rgba(139,148,158,0.5)", tag: kind ?? "Update" };
}

export function Timeline({ events }: { events: { date: string; label: string; detail: string | null; kind?: string }[] }) {
  if (events.length === 0) {
    return <p className="t-faint text-sm">No activity yet.</p>;
  }
  return (
    <ol className="tl3d">
      {events.map((e, i) => {
        const accent = timelineAccent(e.kind);
        const latest = i === 0;
        return (
          <li
            key={`${e.date}-${i}`}
            className="tl3d-item"
            style={{ animationDelay: `${Math.min(i * 70, 700)}ms` }}
          >
            <span className="tl3d-rail" aria-hidden="true">
              <span
                className={`tl3d-orb${latest ? " latest" : ""}`}
                style={{ "--tl": accent.color, "--tl-glow": accent.glow } as CSSProperties}
              />
            </span>
            <div
              className="tl3d-card"
              style={{ "--tl": accent.color, "--tl-glow": accent.glow } as CSSProperties}
            >
              <div className="tl3d-row">
                <p className="tl3d-label">{e.label}</p>
                {latest ? <span className="tl3d-now">Latest</span> : null}
              </div>
              <div className="tl3d-meta">
                <span className="tl3d-kind">{accent.tag}</span>
                <span className="tl3d-date">
                  {new Date(e.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </span>
                {e.detail ? <span className="tl3d-detail">{e.detail}</span> : null}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
