"use client";

import { useState } from "react";

/** Client-side CSV export of the dashboard snapshot (no server roundtrip). */
export function ExportButton({ filename, headers, rows }: { filename: string; headers: string[]; rows: string[][] }) {
  const [done, setDone] = useState(false);

  const download = () => {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const csv = [headers, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setDone(true);
    setTimeout(() => setDone(false), 2500);
  };

  return (
    <button
      type="button"
      onClick={download}
      className="att-pill-btn gap-2 shrink-0"
      style={{ height: 44, padding: "0 18px" }}
      aria-label="Export today's report as CSV"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ width: 15, height: 15 }}>
        <path d="M12 4v11m0 0 4-4m-4 4-4-4" />
        <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
      </svg>
      {done ? "Saved" : "Export Report"}
    </button>
  );
}
