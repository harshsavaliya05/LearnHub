import { notFound } from "next/navigation";

import { TopicPage } from "@/components/intern/TopicPage";
import { getCourseTreeBySlug } from "@/lib/supabase/courses";

type PageProps = {
  params: Promise<{ courseSlug: string; topicId: string }>;
};

/** Intern single-topic detail page (server): one topic's full details. */
export default async function CourseTopicPage({ params }: PageProps) {
  const { courseSlug, topicId } = await params;

  const result = await getCourseTreeBySlug(courseSlug);
  if (!result) notFound();

  const exists = result.tree.some((chapter) =>
    chapter.topics.some((topic) => topic.id === topicId),
  );
  if (!exists) notFound();

  return <TopicPage course={result.course} tree={result.tree} topicId={topicId} />;
}