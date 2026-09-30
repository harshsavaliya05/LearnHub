"use client";

import { useRef, useState } from "react";

import { PremiumSelect } from "@/components/portal/PremiumSelect";
import { ConfirmDialog } from "@/components/portal/ConfirmDialog";
import type { InternMember } from "@/lib/supabase/attendance";
import { listCheckStatesByDate, listRepoUrlsByDate, type CheckState } from "@/lib/supabase/attendance";
import {
  createDailyTask,
  deleteDailyTask,
  getTaskPdfUrl,
  listDailyTasksByDate,
  type DailyTaskRow,
} from "@/lib/supabase/daily_tasks";
import { MAX_PDF_BYTES, TASK_PDF_BUCKET } from "@/lib/supabase/task_pdf";
import { createClient } from "@/lib/supabase/client";

const STATUS_PILL: Record<DailyTaskRow["status"], string> = {
  assigned: "att-pill att-pill-muted",
  in_progress: "att-pill att-pill-amber",
  reported: "att-pill att-pill-accent",
  missing: "att-pill att-pill-red",
};

const STATUS_ACCENT: Record<DailyTaskRow["status"], string> = {
  assigned: "#6e7681",
  in_progress: "#d29922",
  reported: "var(--lh-acc-bright)",
  missing: "#f85149",
};

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** "Ayushi_Rakholiya_Mscit.pdf" → { base: "Ayushi Rakholiya Mscit", ext: "pdf" }. */
function splitFileName(name: string): { base: string; ext: string } {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  const raw = (dot > 0 ? name.slice(0, dot) : name).replace(/[_-]+/g, " ").trim();
  return { base: raw || name, ext };
}

function internLabel(r: DailyTaskRow): string {
  return r.intern_name?.trim() || r.intern_email?.split("@")[0] || "Intern";
}

/** HR verdict pill: auto-check outcome per intern (unclear flags the task, not the intern). */
function CheckPill({ state }: { state: CheckState | undefined }) {
  if (!state || state.status === "unchecked") return null;
  if (state.status === "checking") {
    return (
      <span className="att-pill att-pill-muted">
        <span className="dot" /> Checking…
      </span>
    );
  }
  if (state.status === "verified") {
    return (
      <span className="att-pill att-pill-accent" title={state.result?.summary ?? "Verified"}>
        <span className="dot" /> Verified
      </span>
    );
  }
  if (state.status === "failed") {
    return (
      <span className="att-pill att-pill-red" title={state.result?.summary ?? "Failed"}>
        <span className="dot" /> Check failed
      </span>
    );
  }
  return (
    <span className="att-pill att-pill-amber" title="Task has no checkable examples — add clear requirements with inputs/outputs.">
      <span className="dot" /> Unclear task
    </span>
  );
}

