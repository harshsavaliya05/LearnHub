"use client";

import { useState } from "react";

import { createCourse, deleteCourse, updateCourse, type Course } from "@/lib/supabase/courses";

type ModalState =
  | { mode: "closed" }
  | { mode: "create" }
  | { mode: "edit"; course: Course }
  | { mode: "delete"; course: Course };

/**
 * HR language grid: repo-cards with Edit/Delete + green primary
 * "Add New Language" CTA (GitHub DESIGN.md: button-primary, rounded-md).
 */
export function CoursesManager({ initialCourses }: { initialCourses: Course[] }) {
  const [modal, setModal] = useState<ModalState>({ mode: "closed" });
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setTitle("");
    setSlug("");
    setDescription("");
    setIcon("");
    setError(null);
    setModal({ mode: "create" });
  };

  const openEdit = (course: Course) => {
    setTitle(course.title);
    setSlug(course.slug);
    setDescription(course.description ?? "");
    setIcon(course.icon ?? "");
    setError(null);
    setModal({ mode: "edit", course });
  };

  const openDelete = (course: Course) => {
    setError(null);
    setModal({ mode: "delete", course });
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    const result =
      modal.mode === "edit"
        ? await updateCourse(modal.course.id, { title, slug, description, icon })
        : await createCourse({ title, slug, description, icon });
    setSaving(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setModal({ mode: "closed" });
  };

  const handleDelete = async () => {
    if (modal.mode !== "delete") return;
    setSaving(true);
    setError(null);
    const result = await deleteCourse(modal.course.id);
    setSaving(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setModal({ mode: "closed" });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="text-xs font-semibold tracking-[0.14em] text-[#3fb950] uppercase">
            HR workspace
          </p>
          <h1 className="text-3xl font-extrabold tracking-[-0.02em] text-white sm:text-4xl">
            Courses
          </h1>
          <p className="max-w-xl text-sm leading-6 text-[#8b949e]">
            Language tracks interns will browse. Click a card to manage its chapters,
            topics, quizzes and code assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="btn-primer-primary w-auto px-4"
          style={{ maxWidth: 220 }}
        >
          + Add New Language
        </button>
      </div>

      {initialCourses.length === 0 ? (
        <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-8 text-center">
          <p className="text-sm font-semibold text-[#f0f6fc]">No courses yet</p>
          <p className="mt-1 text-sm text-[#8b949e]">
            Run <code className="font-mono text-[13px] text-[#c9d1d9]">lib/supabase/schema.sql</code>{" "}
            in Supabase to seed HTML, CSS, JavaScript and more — or add your first language
            above.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {initialCourses.map((course) => (
            <article
              key={course.id}
              className="flex min-w-0 flex-col gap-3 rounded-xl border border-[#30363d] bg-[#161b22] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#21262d] text-base font-extrabold text-[#58a6ff]">
                  {(course.icon || course.title).slice(0, 2).toUpperCase()}
                </span>
                <span className="primer-label">{course.slug}</span>
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <h2 className="truncate text-lg font-bold text-[#f0f6fc]">{course.title}</h2>
                <p className="line-clamp-2 min-h-10 text-sm leading-6 text-[#8b949e]">
                  {course.description || "No description yet."}
                </p>
              </div>
              <div className="mt-auto flex gap-2 pt-1">
                <a
                  href={`/admin/courses/${course.id}`}
                  className="btn-primer-secondary flex-1 !h-9 text-[13px]"
                >
                  Open
                </a>
                <button
                  type="button"
                  onClick={() => openEdit(course)}
                  aria-label={`Edit ${course.title}`}
                  className="flex h-9 items-center rounded-md border border-[#3d444d] bg-[#21262d] px-3 text-[13px] font-semibold text-[#f0f6fc] transition-colors hover:border-[#8b949e]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => openDelete(course)}
                  aria-label={`Delete ${course.title}`}
                  className="flex h-9 items-center rounded-md border border-[rgba(248,81,73,0.4)] bg-transparent px-3 text-[13px] font-semibold text-[#ff7b72] transition-colors hover:bg-[rgba(248,81,73,0.1)]"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {modal.mode !== "closed" ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            modal.mode === "create"
              ? "Add new language"
              : modal.mode === "edit"
                ? `Edit ${modal.course.title}`
                : `Delete ${modal.course.title}`
          }
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
          onClick={() => !saving && setModal({ mode: "closed" })}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#30363d] bg-[#161b22] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            {modal.mode === "delete" ? (
              <div className="flex flex-col gap-4">
                <h2 className="text-lg font-bold text-[#f0f6fc]">
                  Delete “{modal.course.title}”?
                </h2>
                <p className="text-sm leading-6 text-[#8b949e]">
                  This removes the course with all its chapters, topics, quizzes and
                  assignments. This cannot be undone.
                </p>
                {error ? (
                  <p role="alert" className="text-sm text-[#ff7b72]">
                    {error}
                  </p>
                ) : null}
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setModal({ mode: "closed" })}
                    className="btn-primer-secondary flex-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDelete}
                    className="flex h-11 flex-1 items-center justify-center rounded-md border border-[rgba(248,81,73,0.5)] bg-[rgba(248,81,73,0.15)] text-sm font-semibold text-[#ff7b72] disabled:opacity-60"
                  >
                    {saving ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <h2 className="text-lg font-bold text-[#f0f6fc]">
                  {modal.mode === "create" ? "Add New Language" : `Edit ${modal.course.title}`}
                </h2>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#f0f6fc]">
                  Title
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Go"
                    className="primer-input font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#f0f6fc]">
                  Slug
                  <input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="e.g. go (auto from title)"
                    className="primer-input font-mono font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#f0f6fc]">
                  Description
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What will interns learn?"
                    rows={3}
                    className="primer-input h-auto py-2 font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#f0f6fc]">
                  Icon <span className="font-normal text-[#6e7681]">(short label, e.g. go)</span>
                  <input
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    placeholder="go"
                    maxLength={12}
                    className="primer-input font-mono font-normal"
                  />
                </label>
                {error ? (
                  <p role="alert" className="text-sm text-[#ff7b72]">
                    {error}
                  </p>
                ) : null}
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setModal({ mode: "closed" })}
                    className="btn-primer-secondary flex-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSave}
                    className="btn-primer-primary flex-1"
                  >
                    {saving ? "Saving…" : modal.mode === "create" ? "Create" : "Save"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
