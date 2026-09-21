"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { BackButton } from "@/components/portal/BackButton";
import {
  createAssignment,
  createQuiz,
  deleteAssignment,
  deleteQuiz,
  deleteTopic,
  updateAssignment,
  updateQuiz,
  updateTopicContent,
  type Assignment,
  type Chapter,
  type Course,
  type Material,
  type Quiz,
  type Topic,
} from "@/lib/supabase/courses";
import { MaterialManager } from "./MaterialManager";
import { ConfirmDialog } from "@/components/portal/ConfirmDialog";
import { DialogPortal } from "@/components/portal/DialogPortal";

export type TreeChapter = Chapter & {
  topics: Array<
    Topic & { quizzes: Quiz[]; assignments: Assignment[]; materials: Material[] }
  >;
};

type Dialog =
  | { name: "none" }
  | { name: "quiz"; courseId: string; topicId: string; quiz?: Quiz }
  | { name: "assignment"; courseId: string; topicId: string; assignment?: Assignment }
  | { name: "confirm"; kind: "topic" | "quiz" | "assignment"; id: string; title: string };

/**
 * HR single-topic editor page: only this topic's theory, study materials,
 * quizzes and assignments. Opens instead of the inline panels — the course
 * workspace is now just a chapter/topic browser.
 *
 * FAST: only 1 topic's data comes in via props (not the full tree),
 * isliye View click par page instant khulta hai.
 */
