"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { formatMinutes, formatTime } from "@/lib/supabase/attendance-utils";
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
      <div className="flex items-center justify-end">
        <button type="button" onClick={() => setOpen(true)} className="btn-primer-primary w-auto px-4">
          + Request
        </button>
      </div>

      {error ? <p className="flash flash-error">{error}</p> : null}

      {requests.length === 0 ? (
        <div className="att-glass">
          <div className="relative p-8 text-center">
            <p className="t-text text-sm font-semibold">No requests yet</p>
            <p className="t-muted mt-1 text-sm">
              Want to add a past record? Hit &quot;+ Request&quot;.
            </p>
          </div>
        </div>
      ) : (
        <section className="att-glass">
          <div className="relative flex flex-col">
            {requests.map((r, i) => (
              <div
                key={r.id}
                className={`flex flex-wrap items-center justify-between gap-3 px-6 py-4 ${
                  i > 0 ? "border-t border-[rgba(255,255,255,0.10)]" : ""
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="t-text text-sm font-bold">
                      {r.is_regularized ? "✅ Regularized" : "🕓 Pending"}
                    </p>
                    <span className="primer-label">{r.date}</span>
                  </div>
                  <p className="t-faint mt-1 text-xs">
                    {formatTime(r.check_in_time)} → {formatTime(r.check_out_time)} ·{" "}
                    {formatMinutes(r.total_minutes)}
                  </p>
                  {r.regularize_reason ? (
                    <p className="t-muted mt-0.5 line-clamp-1 text-sm">{r.regularize_reason}</p>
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
                  max={maxDate.toISOString().slice(0, 10)}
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
      ) : null}
    </div>
  );
}