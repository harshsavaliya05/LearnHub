"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { BackButton } from "@/components/portal/BackButton";
import { DialogPortal } from "@/components/portal/DialogPortal";
import { reviewLeave, type InternMember, type LeaveRequest } from "@/lib/supabase/attendance";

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

function leaveDays(start: string, end: string): number {
  const s = new Date(`${start}T00:00:00`).getTime();
  const e = new Date(`${end}T00:00:00`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 1;
  return Math.round((e - s) / 86400000) + 1;
}

function appliedOn(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function LeaveApprovals({ pending, allInternal, allLeaves }: LeaveApprovalsProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comment, setComment] = useState<Record<string, string>>({});
  const [detail, setDetail] = useState<LeaveRequest | null>(null);

  const byId = new Map(allInternal.map((i) => [i.id, i]));
  const nameOf = (id: string) => byId.get(id)?.full_name || byId.get(id)?.email || "Unknown";
  const emailOf = (id: string) => byId.get(id)?.email || "";
  const recent = [...allLeaves].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 12);
  const approvedCount = allLeaves.filter((l) => l.status === "approved").length;
  const rejectedCount = allLeaves.filter((l) => l.status === "rejected").length;

  const handle = async (id: string, approve: boolean): Promise<boolean> => {
    setBusyId(id);
    setError(null);
    const res = await reviewLeave(id, approve, comment[id] || undefined);
    setBusyId(null);
    if (!res.ok) {
      setError(res.message);
      return false;
    }
    router.refresh();
    return true;
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <BackButton href="/admin/attendance" label="Live Board" />
          <p className="t-kicker mt-3 text-xs font-semibold tracking-[0.14em] uppercase">HR workspace</p>
          <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">Leave Approvals</h1>
          <p className="t-muted mt-1 max-w-xl text-sm leading-6">
            Approve or reject pending requests — <b>{pending.length}</b> waiting. Approved and
            rejected ones live in Reviewed Leaves below.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="att-pill att-pill-amber">
              <span className="dot" /> {pending.length} pending
            </span>
            <span className="att-pill att-pill-green">
              <span className="dot" /> {approvedCount} approved
            </span>
            <span className="att-pill att-pill-red">
              <span className="dot" /> {rejectedCount} rejected
            </span>
          </div>
        </div>
      </div>

      {error ? <p className="flash flash-error">{error}</p> : null}

      {pending.length === 0 ? (
        <div className="att-glass">
          <div className="relative p-8 text-center">
            <p className="t-text text-sm font-semibold">Inbox zero</p>
            <p className="t-muted mt-1 text-sm">No pending leave requests.</p>
          </div>
        </div>
      ) : (
        <div className="grid items-start gap-3 lg:grid-cols-2">
          {pending.map((l) => (
            <article key={l.id} className="att-tile p-5">
              <div className="flex items-center gap-3">
                <span className="t-active t-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-full avatar-3d text-xs font-extrabold">
                  {nameOf(l.user_id).slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="t-text truncate text-sm font-bold">{nameOf(l.user_id)}</p>
                  <p className="t-faint truncate text-[11px]">Intern</p>
                </div>
                <span className="att-pill att-pill-amber">
                  <span className="dot" />
                  Pending
                </span>
              </div>

              <p className="t-text-2 mt-4 text-[13px] font-semibold">
                Leave type {LEAVE_TYPES[l.leave_type] ?? l.leave_type} · {l.start_date} → {l.end_date}
                <span className="t-faint font-normal"> · {leaveDays(l.start_date, l.end_date)}d</span>
              </p>
              <p className="t-muted mt-1 line-clamp-3 text-[13px] leading-5">Reason: {l.reason}</p>

              <input
                type="text"
                placeholder="Review comment (optional)"
                value={comment[l.id] ?? ""}
                onChange={(e) => setComment((c) => ({ ...c, [l.id]: e.target.value }))}
                className="primer-input mt-3"
                style={{ height: 36, fontSize: 12 }}
              />
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busyId === l.id}
                  onClick={() => handle(l.id, true)}
                  className="btn-primer-primary"
                  style={{ height: 38, fontSize: 13 }}
                >
                  {busyId === l.id ? "Saving…" : "Approve"}
                </button>
                <button
                  type="button"
                  disabled={busyId === l.id}
                  onClick={() => handle(l.id, false)}
                  className="btn-primer-secondary"
                  style={{ height: 38, fontSize: 13 }}
                >
                  {busyId === l.id ? "…" : "Reject"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <section className="att-glass">
        <div className="relative p-6">
          <p className="admin-dialog-kicker">Recent activity · click any row for full details</p>
          <h2 className="t-text mt-1 text-lg font-extrabold tracking-tight">Reviewed Leaves</h2>
          <div className="mt-4 flex flex-col">
            {recent.length === 0 ? (
              <p className="t-faint text-sm">No requests yet.</p>
            ) : (
              recent.map((l, i) => (
                <div
                  key={l.id}
                  role="button"
                  tabIndex={0}
                  title="View full details"
                  onClick={() => setDetail(l)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setDetail(l);
                  }}
                  className={`flex cursor-pointer flex-wrap items-center justify-between gap-2 py-2.5 hover:bg-[rgba(255,255,255,0.03)] ${
                    i > 0 ? "border-t border-[rgba(255,255,255,0.07)]" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <p className="t-text truncate text-sm font-semibold">
                      {nameOf(l.user_id)}
                      <span className="t-faint font-normal">
                        {" "}
                        · {LEAVE_TYPES[l.leave_type] ?? l.leave_type} · {l.start_date} → {l.end_date} ·{" "}
                        {leaveDays(l.start_date, l.end_date)}d
                      </span>
                    </p>
                    {l.review_comment ? (
                      <p className="t-faint mt-0.5 line-clamp-1 text-xs">{l.review_comment}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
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
                    {l.status === "approved" ? (
                      <button
                        type="button"
                        disabled={busyId === l.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handle(l.id, false);
                        }}
                        className="btn-primer-secondary"
                        style={{ width: "auto", padding: "0 12px", height: 30, fontSize: 12 }}
                      >
                        {busyId === l.id ? "…" : "Reject"}
                      </button>
                    ) : null}
                    {l.status === "rejected" ? (
                      <button
                        type="button"
                        disabled={busyId === l.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handle(l.id, true);
                        }}
                        className="btn-primer-primary"
                        style={{ width: "auto", padding: "0 12px", height: 30, fontSize: 12 }}
                      >
                        {busyId === l.id ? "…" : "Approve"}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {detail ? (
        <LeaveDetailDialog
          leave={detail}
          name={nameOf(detail.user_id)}
          email={emailOf(detail.user_id)}
          reviewer={detail.reviewed_by ? nameOf(detail.reviewed_by) : null}
          busy={busyId === detail.id}
          comment={comment[detail.id] ?? ""}
          onComment={(v) => setComment((c) => ({ ...c, [detail.id]: v }))}
          onApprove={async () => {
            const ok = await handle(detail.id, true);
            if (ok) setDetail(null);
          }}
          onReject={async () => {
            const ok = await handle(detail.id, false);
            if (ok) setDetail(null);
          }}
          onClose={() => setDetail(null)}
        />
      ) : null}
    </div>
  );
}

function LeaveDetailDialog({
  leave: l,
  name,
  email,
  reviewer,
  busy,
  comment,
  onComment,
  onApprove,
  onReject,
  onClose,
}: {
  leave: LeaveRequest;
  name: string;
  email: string;
  reviewer: string | null;
  busy: boolean;
  comment: string;
  onComment: (v: string) => void;
  onApprove: () => void;
  onReject: () => void;
  onClose: () => void;
}) {
  const actionable = true;
  return (
    <DialogPortal>
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Leave details for ${name}`}
      className="admin-dialog admin-dialog-backdrop"
      onClick={() => !busy && onClose()}
    >
      <div className="admin-dialog-shell" onClick={(e) => e.stopPropagation()}>
        <div className="admin-dialog-body">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="t-active t-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-full avatar-3d text-sm font-extrabold">
                {name.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="admin-dialog-kicker">Leave request · {statusWord(l.status)}</p>
                <h2 className="admin-dialog-title truncate">{name}</h2>
                {email ? <p className="admin-dialog-subtitle truncate">{email} · Intern</p> : null}
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              aria-label="Close dialog"
              className="admin-dialog-close"
            >
              ×
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="primer-label">{LEAVE_TYPES[l.leave_type] ?? l.leave_type} leave</span>
            <span
              className={`att-pill ${
                l.status === "approved"
                  ? "att-pill-green"
                  : l.status === "rejected"
                    ? "att-pill-red"
                    : "att-pill-amber"
              }`}
            >
              <span className="dot" /> {statusWord(l.status)}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3">
            <DetailField label="From" value={l.start_date} />
            <DetailField label="To" value={l.end_date} />
            <DetailField label="Total days" value={`${leaveDays(l.start_date, l.end_date)}d`} />
          </div>

          <div className="admin-dialog-field mt-4">
            Reason by {name.split(" ")[0]}
            <p className="mt-1 rounded-xl border border-[rgba(255,255,255,0.16)] bg-[rgba(13,17,23,0.35)] p-3 text-sm leading-6 t-body">
              {l.reason}
            </p>
          </div>

          <div className="t-faint flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <span>Applied: {appliedOn(l.created_at)}</span>
            {reviewer ? <span>Reviewed by: {reviewer}</span> : null}
          </div>

          {l.review_comment ? (
            <div className="admin-dialog-field mt-3">
              HR review note
              <p className="mt-1 rounded-xl border border-[rgba(88,166,255,0.35)] bg-[rgba(88,166,255,0.10)] p-3 text-sm leading-6 t-body">
                {l.review_comment}
              </p>
            </div>
          ) : null}

          {actionable ? (
            <>
              {l.status === "approved" ? (
                <p className="t-faint mt-3 text-xs leading-5">
                  Rejecting frees these days — the intern can punch in again.
                </p>
              ) : null}
              <label className="admin-dialog-field mt-3">
                Review comment (optional)
                <input
                  type="text"
                  placeholder="Add a note for the intern…"
                  value={comment}
                  onChange={(e) => onComment(e.target.value)}
                  className="primer-input"
                  disabled={busy}
                />
              </label>
              <div className="admin-dialog-actions">
                {l.status !== "approved" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onApprove}
                    className="btn-primer-primary flex-1"
                  >
                    {busy ? "Saving…" : "Approve"}
                  </button>
                ) : null}
                {l.status !== "rejected" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onReject}
                    className="btn-primer-secondary flex-1"
                  >
                    {busy ? "…" : "Reject"}
                  </button>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
    </DialogPortal>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[rgba(255,255,255,0.16)] bg-[rgba(255,255,255,0.05)] p-3">
      <p className="t-faint text-[10px] font-bold uppercase tracking-wider">{label}</p>
      <p className="t-text mt-0.5 truncate text-sm font-bold tabular-nums">{value}</p>
    </div>
  );
}

function statusWord(status: string): string {
  switch (status) {
    case "approved":
      return "Approved";
    case "rejected":
      return "Rejected";
    default:
      return "Pending";
  }
}
