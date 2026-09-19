import { notFound } from "next/navigation";

import { AdminTopicPage } from "@/components/admin/AdminTopicPage";
import { getAdminTopicDetail } from "@/lib/supabase/courses";

type PageProps = {
  params: Promise<{ courseId: string; topicId: string }>;
};

/** HR single-topic editor (server): sirf 1 topic ka data — instant open. */
export default async function AdminCourseTopicPage({ params }: PageProps) {
  const { courseId, topicId } = await params;
  const detail = await getAdminTopicDetail(courseId, topicId);
  if (!detail) notFound();

  return (
    <AdminTopicPage
      course={detail.course}
      chapter={detail.chapter}
      topic={detail.topic}
      prev={detail.prev}
      next={detail.next}
      ci={detail.ci}
      ti={detail.ti}
    />
  );
}
