export function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = Math.round(total % 60);
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

/* ---------- Lunch-break window (timer pauses 1–2 PM IST by default) ----------
   NOTE: break times are IST wall-clock. Server components render in UTC,
   so we must build the window in Asia/Kolkata explicitly — using the host
   timezone here shifts the break by +5:30 on the server (dashboard showed
   gross hours while the punch card showed net). IST has no DST (UTC+5:30). */

const IST_OFFSET_MS = 5.5 * 3600 * 1000;

function istDayParts(d: Date): [number, number, number] {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return [get("year"), get("month"), get("day")];
}

/** IST wall-clock (y/mo/day h:m) -> absolute ms. */
function istWallMs(y: number, mo: number, day: number, h: number, m: number): number {
  return Date.UTC(y, mo - 1, day, h, m) - IST_OFFSET_MS;
}

function parseHM(s: string): [number, number] {
  const [h, m] = s.split(":").map(Number);
  return [Number.isFinite(h) ? h : 0, Number.isFinite(m) ? m : 0];
}

/** Today's break [start, end) in local time, or null when unset/disabled. */
export function breakRangeFor(
  date: Date,
  start: string | null | undefined,
  end: string | null | undefined,
): [Date, Date] | null {
  if (!start || !end) return null;
  const [sh, sm] = parseHM(start);
  const [eh, em] = parseHM(end);
  const [y, mo, day] = istDayParts(date);
  const b0 = new Date(istWallMs(y, mo, day, sh, sm));
  const b1 = new Date(istWallMs(y, mo, day, eh, em));
  if (!(b1 > b0)) return null;
  return [b0, b1];
}

/** True while the lunch break is running (punch in/out both blocked). */
export function isInBreak(now: Date, start: string | null | undefined, end: string | null | undefined): boolean {
  const r = breakRangeFor(now, start, end);
  return !!r && now >= r[0] && now < r[1];
}

/** Break minutes overlapped by [from, to] (walks day-by-day, break never counts). */
export function breakOverlapMinutes(
  from: Date,
  to: Date,
  start: string | null | undefined,
  end: string | null | undefined,
): number {
  if (!(to > from) || !start || !end) return 0;
  let total = 0;
  const cursor = new Date(from);
  cursor.setHours(0, 0, 0, 0);
  const endDay = new Date(to);
  endDay.setHours(0, 0, 0, 0);
  for (let guard = 0; cursor <= endDay && guard < 8; guard++) {
    const r = breakRangeFor(cursor, start, end);
    if (r) {
      const s = Math.max(from.getTime(), r[0].getTime());
      const e = Math.min(to.getTime(), r[1].getTime());
      if (e > s) total += Math.round((e - s) / 60000);
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return total;
}

/** Work minutes between two timestamps, lunch break excluded. */
export function workingMinutes(
  from: Date,
  to: Date,
  start: string | null | undefined,
  end: string | null | undefined,
): number {
  const gross = Math.max(0, Math.round((to.getTime() - from.getTime()) / 60000));
  return Math.max(0, gross - breakOverlapMinutes(from, to, start, end));
}

/** "1:00 – 2:00 PM" for settings display. */
export function formatBreakLabel(start: string | null | undefined, end: string | null | undefined): string {
  if (!start || !end) return "";
  const fmt = (s: string) => {
    const [h, m] = parseHM(s);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d
      .toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })
      .toUpperCase();
  };
  return `${fmt(start).replace(" ", "")} – ${fmt(end)}`;
}

/* ---------- Weekly off + festival holidays (office closed) ---------- */

export type DayKind = "work" | "weekly-off" | "holiday";

/** Sunday=0 … Saturday=6 for a YYYY-MM-DD key (local time, no UTC shift). */
export function weekdayOf(dateKey: string): number {
  return new Date(`${dateKey}T00:00:00`).getDay();
}

/**
 * Kind of day: festival holiday wins over weekly off, weekly off wins over
 * work. `weekday` is settings.weekly_off_weekday (0=Sunday, default).
 */
export function dayKind(
  dateKey: string,
  weeklyOff: number | null | undefined,
  holidays: Set<string> | string[] | null | undefined,
): DayKind {
  const set = holidays instanceof Set ? holidays : new Set(holidays ?? []);
  if (set.has(dateKey)) return "holiday";
  const off = Number.isInteger(weeklyOff) ? (weeklyOff as number) : 0;
  if (weekdayOf(dateKey) === off) return "weekly-off";
  return "work";
}

/** True when the office is closed that day (no absent, no punch). */
export function isOfficeClosed(
  dateKey: string,
  weeklyOff: number | null | undefined,
  holidays: Set<string> | string[] | null | undefined,
): boolean {
  return dayKind(dateKey, weeklyOff, holidays) !== "work";
}

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "Sunday" for weekly_off_weekday (0–6, default Sunday). */
export function weeklyOffName(weeklyOff: number | null | undefined): string {
  const i = Number.isInteger(weeklyOff) ? (weeklyOff as number) : 0;
  return WEEKDAY_NAMES[Math.min(6, Math.max(0, i))];
}