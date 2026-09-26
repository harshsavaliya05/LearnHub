"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  reviewLeave,
  reviewRegularization,
  type AttendanceLog,
  type InternMember,
  type LeaveRequest,
} from "@/lib/supabase/attendance";

type LeaveRow = { item: LeaveRequest; name: string };
type RegRow = AttendanceLog & { member: InternMember | null };

function regName(r: RegRow): string {
  return r.member?.full_name?.trim() || "Intern";
}

/**
 * Inline approve/reject for leaves + missed punches with optimistic UI.
 * Success refreshes the route (server data); failure rolls back with error.
 */
export function ApprovalIsland({
  leaves,
  regs,
}: {
  leaves: LeaveRow[];
  regs: RegRow[];
}) {
  const router = useRouter();
  const [decided, setDecided] = useState<Record<string, "approved" | "rejected">>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const act = async (
    id: string,
    kind: "leave" | "reg",
    approve: boolean,
    fn: () => Promise<{ ok: boolean; message?: string }>,
  ) => {
    if (busy) return;
    setBusy(id);
    setError(null);
    setDecided((p) => ({ ...p, [id]: approve ? "approved" : "rejected" }));
    const res = await fn();
    setBusy(null);
    if (!res.ok) {
      setDecided((p) => {
        const next = { ...p };
        delete next[id];
        return next;
      });
      setError(res.message ?? "Action failed. Try again.");
      return;
    }
    router.refresh();
  };

  const openLeaves = leaves.filter((l) => !decided[l.item.id]);
  const openRegs = regs.filter((r) => !decided[r.id]);

  return (
    <div className="flex flex-col gap-4">
      {error ? <p className="flash flash-error">{error}</p> : null}
      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="t-text text-sm font-bold">
            Leave requests
            <span className="t-faint ml-2 text-[13px] font-semibold">{openLeaves.length}</span>
          </p>
          <a href="/admin/attendance/leave" className="att-pill-btn att-pill-btn-accent shrink-0" style={{ height: 32, fontSize: 12 }}>
            Open queue →
          </a>
        </div>
        {openLeaves.length === 0 ? (
          <p className="t-faint mt-1 text-[13px]">✓ All caught up — no pending leave approvals.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {openLeaves.slice(0, 4).map(({ item: l, name }) => (
              <li key={l.id} className="att-row">
                <div className="min-w-0 flex-1">
                  <p className="t-text truncate text-[13px] font-bold">
                    {name} <span className="t-faint font-semibold">· {l.leave_type}</span>
                  </p>
                  <p className="t-muted truncate text-xs">
                    {l.start_date} → {l.end_date} · {l.reason || "No reason given"}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    disabled={busy === l.id}
                    onClick={() => act(l.id, "leave", true, () => reviewLeave(l.id, true))}
                    className="btn-primer-primary !h-8 !w-auto px-3 !text-xs"
                    aria-label={`Approve leave for ${name}`}
                  >
                    {busy === l.id ? "…" : "Approve"}
                  </button>
                  <button
                    type="button"
                    disabled={busy === l.id}
                    onClick={() => act(l.id, "leave", false, () => reviewLeave(l.id, false))}
                    className="att-pill-btn att-pill-btn-danger"
                    style={{ height: 32, fontSize: 12 }}
                    aria-label={`Reject leave for ${name}`}
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="t-text text-sm font-bold">
            Missed punches
            <span className="t-faint ml-2 text-[13px] font-semibold">{openRegs.length}</span>
          </p>
          <a href="/admin/attendance/regularize" className="att-pill-btn att-pill-btn-accent shrink-0" style={{ height: 32, fontSize: 12 }}>
            Open queue →
          </a>
        </div>
        {openRegs.length === 0 ? (
          <p className="t-faint mt-1 text-[13px]">✓ All caught up — no pending punch requests.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {openRegs.slice(0, 4).map((r) => (
              <li key={r.id} className="att-row">
                <div className="min-w-0 flex-1">
                  <p className="t-text truncate text-[13px] font-bold">
                    {regName(r)} <span className="t-faint font-semibold">· {r.date}</span>
                  </p>
                  <p className="t-muted truncate text-xs">
                    {r.regularize_reason || "No reason given"}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    disabled={busy === r.id}
                    onClick={() => act(r.id, "reg", true, () => reviewRegularization(r.id, true))}
                    className="btn-primer-primary !h-8 !w-auto px-3 !text-xs"
                    aria-label={`Approve punch for ${regName(r)}`}
                  >
                    {busy === r.id ? "…" : "Approve"}
                  </button>
                  <button
                    type="button"
                    disabled={busy === r.id}
                    onClick={() => act(r.id, "reg", false, () => reviewRegularization(r.id, false))}
                    className="att-pill-btn att-pill-btn-danger"
                    style={{ height: 32, fontSize: 12 }}
                    aria-label={`Reject punch for ${regName(r)}`}
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
