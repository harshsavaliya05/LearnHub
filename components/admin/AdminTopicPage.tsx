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

export type TreeChapter = Chapter & {
  topics: Array<
    Topic & { quizzes: Quiz[]; assignments: Assignment[]; materials: Material[] }
  >;
};

type Dialog =
  | { name: "none" }
  | { name: "quiz"; courseId: string; topicId: string; quiz?: Quiz }
  | { name: "assignment"; courseId: string; topicId: string; assignment?: Assignment };

/**
 * HR single-topic editor page: only this topic's theory, study materials,
 * quizzes and assignments. Opens instead of the inline panels — the course
 * workspace is now just a chapter/topic browser.
 */
export function AdminTopicPage({
  course,
  tree,
  topicId,
}: {
  course: Course;
  tree: TreeChapter[];
  topicId: string;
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

  const flat: Array<{ chapter: TreeChapter; topic: TreeChapter["topics"][number] }> = [];
  tree.forEach((chapter) => chapter.topics.forEach((topic) => flat.push({ chapter, topic })));
  const index = flat.findIndex((f) => f.topic.id === topicId);
  const active = index >= 0 ? flat[index] : null;
  const prev = index > 0 ? flat[index - 1] : null;
  const next = index >= 0 && index < flat.length - 1 ? flat[index + 1] : null;
  const ci = active ? tree.findIndex((c) => c.id === active.chapter.id) + 1 : 0;
  const ti = active ? active.chapter.topics.findIndex((t) => t.id === topicId) + 1 : 0;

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
    if (!active) return;
    void run(() => updateTopicContent(course.id, active.topic.id, editingContent));
  };

  const handleDeleteTopic = () => {
    if (!active) return;
    void run(() => deleteTopic(course.id, active.topic.id));
  };

  if (!active) return null;
  const { chapter, topic } = active;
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

      {/* Prev / Next */}
      <div className="grid gap-3 sm:grid-cols-2">
        {prev ? (
          <Link
            href={`/admin/courses/${course.id}/topics/${prev.topic.id}`}
            className="t-card group flex items-center justify-between gap-3 rounded-xl border t-border px-4 py-4 transition-colors hover:border-[var(--gh-accent-strong)] hover:bg-[var(--gh-active)]"
          >
            <span className="t-accent text-lg leading-none transition-transform group-hover:-translate-x-0.5">
              ←
            </span>
            <span className="min-w-0 flex-1 text-right">
              <span className="t-faint block text-xs">Previous topic</span>
              <span className="t-text block truncate text-sm font-bold">
                {prev.topic.title}
              </span>
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link
            href={`/admin/courses/${course.id}/topics/${next.topic.id}`}
            className="t-card group flex items-center justify-between gap-3 rounded-xl border t-border px-4 py-4 transition-colors hover:border-[var(--gh-accent-strong)] hover:bg-[var(--gh-active)]"
          >
            <span className="min-w-0 flex-1 text-left">
              <span className="t-faint block text-xs">Next topic</span>
              <span className="t-text block truncate text-sm font-bold">
                {next.topic.title}
              </span>
            </span>
            <span className="t-accent text-lg leading-none transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </Link>
        ) : null}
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