"use server";

import { revalidatePath } from "next/cache";

import { awardXp } from "./gamification";
import { isHr } from "./roles";
import { createClient, getServerUser } from "./server";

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
 * INSTANT shell for the View page — light data for just the header.
 * Quizzes/assignments/materials are NOT included here (they load in the
 * background via `getAdminTopicExtras`), so the first paint happens in
 * ~1 round and the page opens instantly.
 *
 * Round 1: course + topic + chapters (parallel, PK/light queries).
 * Round 2: light sibling list with only id/title for prev/next.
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

  // Light list with only id/title, for prev/next navigation.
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
 * Heavy lists (quiz/assignment/material) — load in the background AFTER the
 * shell paint, so clicking View never blocks. Single parallel round.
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
 * FAST course room load — outline + progress in 3 parallel rounds total.
 * (Was: outline's 3 sequential rounds, then progress's 4 more = ~5s wait
 * after the launch veil. Now the page lands right as the veil finishes.)
 *
 * Round 1: course-by-slug + current user (parallel).
 * Round 2: chapters + ALL of the user's progress rows (parallel).
 * Round 3: light topic list for those chapters (single query).
 * Progress is computed by intersecting — no extra chapter/topic refetch.
 */
export async function getCourseRoomBySlug(
  slug: string,
): Promise<{ course: Course; outline: CourseOutline; progress: TopicProgressState } | null> {
  const empty: TopicProgressState = { completedIds: [], done: 0, total: 0, pct: 0 };
  const supabase = await createClient();
  const [courseRes, me] = await Promise.all([
    supabase
      .from("courses")
      .select("id,title,slug,description,icon")
      .eq("slug", slug)
      .single(),
    getServerUser(),
  ]);
  const course = (courseRes.data ?? null) as Course | null;
  if (!course) return null;

  const [chaptersRes, progressRes] = await Promise.all([
    supabase
      .from("chapters")
      .select("id,course_id,title,order_index")
      .eq("course_id", course.id)
      .order("order_index"),
    me
      ? supabase.from("topic_progress").select("topic_id").eq("user_id", me.id)
      : Promise.resolve({ data: [] as Array<{ topic_id: string }> }),
  ]);
  const chapters = (chaptersRes.data ?? []) as Chapter[];
  if (chapters.length === 0) return { course, outline: [], progress: empty };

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
  const outline = chapters.map((chapter) => ({
    ...chapter,
    topics: byChapter.get(chapter.id) ?? [],
  }));

  // Progress: intersect my rows with this course's topic ids only.
  const inCourse = new Set(topicList.map((t) => t.id));
  const completedIds = ((progressRes.data ?? []) as Array<{ topic_id: string }>)
    .map((r) => r.topic_id)
    .filter((id) => inCourse.has(id));
  const total = topicList.length;
  const done = completedIds.length;
  const progress: TopicProgressState =
    total === 0
      ? empty
      : { completedIds, done, total, pct: Math.round((done / total) * 100) };

  return { course, outline, progress };
}

/**
 * FAST single-topic admin view — for the View button.
 * Only 1 topic's data instead of the full tree (all topics + quizzes),
 * all queries parallel in a single round. Page opens instantly.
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

  // Light list with only id/title, for prev/next navigation.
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
 * LIGHT course outline for the intern course browser — only chapters +
 * topic titles (no quizzes/assignments/materials). So the course page opens
 * instantly with 2 light queries instead of the full-tree fetch.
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
 * FAST intern single-topic page — for View / Next / Previous.
 * Only this topic's data + light title pairs for prev/next, instead of the
 * full course tree (all topics + quizzes + assignments + materials). 3 small
 * sequential rounds, each parallel — so navigation is instant.
 */
/**
 * LIGHT admin workspace outline — course + chapters + topic titles only.
 * The workspace accordion just lists titles (the topic View page loads its
 * own data via `getAdminTopicDetail`), so skip the full tree's heavy
 * payload (every topic's content + all quizzes/assignments/materials).
 * 2 rounds — Open lands instantly like the intern side.
 */
