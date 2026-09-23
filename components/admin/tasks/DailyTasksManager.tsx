"use client";

import { useState } from "react";

import { PremiumSelect } from "@/components/portal/PremiumSelect";
import type { InternMember } from "@/lib/supabase/attendance";
import {
  createDailyTask,
  deleteDailyTask,
  listDailyTasksByDate,
  type DailyTaskRow,
} from "@/lib/supabase/daily_tasks";

const STATUS_PILL: Record<DailyTaskRow["status"], string> = {
  assigned: "att-pill att-pill-muted",
  in_progress: "att-pill att-pill-amber",
  reported: "att-pill att-pill-green",
  missing: "att-pill att-pill-red",
};

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function internLabel(r: DailyTaskRow): string {
  return r.intern_name?.trim() || r.intern_email?.split("@")[0] || "Intern";
}

/**
 * HR console: assign one task to one intern, review date-wise progress +
 * issues. Grouped by intern so a full day fits on one screen.
 */
export function DailyTasksManager({
  interns,
  initialDate,
  initialTasks,
}: {
  interns: InternMember[];
  initialDate: string;
  initialTasks: DailyTaskRow[];
}) {
  const [date, setDate] = useState(initialDate);
  const [tasks, setTasks] = useState<DailyTaskRow[]>(initialTasks);
  const [loading, setLoading] = useState(false);

  const [internId, setInternId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadDate = async (next: string) => {
    setDate(next);
    setLoading(true);
    setNotice(null);
    const rows = await listDailyTasksByDate(next);
    setTasks(rows);
    setLoading(false);
  };

  const handleCreate = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await createDailyTask({
      intern_id: internId,
      title,
      description,
      date,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setTitle("");
    setDescription("");
    setNotice("Task assigned.");
    setTasks(await listDailyTasksByDate(date));
  };

  const handleDelete = async (id: string) => {
    if (deleting) return;
    setDeleting(id);
    const res = await deleteDailyTask(id);
    setDeleting(null);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const byIntern = new Map<string, DailyTaskRow[]>();
  for (const t of tasks) {
    const arr = byIntern.get(t.user_id) ?? [];
    arr.push(t);
    byIntern.set(t.user_id, arr);
  }

  return (
    <div className="flex flex-col gap-6">
      {error ? <p className="flash flash-error">{error}</p> : null}
      {notice ? <p className="flash flash-success">{notice}</p> : null}

      {/* Assign */}
      <section className="att-glass">
        <div className="flex flex-col gap-4 px-5 py-5 sm:px-6">
          <h2 className="t-text text-base font-extrabold tracking-tight">Assign a task</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="admin-dialog-field">
              Intern
              <PremiumSelect
                label="Pick an intern"
                value={internId}
                onChange={setInternId}
                options={interns.map((i) => ({
                  value: i.id,
                  label: i.full_name?.trim() || i.email.split("@")[0],
                }))}
              />
            </label>
            <label className="admin-dialog-field">
              Date
              <input
                type="date"
                value={date}
                onChange={(e) => e.target.value && loadDate(e.target.value)}
                className="primer-input"
              />
            </label>
          </div>
          <label className="admin-dialog-field">
            Task title
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Complete JavaScript closures module…"
              className="primer-input"
              maxLength={200}
            />
          </label>
          <label className="admin-dialog-field">
            Description (optional)
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What exactly to do, links, expected output…"
              className="primer-input"
            />
          </label>
          <div>
            <button
              type="button"
              disabled={busy || !internId || !title.trim()}
              onClick={handleCreate}
              className="btn-primer-primary w-auto px-5"
            >
              {busy ? "Assigning…" : "Assign task"}
            </button>
          </div>
        </div>
      </section>

      {/* Date-wise review */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="t-text text-base font-extrabold tracking-tight">
            {date === todayKey() ? "Today" : date}
          </h2>
          <p className="att-monitor t-muted text-sm">
            {tasks.length} task{tasks.length === 1 ? "" : "s"} · {byIntern.size} intern{byIntern.size === 1 ? "" : "s"}
          </p>
          {loading ? <p className="att-monitor t-faint text-sm">Loading…</p> : null}
        </div>

        {tasks.length === 0 && !loading ? (
          <div className="att-glass">
            <p className="att-monitor t-muted px-5 py-8 text-center text-sm">
              No tasks assigned for this date yet.
            </p>
          </div>
        ) : null}

        {[...byIntern.values()].map((group) => (
          <div key={group[0].user_id} className="att-glass">
            <div className="flex flex-col gap-3 px-5 py-4 sm:px-6">
              <p className="t-text text-sm font-extrabold">{internLabel(group[0])}</p>
              {group.map((t) => (
                <div key={t.id} className="flex flex-col gap-2 rounded-xl t-active px-3 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="t-text min-w-0 flex-1 text-sm font-bold">{t.title}</p>
                    <span className={STATUS_PILL[t.status]}>
                      <span className="dot" /> {t.status.replace("_", " ")}
                    </span>
                    <button
                      type="button"
                      disabled={deleting === t.id}
                      onClick={() => handleDelete(t.id)}
                      aria-label={`Delete task ${t.title}`}
                      className="att-pill-btn att-pill-btn-danger"
                    >
                      {deleting === t.id ? "…" : "✕"}
                    </button>
                  </div>
                  {t.description ? <p className="t-muted text-[13px]">{t.description}</p> : null}
                  <div className="flex items-center gap-3">
                    <div className="task-bar min-w-0 flex-1">
                      <i style={{ width: `${t.progress}%` }} />
                    </div>
                    <span className="t-text text-[13px] font-extrabold tabular-nums">{t.progress}%</span>
                  </div>
                  {t.issues ? (
                    <p className="att-monitor text-[13px] t-text">
                      <span className="font-bold">Issue:</span> {t.issues}
                    </p>
                  ) : t.status === "reported" ? (
                    <p className="att-monitor t-faint text-[13px]">No issues — smooth day.</p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
