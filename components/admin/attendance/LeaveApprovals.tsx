"use client";

import { useState } from "react";

import { cancelLeaveRequest, reviewLeave, type InternMember, type LeaveRequest } from "@/lib/supabase/attendance";

type LeaveApprovalsProps = {
  pending: LeaveRequest[];
  allInternal: InternMember[];
  allLeaves: LeaveRequest[];
};

const LEAVE_TYPES: Record<string, string> = {
  casual: "Casual",
  sick: "Sick",
  academic: "Academic",
  other: "Other",
};

export function LeaveApprovals({ pending, allInternal, allLeaves }: LeaveApprovalsProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comment, setComment] = useState<Record<string, string>>({});

  const byId = new Map(allInternal.map((i) => [i.id, i]));
  const nameOf = (id: string) => byId.get(id)?.full_name || byId.get(id)?.email || "Unknown";
  const recent = [...allLeaves].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 12);

  const handle = async (id: string, approve: boolean) => {
    setBusyId(id);
    setError(null);
    const res = await reviewLeave(id, approve, comment[id] || undefined);
    setBusyId(null);
    if (!res.ok) setError(res.message);
  };

  const handleCancel = async (id: string) => {
    setBusyId(id);
    setError(null);
    const res = await cancelLeaveRequest(id);
    setBusyId(null);
    if (!res.ok) setError(res.message);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="t-green text-xs font-semibold tracking-[0.14em] uppercase">HR workspace</p>
        <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">Leave Approvals</h1>
        <p className="t-muted mt-1 max-w-xl text-sm leading-6">
          Approve or reject pending requests — <b>{pending.length}</b> waiting.
        </p>
      </div>

      {error ? <p className="flash flash-error">{error}</p> : null}

      {pending.length === 0 ? (
        <div className="att-glass">
          <div className="relative p-8 text-center">
            <p className="t-text text-sm font-semibold">Inbox zero ✅</p>
            <p className="t-muted mt-1 text-sm">No pending leave requests.</p>
          </div>
        </div>
      ) : (
        <section className="att-glass">
          <div className="relative flex flex-col">
            {pending.map((l, i) => (
              <div
                key={l.id}
                className={`flex flex-wrap items-center gap-3 px-5 py-4 sm:px-6 ${
                  i > 0 ? "border-t border-[rgba(255,255,255,0.10)]" : ""
                }`}
              >
                <span className="t-active t-accent flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold">
                  {nameOf(l.user_id).slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="t-text truncate text-sm font-bold">{nameOf(l.user_id)}</p>
                  <p className="t-faint mt-0.5 text-xs">
                    {l.start_date} → {l.end_date} · {LEAVE_TYPES[l.leave_type]} leave
                  </p>
                  <p className="t-muted mt-1 line-clamp-2 text-sm">{l.reason}</p>
                </div>
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
                  <input
                    type="text"
                    placeholder="Review comment (optional)"
                    value={comment[l.id] ?? ""}
                    onChange={(e) => setComment((c) => ({ ...c, [l.id]: e.target.value }))}
                    className="primer-input"
                    style={{ height: 36, fontSize: 12 }}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyId === l.id}
                      onClick={() => handleCancel(l.id)}
                      className="btn-primer-secondary"
                      style={{ width: "auto", padding: "0 14px", height: 34, fontSize: 12 }}
                    >
                      {busyId === l.id ? "…" : "Reject"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === l.id}
                      onClick={() => handle(l.id, true)}
                      className="btn-primer-primary"
                      style={{
                        width: "auto",
                        padding: "0 18px",
                        height: 34,
                        fontSize: 12,
                        borderRadius: 6,
                      }}
                    >
                      {busyId === l.id ? "Saving…" : "Approve"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="att-glass">
        <div className="relative p-6">
          <p className="admin-dialog-kicker">Recent activity</p>
          <h2 className="t-text mt-1 text-lg font-extrabold tracking-tight">Recently Reviewed</h2>
          <div className="mt-4 flex flex-col">
            {recent.length === 0 ? (
              <p className="t-faint text-sm">No requests yet.</p>
            ) : (
              recent.map((l, i) => (
                <div
                  key={l.id}
                  className={`flex flex-wrap items-center justify-between gap-2 py-2.5 ${
                    i > 0 ? "border-t border-[rgba(255,255,255,0.07)]" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <p className="t-text truncate text-sm font-semibold">
                      {nameOf(l.user_id)}
                      <span className="t-faint font-normal"> · {l.start_date} → {l.end_date}</span>
                    </p>
                    {l.review_comment ? (
                      <p className="t-faint mt-0.5 line-clamp-1 text-xs">{l.review_comment}</p>
                    ) : null}
                  </div>
                  <span
                    className={`att-pill ${
                      l.status === "approved"
                        ? "att-pill-green"
                        : l.status === "rejected"
                          ? "att-pill-red"
                          : "att-pill-muted"
                    }`}
                  >
                    <span className="dot" /> {l.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}