export function AdminTopicPage({
  course,
  chapter,
  topic,
  prev,
  next,
  ci,
  ti,
}: {
  course: Course;
  chapter: Chapter;
  topic: Topic & { quizzes: Quiz[]; assignments: Assignment[]; materials: Material[] };
  prev: { id: string; title: string } | null;
  next: { id: string; title: string } | null;
  ci: number;
  ti: number;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>({ name: "none" });
  const [editingContent, setEditingContent] = useState("");
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [quizQuestion, setQuizQuestion] = useState("");
  const [quizOptions, setQuizOptions] = useState(["", "", "", ""]);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizExplanation, setQuizExplanation] = useState("");
  const [assignTitle, setAssignTitle] = useState("");
  const [assignDesc, setAssignDesc] = useState("");
  const [assignStarter, setAssignStarter] = useState("");
  const [assignLinks, setAssignLinks] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetDialog = () => {
    setDialog({ name: "none" });
    setQuizQuestion("");
    setQuizOptions(["", "", "", ""]);
    setQuizCorrect(0);
    setQuizExplanation("");
    setAssignTitle("");
    setAssignDesc("");
    setAssignStarter("");
    setAssignLinks("");
    setError(null);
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
    setEditingTopicId(null);
    router.refresh();
    return true;
  };

  const openEditQuiz = (courseId: string, topicId: string, quiz: Quiz) => {
    const texts = quiz.options.map((o) => o.text);
    const correctText = quiz.options.find((o) => o.id === quiz.correct_option)?.text ?? texts[0] ?? "";
    const padded = [...texts, "", "", "", ""].slice(0, 4);
    setQuizQuestion(quiz.question);
    setQuizOptions(padded);
    setQuizCorrect(Math.max(0, padded.indexOf(correctText)));
    setQuizExplanation(quiz.explanation ?? "");
    setError(null);
    setDialog({ name: "quiz", courseId, topicId, quiz });
  };

  const openEditAssignment = (courseId: string, topicId: string, assignment: Assignment) => {
    setAssignTitle(assignment.title);
    setAssignDesc(assignment.description);
    setAssignStarter(assignment.starter_code ?? "");
    setAssignLinks(assignment.reference_links ?? "");
    setError(null);
    setDialog({ name: "assignment", courseId, topicId, assignment });
  };

  const buildQuizPayload = () => {
    const trimmed = quizOptions.map((o) => o.trim());
    const correctText = trimmed[quizCorrect] ?? "";
    if (!correctText) {
      setError("Select the correct answer before saving.");
      return null;
    }
    const filtered = trimmed.filter(Boolean);
    if (filtered.length < 2) {
      setError("At least 2 options are required.");
      return null;
    }
    return {
      question: quizQuestion,
      options: quizOptions,
      correct_option: filtered.indexOf(correctText),
      explanation: quizExplanation,
    };
  };

  const saveQuiz = (courseId: string, topicId: string, quiz?: Quiz) => {
    const payload = buildQuizPayload();
    if (!payload) return;
    void run(() =>
      quiz ? updateQuiz(courseId, quiz.id, payload) : createQuiz(courseId, topicId, payload),
    );
  };

  const saveNotes = () => {
    void run(() => updateTopicContent(course.id, topic.id, editingContent));
  };

  const handleDeleteTopic = () => {
    setError(null);
    setDialog({ name: "confirm", kind: "topic", id: topic.id, title: topic.title });
  };

  const confirmDelete = () => {
    if (dialog.name !== "confirm") return;
    if (dialog.kind === "topic") {
      void run(() => deleteTopic(course.id, topic.id));
    } else if (dialog.kind === "quiz") {
      void run(() => deleteQuiz(course.id, dialog.id));
    } else {
      void run(() => deleteAssignment(course.id, dialog.id));
    }
  };

  const pdfs = topic.materials.filter((m) => m.kind === "pdf").length;
  const videos = topic.materials.filter((m) => m.kind === "video").length;
  const media = topic.materials.filter((m) => m.kind === "youtube" || m.kind === "link").length;

  return (
    <div className="flex flex-col gap-6">
      <section className="t-hero overflow-hidden rounded-2xl">
        <div className="t-hero-bar" />
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <BackButton href={`/admin/courses/${course.id}`} label={`${course.title} outline`} />
            <span className="t-faint font-mono text-xs">
              {course.slug} / {ci}.{ti}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="primer-label primer-label-blue">Chapter {ci} · {chapter.title}</span>
            {pdfs > 0 ? (
              <span className="primer-label primer-label-green">{pdfs} PDF</span>
            ) : null}
            {videos > 0 ? (
              <span className="primer-label primer-label-green">{videos} Video</span>
            ) : null}
            {media > 0 ? (
              <span className="primer-label">{media} Link</span>
            ) : null}
            {topic.quizzes.length > 0 ? (
              <span className="primer-label">{topic.quizzes.length} Quiz</span>
            ) : null}
            {topic.assignments.length > 0 ? (
              <span className="primer-label">{topic.assignments.length} Assignment</span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">
              {topic.title}
            </h1>
            <button
              type="button"
              disabled={busy}
              onClick={handleDeleteTopic}
              className="btn-mini btn-mini-danger"
            >
              Delete topic
            </button>
          </div>

          {error ? <p role="alert" className="flash flash-error">{error}</p> : null}

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="t-faint text-xs font-semibold tracking-wider uppercase">Theory notes</p>
              {editingTopicId !== topic.id ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTopicId(topic.id);
                    setEditingContent(topic.content ?? "");
                  }}
                  className="btn-mini"
                >
                  Edit notes
                </button>
              ) : null}
            </div>
            {editingTopicId === topic.id ? (
              <div className="flex flex-col gap-2">
                <textarea
                  value={editingContent}
                  onChange={(e) => setEditingContent(e.target.value)}
                  rows={6}
                  placeholder="Markdown theory / notes…"
                  className="primer-input h-auto py-2 font-mono font-normal"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={saveNotes}
                    className="btn-primer-primary w-auto flex-1 px-4 !h-9 text-[13px]"
                  >
                    {busy ? "Saving…" : "Save notes"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingTopicId(null)}
                    className="btn-primer-secondary w-auto flex-1 px-4 !h-9 text-[13px]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border t-border-muted bg-[var(--gh-canvas)] p-4">
                <p className="t-text-2 font-mono text-[13px] leading-6 whitespace-pre-wrap">
                  {topic.content || "No theory notes yet — click Edit notes."}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {error ? (
        <p role="alert" className="flash flash-error">{error}</p>
      ) : null}

      {/* Study materials */}
      <section className="t-card rounded-lg border t-border-muted p-4">
        <p className="t-faint text-xs font-semibold tracking-wider uppercase">
          Study materials ({topic.materials.length})
        </p>
        <div className="mt-3">
          <MaterialManager courseId={course.id} topicId={topic.id} initialMaterials={topic.materials} />
        </div>
      </section>

      {/* Quiz tasks */}
      <section className="t-card rounded-lg border t-border-muted p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="t-faint text-xs font-semibold tracking-wider uppercase">
            Quiz tasks ({topic.quizzes.length})
          </p>
          <button
            type="button"
            onClick={() => setDialog({ name: "quiz", courseId: course.id, topicId: topic.id })}
            className="btn-mini btn-mini-green"
          >
            + Quiz
          </button>
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {topic.quizzes.map((quiz, qi) => (
            <div key={quiz.id} className="t-panel rounded-md border t-border-muted p-3">
              <p className="t-text text-sm">
                <span className="t-faint mr-2 font-mono text-sm">Q{qi + 1}</span>
                {quiz.question}
              </p>
              <ul className="mt-2 flex flex-col gap-1">
                {quiz.options.map((opt) => (
                  <li
                    key={opt.id}
                    className={`font-mono text-xs ${opt.id === quiz.correct_option ? "t-green" : "t-muted"}`}
                  >
                    {opt.id === quiz.correct_option ? "● " : "○ "}
                    {opt.text}
                  </li>
                ))}
              </ul>
              {quiz.explanation ? <p className="t-faint mt-1 text-xs">{quiz.explanation}</p> : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openEditQuiz(course.id, topic.id, quiz)}
                  className="btn-mini"
                >
                  Edit quiz
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDialog({ name: "confirm", kind: "quiz", id: quiz.id, title: quiz.question })
                  }
                  className="btn-mini btn-mini-danger"
                >
                  Delete quiz
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Code assignments */}
      <section className="t-card rounded-lg border t-border-muted p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="t-faint text-xs font-semibold tracking-wider uppercase">
            Code assignments ({topic.assignments.length})
          </p>
          <button
            type="button"
            onClick={() => setDialog({ name: "assignment", courseId: course.id, topicId: topic.id })}
            className="btn-mini btn-mini-green"
          >
            + Assignment
          </button>
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {topic.assignments.map((a) => (
            <div key={a.id} className="t-panel rounded-md border t-border-muted p-3">
              <p className="t-text text-sm font-semibold">{a.title}</p>
              <p className="t-muted mt-1 text-xs leading-5">{a.description}</p>
              {a.starter_code ? (
                <pre className="code-block mt-2 overflow-x-auto rounded-md p-3 font-mono text-xs leading-5">
                  {a.starter_code}
                </pre>
              ) : null}
              {a.reference_links ? (
                <p className="t-accent mt-1 font-mono text-xs">{a.reference_links}</p>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openEditAssignment(course.id, topic.id, a)}
                  className="btn-mini"
                >
                  Edit assignment
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDialog({ name: "confirm", kind: "assignment", id: a.id, title: a.title })
                  }
                  className="btn-mini btn-mini-danger"
                >
                  Delete assignment
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Prev / Next */}
      <div className="grid gap-3 sm:grid-cols-2">
        {prev ? (
          <Link
            href={`/admin/courses/${course.id}/topics/${prev.id}`}
            prefetch
            className="t-card group flex items-center justify-between gap-3 rounded-xl border t-border px-4 py-4 transition-colors hover:border-[var(--gh-accent-strong)] hover:bg-[var(--gh-active)]"
          >
            <span className="t-accent text-lg leading-none transition-transform group-hover:-translate-x-0.5">
              ←
            </span>
            <span className="min-w-0 flex-1 text-right">
              <span className="t-faint block text-xs">Previous topic</span>
              <span className="t-text block truncate text-sm font-bold">
                {prev.title}
              </span>
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link
            href={`/admin/courses/${course.id}/topics/${next.id}`}
            prefetch
            className="t-card group flex items-center justify-between gap-3 rounded-xl border t-border px-4 py-4 transition-colors hover:border-[var(--gh-accent-strong)] hover:bg-[var(--gh-active)]"
          >
            <span className="min-w-0 flex-1 text-left">
              <span className="t-faint block text-xs">Next topic</span>
              <span className="t-text block truncate text-sm font-bold">
                {next.title}
              </span>
            </span>
            <span className="t-accent text-lg leading-none transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </Link>
        ) : null}
      </div>

      {(dialog.name === "quiz" || dialog.name === "assignment") ? (
        <DialogPortal>
        <div
          role="dialog"
          aria-modal="true"
          className="admin-dialog admin-dialog-backdrop"
          onClick={() => !busy && resetDialog()}
        >
          <div
            className="admin-dialog-shell"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-dialog-body">
            {dialog.name === "quiz" ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="admin-dialog-kicker">Assessment · Quiz</p>
                    <h2 className="admin-dialog-title">
                      {dialog.quiz ? "Edit Quiz Task" : "Add Quiz Task"}
                    </h2>
                    <p className="admin-dialog-subtitle">
                      Ask one focused question and mark the correct answer.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => !busy && resetDialog()}
                    aria-label="Close dialog"
                    className="admin-dialog-close"
                  >
                    ×
                  </button>
                </div>
                <label className="admin-dialog-field">
                  Question
                  <input
                    value={quizQuestion}
                    onChange={(e) => setQuizQuestion(e.target.value)}
                    placeholder="Question"
                    className="primer-input"
                  />
                </label>
                <div className="flex flex-col gap-2">
                  <p className="admin-dialog-field">Answer choices</p>
                  {quizOptions.map((opt, i) => (
                    <label key={i} className="admin-dialog-option">
                      <input
                        type="radio"
                        name="correct"
                        checked={quizCorrect === i}
                        onChange={() => setQuizCorrect(i)}
                        aria-label={`Mark option ${i + 1} correct`}
                      />
                      <input
                        value={opt}
                        onChange={(e) =>
                          setQuizOptions((prev) => prev.map((v, j) => (j === i ? e.target.value : v)))
                        }
                        placeholder={`Choice ${i + 1}`}
                        className="primer-input"
                      />
                    </label>
                  ))}
                </div>
                <label className="admin-dialog-field">
                  Explanation
                  <textarea
                    value={quizExplanation}
                    onChange={(e) => setQuizExplanation(e.target.value)}
                    placeholder="Explanation (optional)"
                    rows={2}
                    className="primer-input h-auto py-2 font-normal"
                  />
                </label>
                {error ? <p role="alert" className="flash flash-error">{error}</p> : null}
                <div className="admin-dialog-actions">
                  <button type="button" onClick={resetDialog} className="btn-primer-secondary flex-1">
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => saveQuiz(dialog.courseId, dialog.topicId, dialog.quiz)}
                    className="btn-primer-primary flex-1"
                  >
                    {busy ? "Saving…" : dialog.quiz ? "Save" : "Create"}
                  </button>
                </div>
              </div>
            ) : null}

            {dialog.name === "assignment" ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="admin-dialog-kicker">Practice · Assignment</p>
                    <h2 className="admin-dialog-title">
                      {dialog.assignment ? "Edit Code Assignment" : "Add Code Assignment"}
                    </h2>
                    <p className="admin-dialog-subtitle">
                      Set a clear coding task with starter code and references.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => !busy && resetDialog()}
                    aria-label="Close dialog"
                    className="admin-dialog-close"
                  >
                    ×
                  </button>
                </div>
                <label className="admin-dialog-field">
                  Title
                  <input
                    value={assignTitle}
                    onChange={(e) => setAssignTitle(e.target.value)}
                    placeholder="Title"
                    className="primer-input"
                  />
                </label>
                <label className="admin-dialog-field">
                  Problem statement
                  <textarea
                    value={assignDesc}
                    onChange={(e) => setAssignDesc(e.target.value)}
                    placeholder="Problem statement / instructions"
                    rows={3}
                    className="primer-input h-auto py-2 font-normal"
                  />
                </label>
                <label className="admin-dialog-field">
                  Starter code
                  <textarea
                    value={assignStarter}
                    onChange={(e) => setAssignStarter(e.target.value)}
                    placeholder="Starter code (optional)"
                    rows={4}
                    className="primer-input h-auto py-2 font-mono font-normal"
                  />
                </label>
                <label className="admin-dialog-field">
                  Reference links
                  <input
                    value={assignLinks}
                    onChange={(e) => setAssignLinks(e.target.value)}
                    placeholder="Reference links (optional)"
                    className="primer-input font-mono font-normal"
                  />
                </label>
                {error ? <p role="alert" className="flash flash-error">{error}</p> : null}
                <div className="admin-dialog-actions">
                  <button type="button" onClick={resetDialog} className="btn-primer-secondary flex-1">
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void run(() =>
                        dialog.assignment
                          ? updateAssignment(dialog.courseId, dialog.assignment.id, {
                              title: assignTitle,
                              description: assignDesc,
                              starter_code: assignStarter,
                              reference_links: assignLinks,
                            })
                          : createAssignment(dialog.courseId, dialog.topicId, {
                              title: assignTitle,
                              description: assignDesc,
                              starter_code: assignStarter,
                              reference_links: assignLinks,
                            }),
                      )
                    }
                    className="btn-primer-primary flex-1"
                  >
                    {busy ? "Saving…" : dialog.assignment ? "Save" : "Create"}
                  </button>
                </div>
              </div>
            ) : null}
            </div>
          </div>
        </div>
        </DialogPortal>
      ) : null}

      {dialog.name === "confirm" ? (
        <ConfirmDialog
          title={`Delete “${dialog.title}”?`}
          message={
            dialog.kind === "topic"
              ? "This removes the topic with all its study materials, quizzes and assignments. This cannot be undone."
              : dialog.kind === "quiz"
                ? "This removes this quiz task. This cannot be undone."
                : "This removes this code assignment. This cannot be undone."
          }
          busy={busy}
          onCancel={resetDialog}
          onConfirm={confirmDelete}
        />
      ) : null}
    </div>
  );
}