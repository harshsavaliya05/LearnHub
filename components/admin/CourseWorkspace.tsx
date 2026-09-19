"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  createChapter,
  createTopic,
  deleteChapter,
  type Assignment,
  type Chapter,
  type Course,
  type Material,
  type Quiz,
  type Topic,
} from "@/lib/supabase/courses";

export type TreeChapter = Chapter & {
  topics: Array<
    Topic & { quizzes: Quiz[]; assignments: Assignment[]; materials: Material[] }
  >;
};

type Dialog =
  | { name: "none" }
  | { name: "chapter" }
  | { name: "topic"; chapterId: string };

/**
 * HR course workspace: GitHub-style chapter file browser (accordion). Each
 * chapter row expands to topic rows; clicking a topic opens its own editor
 * page at /admin/courses/[courseId]/topics/[topicId]. No sticky jumper.
 */
export function CourseWorkspace({
  course,
  initialTree,
}: {
  course: Course;
  initialTree: TreeChapter[];
}) {
  const [dialog, setDialog] = useState<Dialog>({ name: "none" });
  const [chapterTitle, setChapterTitle] = useState("");
  const [topicTitle, setTopicTitle] = useState("");
  const [topicContent, setTopicContent] = useState("");
  const [editingChapterId, setEditingChapterId] = useState<string | null>(
    initialTree[0]?.id ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const resetDialog = () => {
    setDialog({ name: "none" });
    setChapterTitle("");
    setTopicTitle("");
    setTopicContent("");
    setError(null);
  };

  const openDialog = (next: Dialog) => {
    if (next.name !== "none") {
      setError(null);
    }
    setDialog(next);
  };

  const run = async (fn: () => Promise<{ ok: true } | { ok: false; message: string }>) => {
    setBusy(true);
    setError(null);
    const result = await fn();
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return false;
    }
    resetDialog();
    router.refresh();
    return true;
  };

  const handleCreateChapter = () =>
    void run(() => createChapter(course.id, chapterTitle)).then((ok) => {
      if (ok && initialTree.length === 0) {
        router.refresh();
      }
    });

  const handleCreateTopic = () => {
    if (dialog.name !== "topic") return;
    void run(() =>
      createTopic(course.id, dialog.chapterId, { title: topicTitle, content: topicContent }),
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Link href="/admin/courses" className="text-xs font-semibold t-accent hover:underline">
            ← All courses
          </Link>
          <h1 className="text-3xl font-extrabold tracking-[-0.02em] t-text">
            {course.title}
          </h1>
          <p className="text-sm t-muted">
            <span className="primer-label mr-2">{course.slug}</span>
            {course.description || "No description yet."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => openDialog({ name: "chapter" })}
          className="btn-primer-primary w-auto px-4"
          style={{ maxWidth: 220 }}
        >
          + Add Chapter
        </button>
      </div>

      {error && dialog.name === "none" ? (
        <p role="alert" className="flash flash-error">{error}</p>
      ) : null}

      {initialTree.length === 0 ? (
        <div className="t-card rounded-xl border t-border p-8 text-center">
          <p className="t-text text-sm font-semibold">No chapters yet</p>
          <p className="t-muted mt-1 text-sm">
            Add your first chapter (e.g. “Core Fundamentals”), then add topics like Functions,
            Events, Promises. Click a topic to open its editor.
          </p>
        </div>
      ) : (
        <div className="t-card overflow-hidden rounded-xl border t-border">
          {initialTree.map((chapter, ci) => {
            const open = chapter.id === editingChapterId;
            const topics = chapter.topics.length;
            return (
              <div key={chapter.id} className={ci > 0 ? "border-t t-border-muted" : ""}>
                <div
                  className={`flex flex-wrap items-center gap-3 px-4 py-3 transition-colors ${
                    open ? "t-active" : "t-hover-bg"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setEditingChapterId((prev) => (prev === chapter.id ? null : chapter.id))
                    }
                    aria-expanded={open}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className={`t-accent text-[10px] transition-transform ${open ? "rotate-90" : ""}`}
                      aria-hidden="true"
                    >
                      ▶
                    </span>
                    <span className="t-faint shrink-0 font-mono text-sm">
                      {String(ci + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-bold t-text">
                      {chapter.title}
                    </span>
                    <span className="t-faint shrink-0 font-mono text-sm">
                      {topics} topic{topics === 1 ? "" : "s"}
                    </span>
                  </button>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openDialog({ name: "topic", chapterId: chapter.id })}
                      className="btn-mini"
                    >
                      + Add Topic
                    </button>
                    <button
                      type="button"
                      onClick={() => void run(() => deleteChapter(course.id, chapter.id))}
                      className="btn-mini btn-mini-danger"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {open ? (
                  <ul className="flex flex-col border-t t-border-muted">
                    {topics === 0 ? (
                      <li className="t-faint px-4 py-3 pl-12 text-xs">No topics yet.</li>
                    ) : (
                      chapter.topics.map((topic, ti) => {
                        const items = topic.materials.length;
                        const quizzes = topic.quizzes.length;
                        const assignments = topic.assignments.length;
                        return (
                          <li key={topic.id}>
                            <Link
                              href={`/admin/courses/${course.id}/topics/${topic.id}`}
                              className="group flex w-full flex-wrap items-center gap-3 border-b t-border-muted bg-[var(--gh-panel)] px-4 py-3 pl-12 text-left transition-colors last:border-b-0 hover:bg-[var(--gh-active)]"
                            >
                              <span className="t-faint shrink-0 font-mono text-xs">
                                {ci + 1}.{ti + 1}
                              </span>
                              <span className="min-w-0 flex-1 truncate text-sm font-semibold t-text group-hover:text-[var(--gh-accent-strong)]">
                                {topic.title}
                              </span>
                              {items > 0 ? (
                                <span className="t-faint shrink-0 font-mono text-xs">
                                  {items} item{items === 1 ? "" : "s"}
                                </span>
                              ) : null}
                              {quizzes > 0 ? (
                                <span className="t-faint shrink-0 font-mono text-xs">
                                  {quizzes} quiz{quizzes === 1 ? "" : "zes"}
                                </span>
                              ) : null}
                              {assignments > 0 ? (
                                <span className="t-faint shrink-0 font-mono text-xs">
                                  {assignments} code
                                </span>
                              ) : null}
                              <span className="t-accent shrink-0 text-xs font-semibold group-hover:underline">
                                Edit →
                              </span>
                            </Link>
                          </li>
                        );
                      })
                    )}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {dialog.name !== "none" ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/70 p-4 sm:items-center"
          onClick={() => !busy && resetDialog()}
        >
          <div
            className="w-full max-w-md rounded-xl border t-border t-card p-6"
            onClick={(e) => e.stopPropagation()}
          >
            {dialog.name === "chapter" ? (
              <div className="flex flex-col gap-4">
                <h2 className="text-lg font-bold t-text">Add Chapter</h2>
                <input
                  value={chapterTitle}
                  onChange={(e) => setChapterTitle(e.target.value)}
                  placeholder="e.g. Asynchronous JS"
                  className="primer-input"
                />
                {error ? <p role="alert" className="text-sm t-red">{error}</p> : null}
                <div className="flex gap-2">
                  <button type="button" onClick={resetDialog} className="btn-primer-secondary flex-1">
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleCreateChapter}
                    className="btn-primer-primary flex-1"
                  >
                    {busy ? "Saving…" : "Create"}
                  </button>
                </div>
              </div>
            ) : null}

            {dialog.name === "topic" ? (
              <div className="flex flex-col gap-4">
                <h2 className="text-lg font-bold t-text">Add Topic</h2>
                <input
                  value={topicTitle}
                  onChange={(e) => setTopicTitle(e.target.value)}
                  placeholder="e.g. Promises"
                  className="primer-input"
                />
                <textarea
                  value={topicContent}
                  onChange={(e) => setTopicContent(e.target.value)}
                  placeholder="Theory / markdown notes (optional)"
                  rows={4}
                  className="primer-input h-auto py-2 font-mono font-normal"
                />
                {error ? <p role="alert" className="text-sm t-red">{error}</p> : null}
                <div className="flex gap-2">
                  <button type="button" onClick={resetDialog} className="btn-primer-secondary flex-1">
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleCreateTopic}
                    className="btn-primer-primary flex-1"
                  >
                    {busy ? "Saving…" : "Create"}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}