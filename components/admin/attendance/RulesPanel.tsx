"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { updateAttendanceSettings, type AttendanceSettings } from "@/lib/supabase/attendance";

export function RulesPanel({ settings }: { settings: AttendanceSettings | null }) {
  const router = useRouter();
  const [startTime, setStartTime] = useState(settings?.start_time?.slice(0, 5) || "09:00");
  const [grace, setGrace] = useState(String(settings?.late_grace_minutes ?? 15));
  const [halfDay, setHalfDay] = useState(String(settings?.min_half_day_hours ?? 4.5));
  const [fullDay, setFullDay] = useState(String(settings?.min_full_day_hours ?? 8));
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
      <div>
        <p className="t-green text-xs font-semibold tracking-[0.14em] uppercase">HR workspace</p>
        <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">Attendance Rules</h1>
        <p className="t-muted mt-1 max-w-xl text-sm leading-6">
          Configure office hours and the late/half-day thresholds.
        </p>
      </div>

      <section className="att-glass">
        <div className="relative p-6 sm:p-8">
          {error ? <p className="flash flash-error mb-4">{error}</p> : null}
          {saved ? <p className="flash flash-success mb-4">Rules updated ✓</p> : null}

          <div className="grid gap-5 sm:grid-cols-2">
            <label className="admin-dialog-field">
              Shift start time
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="primer-input"
                disabled={busy}
              />
            </label>
            <label className="admin-dialog-field">
              Late grace (minutes)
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
              Minimum full-day hours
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
              Minimum half-day hours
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

          <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-[rgba(88,166,255,0.35)] bg-[rgba(88,166,255,0.10)] p-4">
            <div>
              <p className="t-text text-sm font-bold">Late cutoff</p>
              <p className="t-faint text-xs">Start + grace se zyada pehle punch = on time</p>
            </div>
            <span className="att-pill att-pill-amber text-base font-extrabold">{cutoffLabel}</span>
          </div>

          <div className="admin-dialog-actions mt-6">
            <button
              type="button"
              disabled={busy}
              onClick={handleSave}
              className="btn-primer-primary w-auto px-6"
              style={{ width: "auto", borderRadius: 12 }}
            >
              {busy ? "Saving…" : "Save Rules"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}