"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ConfirmDialog } from "@/components/portal";
import { cancelLeaveRequest, submitLeaveRequest, type LeaveRequest } from "@/lib/supabase/attendance";

const LEAVE_TYPES: Array<{ value: LeaveRequest["leave_type"]; label: string }> = [
  { value: "casual", label: "Casual Leave" },
  { value: "sick", label: "Sick Leave" },
  { value: "academic", label: "Academic / Exam" },
  { value: "other", label: "Other" },
];

export function LeavePanel({ leaves }: { leaves: LeaveRequest[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<LeaveRequest | null>(null);
  const [type, setType] = useState<LeaveRequest["leave_type"]>("casual");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const handleSubmit = async () => {
    setBusy(true);
    setError(null);
    const res = await submitLeaveRequest({ leave_type: type, start_date: start, end_date: end, reason });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setOpen(false);
    setStart("");
    setEnd("");
    setReason("");
    router.refresh();
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    const res = await cancelLeaveRequest(cancelTarget.id);
    setBusy(false);
    setCancelTarget(null);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-end">
        <button type="button" onClick={() => setOpen(true)} className="btn-primer-primary w-auto px-4">
          + Apply Leave
        </button>
      </div>

      {error ? <p className="flash flash-error">{error}</p> : null}

      {leaves.length === 0 ? (
        <div className="att-glass">
          <div className="relative p-8 text-center">
            <p className="t-text text-sm font-semibold">No leave requests yet</p>
            <p className="t-muted mt-1 text-sm">Plan a break and apply from here.</p>
          </div>
        </div>
      ) : (
        <section className="att-glass">
          <div className="relative flex flex-col">
            {leaves.map((l, i) => (
              <div
                key={l.id}
                className={`flex flex-wrap items-center justify-between gap-3 px-6 py-4 ${
                  i > 0 ? "border-t border-[rgba(255,255,255,0.10)]" : ""
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="t-text text-sm font-bold">{statusLabel(l.status)}</p>
                    <span className="primer-label">{typeLabel(l.leave_type)}</span>
                  </div>
                  <p className="t-faint mt-1 text-xs">
                    {l.start_date} → {l.end_date}
                  </p>
                  <p className="t-muted mt-0.5 line-clamp-1 text-sm">{l.reason}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {l.review_comment ? (
                    <span className="t-faint text-xs">{l.review_comment}</span>
                  ) : null}
                  {l.status === "pending" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setCancelTarget(l)}
                      className="att-pill-btn att-pill-btn-danger"
                      style={{ height: 32, padding: "0 12px", fontSize: 12 }}
                    >
                      Cancel request
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {open ? (
        <form
          className="admin-dialog admin-dialog-backdrop"
          onClick={(e) => e.target === e.currentTarget && !busy && setOpen(false)}
        >
          <div className="admin-dialog-shell" onClick={(e) => e.stopPropagation()}>
            <div className="admin-dialog-body">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="admin-dialog-kicker">Leave · Apply</p>
                  <h2 className="admin-dialog-title">Leave Request</h2>
                  <p className="admin-dialog-subtitle">
                    Pick a start and end date — HR will review and approve.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setOpen(false)}
                  aria-label="Close dialog"
                  className="admin-dialog-close"
                >
                  ×
                </button>
              </div>

              <label className="admin-dialog-field">
                Leave type
                <div className="flex flex-col gap-2">
                  {LEAVE_TYPES.map((t) => (
                    <label
                      key={t.value}
                      className={`admin-dialog-option ${
                        type === t.value ? "!border-[rgba(88,166,255,0.55)]" : ""
                      }`}
                    >
                      <input
                        type="radio"
                        name="leave_type"
                        value={t.value}
                        checked={type === t.value}
                        onChange={() => setType(t.value)}
                      />
                      <span className="text-sm font-semibold t-text">{t.label}</span>
                    </label>
                  ))}
                </div>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="admin-dialog-field">
                  Start date
                  <input
                    type="date"
                    min={today}
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                    className="primer-input"
                    disabled={busy}
                  />
                </label>
                <label className="admin-dialog-field">
                  End date
                  <input
                    type="date"
                    min={start || today}
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                    className="primer-input"
                    disabled={busy}
                  />
                </label>
              </div>

              <label className="admin-dialog-field">
                Reason
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Function in village, doctor appointment, exam prep…"
                  className="primer-input"
                  disabled={busy}
                />
              </label>

              <div className="admin-dialog-actions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setOpen(false)}
                  className="btn-primer-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSubmit}
                  className="btn-primer-primary flex-1"
                >
                  {busy ? "Sending…" : "Submit Request"}
                </button>
              </div>
            </div>
          </div>
        </form>
      ) : null}

      {cancelTarget ? (
        <ConfirmDialog
          title="Cancel this leave?"
          message="The request will be withdrawn and HR won't see it anymore."
          confirmLabel="Cancel Leave"
          busy={busy}
          onCancel={() => setCancelTarget(null)}
          onConfirm={handleCancel}
        />
      ) : null}
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function typeLabel(type: string): string {
  const found = LEAVE_TYPES.find((t) => t.value === type);
  return found?.label ?? type;
}

function statusLabel(status: string): string {
  switch (status) {
    case "approved":
      return "✅ Approved";
    case "rejected":
      return "❌ Rejected";
    default:
      return "🕓 Pending";
  }
}