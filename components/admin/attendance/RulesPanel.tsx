"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { BackButton } from "@/components/portal/BackButton";
import { updateAttendanceSettings, type AttendanceSettings } from "@/lib/supabase/attendance";

export function RulesPanel({ settings }: { settings: AttendanceSettings | null }) {
  const router = useRouter();
  const [startTime, setStartTime] = useState(settings?.start_time?.slice(0, 5) || "09:00");
  const [grace, setGrace] = useState(String(settings?.late_grace_minutes ?? 15));
  const [halfDay, setHalfDay] = useState(String(settings?.min_half_day_hours ?? 4.5));
  const [fullDay, setFullDay] = useState(String(settings?.min_full_day_hours ?? 8));
  const [autoCheckout, setAutoCheckout] = useState(settings?.auto_checkout_time?.slice(0, 5) || "18:30");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const cutoffLabel = (() => {
    const [h, m] = startTime.split(":").map(Number);
    const d = new Date();
    d.setHours(h, m + (parseInt(grace) || 0), 0, 0);
    return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  })();

  const handleSave = async () => {
    setBusy(true);
    setError(null);
    const res = await updateAttendanceSettings({
      start_time: `${startTime}:00`,
      late_grace_minutes: parseInt(grace, 10) || 0,
      min_half_day_hours: parseFloat(halfDay) || 0,
      min_full_day_hours: parseFloat(fullDay) || 0,
      auto_checkout_time: `${autoCheckout}:00`,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <BackButton href="/admin/attendance" label="Live Board" />
          <p className="t-kicker mt-3 text-xs font-semibold tracking-[0.14em] uppercase">HR workspace</p>
          <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">Settings</h1>
          <p className="t-muted mt-1 max-w-xl text-sm leading-6">
            Configure office hours and the late / half-day thresholds.
          </p>
        </div>
      </div>

      {error ? <p className="flash flash-error">{error}</p> : null}
      {saved ? <p className="flash flash-success">Rules updated</p> : null}

      <div className="grid items-start gap-3 lg:grid-cols-2">
        <section className="att-tile p-5 sm:p-6">
          <h2 className="t-text text-base font-extrabold tracking-tight">Shift timings</h2>
          <p className="t-faint mt-0.5 text-xs">Day start and the on-time grace window.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="admin-dialog-field">
              Shift start
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="primer-input"
                disabled={busy}
              />
            </label>
            <label className="admin-dialog-field">
              Late grace (min)
              <input
                type="number"
                min={0}
                max={120}
                value={grace}
                onChange={(e) => setGrace(e.target.value)}
                className="primer-input"
                disabled={busy}
              />
            </label>
            <label className="admin-dialog-field">
              Auto punch-out
              <input
                type="time"
                value={autoCheckout}
                onChange={(e) => setAutoCheckout(e.target.value)}
                className="primer-input"
                disabled={busy}
              />
            </label>
          </div>
          <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl border border-[rgba(88,166,255,0.35)] bg-[rgba(88,166,255,0.10)] p-4">
            <div>
              <p className="t-text text-sm font-bold">Late cutoff</p>
              <p className="t-faint text-xs">Punching in after this counts as late</p>
            </div>
            <span className="att-pill att-pill-amber text-base font-extrabold">{cutoffLabel}</span>
          </div>
          <div className="t-border-muted mt-4 rounded-2xl border p-4">
            <p className="t-text text-sm font-bold">Auto punch-out</p>
            <p className="t-muted mt-1 text-xs leading-5">
              Interns who forget to punch out are auto-closed at this time.
              Set to 00:00 to disable.
            </p>
          </div>
        </section>

        <section className="att-tile p-5 sm:p-6">
          <h2 className="t-text text-base font-extrabold tracking-tight">Day length</h2>
          <p className="t-faint mt-0.5 text-xs">Hours needed for a full or half day.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="admin-dialog-field">
              Full-day hours
              <input
                type="number"
                min={0}
                max={12}
                step={0.5}
                value={fullDay}
                onChange={(e) => setFullDay(e.target.value)}
                className="primer-input"
                disabled={busy}
              />
            </label>
            <label className="admin-dialog-field">
              Half-day hours
              <input
                type="number"
                min={0}
                max={8}
                step={0.5}
                value={halfDay}
                onChange={(e) => setHalfDay(e.target.value)}
                className="primer-input"
                disabled={busy}
              />
            </label>
          </div>
          <div className="t-border-muted mt-4 rounded-2xl border p-4">
            <p className="t-text text-sm font-bold">How it applies</p>
            <p className="t-muted mt-1 text-xs leading-5">
              Punch-out below half-day hours marks a half day. On-time punch-in plus full-day
              hours marks a present day.
            </p>
          </div>
        </section>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={handleSave}
        className="btn-primer-primary w-full sm:w-auto sm:min-w-56"
        style={{ height: 44, borderRadius: 12 }}
      >
        {busy ? "Saving…" : "Save Rules"}
      </button>
    </div>
  );
}
