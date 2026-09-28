"use client";

import { useMemo, useState } from "react";

export type RosterRow = {
  id: string;
  name: string;
  email: string;
  dept: string;
  inTime: string;
  outTime: string;
  hours: string;
  statusKey: "active" | "late" | "leave" | "absent" | "holiday" | "done";
  statusLabel: string;
  statusCls: string;
  lateMins: number | null;
};

const PILLS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active now" },
  { id: "late", label: "Late" },
  { id: "leave", label: "On Leave" },
  { id: "absent", label: "Absent" },
  { id: "holiday", label: "Holiday" },
] as const;

/** Searchable, filterable live roster (client island over server rows). */
export function RosterIsland({ rows }: { rows: RosterRow[] }) {
  const [q, setQ] = useState("");
  const [pill, setPill] = useState<(typeof PILLS)[number]["id"]>("all");

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (pill !== "all" && r.statusKey !== pill) return false;
      if (needle && !`${r.name} ${r.email} ${r.id}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [rows, q, pill]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, email, ID…"
          aria-label="Search roster"
          className="primer-input min-w-0 flex-1"
        />
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
        {PILLS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPill(p.id)}
            aria-pressed={pill === p.id}
            className={`att-pill-btn ${pill === p.id ? "att-pill-btn-accent" : ""}`}
            style={{ height: 30, padding: "0 12px", fontSize: 12 }}
          >
            {p.label}
          </button>
        ))}
      </div>
      {filtered.length === 0 ? (
        <p className="t-faint text-sm">Nobody matches — clear search or pick another pill.</p>
      ) : (
        <div className="dt-board-scroll dt-board-fill flex flex-col gap-2">
          {filtered.map((r) => (
            <div key={r.id} className="att-row">
              <span className="t-text flex h-9 w-9 shrink-0 items-center justify-center rounded-full avatar-3d bg-gradient-to-br from-[var(--lh-acc)] to-[#0d419d] text-xs font-extrabold">
                {r.name.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="t-text truncate text-sm font-bold">
                  {r.name}
                  {r.lateMins != null && r.lateMins > 0 ? (
                    <span className="ml-2 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold" style={{ color: "#f85149", background: "rgba(248,81,73,0.12)" }}>
                      {r.lateMins} min late
                    </span>
                  ) : null}
                </p>
                <p className="t-faint truncate text-xs tabular-nums">
                  {r.dept}{r.inTime ? ` · in ${r.inTime}` : " · no punch yet"}
                  {r.outTime ? ` · out ${r.outTime}` : ""}
                  {r.hours ? ` · ${r.hours}` : ""}
                </p>
              </div>
              <span className={`${r.statusCls} shrink-0`}>
                <span className="dot" /> {r.statusLabel}
              </span>
            </div>
          ))}
        </div>
      )}
      <p className="t-faint text-xs tabular-nums">
        Showing {filtered.length} of {rows.length}
      </p>
    </div>
  );
}
