"use server";

import { revalidatePath } from "next/cache";

import { isHr } from "./roles";
import { createClient } from "./server";

export type Course = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  icon: string | null;
};

export type Chapter = {
  id: string;
  course_id: string;
  title: string;
  order_index: number;
};

export type Topic = {
  id: string;
  chapter_id: string;
  title: string;
  slug: string;
  content: string | null;
  order_index: number;
};

export type Quiz = {
  id: string;
  topic_id: string;
  question: string;
  options: Array<{ id: number; text: string }>;
  correct_option: number;
  explanation: string | null;
};

export type Assignment = {
  id: string;
  topic_id: string;
  title: string;
  description: string;
  starter_code: string | null;
  reference_links: string | null;
};

export type MaterialKind = "pdf" | "video" | "youtube" | "link";

export type Material = {
  id: string;
  topic_id: string;
  kind: MaterialKind;
  title: string;
  url: string;
  file_path: string | null;
  mime: string | null;
  size_bytes: number | null;
};

export type ActionResult = { ok: true } | { ok: false; message: string };

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

async function requireHr() {
  if (!(await isHr())) return { ok: false, message: "Only HR admins can do this." } as const;
  return null;
}

/* ---------- Courses ---------- */

export async function listCourses(): Promise<Course[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("courses")
    .select("id,title,slug,description,icon")
    .order("title");
  return (data ?? []) as Course[];
}

export async function getCourse(courseId: string): Promise<Course | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("courses")
    .select("id,title,slug,description,icon")
    .eq("id", courseId)
    .single();
  return (data ?? null) as Course | null;
}

export async function createCourse(input: {
  title: string;
  slug?: string;
  description?: string;
  icon?: string;
}): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const title = input.title.trim();
  if (!title) return { ok: false, message: "Title is required." };
  const slug = slugify(input.slug?.trim() || title);
  if (!slug) return { ok: false, message: "Slug is required." };

  const supabase = await createClient();
  const { error } = await supabase.from("courses").insert({
    title,
    slug,
    description: input.description?.trim() || null,
    icon: input.icon?.trim() || null,
  });
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath("/admin/courses");
  return { ok: true };
}

export async function updateCourse(
  courseId: string,
  input: { title: string; slug: string; description?: string; icon?: string },
): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const title = input.title.trim();
  const slug = slugify(input.slug.trim());
  if (!title || !slug) return { ok: false, message: "Title and slug are required." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("courses")
    .update({
      title,
      slug,
      description: input.description?.trim() || null,
      icon: input.icon?.trim() || null,
    })
    .eq("id", courseId);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath("/admin/courses");
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

export async function deleteCourse(courseId: string): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.from("courses").delete().eq("id", courseId);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath("/admin/courses");
  return { ok: true };
}

/* ---------- Chapters ---------- */

export async function listChapters(courseId: string): Promise<Chapter[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("chapters")
    .select("id,course_id,title,order_index")
    .eq("course_id", courseId)
    .order("order_index");
  return (data ?? []) as Chapter[];
}

export async function createChapter(courseId: string, title: string): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const clean = title.trim();
  if (!clean) return { ok: false, message: "Chapter title is required." };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("chapters")
    .select("order_index")
    .eq("course_id", courseId)
    .order("order_index", { ascending: false })
    .limit(1)
    .single();
  const next = (existing?.order_index ?? -1) + 1;

  const { error } = await supabase
    .from("chapters")
    .insert({ course_id: courseId, title: clean, order_index: next });
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

export async function deleteChapter(courseId: string, chapterId: string): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.from("chapters").delete().eq("id", chapterId);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

/* ---------- Topics ---------- */

export async function listTopics(chapterId: string): Promise<Topic[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("topics")
    .select("id,chapter_id,title,slug,content,order_index")
    .eq("chapter_id", chapterId)
    .order("order_index");
  return (data ?? []) as Topic[];
}

