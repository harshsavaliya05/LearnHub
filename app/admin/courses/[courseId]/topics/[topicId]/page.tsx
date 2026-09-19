import { notFound } from "next/navigation";

import { AdminTopicPage } from "@/components/admin/AdminTopicPage";
import { getCourse, getCourseTree } from "@/lib/supabase/courses";

type PageProps = {
  params: Promise<{ courseId: string; topicId: string }>;
};

/** HR single-topic editor (server): one topic's full editing surface. */
export default async function AdminCourseTopicPage({ params }: PageProps) {
  const { courseId, topicId } = await params;
  const course = await getCourse(courseId);
  if (!course) notFound();

  const tree = await getCourseTree(courseId);
  if (tree.length > 0) {
    const exists = tree.some((chapter) =>
      chapter.topics.some((topic) => topic.id === topicId),
    );
    if (!exists) notFound();
  }

  return <AdminTopicPage course={course} tree={tree} topicId={topicId} />;
}