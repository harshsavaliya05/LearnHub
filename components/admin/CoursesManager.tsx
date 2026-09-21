"use client";

import { useRouter } from "next/navigation";
import { useState, type MouseEvent } from "react";

import { createCourse, deleteCourse, updateCourse, type Course } from "@/lib/supabase/courses";
import { CourseCard3D } from "@/components/courses/CourseCard3D";
import { DialogPortal } from "@/components/portal/DialogPortal";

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
  const router = useRouter();
  const [modal, setModal] = useState<ModalState>({ mode: "closed" });
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  /** Launch animation (orb spins + grows), then navigate to the workspace. */
  const openCourse = (course: Course) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (openingId) return;
    const href = `/admin/courses/${course.id}`;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      router.push(href);
      return;
    }
    setOpeningId(course.id);
    window.setTimeout(() => router.push(href), 520);
  };

  /** Warm the workspace on hover so it opens instantly on click. */
  const prefetchCourse = (course: Course) => () => {
    router.prefetch(`/admin/courses/${course.id}`);
  };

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
    router.refresh();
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
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="t-green text-xs font-semibold tracking-[0.14em] uppercase">
            HR workspace
          </p>
          <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl">
            Courses
          </h1>
          <p className="t-muted max-w-xl text-sm leading-6">
            Language tracks interns will browse. Click a card to manage its chapters,
            topics, quizzes and code assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="btn-primer-primary course3d-cta w-auto px-4"
          style={{ maxWidth: 220 }}
        >
          + Add New Language
        </button>
      </div>

      {initialCourses.length === 0 ? (
        <div className="att-glass">
          <div className="relative p-8 text-center">
            <p className="text-sm font-semibold t-text">No courses yet</p>
            <p className="mt-1 text-sm t-muted">
              Run <code className="t-text-2 font-mono text-[13px]">lib/supabase/schema.sql</code>{" "}
              in Supabase to seed HTML, CSS, JavaScript and more — or add your first language
              above.
            </p>
          </div>
        </div>
      ) : (
        <div className="course3d-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {initialCourses.map((course, i) => (
            <CourseCard3D
              key={course.id}
              title={course.title}
              slug={course.slug}
              description={course.description}
              icon={course.icon}
              index={i}
              launching={openingId === course.id}
              actions={
                <>
                  <a
                    href={`/admin/courses/${course.id}`}
                    onClick={openCourse(course)}
                    onMouseEnter={prefetchCourse(course)}
                    onFocus={prefetchCourse(course)}
                    aria-disabled={openingId !== null}
                    className="btn-primer-secondary flex-1 h-9! text-[13px]"
                  >
                    {openingId === course.id ? "Opening…" : "Open"}
                  </a>
                  <button
                    type="button"
                    onClick={() => openEdit(course)}
                    aria-label={`Edit ${course.title}`}
                    className="btn-mini h-9!"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => openDelete(course)}
                    aria-label={`Delete ${course.title}`}
                    className="btn-mini btn-mini-danger h-9!"
                  >
                    Delete
                  </button>
                </>
              }
            />
          ))}
        </div>
      )}

      {modal.mode !== "closed" ? (
        <DialogPortal>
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
          className="admin-dialog admin-dialog-backdrop"
          onClick={() => !saving && setModal({ mode: "closed" })}
        >
          <div
            className="admin-dialog-shell"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-dialog-body">
            {modal.mode === "delete" ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="admin-dialog-kicker">Catalog · Course</p>
                    <h2 className="admin-dialog-title">
                      Delete “{modal.course.title}”?
                    </h2>
                    <p className="admin-dialog-subtitle">
                      This removes the course with all its chapters, topics, quizzes and
                      assignments. This cannot be undone.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => !saving && setModal({ mode: "closed" })}
                    aria-label="Close dialog"
                    className="admin-dialog-close"
                  >
                    ×
                  </button>
                </div>
                {error ? (
                  <p role="alert" className="flash flash-error">
                    {error}
                  </p>
                ) : null}
                <div className="admin-dialog-actions">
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
                    className="t-red flex h-11 flex-1 items-center justify-center rounded-xl border border-[rgba(248,81,73,0.5)] bg-[rgba(248,81,73,0.15)] text-sm font-semibold disabled:opacity-60"
                  >
                    {saving ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="admin-dialog-kicker">Catalog · Course</p>
                    <h2 className="admin-dialog-title">
                      {modal.mode === "create" ? "Add New Language" : `Edit ${modal.course.title}`}
                    </h2>
                    <p className="admin-dialog-subtitle">
                      Keep the catalog entry sharp, searchable and on-brand.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => !saving && setModal({ mode: "closed" })}
                    aria-label="Close dialog"
                    className="admin-dialog-close"
                  >
                    ×
                  </button>
                </div>
                <label className="admin-dialog-field">
                  Title
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Go"
                    className="primer-input font-normal"
                  />
                </label>
                <label className="admin-dialog-field">
                  Slug
                  <input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="e.g. go (auto from title)"
                    className="primer-input font-mono font-normal"
                  />
                </label>
                <label className="admin-dialog-field">
                  Description
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What will interns learn?"
                    rows={3}
                    className="primer-input h-auto py-2 font-normal"
                  />
                </label>
                <label className="admin-dialog-field">
                  Icon <span className="font-normal t-faint">(short label, e.g. go)</span>
                  <input
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    placeholder="go"
                    maxLength={12}
                    className="primer-input font-mono font-normal"
                  />
                </label>
                {error ? (
                  <p role="alert" className="flash flash-error">
                    {error}
                  </p>
                ) : null}
                <div className="admin-dialog-actions">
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
        </div>
        </DialogPortal>
      ) : null}
    </div>
  );
}