export async function createTopic(
  courseId: string,
  chapterId: string,
  input: { title: string; content?: string },
): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const title = input.title.trim();
  if (!title) return { ok: false, message: "Topic title is required." };
  const slug = `${slugify(title)}-${Date.now().toString(36)}`;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("topics")
    .select("order_index")
    .eq("chapter_id", chapterId)
    .order("order_index", { ascending: false })
    .limit(1)
    .single();
  const next = (existing?.order_index ?? -1) + 1;

  const { error } = await supabase.from("topics").insert({
    chapter_id: chapterId,
    title,
    slug,
    content: input.content?.trim() || null,
    order_index: next,
  });
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

export async function updateTopicContent(
  courseId: string,
  topicId: string,
  content: string,
): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.from("topics").update({ content }).eq("id", topicId);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

export async function deleteTopic(courseId: string, topicId: string): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.from("topics").delete().eq("id", topicId);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

/* ---------- Quizzes ---------- */

export async function listQuizzes(topicId: string): Promise<Quiz[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("quizzes")
    .select("id,topic_id,question,options,correct_option,explanation")
    .eq("topic_id", topicId)
    .order("created_at");
  return (data ?? []) as Quiz[];
}

export async function createQuiz(
  courseId: string,
  topicId: string,
  input: { question: string; options: string[]; correct_option: number; explanation?: string },
): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const question = input.question.trim();
  const options = input.options.map((o) => o.trim()).filter(Boolean);
  if (!question) return { ok: false, message: "Question is required." };
  if (options.length < 2) return { ok: false, message: "At least 2 options are required." };
  if (input.correct_option < 0 || input.correct_option >= options.length) {
    return { ok: false, message: "Pick the correct answer." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("quizzes").insert({
    topic_id: topicId,
    question,
    options: options.map((text, id) => ({ id, text })),
    correct_option: input.correct_option,
    explanation: input.explanation?.trim() || null,
  });
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

export async function deleteQuiz(courseId: string, quizId: string): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.from("quizzes").delete().eq("id", quizId);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

export async function updateQuiz(
  courseId: string,
  quizId: string,
  input: { question: string; options: string[]; correct_option: number; explanation?: string },
): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const question = input.question.trim();
  const options = input.options.map((o) => o.trim()).filter(Boolean);
  if (!question) return { ok: false, message: "Question is required." };
  if (options.length < 2) return { ok: false, message: "At least 2 options are required." };
  if (input.correct_option < 0 || input.correct_option >= options.length) {
    return { ok: false, message: "Pick the correct answer." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("quizzes")
    .update({
      question,
      options: options.map((text, id) => ({ id, text })),
      correct_option: input.correct_option,
      explanation: input.explanation?.trim() || null,
    })
    .eq("id", quizId);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

/* ---------- Assignments ---------- */

export async function listAssignments(topicId: string): Promise<Assignment[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("assignments")
    .select("id,topic_id,title,description,starter_code,reference_links")
    .eq("topic_id", topicId)
    .order("created_at");
  return (data ?? []) as Assignment[];
}

export async function createAssignment(
  courseId: string,
  topicId: string,
  input: { title: string; description: string; starter_code?: string; reference_links?: string },
): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const title = input.title.trim();
  const description = input.description.trim();
  if (!title || !description) {
    return { ok: false, message: "Title and problem statement are required." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("assignments").insert({
    topic_id: topicId,
    title,
    description,
    starter_code: input.starter_code?.trim() || null,
    reference_links: input.reference_links?.trim() || null,
  });
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

export async function deleteAssignment(
  courseId: string,
  assignmentId: string,
): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const supabase = await createClient();
  const { error } = await supabase.from("assignments").delete().eq("id", assignmentId);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

export async function updateAssignment(
  courseId: string,
  assignmentId: string,
  input: { title: string; description: string; starter_code?: string; reference_links?: string },
): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const title = input.title.trim();
  const description = input.description.trim();
  if (!title || !description) {
    return { ok: false, message: "Title and problem statement are required." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("assignments")
    .update({
      title,
      description,
      starter_code: input.starter_code?.trim() || null,
      reference_links: input.reference_links?.trim() || null,
    })
    .eq("id", assignmentId);
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

/* ---------- Materials (PDF notes / video lectures / links) ---------- */

export async function listMaterials(topicId: string): Promise<Material[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("materials")
    .select("id,topic_id,kind,title,url,file_path,mime,size_bytes")
    .eq("topic_id", topicId)
    .order("created_at");
  return (data ?? []) as Material[];
}

export async function createMaterial(
  courseId: string,
  topicId: string,
  input: {
    kind: MaterialKind;
    title: string;
    url: string;
    file_path?: string;
    mime?: string;
    size_bytes?: number;
  },
): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const title = input.title.trim();
  const url = input.url.trim();
  if (!title || !url) return { ok: false, message: "Title and file/link are required." };
  if (!["pdf", "video", "youtube", "link"].includes(input.kind)) {
    return { ok: false, message: "Unknown material type." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("materials").insert({
    topic_id: topicId,
    kind: input.kind,
    title,
    url,
    file_path: input.file_path ?? null,
    mime: input.mime ?? null,
    size_bytes: input.size_bytes ?? null,
  });
  if (error) return { ok: false, message: friendlyError(error.message) };
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

export async function deleteMaterial(courseId: string, materialId: string): Promise<ActionResult> {
  const denied = await requireHr();
  if (denied) return denied;
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("materials")
    .select("file_path")
    .eq("id", materialId)
    .single();
  const { error } = await supabase.from("materials").delete().eq("id", materialId);
  if (error) return { ok: false, message: friendlyError(error.message) };
  const path = (row as { file_path?: string | null } | null)?.file_path;
  if (path) {
    const { error: storageError } = await supabase.storage
      .from("course-materials")
      .remove([path]);
    if (storageError) {
      console.error(`[learnhub] storage cleanup failed: ${storageError.message}`);
    }
  }
  revalidatePath(`/admin/courses/${courseId}`);
  return { ok: true };
}

/**
 * Full course tree (chapters → topics → quizzes/assignments).
 *
 * SPEED DESIGN: batched `IN` queries — exactly 3 sequential rounds no matter
 * how big the course is (was: 1 + chapters + 2×topics waterfall).
 */
export async function getCourseTree(courseId: string): Promise<
  Array<
    Chapter & {
      topics: Array<Topic & { quizzes: Quiz[]; assignments: Assignment[]; materials: Material[] }>;
    }
  >
> {
  const supabase = await createClient();
  const { data: chapters } = await supabase
    .from("chapters")
    .select("id,course_id,title,order_index")
    .eq("course_id", courseId)
    .order("order_index");
  if (!chapters?.length) return [];

  const chapterIds = chapters.map((c) => c.id);
  const { data: topics } = await supabase
    .from("topics")
    .select("id,chapter_id,title,slug,content,order_index")
    .in("chapter_id", chapterIds)
    .order("order_index");
  const topicList = (topics ?? []) as Topic[];
  const topicIds = topicList.map((t) => t.id);

  const [quizzesRes, assignmentsRes, materialsRes] = topicIds.length
    ? await Promise.all([
        supabase
          .from("quizzes")
          .select("id,topic_id,question,options,correct_option,explanation")
          .in("topic_id", topicIds)
          .order("created_at"),
        supabase
          .from("assignments")
          .select("id,topic_id,title,description,starter_code,reference_links")
          .in("topic_id", topicIds)
          .order("created_at"),
        supabase
          .from("materials")
          .select("id,topic_id,kind,title,url,file_path,mime,size_bytes")
          .in("topic_id", topicIds)
          .order("created_at"),
      ])
    : [{ data: [] as Quiz[] }, { data: [] as Assignment[] }, { data: [] as Material[] }];

  const quizzesByTopic = new Map<string, Quiz[]>();
  for (const q of (quizzesRes.data ?? []) as Quiz[]) {
    const list = quizzesByTopic.get(q.topic_id) ?? [];
    list.push(q);
    quizzesByTopic.set(q.topic_id, list);
  }
  const assignmentsByTopic = new Map<string, Assignment[]>();
  for (const a of (assignmentsRes.data ?? []) as Assignment[]) {
    const list = assignmentsByTopic.get(a.topic_id) ?? [];
    list.push(a);
    assignmentsByTopic.set(a.topic_id, list);
  }
  const materialsByTopic = new Map<string, Material[]>();
  for (const m of (materialsRes.data ?? []) as Material[]) {
    const list = materialsByTopic.get(m.topic_id) ?? [];
    list.push(m);
    materialsByTopic.set(m.topic_id, list);
  }
  const topicsByChapter = new Map<string, Topic[]>();
  for (const t of topicList) {
    const list = topicsByChapter.get(t.chapter_id) ?? [];
    list.push(t);
    topicsByChapter.set(t.chapter_id, list);
  }

  return (chapters as Chapter[]).map((chapter) => ({
    ...chapter,
    topics: (topicsByChapter.get(chapter.id) ?? []).map((topic) => ({
      ...topic,
      quizzes: quizzesByTopic.get(topic.id) ?? [],
      assignments: assignmentsByTopic.get(topic.id) ?? [],
      materials: materialsByTopic.get(topic.id) ?? [],
    })),
  }));
}

/**
 * INSTANT shell for the View page — sirf header ke liye halka data.
 * Quizzes/assignments/materials isme NAHI aate (wo `getAdminTopicExtras`
 * se background me load hote hain), isliye first paint ~1 round me hota hai
 * aur page turant khulta hai.
 *
 * Round 1: course + topic + chapters (parallel, PK/light queries).
 * Round 2: prev/next ke liye sirf id/title wali halki sibling list.
 */
export type AdminTopicShell = {
  course: Course;
  chapter: Chapter;
  topic: Topic;
  prev: { id: string; title: string } | null;
  next: { id: string; title: string } | null;
  ci: number;
  ti: number;
};

export async function getAdminTopicShell(
  courseId: string,
  topicId: string,
): Promise<AdminTopicShell | null> {
  const supabase = await createClient();
  const [courseRes, topicRes, chaptersRes] = await Promise.all([
    supabase
      .from("courses")
      .select("id,title,slug,description,icon")
      .eq("id", courseId)
      .single(),
    supabase
      .from("topics")
      .select("id,chapter_id,title,slug,content,order_index")
      .eq("id", topicId)
      .single(),
    supabase
      .from("chapters")
      .select("id,course_id,title,order_index")
      .eq("course_id", courseId)
      .order("order_index"),
  ]);
  const course = (courseRes.data ?? null) as Course | null;
  const topicRow = (topicRes.data ?? null) as Topic | null;
  const chapters = (chaptersRes.data ?? []) as Chapter[];
  if (!course || !topicRow || chapters.length === 0) return null;

  const chapter = chapters.find((c) => c.id === topicRow.chapter_id);
  if (!chapter || chapter.course_id !== courseId) return null;

  const { data: siblings } = await supabase
    .from("topics")
    .select("id,chapter_id,title,order_index")
    .in(
      "chapter_id",
      chapters.map((c) => c.id),
    )
    .order("order_index");

  // Prev/next + numbering ke liye sirf id/title wali halki list.
  const chapterOrder = new Map(chapters.map((c, i) => [c.id, i]));
  const flat = ((siblings ?? []) as Array<Topic>).sort(
    (a, b) =>
      (chapterOrder.get(a.chapter_id) ?? 0) - (chapterOrder.get(b.chapter_id) ?? 0) ||
      a.order_index - b.order_index,
  );
  const index = flat.findIndex((t) => t.id === topicId);
  if (index < 0) return null;
  const prev = index > 0 ? flat[index - 1] : null;
  const next = index < flat.length - 1 ? flat[index + 1] : null;
  const ci = (chapterOrder.get(chapter.id) ?? 0) + 1;
  const ti = flat.filter((t) => t.chapter_id === chapter.id).findIndex((t) => t.id === topicId) + 1;

  return {
    course,
    chapter,
    topic: topicRow,
    prev: prev ? { id: prev.id, title: prev.title } : null,
    next: next ? { id: next.id, title: next.title } : null,
    ci,
    ti,
  };
}

/**
 * Heavy lists (quiz/assignment/material) — shell paint ke BAAD background
 * me load hota hai, isliye View click block nahi hota. Single parallel round.
 */
export async function getAdminTopicExtras(topicId: string): Promise<{
  quizzes: Quiz[];
  assignments: Assignment[];
  materials: Material[];
}> {
  const supabase = await createClient();
  const [quizzesRes, assignmentsRes, materialsRes] = await Promise.all([
    supabase
      .from("quizzes")
      .select("id,topic_id,question,options,correct_option,explanation")
      .eq("topic_id", topicId)
      .order("created_at"),
    supabase
      .from("assignments")
      .select("id,topic_id,title,description,starter_code,reference_links")
      .eq("topic_id", topicId)
      .order("created_at"),
    supabase
      .from("materials")
      .select("id,topic_id,kind,title,url,file_path,mime,size_bytes")
      .eq("topic_id", topicId)
      .order("created_at"),
  ]);
  return {
    quizzes: (quizzesRes.data ?? []) as Quiz[],
    assignments: (assignmentsRes.data ?? []) as Assignment[],
    materials: (materialsRes.data ?? []) as Material[],
  };
}

/**
 * FAST single-topic admin view — View button ke liye.
 * Full tree (saare topics + quizzes) ki jagah sirf 1 topic ka data,
 * saari queries ek hi round me parallel. Isliye page instant khulta hai.
 */
export type AdminTopicDetail = {
  course: Course;
  chapter: Chapter;
  topic: Topic & { quizzes: Quiz[]; assignments: Assignment[]; materials: Material[] };
  prev: { id: string; title: string } | null;
  next: { id: string; title: string } | null;
  ci: number;
  ti: number;
};

export async function getAdminTopicDetail(
  courseId: string,
  topicId: string,
): Promise<AdminTopicDetail | null> {
  const supabase = await createClient();
  const [courseRes, topicRes, chaptersRes] = await Promise.all([
    supabase
      .from("courses")
      .select("id,title,slug,description,icon")
      .eq("id", courseId)
      .single(),
    supabase
      .from("topics")
      .select("id,chapter_id,title,slug,content,order_index")
      .eq("id", topicId)
      .single(),
    supabase
      .from("chapters")
      .select("id,course_id,title,order_index")
      .eq("course_id", courseId)
      .order("order_index"),
  ]);
  const course = (courseRes.data ?? null) as Course | null;
  const topicRow = (topicRes.data ?? null) as Topic | null;
  const chapters = (chaptersRes.data ?? []) as Chapter[];
  if (!course || !topicRow || chapters.length === 0) return null;

  const chapter = chapters.find((c) => c.id === topicRow.chapter_id);
  if (!chapter || chapter.course_id !== courseId) return null;

  const [quizzesRes, assignmentsRes, materialsRes, siblingsRes] = await Promise.all([
    supabase
      .from("quizzes")
      .select("id,topic_id,question,options,correct_option,explanation")
      .eq("topic_id", topicId)
      .order("created_at"),
    supabase
      .from("assignments")
      .select("id,topic_id,title,description,starter_code,reference_links")
      .eq("topic_id", topicId)
      .order("created_at"),
    supabase
      .from("materials")
      .select("id,topic_id,kind,title,url,file_path,mime,size_bytes")
      .eq("topic_id", topicId)
      .order("created_at"),
    supabase
      .from("topics")
      .select("id,chapter_id,title,order_index")
      .in(
        "chapter_id",
        chapters.map((c) => c.id),
      )
      .order("order_index"),
  ]);

  // Prev/next + numbering ke liye sirf id/title wali halki list.
  const chapterOrder = new Map(chapters.map((c, i) => [c.id, i]));
  const flat = ((siblingsRes.data ?? []) as Array<Topic>).sort(
    (a, b) =>
      (chapterOrder.get(a.chapter_id) ?? 0) - (chapterOrder.get(b.chapter_id) ?? 0) ||
      a.order_index - b.order_index,
  );
  const index = flat.findIndex((t) => t.id === topicId);
  if (index < 0) return null;
  const prev = index > 0 ? flat[index - 1] : null;
  const next = index < flat.length - 1 ? flat[index + 1] : null;
  const ci = (chapterOrder.get(chapter.id) ?? 0) + 1;
  const ti = flat.filter((t) => t.chapter_id === chapter.id).findIndex((t) => t.id === topicId) + 1;

  return {
    course,
    chapter,
    topic: {
      ...topicRow,
      quizzes: ((quizzesRes.data ?? []) as Quiz[]),
      assignments: ((assignmentsRes.data ?? []) as Assignment[]),
      materials: ((materialsRes.data ?? []) as Material[]),
    },
    prev: prev ? { id: prev.id, title: prev.title } : null,
    next: next ? { id: next.id, title: next.title } : null,
    ci,
    ti,
  };
}

export async function getCourseBySlug(slug: string): Promise<Course | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("courses")
    .select("id,title,slug,description,icon")
    .eq("slug", slug)
    .single();
  return (data ?? null) as Course | null;
}

/** Full course tree resolved by slug (intern learning room). */
export async function getCourseTreeBySlug(
  slug: string,
): Promise<{ course: Course; tree: Awaited<ReturnType<typeof getCourseTree>> } | null> {
  const course = await getCourseBySlug(slug);
  if (!course) return null;
  const tree = await getCourseTree(course.id);
  return { course, tree };
}

/**
 * LIGHT course outline for the intern course browser — sirf chapters +
 * topic titles (koi quizzes/assignments/materials nahi). Isliye course
 * page ab full-tree fetch ke bajaye 2 halki queries me instant khulta hai.
 */
export type CourseOutline = Array<
  Chapter & {
    topics: Array<Pick<Topic, "id" | "chapter_id" | "title" | "slug" | "order_index">>;
  }
>;

export async function getCourseOutlineBySlug(
  slug: string,
): Promise<{ course: Course; outline: CourseOutline } | null> {
  const supabase = await createClient();
  const { data: course } = await supabase
    .from("courses")
    .select("id,title,slug,description,icon")
    .eq("slug", slug)
    .single();
  if (!course) return null;

  const { data: chapters } = await supabase
    .from("chapters")
    .select("id,course_id,title,order_index")
    .eq("course_id", (course as Course).id)
    .order("order_index");
  if (!chapters?.length) return { course: course as Course, outline: [] };

  const { data: topics } = await supabase
    .from("topics")
    .select("id,chapter_id,title,slug,order_index")
    .in(
      "chapter_id",
      chapters.map((c) => c.id),
    )
    .order("order_index");
  const topicList = (topics ?? []) as Array<
    Pick<Topic, "id" | "chapter_id" | "title" | "slug" | "order_index">
  >;

  const byChapter = new Map<string, typeof topicList>();
  for (const t of topicList) {
    const list = byChapter.get(t.chapter_id) ?? [];
    list.push(t);
    byChapter.set(t.chapter_id, list);
  }

  const outline = (chapters as Chapter[]).map((chapter) => ({
    ...chapter,
    topics: byChapter.get(chapter.id) ?? [],
  }));
  return { course: course as Course, outline };
}

/**
 * FAST intern single-topic page — View / Next / Previous ke liye.
 * Full course tree (saare topics + quizzes + assignments + materials) ki
 * jagah sirf is topic ka data + prev/next ke liye halke titles. 3 chhote
 * sequential rounds, har ek parallel — isliye navigation instant hota hai.
 */
export type InternTopicDetail = {
  course: Course;
  chapter: Chapter;
  topic: Topic & { quizzes: Quiz[]; assignments: Assignment[]; materials: Material[] };
  prev: { id: string; title: string } | null;
  next: { id: string; title: string } | null;
  ci: number;
  ti: number;
};

export async function getInternTopicDetail(
  courseSlug: string,
  topicId: string,
): Promise<InternTopicDetail | null> {
  const supabase = await createClient();
  const { data: courseRes } = await supabase
    .from("courses")
    .select("id,title,slug,description,icon")
    .eq("slug", courseSlug)
    .single();
  const course = (courseRes ?? null) as Course | null;
  if (!course) return null;

  const [chaptersRes, topicRes, quizzesRes, assignmentsRes, materialsRes] = await Promise.all([
    supabase
      .from("chapters")
      .select("id,course_id,title,order_index")
      .eq("course_id", course.id)
      .order("order_index"),
    supabase
      .from("topics")
      .select("id,chapter_id,title,slug,content,order_index")
      .eq("id", topicId)
      .single(),
    supabase
      .from("quizzes")
      .select("id,topic_id,question,options,correct_option,explanation")
      .eq("topic_id", topicId)
      .order("created_at"),
    supabase
      .from("assignments")
      .select("id,topic_id,title,description,starter_code,reference_links")
      .eq("topic_id", topicId)
      .order("created_at"),
    supabase
      .from("materials")
      .select("id,topic_id,kind,title,url,file_path,mime,size_bytes")
      .eq("topic_id", topicId)
      .order("created_at"),
  ]);

  const chapters = (chaptersRes.data ?? []) as Chapter[];
  const topicRow = (topicRes.data ?? null) as Topic | null;
  if (!topicRow || chapters.length === 0) return null;

  const chapter = chapters.find((c) => c.id === topicRow.chapter_id);
  if (!chapter || chapter.course_id !== course.id) return null;

  // Prev/next + numbering ke liye sirf id/title wali halki sibling list.
  const { data: siblings } = await supabase
    .from("topics")
    .select("id,chapter_id,title,order_index")
    .in(
      "chapter_id",
      chapters.map((c) => c.id),
    )
    .order("order_index");

  const chapterOrder = new Map(chapters.map((c, i) => [c.id, i]));
  const flat = ((siblings ?? []) as Array<Topic>).sort(
    (a, b) =>
      (chapterOrder.get(a.chapter_id) ?? 0) - (chapterOrder.get(b.chapter_id) ?? 0) ||
      a.order_index - b.order_index,
  );
  const index = flat.findIndex((t) => t.id === topicId);
  if (index < 0) return null;
  const prev = index > 0 ? flat[index - 1] : null;
  const next = index < flat.length - 1 ? flat[index + 1] : null;
  const ci = (chapterOrder.get(chapter.id) ?? 0) + 1;
  const ti = flat.filter((t) => t.chapter_id === chapter.id).findIndex((t) => t.id === topicId) + 1;

  return {
    course,
    chapter,
    topic: {
      ...topicRow,
      quizzes: (quizzesRes.data ?? []) as Quiz[],
      assignments: (assignmentsRes.data ?? []) as Assignment[],
      materials: (materialsRes.data ?? []) as Material[],
    },
    prev: prev ? { id: prev.id, title: prev.title } : null,
    next: next ? { id: next.id, title: next.title } : null,
    ci,
    ti,
  };
}

/** CRM overview counts for the HR dashboard (single round of count queries). */
export async function getAdminStats(): Promise<{
  courses: number;
  chapters: number;
  topics: number;
  quizzes: number;
  assignments: number;
  materials: number;
}> {
  const supabase = await createClient();
  const tables = ["courses", "chapters", "topics", "quizzes", "assignments", "materials"] as const;
  const results = await Promise.all(
    tables.map((table) =>
      supabase.from(table).select("id", { count: "exact", head: true }),
    ),
  );
  const [courses, chapters, topics, quizzes, assignments, materials] = results.map(
    (r) => r.count ?? 0,
  );
  return { courses, chapters, topics, quizzes, assignments, materials };
}

function friendlyError(message: string): string {
  // Server log me asli wajah (dev terminal me dikhega, user ko safe text).
  console.error(`[learnhub] database write failed: ${message}`);
  if (/duplicate key|unique/i.test(message)) return "This slug already exists. Use a different title or slug.";
  if (/row-level security|policy/i.test(message)) {
    return "Database blocked this write. Run lib/supabase/rls_patch.sql in Supabase SQL Editor, then sign out and sign in again.";
  }
  if (/relation .* does not exist|Could not find the table/i.test(message)) {
    return "Table missing in this Supabase project. Run lib/supabase/schema.sql in SQL Editor (same project as .env.local).";
  }
  return "Something went wrong saving. Please try again.";
}
