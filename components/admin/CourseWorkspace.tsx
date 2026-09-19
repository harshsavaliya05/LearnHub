"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  createAssignment,
  createChapter,
  createQuiz,
  createTopic,
  deleteAssignment,
  deleteChapter,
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

export type TreeChapter = Chapter & {
  topics: Array<
    Topic & { quizzes: Quiz[]; assignments: Assignment[]; materials: Material[] }
  >;
};

type Dialog =
  | { name: "none" }
  | { name: "chapter" }
  | { name: "topic"; chapterId: string }
  | { name: "quiz"; courseId: string; topicId: string; quiz?: Quiz }
  | { name: "assignment"; courseId: string; topicId: string; assignment?: Assignment };

/**
 * HR course workspace: chapter → topic hierarchy with quiz + code-assignment
 * management. Primer dark cards, mono code surfaces, green primary CTAs.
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
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");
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
  const router = useRouter();

  const resetDialog = () => {
    setDialog({ name: "none" });
    setChapterTitle("");
    setTopicTitle("");
    setTopicContent("");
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
    const correctText =
      quiz.options.find((o) => o.id === quiz.correct_option)?.text ?? texts[0] ?? "";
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

  /**
   * Normalizes the 4 option inputs into the stored shape: drops empties and
   * re-points the correct answer at the surviving text (indexes shift when a
   * middle choice is cleared). Returns null + surfaces an error when the
   * marked answer itself is empty.
   */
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
          onClick={() => setDialog({ name: "chapter" })}
          className="btn-primer-primary w-auto px-4"
          style={{ maxWidth: 220 }}
        >
          + Add Chapter
        </button>
      </div>

      {error && dialog.name === "none" ? (
        <p role="alert" className="flash flash-error">
          {error}
        </p>
      ) : null}

      {initialTree.length === 0 ? (
        <div className="t-card rounded-xl border t-border p-8 text-center">
          <p className="t-text text-sm font-semibold">No chapters yet</p>
          <p className="t-muted mt-1 text-sm">
            Add your first chapter (e.g. “Core Fundamentals”), then add topics like Functions,
            Events, Promises.
          </p>
        </div>
      ) : (
        <nav
          aria-label="Jump to topic"
          className="t-card sticky top-4 z-10 rounded-xl border t-border p-4"
        >
          <p className="t-faint mb-3 text-xs font-semibold tracking-wider uppercase">
            On this page
          </p>
          <div className="flex flex-col">
            {initialTree.map((chapter, ci) => (
              <div
                key={chapter.id}
                className="grid gap-1 border-t t-border-muted py-2.5 first:border-t-0 first:pt-0 last:pb-0 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-3"
              >
                <p className="flex min-w-0 items-baseline gap-2 truncate">
                  <span className="t-faint shrink-0 font-mono text-xs">
                    {String(ci + 1).padStart(2, "0")}
                  </span>
                  <span className="t-text truncate text-xs font-bold">{chapter.title}</span>
                </p>
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {chapter.topics.length === 0 ? (
                    <span className="t-faint text-xs">No topics</span>
                  ) : (
                    chapter.topics.map((topic, ti) => (
                      <a
                        key={topic.id}
                        href={`#topic-${topic.id}`}
                        title={topic.title}
                        className="topic-chip"
                      >
                        <span className="n">{ti + 1}</span>
                        <span className="max-w-32 truncate">{topic.title}</span>
                      </a>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </nav>
      )}

      <div className="flex flex-col gap-4">
        {initialTree.map((chapter, ci) => (
          <section
            key={chapter.id}
            className="rounded-xl border t-border t-card p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold t-text">
                <span className="mr-2 font-mono text-sm t-faint">
                  {String(ci + 1).padStart(2, "0")}
                </span>
                {chapter.title}
              </h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setDialog({ name: "topic", chapterId: chapter.id })}
                  className="btn-mini"
                >
                  + Add Topic
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void run(() => deleteChapter(course.id, chapter.id)).then((ok) => {
                      if (!ok) setError("Delete failed — see dialog.");
                    })
                  }
                  className="btn-mini btn-mini-danger"
                >
                  Delete
                </button>
              </div>
            </div>

            {chapter.topics.length === 0 ? (
              <p className="mt-3 text-sm t-faint">No topics in this chapter yet.</p>
            ) : (
              <div className="mt-4 flex flex-col gap-3">
                {chapter.topics.map((topic, ti) => (
                  <article
                    key={topic.id}
                    id={`topic-${topic.id}`}
                    className="t-panel scroll-mt-24 overflow-hidden rounded-lg border t-border-muted"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b t-border-muted px-4 py-3">
                      <h3 className="t-text text-sm font-bold">
                        <span className="t-faint mr-2 font-mono text-sm">
                          {ti + 1}
                        </span>
                        {topic.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => void run(() => deleteTopic(course.id, topic.id))}
                        className="btn-mini btn-mini-danger"
                      >
                        Delete topic
                      </button>
                    </div>
                    <div className="flex flex-col gap-4 p-4">
                    {/* ── Theory notes panel ── */}
                    <section className="t-card rounded-lg border t-border-muted p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="t-faint text-xs font-semibold tracking-wider uppercase">
                          Theory notes
                        </p>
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
                      <div className="mt-3 flex flex-col gap-2">
                        <textarea
                          value={editingContent}
                          onChange={(e) => setEditingContent(e.target.value)}
                          rows={5}
                          placeholder="Markdown theory / notes…"
                          className="primer-input h-auto py-2 font-mono font-normal"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void run(() =>
                                updateTopicContent(course.id, topic.id, editingContent),
                              )
                            }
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
                      <p className="t-muted mt-3 line-clamp-3 font-mono text-[13px] leading-6">
                        {topic.content || "No theory notes yet — click Edit notes."}
                      </p>
                    )}
                    </section>

                    {/* ── Study materials panel ── */}
                    <section className="t-card rounded-lg border t-border-muted p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="t-faint text-xs font-semibold tracking-wider uppercase">
                          Study materials ({topic.materials.length})
                        </p>
                      </div>
                      <div className="mt-3">
                        <MaterialManager
                          courseId={course.id}
                          topicId={topic.id}
                          initialMaterials={topic.materials}
                        />
                      </div>
                    </section>

                    {/* ── Quiz tasks panel ── */}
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
                        <div
                          key={quiz.id}
                          className="t-panel rounded-md border t-border-muted p-3"
                        >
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
                          {quiz.explanation ? (
                            <p className="t-faint mt-1 text-xs">{quiz.explanation}</p>
                          ) : null}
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
                              onClick={() => void run(() => deleteQuiz(course.id, quiz.id))}
                              className="btn-mini btn-mini-danger"
                            >
                              Delete quiz
                            </button>
                          </div>
                        </div>
                      ))}
                      </div>
                    </section>

                    {/* ── Code assignments panel ── */}
                    <section className="t-card rounded-lg border t-border-muted p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="t-faint text-xs font-semibold tracking-wider uppercase">
                          Code assignments ({topic.assignments.length})
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setDialog({ name: "assignment", courseId: course.id, topicId: topic.id })
                          }
                          className="btn-mini btn-mini-green"
                        >
                          + Assignment
                        </button>
                      </div>
                      <div className="mt-3 flex flex-col gap-2">
                      {topic.assignments.map((a) => (
                        <div
                          key={a.id}
                          className="t-panel rounded-md border t-border-muted p-3"
                        >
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
                              onClick={() => void run(() => deleteAssignment(course.id, a.id))}
                              className="btn-mini btn-mini-danger"
                            >
                              Delete assignment
                            </button>
                          </div>
                        </div>
                      ))}
                      </div>
                    </section>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>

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
                    onClick={() => void run(() => createChapter(course.id, chapterTitle))}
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
                    onClick={() =>
                      void run(() =>
                        createTopic(course.id, dialog.chapterId, {
                          title: topicTitle,
                          content: topicContent,
                        }),
                      )
                    }
                    className="btn-primer-primary flex-1"
                  >
                    {busy ? "Saving…" : "Create"}
                  </button>
                </div>
              </div>
            ) : null}

            {dialog.name === "quiz" ? (
              <div className="flex max-h-[80vh] flex-col gap-4 overflow-y-auto">
                <h2 className="text-lg font-bold t-text">
                  {dialog.quiz ? "Edit Quiz Task" : "Add Quiz Task"}
                </h2>
                <input
                  value={quizQuestion}
                  onChange={(e) => setQuizQuestion(e.target.value)}
                  placeholder="Question"
                  className="primer-input"
                />
                {quizOptions.map((opt, i) => (
                  <label key={i} className="flex items-center gap-2">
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
                <textarea
                  value={quizExplanation}
                  onChange={(e) => setQuizExplanation(e.target.value)}
                  placeholder="Explanation (optional)"
                  rows={2}
                  className="primer-input h-auto py-2 font-normal"
                />
                {error ? <p role="alert" className="text-sm t-red">{error}</p> : null}
                <div className="flex gap-2">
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
              <div className="flex max-h-[80vh] flex-col gap-4 overflow-y-auto">
                <h2 className="text-lg font-bold t-text">
                  {dialog.assignment ? "Edit Code Assignment" : "Add Code Assignment"}
                </h2>
                <input
                  value={assignTitle}
                  onChange={(e) => setAssignTitle(e.target.value)}
                  placeholder="Title"
                  className="primer-input"
                />
                <textarea
                  value={assignDesc}
                  onChange={(e) => setAssignDesc(e.target.value)}
                  placeholder="Problem statement / instructions"
                  rows={3}
                  className="primer-input h-auto py-2 font-normal"
                />
                <textarea
                  value={assignStarter}
                  onChange={(e) => setAssignStarter(e.target.value)}
                  placeholder="Starter code (optional)"
                  rows={4}
                  className="primer-input h-auto py-2 font-mono font-normal"
                />
                <input
                  value={assignLinks}
                  onChange={(e) => setAssignLinks(e.target.value)}
                  placeholder="Reference links (optional)"
                  className="primer-input font-mono font-normal"
                />
                {error ? <p role="alert" className="text-sm t-red">{error}</p> : null}
                <div className="flex gap-2">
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
      ) : null}
    </div>
  );
}