export async function getAdminCourseOutline(
  courseId: string,
): Promise<{ course: Course; outline: CourseOutline } | null> {
  const supabase = await createClient();
  const [courseRes, chaptersRes] = await Promise.all([
    supabase
      .from("courses")
      .select("id,title,slug,description,icon")
      .eq("id", courseId)
      .single(),
    supabase
      .from("chapters")
      .select("id,course_id,title,order_index")
      .eq("course_id", courseId)
      .order("order_index"),
  ]);
  const course = (courseRes.data ?? null) as Course | null;
  if (!course) return null;
  const chapters = (chaptersRes.data ?? []) as Chapter[];
  if (chapters.length === 0) return { course, outline: [] };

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
  const outline = chapters.map((chapter) => ({
    ...chapter,
    topics: byChapter.get(chapter.id) ?? [],
  }));
  return { course, outline };
}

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

  // Light sibling list with only id/title, for prev/next navigation.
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
  // Real reason goes to the server log (visible in the dev terminal); the user gets safe text.
  console.error(`[learnhub] database write failed: ${message}`);
  if (/duplicate key|unique/i.test(message)) return "This slug already exists. Use a different title or slug.";
  if (/row-level security|policy/i.test(message)) {
    return "Database blocked this write. Run lib/supabase/rls_patch.sql in Supabase SQL Editor, then sign out and sign in again.";
  }
  if (/relation .* does not exist|Could not find the table/i.test(message)) {
    return "Table missing in this Supabase project. Run lib/supabase/schema.sql and lib/supabase/learning_flow.sql in SQL Editor (same project as .env.local).";
  }
  return "Something went wrong saving. Please try again.";
}

/* ================= Learning flow: progress, quizzes, submissions ================= */

async function getCourseTopicIds(
  supabase: Awaited<ReturnType<typeof createClient>>,
  courseId: string,
): Promise<string[]> {
  const { data: chapters } = await supabase
    .from("chapters")
    .select("id")
    .eq("course_id", courseId);
  const chapterIds = (chapters ?? []).map((c) => (c as { id: string }).id);
  if (chapterIds.length === 0) return [];
  const { data: topics } = await supabase
    .from("topics")
    .select("id")
    .in("chapter_id", chapterIds);
  return (topics ?? []).map((t) => (t as { id: string }).id);
}

export type TopicProgressState = {
  completedIds: string[];
  done: number;
  total: number;
  pct: number;
};

/** Own completed topics + course % (drives ticks, bars, JourneyBar via enrollments). */
export async function getTopicProgress(courseId: string): Promise<TopicProgressState> {
  const empty = { completedIds: [], done: 0, total: 0, pct: 0 };
  const me = await getServerUser();
  if (!me) return empty;
  const supabase = await createClient();
  const topicIds = await getCourseTopicIds(supabase, courseId);
  if (topicIds.length === 0) return empty;
  const { data } = await supabase
    .from("topic_progress")
    .select("topic_id")
    .eq("user_id", me.id)
    .in("topic_id", topicIds);
  const completedIds = (data ?? []).map((r) => (r as { topic_id: string }).topic_id);
  const done = completedIds.length;
  return { completedIds, done, total: topicIds.length, pct: Math.round((done / topicIds.length) * 100) };
}

/** Recompute enrollments.progress/completed from topic_progress (profile JourneyBar reads this). */
async function syncEnrollmentProgress(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  courseId: string,
): Promise<void> {
  const topicIds = await getCourseTopicIds(supabase, courseId);
  if (topicIds.length === 0) return;
  const { count } = await supabase
    .from("topic_progress")
    .select("topic_id", { count: "exact", head: true })
    .eq("user_id", userId)
    .in("topic_id", topicIds);
  const done = count ?? 0;
  const pct = Math.round((done / topicIds.length) * 100);
  const finished = pct >= 100;
  await supabase
    .from("enrollments")
    .update({
      progress: pct,
      completed: finished,
      completed_at: finished ? new Date().toISOString() : null,
    })
    .eq("user_id", userId)
    .eq("course_id", courseId);
}

