"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { BackButton } from "@/components/portal/BackButton";
import { ConfirmDialog } from "@/components/portal/ConfirmDialog";
import {
  addHoliday,
  deleteHoliday,
  updateAttendanceSettings,
  type AttendanceSettings,
  type Holiday,
} from "@/lib/supabase/attendance";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function RulesPanel({ settings, initialHolidays }: { settings: AttendanceSettings | null; initialHolidays: Holiday[] }) {
  const router = useRouter();
  const [startTime, setStartTime] = useState(settings?.start_time?.slice(0, 5) || "09:00");
  const [grace, setGrace] = useState(String(settings?.late_grace_minutes ?? 15));
  const [halfDay, setHalfDay] = useState(String(settings?.min_half_day_hours ?? 4.5));
  const [fullDay, setFullDay] = useState(String(settings?.min_full_day_hours ?? 8));
  const [autoCheckout, setAutoCheckout] = useState(settings?.auto_checkout_time?.slice(0, 5) || "18:30");
  const [breakStart, setBreakStart] = useState(settings?.break_start?.slice(0, 5) || "13:00");
  const [breakEnd, setBreakEnd] = useState(settings?.break_end?.slice(0, 5) || "14:00");
  const [weeklyOff, setWeeklyOff] = useState(
    String(Number.isInteger(settings?.weekly_off_weekday) ? settings?.weekly_off_weekday : 0),
  );
  const [holidays, setHolidays] = useState<Holiday[]>(initialHolidays);
  const [festDate, setFestDate] = useState("");
  const [festTitle, setFestTitle] = useState("");
  const [festBusy, setFestBusy] = useState<string | null>(null);
  const [confirmHoliday, setConfirmHoliday] = useState<Holiday | null>(null);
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
      break_start: `${breakStart}:00`,
      break_end: `${breakEnd}:00`,
      weekly_off_weekday: parseInt(weeklyOff, 10) || 0,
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

  const handleAddHoliday = async () => {
    if (festBusy || !festDate) return;
    setFestBusy("add");
    setError(null);
    const res = await addHoliday(festDate, festTitle);
    setFestBusy(null);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setHolidays((prev) =>
      [...prev, { date: festDate, title: festTitle.trim() || "Holiday" }].sort((a, b) =>
        a.date < b.date ? -1 : 1,
      ),
    );
    setFestDate("");
    setFestTitle("");
    router.refresh();
  };

  const handleDeleteHoliday = async (date: string) => {
    if (festBusy) return;
    setFestBusy(date);
    setError(null);
    const res = await deleteHoliday(date);
    setFestBusy(null);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setConfirmHoliday(null);
    setHolidays((prev) => prev.filter((h) => h.date !== date));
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
            <label className="admin-dialog-field">
              Lunch break start
              <input
                type="time"
                value={breakStart}
                onChange={(e) => setBreakStart(e.target.value)}
                className="primer-input"
                disabled={busy}
              />
            </label>
            <label className="admin-dialog-field">
              Lunch break end
              <input
                type="time"
                value={breakEnd}
                onChange={(e) => setBreakEnd(e.target.value)}
                className="primer-input"
                disabled={busy}
              />
            </label>
            <label className="admin-dialog-field">
              Weekly off day
              <select
                value={weeklyOff}
                onChange={(e) => setWeeklyOff(e.target.value)}
                className="primer-input"
                disabled={busy}
              >
                {WEEKDAYS.map((d, i) => (
                  <option key={d} value={String(i)}>
                    {d}
                  </option>
                ))}
              </select>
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
          <div className="t-border-muted mt-4 rounded-2xl border p-4">
            <p className="t-text text-sm font-bold">Lunch break</p>
            <p className="t-muted mt-1 text-xs leading-5">
              The punch timer pauses during this window and punch in/out are
              both disabled. Break minutes never count toward the day.
            </p>
          </div>
          <div className="t-border-muted mt-4 rounded-2xl border p-4">
            <p className="t-text text-sm font-bold">Weekly off</p>
            <p className="t-muted mt-1 text-xs leading-5">
              No punch, no absent on this day. Change it here in advance when a
              festival shifts the week.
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

      <section className="att-tile p-5 sm:p-6">
        <h2 className="t-text text-base font-extrabold tracking-tight">Festival holidays</h2>
        <p className="t-faint mt-0.5 text-xs">
          Add festival dates in advance — office stays closed, no absent, no punch.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="admin-dialog-field">
            Date
            <input
              type="date"
              value={festDate}
              onChange={(e) => setFestDate(e.target.value)}
              className="primer-input"
              disabled={festBusy !== null}
            />
          </label>
          <label className="admin-dialog-field">
            Festival name
            <input
              type="text"
              value={festTitle}
              onChange={(e) => setFestTitle(e.target.value)}
              placeholder="Diwali, Holi…"
              maxLength={80}
              className="primer-input"
              disabled={festBusy !== null}
            />
          </label>
          <button
            type="button"
            disabled={festBusy !== null || !festDate}
            onClick={handleAddHoliday}
            className="btn-primer-primary btn-auto px-5"
          >
            {festBusy === "add" ? "Adding…" : "Add holiday"}
          </button>
        </div>
        {holidays.length === 0 ? (
          <p className="t-faint mt-4 text-xs">No festival holidays added yet.</p>
        ) : (
          <div className="mt-4 flex flex-col gap-2">
            {holidays.map((h) => (
              <div
                key={h.date}
                className="flex items-center gap-3 rounded-xl border t-border-muted bg-[var(--gh-canvas)] px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="t-text text-sm font-bold">{h.title}</p>
                  <p className="t-faint text-xs tabular-nums">{h.date}</p>
                </div>
                <button
                  type="button"
                  disabled={festBusy !== null}
                  onClick={() => setConfirmHoliday(h)}
                  aria-label={`Remove holiday ${h.title}`}
                  className="att-pill-btn att-pill-btn-danger shrink-0"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <button
        type="button"
        disabled={busy}
        onClick={handleSave}
        className="btn-primer-primary w-full sm:w-auto sm:min-w-56"
        style={{ height: 44, borderRadius: 12 }}
      >
        {busy ? "Saving…" : "Save Rules"}
      </button>

      {confirmHoliday ? (
        <ConfirmDialog
          title="Remove this holiday?"
          message={`"${confirmHoliday.title}" (${confirmHoliday.date}) will become a working day — interns without a punch will show absent.`}
          confirmLabel="Remove"
          busy={festBusy === confirmHoliday.date}
          onCancel={() => (festBusy ? null : setConfirmHoliday(null))}
          onConfirm={() => handleDeleteHoliday(confirmHoliday.date)}
        />
      ) : null}
    </div>
  );
}
