"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { dateKey, formatMinutes, formatTime } from "@/lib/supabase/attendance-utils";
import { DialogPortal } from "@/components/portal";
import { submitRegularization, type AttendanceLog } from "@/lib/supabase/attendance";

export function RegularizePanel({ requests }: { requests: AttendanceLog[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [checkIn, setCheckIn] = useState("09:30");
  const [checkOut, setCheckOut] = useState("18:00");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() - 1);

  const handleSubmit = async () => {
    setBusy(true);
    setError(null);
    const res = await submitRegularization({
      date,
      check_in_time: checkIn,
      check_out_time: checkOut || undefined,
      reason,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setOpen(false);
    setDate("");
    setCheckIn("09:30");
    setCheckOut("18:00");
    setReason("");
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="dt-rise flex items-center justify-between gap-3">
        <h2 className="t-text text-base font-extrabold tracking-tight">
          My requests <span className="t-faint font-semibold">· {requests.length}</span>
        </h2>
        <button type="button" onClick={() => setOpen(true)} className="btn-primer-primary btn-auto btn-sheen shrink-0 px-4">
          + Request
        </button>
      </div>

      {error ? <p className="flash flash-error">{error}</p> : null}

      {requests.length === 0 ? (
        <div className="att-glass dt-rise">
          <div className="relative p-8 text-center">
            <p className="t-text text-sm font-semibold">No requests yet</p>
            <p className="t-muted mt-1 text-sm">
              Want to add a past record? Hit &quot;+ Request&quot;.
            </p>
          </div>
        </div>
      ) : (
        <section className="att-glass dt-rise overflow-hidden" style={{ animationDelay: "80ms" }}>
          <div className="relative">
            <div className="t-muted t-border-muted flex border-b bg-[var(--gh-active)] px-4 py-2.5 text-[11px] font-bold tracking-wider uppercase sm:px-5">
              <div className="w-52 shrink-0">Requested</div>
              <div className="min-w-0 flex-1">Remark</div>
              <div className="w-36 shrink-0 text-right">Status</div>
            </div>
            {requests.map((r, i) => (
              <div
                key={r.id}
                className={`flex items-center px-4 py-3.5 sm:px-5 ${
                  i > 0 ? "t-border-muted border-t" : ""
                }`}
              >
                <div className="w-52 shrink-0 pr-3">
                  <p className="t-text text-[13px] font-bold">{r.date}</p>
                  <p className="att-monitor t-faint mt-0.5 text-[11px]">
                    {formatTime(r.check_in_time)} → {formatTime(r.check_out_time)} ·{" "}
                    {formatMinutes(r.total_minutes)}
                  </p>
                </div>
                <div className="min-w-0 flex-1 pr-3">
                  <p className="t-muted line-clamp-2 text-[13px] leading-5">
                    {r.regularize_reason || "—"}
                  </p>
                </div>
                <div className="flex w-36 shrink-0 justify-end">
                  <span className={`att-pill ${r.is_regularized ? "att-pill-accent" : "att-pill-amber"}`}>
                    <span className="dot" />
                    {r.is_regularized ? "Regularized" : "Pending"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {open ? (
        <DialogPortal>
        <form
          className="admin-dialog admin-dialog-backdrop"
          onClick={(e) => e.target === e.currentTarget && !busy && setOpen(false)}
        >
          <div className="admin-dialog-shell" onClick={(e) => e.stopPropagation()}>
            <div className="admin-dialog-body">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="admin-dialog-kicker">Regularization · Missed Punch</p>
                  <h2 className="admin-dialog-title">Time Adjustment</h2>
                  <p className="admin-dialog-subtitle">
                    Which date&apos;s punch was missed, and what approximate time did you come / leave?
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
                Missed date
                <input
                  type="date"
                  max={dateKey(maxDate)}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="primer-input"
                  disabled={busy}
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="admin-dialog-field">
                  Check in (approx)
                  <input
                    type="time"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    className="primer-input"
                    disabled={busy}
                  />
                </label>
                <label className="admin-dialog-field">
                  Check out (approx)
                  <input
                    type="time"
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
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
                  placeholder="Power went out at home and I had no internet…"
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
                  {busy ? "Sending…" : "Send Request"}
                </button>
              </div>
            </div>
          </div>
        </form>
        </DialogPortal>
      ) : null}
    </div>
  );
}