function prettyDay(date: string, today: string): string {
  if (date === today) return "Today";
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * HR console: assign one task to one intern, review date-wise progress +
 * issues. Grouped by intern so a full day fits on one screen.
 */
export function DailyTasksManager({
  interns,
  initialDate,
  initialTasks,
  initialRepoUrls,
  initialCheckStates,
}: {
  interns: InternMember[];
  initialDate: string;
  initialTasks: DailyTaskRow[];
  initialRepoUrls: Record<string, string>;
  initialCheckStates: Record<string, CheckState>;
}) {
  const [date, setDate] = useState(initialDate);
  const [tasks, setTasks] = useState<DailyTaskRow[]>(initialTasks);
  const [repoUrls, setRepoUrls] = useState<Record<string, string>>(initialRepoUrls);
  const [checkStates, setCheckStates] = useState<Record<string, CheckState>>(initialCheckStates);
  const [loading, setLoading] = useState(false);

  const [internId, setInternId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [busyNote, setBusyNote] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DailyTaskRow | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadDate = async (next: string) => {
    setDate(next);
    setLoading(true);
    setNotice(null);
    const [rows, urls, checks] = await Promise.all([
      listDailyTasksByDate(next),
      listRepoUrlsByDate(next),
      listCheckStatesByDate(next),
    ]);
    setTasks(rows);
    setRepoUrls(urls);
    setCheckStates(checks);
    setLoading(false);
  };

  const handlePdfPick = (file: File | null) => {
    setError(null);
    if (!file) {
      setPdfFile(null);
      return;
    }
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF files allowed.");
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setError("PDF must be under 10 MB.");
      return;
    }
    setPdfFile(file);
  };

  const handleCreate = async () => {
    if (busy) return;
    const finalTitle = title.trim() || (pdfFile ? pdfFile.name.replace(/\.pdf$/i, "") : "");
    if (!internId || !finalTitle) {
      setError(!internId ? "Pick an intern first." : "Write a title or attach a PDF.");
      return;
    }
    setBusy(true);
    setBusyNote(pdfFile ? "Uploading PDF…" : null);
    setError(null);
    setNotice(null);
    let pdfPath: string | null = null;
    try {
      if (pdfFile) {
        const supabase = createClient();
        const safe = pdfFile.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
        pdfPath = `tasks/${internId}/${date}/${Date.now()}-${safe}`;
        const { error: upError } = await supabase.storage
          .from(TASK_PDF_BUCKET)
          .upload(pdfPath, pdfFile, { contentType: "application/pdf", upsert: false });
        if (upError) throw new Error("PDF upload failed. Try again.");
      }
      setBusyNote(null);
      const res = await createDailyTask({
        intern_id: internId,
        title: finalTitle,
        description,
        date,
        pdfPath: pdfPath ?? undefined,
      });
      if (!res.ok) throw new Error(res.message);
      setTitle("");
      setDescription("");
      setPdfFile(null);
      setNotice("Task assigned.");
      setTasks(await listDailyTasksByDate(date));
    } catch (e) {
      // Don't leave an orphan file behind when the row write fails.
      if (pdfPath) {
        try {
          await createClient().storage.from(TASK_PDF_BUCKET).remove([pdfPath]);
        } catch {
          /* best-effort cleanup */
        }
      }
      setError(e instanceof Error ? e.message : "Could not assign task.");
    } finally {
      setBusy(false);
      setBusyNote(null);
    }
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
    setConfirmDelete(null);
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleOpenPdf = async (t: DailyTaskRow) => {
    if (!t.pdf_path || opening) return;
    setOpening(t.id);
    setError(null);
    const res = await getTaskPdfUrl(t.pdf_path);
    setOpening(null);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    window.open(res.url, "_blank", "noopener,noreferrer");
  };

  const byIntern = new Map<string, DailyTaskRow[]>();
  for (const t of tasks) {
    const arr = byIntern.get(t.user_id) ?? [];
    arr.push(t);
    byIntern.set(t.user_id, arr);
  }
  const pdfName = pdfFile ? splitFileName(pdfFile.name) : null;

  return (
    <div className="flex flex-col gap-6">
      {error ? <p className="flash flash-error">{error}</p> : null}
      {notice ? <p className="flash flash-success">{notice}</p> : null}

      {/* Assign */}
      <section className="att-glass dt-panel dt-rise">
        <div className="relative flex flex-col gap-4 px-5 py-5 sm:px-6">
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
          <div className="flex flex-col gap-2">
            <p className="admin-dialog-field">Task PDF (optional — skip typing, just send the brief)</p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,.pdf"
                disabled={busy}
                onChange={(e) => {
                  handlePdfPick(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
                className="sr-only"
                aria-label="Attach task PDF"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => fileRef.current?.click()}
                className="btn-primer-secondary !w-auto shrink-0 px-5"
              >
                Choose File
              </button>
              {pdfFile ? (
                <div className="pdf-chip flex items-center gap-3 px-3 py-2.5">
                  <span className="pdf-badge" aria-hidden="true">PDF</span>
                  <span className="min-w-0 flex-1" title={pdfFile.name}>
                    <span className="t-text block truncate text-sm font-bold">
                      {pdfName!.base}
                      {pdfName!.ext ? (
                        <span className="t-faint font-semibold">.{pdfName!.ext}</span>
                      ) : null}
                    </span>
                    <span className="t-faint block text-xs tabular-nums">
                      {(pdfFile.size / 1024 / 1024).toFixed(1)} MB · Ready to attach
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setPdfFile(null)}
                    aria-label="Remove attached PDF"
                    className="att-pill-btn att-pill-btn-danger shrink-0"
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <span className="t-faint text-[13px]">No file chosen</span>
              )}
            </div>
          </div>
          <div>
            <button
              type="button"
              disabled={busy || !internId || (!title.trim() && !pdfFile)}
              onClick={handleCreate}
              className="btn-primer-primary btn-sheen btn-auto px-5"
            >
              {busy ? (busyNote ?? "Assigning…") : "Assign task"}
            </button>
          </div>
        </div>
      </section>

      {/* Date-wise review */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="t-text text-base font-extrabold tracking-tight">
            {prettyDay(date, todayKey())}
            {date !== todayKey() ? (
              <span className="t-faint ml-2 text-[13px] font-semibold tabular-nums">{date}</span>
            ) : null}
          </h2>
          <span className="att-pill att-pill-muted">
            {tasks.length} task{tasks.length === 1 ? "" : "s"}
          </span>
          <span className="att-pill att-pill-muted">
            {byIntern.size} intern{byIntern.size === 1 ? "" : "s"}
          </span>
          {loading ? <span className="t-faint text-[13px] font-semibold">Loading…</span> : null}
        </div>

        {tasks.length === 0 && !loading ? (
          <div className="att-glass dt-rise">
            <p className="att-monitor t-muted px-5 py-8 text-center text-sm">
              No tasks assigned for this date yet.
            </p>
          </div>
        ) : null}

        {[...byIntern.values()].map((group, gi) => (
          <div key={group[0].user_id} className="att-glass dt-rise" style={{ animationDelay: `${Math.min(gi * 80, 320)}ms` }}>
            <div className="flex flex-col gap-3 px-5 py-4 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                <p className="t-text text-sm font-extrabold">{internLabel(group[0])}</p>
                {repoUrls[group[0].user_id] ? (
                  <a
                    href={repoUrls[group[0].user_id]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="att-pill-btn att-pill-btn-accent !no-underline"
                  >
                    <span aria-hidden="true">⌥</span> Repo ↗
                  </a>
                ) : (
                  <span className="att-pill att-pill-muted">
                    <span className="dot" /> No repo link
                  </span>
                )}
                <CheckPill state={checkStates[group[0].user_id]} />
              </div>
              {group.map((t, ti) => (
                <div
                  key={t.id}
                  className="dt-card dt-rise"
                  style={{ "--dt-accent": STATUS_ACCENT[t.status], animationDelay: `${Math.min(gi * 80 + ti * 70, 480)}ms` } as React.CSSProperties}
                >
                  <div className="flex flex-col gap-2.5 px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="t-text min-w-0 flex-1 text-sm font-bold" title={t.title}>
                        {t.title.replace(/[_-]+/g, " ")}
                      </p>
                      <span className={`${STATUS_PILL[t.status]}${t.status === "missing" ? " dt-missing" : ""}`}>
                        <span className="dot" /> {t.status === "reported" ? "delivered" : t.status.replace("_", " ")}
                      </span>
                      {t.pdf_path ? (
                        <button
                          type="button"
                          disabled={opening === t.id}
                          onClick={() => handleOpenPdf(t)}
                          aria-label={`Open PDF for ${t.title}`}
                          className="att-pill-btn att-pill-btn-accent"
                        >
                          {opening === t.id ? "…" : "PDF"}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(t)}
                        aria-label={`Delete task ${t.title}`}
                        className="att-pill-btn att-pill-btn-danger"
                      >
                        ✕
                      </button>
                    </div>
                  {t.description ? <p className="t-muted text-[13px]">{t.description}</p> : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {confirmDelete ? (
        <ConfirmDialog
          title="Delete this task?"
          message={`"${confirmDelete.title}" will be removed for ${internLabel(confirmDelete)} — the intern will no longer see it.${confirmDelete.pdf_path ? " Its PDF goes too." : ""}`}
          confirmLabel="Delete"
          busy={deleting === confirmDelete.id}
          onCancel={() => (deleting ? null : setConfirmDelete(null))}
          onConfirm={() => handleDelete(confirmDelete.id)}
        />
      ) : null}
    </div>
  );
}
