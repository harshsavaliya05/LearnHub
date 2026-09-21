"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { deleteProject, saveProject, type ProjectRow } from "@/lib/supabase/profiles";
import { PremiumSelect } from "@/components/portal/PremiumSelect";

import { ChipRow } from "./fields";

export function ProjectManager({ initial, editable }: { initial: ProjectRow[]; editable: boolean }) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ProjectRow | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = async (id: string) => {
    if (!window.confirm("Delete this project?")) return;
    setBusy(true);
    await deleteProject(id);
    setBusy(false);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-3">
      {editable ? (
        <div>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
            className="btn-primer-primary !w-auto px-4"
          >
            + Add Project
          </button>
        </div>
      ) : null}
      {initial.length === 0 ? (
        <p className="t-faint text-sm">No projects yet.</p>
      ) : (
        initial.map((p, i) => (
          <article
            key={p.id}
            className={`pj-card pj-${p.status}`}
            style={{ animationDelay: `${Math.min(i * 60, 420)}ms` }}
          >
            <div className="pj-head">
              <span className="pj-folder" aria-hidden="true">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" aria-hidden="true">
                  <path d="M1.5 4.2a1.2 1.2 0 0 1 1.2-1.2h3l1.2 1.5h5.4a1.2 1.2 0 0 1 1.2 1.2v4.6a1.2 1.2 0 0 1-1.2 1.2H2.7a1.2 1.2 0 0 1-1.2-1.2V4.2Z" />
                </svg>
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="pj-name">{p.name}</p>
                  <span className={`att-pill ${p.status === "completed" ? "att-pill-green" : p.status === "in_progress" ? "att-pill-blue" : "att-pill-muted"}`}>
                    <span className="dot" />
                    {p.status.replace("_", " ")}
                  </span>
                </div>
                {p.description ? <p className="pj-desc">{p.description}</p> : null}
              </div>
            </div>
            <div className="pj-foot">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
                <ChipRow items={p.technologies ?? []} />
                {p.repo_url ? (
                  <a href={p.repo_url} target="_blank" rel="noreferrer" className="pj-repo">
                    ⌁ Repository
                  </a>
                ) : null}
                {p.start_date ? (
                  <span className="t-faint font-mono text-[11px]">
                    {p.start_date}{p.end_date ? ` → ${p.end_date}` : ""}
                  </span>
                ) : null}
              </div>
              {editable ? (
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setEditing(p);
                      setShowForm(true);
                    }}
                    className="att-pill-btn"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => remove(p.id)}
                    className="att-pill-btn att-pill-btn-danger"
                  >
                    Delete
                  </button>
                </div>
              ) : null}
            </div>
          </article>
        ))
      )}
      {showForm ? (
        <ProjectForm
          busy={busy}
          setBusy={setBusy}
          initial={editing}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
          }}
          onSaved={() => {
            setShowForm(false);
            setEditing(null);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function ProjectForm({
  initial,
  busy,
  setBusy,
  onClose,
  onSaved,
}: {
  initial: ProjectRow | null;
  busy: boolean;
  setBusy: (v: boolean) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({
    name: initial?.name ?? "",
    description: initial?.description ?? "",
    technologies: (initial?.technologies ?? []).join(", "),
    status: initial?.status ?? "in_progress",
    start_date: initial?.start_date ?? "",
    end_date: initial?.end_date ?? "",
    repo_url: initial?.repo_url ?? "",
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  const save = async () => {
    setBusy(true);
    setError(null);
    const res = await saveProject({
      id: initial?.id,
      name: f.name,
      description: f.description,
      technologies: f.technologies.split(",").map((s) => s.trim()).filter(Boolean),
      status: f.status as ProjectRow["status"],
      start_date: f.start_date || null,
      end_date: f.end_date || null,
      repo_url: f.repo_url,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onSaved();
  };

  if (!mounted) return null;
  const input = "primer-input";
  const field = "admin-dialog-field";
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Project" className="admin-dialog admin-dialog-backdrop" onClick={() => !busy && onClose()}>
      <div className="admin-dialog-shell" onClick={(e) => e.stopPropagation()}>
        <div className="admin-dialog-body">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="admin-dialog-kicker">Portfolio · Project</p>
              <h2 className="admin-dialog-title">{initial ? "Edit Project" : "Add Project"}</h2>
            </div>
            <button type="button" disabled={busy} onClick={onClose} aria-label="Close dialog" className="admin-dialog-close">×</button>
          </div>
          {error ? <p className="flash flash-error">{error}</p> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={`${field} sm:col-span-2`}>Project name<input className={input} value={f.name} onChange={set("name")} placeholder="Attendance Dashboard" disabled={busy} /></label>
            <label className={`${field} sm:col-span-2`}>Description<textarea rows={2} className={input} value={f.description} onChange={set("description")} disabled={busy} /></label>
            <label className={field}>Technologies (comma separated)<input className={input} value={f.technologies} onChange={set("technologies")} placeholder="React, Node.js" disabled={busy} /></label>
            <div className={field}><span>Status</span>
              <PremiumSelect label="Status" value={f.status} onChange={(v) => setF((p) => ({ ...p, status: v as "planned" | "in_progress" | "completed" }))} disabled={busy} options={[
                { value: "planned", label: "Planned" },
                { value: "in_progress", label: "In Progress" },
                { value: "completed", label: "Completed" },
              ]} />
            </div>
            <label className={field}>Start date<input type="date" className={input} value={f.start_date} onChange={set("start_date")} disabled={busy} /></label>
            <label className={field}>Completion date<input type="date" className={input} value={f.end_date} onChange={set("end_date")} disabled={busy} /></label>
            <label className={`${field} sm:col-span-2`}>Repository link<input className={input} value={f.repo_url} onChange={set("repo_url")} placeholder="https://github.com/…" disabled={busy} /></label>
          </div>
          <div className="admin-dialog-actions">
            <button type="button" disabled={busy} onClick={onClose} className="btn-primer-secondary flex-1">Cancel</button>
            <button type="button" disabled={busy} onClick={save} className="btn-primer-primary flex-1">{busy ? "Saving…" : "Save Project"}</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
