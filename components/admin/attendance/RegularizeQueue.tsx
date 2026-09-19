"use client";

import { useState } from "react";

import { formatMinutes, formatTime } from "@/lib/supabase/attendance-utils";
import { reviewRegularization, type AttendanceLog, type InternMember } from "@/lib/supabase/attendance";

type RegularizeQueueProps = {
  requests: Array<AttendanceLog & { member: InternMember | null }>;
};

export function RegularizeQueue({ requests }: RegularizeQueueProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handle = async (id: string, approve: boolean) => {
    setBusyId(id);
    setError(null);
    const res = await reviewRegularization(id, approve);
    setBusyId(null);
    if (!res.ok) setError(res.message);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="t-green text-xs font-semibold tracking-[0.14em] uppercase">HR workspace</p>
        <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">Regularizations</h1>
        <p className="t-muted mt-1 max-w-xl text-sm leading-6">
          Missed-punch requests jinko intern ne time-adjustment maanga hai.
        </p>
      </div>

      {error ? <p className="flash flash-error">{error}</p> : null}

      {requests.length === 0 ? (
        <div className="att-glass">
          <div className="relative p-8 text-center">
            <p className="t-text text-sm font-semibold">All clear ✅</p>
            <p className="t-muted mt-1 text-sm">No pending regularization requests.</p>
          </div>
        </div>
      ) : (
        <section className="att-glass">
          <div className="relative flex flex-col">
            {requests.map((r, i) => (
              <div
                key={r.id}
                className={`flex flex-wrap items-center gap-3 px-5 py-4 sm:px-6 ${
                  i > 0 ? "border-t border-[rgba(255,255,255,0.10)]" : ""
                }`}
              >
                <span className="t-active t-accent flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold">
                  {(r.member?.full_name ?? r.member?.email ?? "?").slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="t-text truncate text-sm font-bold">
                    {r.member?.full_name || r.member?.email || "Unknown"}
                  </p>
                  <p className="t-faint mt-0.5 text-xs">
                    {r.date} · {formatTime(r.check_in_time)} → {formatTime(r.check_out_time)} ·{" "}
                    {formatMinutes(r.total_minutes)}
                  </p>
                  {r.regularize_reason ? (
                    <p className="t-muted mt-1 line-clamp-2 text-sm">{r.regularize_reason}</p>
                  ) : null}
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => handle(r.id, false)}
                    className="btn-primer-secondary"
                    style={{ width: "auto", padding: "0 14px", height: 34, fontSize: 12 }}
                  >
                    {busyId === r.id ? "…" : "Reject"}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => handle(r.id, true)}
                    className="btn-primer-primary"
                    style={{
                      width: "auto",
                      padding: "0 18px",
                      height: 34,
                      fontSize: 12,
                      borderRadius: 6,
                    }}
                  >
                    {busyId === r.id ? "Saving…" : "Approve"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}