/** Intern marks one topic done → progress fills everywhere. */
export async function markTopicDone(
  topicId: string,
  courseId: string,
  courseSlug: string,
): Promise<ActionResult> {
  const me = await getServerUser();
  if (!me) return { ok: false, message: "Sign in first." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("topic_progress")
    .upsert({ user_id: me.id, topic_id: topicId }, { onConflict: "user_id,topic_id" });
  if (error) return { ok: false, message: friendlyError(error.message) };
  await syncEnrollmentProgress(supabase, me.id, courseId);
  // XP is silent: a failed award never blocks the completion.
  await awardXp(me.id, "topic_complete", topicId);
  revalidatePath(`/courses/${courseSlug}`);
  revalidatePath(`/courses/${courseSlug}/topics/${topicId}`);
  revalidatePath("/profile");
  return { ok: true };
}

/** Intern unmarks a topic (progress drops back). */
export async function unmarkTopicDone(
  topicId: string,
  courseId: string,
  courseSlug: string,
): Promise<ActionResult> {
  const me = await getServerUser();
  if (!me) return { ok: false, message: "Sign in first." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("topic_progress")
    .delete()
    .eq("user_id", me.id)
    .eq("topic_id", topicId);
  if (error) return { ok: false, message: friendlyError(error.message) };
  await syncEnrollmentProgress(supabase, me.id, courseId);
  revalidatePath(`/courses/${courseSlug}`);
  revalidatePath(`/courses/${courseSlug}/topics/${topicId}`);
  revalidatePath("/profile");
  return { ok: true };
}

export type QuizLock = { selected: number; correct: boolean };

/** Own submitted quiz attempts for a topic (locked answers, no retry). */
export async function getQuizLocks(topicId: string): Promise<Record<string, QuizLock>> {
  const me = await getServerUser();
  if (!me) return {};
  const supabase = await createClient();
  const { data } = await supabase
    .from("quiz_attempts")
    .select("quiz_id,selected_option,is_correct")
    .eq("user_id", me.id)
    .eq("topic_id", topicId);
  const locks: Record<string, QuizLock> = {};
  for (const r of (data ?? []) as Array<{ quiz_id: string; selected_option: number; is_correct: boolean }>) {
    locks[r.quiz_id] = { selected: r.selected_option, correct: r.is_correct };
  }
  return locks;
}

export type QuizSubmitResult =
  | { ok: true; correct: boolean }
  | { ok: false; message: string; correct?: boolean };

/**
 * Single-attempt quiz submit. Correctness is checked server-side from the
 * quizzes table (client value is never trusted). UNIQUE(user_id, quiz_id)
 * + no-update RLS = answer can't change, no second try.
 */
export async function submitQuizAttempt(
  quizId: string,
  topicId: string,
  courseSlug: string,
  selected: number,
): Promise<QuizSubmitResult> {
  const me = await getServerUser();
  if (!me) return { ok: false, message: "Sign in first." };
  const supabase = await createClient();
  const { data: quiz } = await supabase
    .from("quizzes")
    .select("id,correct_option,topic_id")
    .eq("id", quizId)
    .single();
  const row = (quiz ?? null) as { id: string; correct_option: number; topic_id: string } | null;
  if (!row || row.topic_id !== topicId) return { ok: false, message: "Quiz not found." };
  const correct = selected === row.correct_option;
  const { error } = await supabase.from("quiz_attempts").insert({
    user_id: me.id,
    quiz_id: quizId,
    topic_id: topicId,
    selected_option: selected,
    is_correct: correct,
  });
  if (error) {
    if (/duplicate key|unique/i.test(error.message)) {
      return { ok: false, message: "Already submitted — one attempt only.", correct };
    }
    return { ok: false, message: friendlyError(error.message) };
  }
  // Correct on the single attempt earns quiz XP (silent, never blocks).
  if (correct) await awardXp(me.id, "quiz_correct", quizId);
  revalidatePath(`/courses/${courseSlug}/topics/${topicId}`);
  return { ok: true, correct };
}

export type Submission = {
  id: string;
  assignment_id: string;
  file_name: string | null;
  file_path: string | null;
  repo_url: string | null;
  status: "submitted" | "reviewed" | "needs_changes";
  feedback: string | null;
  submitted_at: string;
};

/** Own assignment submissions (repo links) for a topic's assignments. */
export async function getMySubmissions(topicId: string): Promise<Submission[]> {
  const me = await getServerUser();
  if (!me) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("assignment_submissions")
    .select("id,assignment_id,file_name,file_path,repo_url,status,feedback,submitted_at")
    .eq("user_id", me.id)
    .eq("topic_id", topicId);
  return (data ?? []) as Submission[];
}

export type MySubmissionRow = {
  id: string;
  file_name: string | null;
  repo_url: string | null;
  status: "submitted" | "reviewed" | "needs_changes";
  feedback: string | null;
  submitted_at: string;
  assignment_title: string;
  topic_id: string;
  topic_title: string;
  course_title: string;
  course_slug: string;
};

/**
 * Intern's own submissions across ALL courses — powers the My Submissions
 * page: status pills + HR feedback in one place (no topic-hopping).
 */
export async function listMyAllSubmissions(): Promise<MySubmissionRow[]> {
  const me = await getServerUser();
  if (!me) return [];
  const supabase = await createClient();
  const { data: subs } = await supabase
    .from("assignment_submissions")
    .select("id,assignment_id,file_name,repo_url,status,feedback,submitted_at")
    .eq("user_id", me.id)
    .order("submitted_at", { ascending: false });
  const subList = (subs ?? []) as Array<{
    id: string;
    assignment_id: string;
    file_name: string | null;
    repo_url: string | null;
    status: "submitted" | "reviewed" | "needs_changes";
    feedback: string | null;
    submitted_at: string;
  }>;
  if (subList.length === 0) return [];

  const { data: assignments } = await supabase
    .from("assignments")
    .select("id,title,topic_id")
    .in(
      "id",
      [...new Set(subList.map((s) => s.assignment_id))],
    );
  const assignmentList = (assignments ?? []) as Array<{ id: string; title: string; topic_id: string }>;
  const assignmentById = new Map(assignmentList.map((a) => [a.id, a]));
  if (assignmentList.length === 0) return [];

  const { data: topics } = await supabase
    .from("topics")
    .select("id,title,chapter_id")
    .in(
      "id",
      [...new Set(assignmentList.map((a) => a.topic_id))],
    );
  const topicList = (topics ?? []) as Array<{ id: string; title: string; chapter_id: string }>;
  const topicById = new Map(topicList.map((t) => [t.id, t]));
  if (topicList.length === 0) return [];

  const { data: chapters } = await supabase
    .from("chapters")
    .select("id,course_id")
    .in(
      "id",
      [...new Set(topicList.map((t) => t.chapter_id))],
    );
  const chapterList = (chapters ?? []) as Array<{ id: string; course_id: string }>;
  const chapterToCourse = new Map(chapterList.map((c) => [c.id, c.course_id]));

  const { data: courses } = await supabase
    .from("courses")
    .select("id,title,slug")
    .in(
      "id",
      [...new Set(chapterList.map((c) => c.course_id))],
    );
  const courseById = new Map(
    ((courses ?? []) as Array<{ id: string; title: string; slug: string }>).map((c) => [c.id, c]),
  );

  return subList.map((s) => {
    const a = assignmentById.get(s.assignment_id);
    const t = a ? topicById.get(a.topic_id) : undefined;
    const courseId = t ? chapterToCourse.get(t.chapter_id) : undefined;
    const course = courseId ? courseById.get(courseId) : undefined;
    return {
      id: s.id,
      file_name: s.file_name,
      repo_url: s.repo_url,
      status: s.status,
      feedback: s.feedback,
      submitted_at: s.submitted_at,
      assignment_title: a?.title ?? "Assignment",
      topic_id: a?.topic_id ?? "",
      topic_title: t?.title ?? "",
      course_title: course?.title ?? "",
      course_slug: course?.slug ?? "",
    };
  });
}

const ASSIGNMENT_BUCKET = "assignment-pdfs";

/**
 * Intern submits a completed assignment as a GitHub repo link.
 * Resubmit replaces the link until HR reviews it. No file uploads —
 * keeps storage empty and pages light.
 */
export async function submitAssignmentRepo(
  assignmentId: string,
  topicId: string,
  courseSlug: string,
  url: string,
): Promise<ActionResult> {
  const me = await getServerUser();
  if (!me) return { ok: false, message: "Sign in first." };
  const cleaned = url.trim().slice(0, 500);
  if (!cleaned) return { ok: false, message: "Paste your GitHub repo link." };
  if (!/^https:\/\/github\.com\/[^/\s]+\/[^/\s]+/.test(cleaned)) {
    return { ok: false, message: "That doesn't look like a GitHub repo link (https://github.com/user/repo)." };
  }

  const supabase = await createClient();
  const { data: assignment } = await supabase
    .from("assignments")
    .select("id,topic_id")
    .eq("id", assignmentId)
    .single();
  const aRow = (assignment ?? null) as { id: string; topic_id: string } | null;
  if (!aRow || aRow.topic_id !== topicId) return { ok: false, message: "Assignment not found." };

  const { data: existing } = await supabase
    .from("assignment_submissions")
    .select("id,file_path")
    .eq("user_id", me.id)
    .eq("assignment_id", assignmentId)
    .maybeSingle();
  const prev = (existing ?? null) as { id: string; file_path: string | null } | null;

  const row = {
    user_id: me.id,
    assignment_id: assignmentId,
    topic_id: topicId,
    repo_url: cleaned,
    file_path: null,
    file_name: null,
    status: "submitted",
    feedback: null,
    submitted_at: new Date().toISOString(),
    reviewed_at: null,
    reviewed_by: null,
  };
  const { error: dbError } = prev
    ? await supabase.from("assignment_submissions").update(row).eq("id", prev.id)
    : await supabase.from("assignment_submissions").insert(row);
  if (dbError) return { ok: false, message: friendlyError(dbError.message) };
  if (prev?.file_path) {
    // Legacy PDF replaced by a repo link — remove the orphan file.
    await supabase.storage.from(ASSIGNMENT_BUCKET).remove([prev.file_path]);
  }
  // Submitting earns XP once per assignment (re-submits are dup-guarded).
  await awardXp(me.id, "assignment_submit", assignmentId);
  revalidatePath(`/courses/${courseSlug}/topics/${topicId}`);
  revalidatePath("/admin/submissions");
  return { ok: true };
}

/** Short-lived private download link for a legacy submission PDF (owner or HR). */
export async function getSubmissionFileUrl(
  submissionId: string,
): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const me = await getServerUser();
  if (!me) return { ok: false, message: "Sign in first." };
  const supabase = await createClient();
  const { data } = await supabase
    .from("assignment_submissions")
    .select("id,user_id,file_path,repo_url")
    .eq("id", submissionId)
    .single();
  const sub = (data ?? null) as { id: string; user_id: string; file_path: string | null; repo_url: string | null } | null;
  if (!sub) return { ok: false, message: "Submission not found." };
  if (sub.user_id !== me.id && !(await isHr())) {
    return { ok: false, message: "Not allowed." };
  }
  if (!sub.file_path) {
    // Repo-link submission — open the link directly, no file to sign.
    if (sub.repo_url) return { ok: true, url: sub.repo_url };
    return { ok: false, message: "No file attached." };
  }
  const { data: signed, error } = await supabase.storage
    .from(ASSIGNMENT_BUCKET)
    .createSignedUrl(sub.file_path, 3600);
  if (error || !signed) return { ok: false, message: friendlyError(error?.message ?? "No URL") };
  return { ok: true, url: signed.signedUrl };
}

export type SubmissionReviewRow = {
  id: string;
  assignment_id: string;
  assignment_title: string;
  topic_title: string;
  course_title: string;
  course_slug: string;
  user_id: string;
  intern_name: string;
  intern_email: string;
  file_name: string | null;
  repo_url: string | null;
  status: "submitted" | "reviewed" | "needs_changes";
  feedback: string | null;
  submitted_at: string;
};

/** HR inbox: every intern's assignment submissions, filterable by course + status. */
export async function listAssignmentSubmissions(
  courseId?: string,
  status?: string,
): Promise<SubmissionReviewRow[]> {
  if (!(await isHr())) return [];
  const supabase = await createClient();

  const { data: chapters } = await supabase.from("chapters").select("id,course_id");
  const chapterList = (chapters ?? []) as Array<{ id: string; course_id: string }>;
  const wantedChapterIds = courseId
    ? chapterList.filter((c) => c.course_id === courseId).map((c) => c.id)
    : chapterList.map((c) => c.id);
  if (wantedChapterIds.length === 0) return [];

  const { data: topics } = await supabase
    .from("topics")
    .select("id,title,chapter_id")
    .in("chapter_id", wantedChapterIds);
  const topicList = (topics ?? []) as Array<{ id: string; title: string; chapter_id: string }>;
  if (topicList.length === 0) return [];

  const { data: assignments } = await supabase
    .from("assignments")
    .select("id,title,topic_id")
    .in(
      "topic_id",
      topicList.map((t) => t.id),
    );
  const assignmentList = (assignments ?? []) as Array<{ id: string; title: string; topic_id: string }>;
  if (assignmentList.length === 0) return [];
  const assignmentById = new Map(assignmentList.map((a) => [a.id, a]));
  const topicById = new Map(topicList.map((t) => [t.id, t]));

  const { data: courses } = await supabase.from("courses").select("id,title,slug");
  const courseById = new Map(
    ((courses ?? []) as Array<{ id: string; title: string; slug: string }>).map((c) => [c.id, c]),
  );
  const chapterToCourse = new Map(chapterList.map((c) => [c.id, c.course_id]));

  let query = supabase
    .from("assignment_submissions")
    .select("id,user_id,assignment_id,file_name,repo_url,status,feedback,submitted_at")
    .in(
      "assignment_id",
      assignmentList.map((a) => a.id),
    )
    .order("submitted_at", { ascending: false });
  if (status) query = query.eq("status", status);
  const { data: subs } = await query;
  const subList = (subs ?? []) as Array<{
    id: string;
    user_id: string;
    assignment_id: string;
    file_name: string | null;
    repo_url: string | null;
    status: "submitted" | "reviewed" | "needs_changes";
    feedback: string | null;
    submitted_at: string;
  }>;
  if (subList.length === 0) return [];

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id,full_name,email")
    .in(
      "id",
      [...new Set(subList.map((s) => s.user_id))],
    );
  const profileById = new Map(
    ((profiles ?? []) as Array<{ id: string; full_name: string | null; email: string | null }>).map((p) => [p.id, p]),
  );

  return subList.map((s) => {
    const a = assignmentById.get(s.assignment_id);
    const t = a ? topicById.get(a.topic_id) : undefined;
    const courseIdOf = t ? chapterToCourse.get(t.chapter_id) : undefined;
    const course = courseIdOf ? courseById.get(courseIdOf) : undefined;
    const p = profileById.get(s.user_id);
    return {
      id: s.id,
      assignment_id: s.assignment_id,
      assignment_title: a?.title ?? "Assignment",
      topic_title: t?.title ?? "",
      course_title: course?.title ?? "",
      course_slug: course?.slug ?? "",
      user_id: s.user_id,
      intern_name: p?.full_name ?? p?.email ?? "Intern",
      intern_email: p?.email ?? "",
      file_name: s.file_name,
      repo_url: s.repo_url,
      status: s.status,
      feedback: s.feedback,
      submitted_at: s.submitted_at,
    };
  });
}

/** HR reviews a submission: approve (reviewed) or ask for changes + feedback. */
export async function reviewSubmission(
  id: string,
  status: "reviewed" | "needs_changes",
  feedback: string,
): Promise<ActionResult> {
  if (!(await isHr())) return { ok: false, message: "Only HR admins can do this." };
  const me = await getServerUser();
  const supabase = await createClient();
  const { data: target } = await supabase
    .from("assignment_submissions")
    .select("user_id")
    .eq("id", id)
    .maybeSingle();
  const { error } = await supabase
    .from("assignment_submissions")
    .update({
      status,
      feedback: feedback.trim() === "" ? null : feedback.trim(),
      reviewed_at: new Date().toISOString(),
      reviewed_by: me?.id ?? null,
    })
    .eq("id", id);
  if (error) return { ok: false, message: friendlyError(error.message) };
  // Approving earns the intern a bonus (once per submission, silent).
  const internId = (target as { user_id?: string } | null)?.user_id;
  if (status === "reviewed" && internId) await awardXp(internId, "approval_bonus", id);
  revalidatePath("/admin/submissions");
  revalidatePath("/admin/dashboard");
  return { ok: true };
}

/* ---------- HR ops dashboard aggregates (fail-soft: [] / zeros) ---------- */

export type OpsSubmission = {
  id: string;
  user_id: string;
  intern_name: string;
  assignment_title: string;
  status: "submitted" | "reviewed" | "needs_changes";
  submitted_at: string;
};

/** Recent submissions + pending-review count for the HR ops board. */
export async function getSubmissionQueue(limit = 6): Promise<{ recent: OpsSubmission[]; pending: number }> {
  if (!(await isHr())) return { recent: [], pending: 0 };
  const supabase = await createClient();
  const n = Math.max(1, Math.min(20, Math.floor(limit) || 6));
  const [{ data: subs }, { count }] = await Promise.all([
    supabase
      .from("assignment_submissions")
      .select("id,user_id,assignment_id,status,submitted_at")
      .order("submitted_at", { ascending: false })
      .limit(n),
    supabase
      .from("assignment_submissions")
      .select("id", { count: "exact", head: true })
      .eq("status", "submitted"),
  ]);
  const rows = (subs ?? []) as Array<{
    id: string;
    user_id: string;
    assignment_id: string;
    status: OpsSubmission["status"];
    submitted_at: string;
  }>;
  const userIds = [...new Set(rows.map((s) => s.user_id))];
  const assignmentIds = [...new Set(rows.map((s) => s.assignment_id))];
  const [profilesRes, assignmentsRes] = await Promise.all([
    userIds.length > 0
      ? supabase.from("profiles").select("id,full_name,email").in("id", userIds)
      : Promise.resolve({ data: [] as Array<{ id: string; full_name: string | null; email: string }> }),
    assignmentIds.length > 0
      ? supabase.from("assignments").select("id,title").in("id", assignmentIds)
      : Promise.resolve({ data: [] as Array<{ id: string; title: string }> }),
  ]);
  const names = new Map(
    ((profilesRes.data ?? []) as Array<{ id: string; full_name: string | null; email: string }>).map(
      (p) => [p.id, p.full_name?.trim() || p.email.split("@")[0]],
    ),
  );
  const titles = new Map(
    ((assignmentsRes.data ?? []) as Array<{ id: string; title: string }>).map((a) => [a.id, a.title]),
  );
  return {
    recent: rows.map((s) => ({
      id: s.id,
      user_id: s.user_id,
      intern_name: names.get(s.user_id) ?? "Intern",
      assignment_title: titles.get(s.assignment_id) ?? "Assignment",
      status: s.status,
      submitted_at: s.submitted_at,
    })),
    pending: count ?? 0,
  };
}

export type TodayLearning = { learners: number; topicsDone: number; quizzesDone: number };

/** Who learned today: distinct interns behind today's completions + attempts. */
export async function getTodayLearning(): Promise<TodayLearning> {
  if (!(await isHr())) return { learners: 0, topicsDone: 0, quizzesDone: 0 };
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const iso = start.toISOString();
  const supabase = await createClient();
  const [{ data: topics }, { data: attempts }] = await Promise.all([
    supabase.from("topic_progress").select("user_id").gte("completed_at", iso).limit(2000),
    supabase.from("quiz_attempts").select("user_id").gte("attempted_at", iso).limit(2000),
  ]);
  const users = new Set<string>();
  for (const r of ((topics ?? []) as Array<{ user_id: string }>)) users.add(r.user_id);
  for (const r of ((attempts ?? []) as Array<{ user_id: string }>)) users.add(r.user_id);
  return {
    learners: users.size,
    topicsDone: (topics ?? []).length,
    quizzesDone: (attempts ?? []).length,
  };
}

export type TrackSlice = {
  id: string;
  title: string;
  icon: string | null;
  enrolled: number;
  avgProgress: number;
  completed: number;
};

/** Per-course enrollment + progress averages for the cohort track view. */
export async function getTrackDistribution(): Promise<TrackSlice[]> {
  if (!(await isHr())) return [];
  const supabase = await createClient();
  const [{ data: enrollments }, { data: courses }] = await Promise.all([
    supabase.from("enrollments").select("course_id,progress,completed").limit(5000),
    supabase.from("courses").select("id,title,icon").order("title").limit(50),
  ]);
  const byCourse = new Map<string, Array<{ progress: number; completed: boolean }>>();
  for (const e of ((enrollments ?? []) as Array<{ course_id: string; progress: number; completed: boolean }>)) {
    const arr = byCourse.get(e.course_id) ?? [];
    arr.push({ progress: e.progress ?? 0, completed: e.completed ?? false });
    byCourse.set(e.course_id, arr);
  }
  return ((courses ?? []) as Array<{ id: string; title: string; icon: string | null }>)
    .map((c) => {
      const list = byCourse.get(c.id) ?? [];
      return {
        id: c.id,
        title: c.title,
        icon: c.icon,
        enrolled: list.length,
        avgProgress: list.length ? Math.round(list.reduce((s, e) => s + e.progress, 0) / list.length) : 0,
        completed: list.filter((e) => e.completed).length,
      };
    })
    .filter((t) => t.enrolled > 0);
}
